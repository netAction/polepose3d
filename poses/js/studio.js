import * as THREE from '../../vendor/three/three.module.js';
import { panoramas } from './environments.js?v=room4';
import { createLoft } from './loft.js?v=2';
import { createClub } from './club.js';

const sun=new THREE.Vector3(-.092,.062,-1).normalize();

// Keep the sky at infinity while orbiting and zooming.
function createSkybox() {
    const material = new THREE.ShaderMaterial({
        uniforms: {
            environmentId: {value:0},
            sunDirection: {value:sun},
            backdrop: {value:new THREE.Color()}
        },
        side: THREE.BackSide,
        depthWrite: false,
        vertexShader: `
            varying vec3 ray;
            void main() {
                vec4 view = modelViewMatrix * vec4(position, 1.);
                ray = position + modelMatrix[3].xyz - cameraPosition;
                gl_Position = (projectionMatrix * view).xyww;
            }
        `,
        fragmentShader: `
            varying vec3 ray;
            float glow(float d) { return exp(-d * d); }
            ${panoramas}
            vec3 galaxy(vec3 d) {
                float az = atan(d.x, -d.z);
                float height = d.y + .15;
                float wave = .10 * sin(3. * az + .5) + .035 * cos(7. * az);
                float band = height - wave;
                float mixHue = .5 + .5 * sin(4. * az - .2);
                vec3 tint = mix(vec3(.016, .19, .23), vec3(.19, .055, .23), mixHue);
                vec3 sky = vec3(.006, .009, .026);
                sky += vec3(.022, .025, .049) * glow(3. * height);
                float veil = .47 + .33 * sin(13. * az) + .16 * cos(25. * az);
                sky += tint * (.28 * glow(4. * band) + .19 * veil * glow(8. * band));
                sky += tint * (.055 * glow(32. * band) + .025 * glow(54. * (band + .035)));

                // Sparse points in direction space, continuous across the cube edges.
                vec3 p = d * 88.;
                float seed = fract(sin(dot(floor(p), vec3(12.9898, 78.233, 37.719))) * 43758.5453);
                float star = glow(11. * length(fract(p) - .5));
                sky += vec3(.44, .68, 1.) * star * smoothstep(.72, 1., seed);
                return sky;
            }
            void main() {
                vec3 d=normalize(ray);
                gl_FragColor=vec4(environmentId==0 ? galaxy(d) : panorama(d),1.);
                #include <colorspace_fragment>
            }
        `
    });
    const box = new THREE.Mesh(new THREE.BoxGeometry(24, 24, 24), material);
    box.position.y = 1;
    box.renderOrder = -1;
    return box;
}

function createFloor() {
    // Fade the lit floor into the sky instead of showing the edge of a plane.
    const geometry = new THREE.RingGeometry(0, 4.8, 96, 48);
    const positions = geometry.attributes.position;
    const colors = [];
    const base = new THREE.Color(0x414961);
    const teal = new THREE.Color(0x195366);
    const violet = new THREE.Color(0x592e66);
    const color = new THREE.Color();
    const accent = new THREE.Color();
    for (let i = 0; i < positions.count; i++) {
        const x = positions.getX(i), z = -positions.getY(i);
        const r = Math.hypot(x, z);
        const left = Math.exp(-((x + 1.65) ** 2 + (z + .9) ** 2) / 2);
        const right = Math.exp(-((x - 1.6) ** 2 + (z + .65) ** 2) / 2);
        color.copy(base)
            .add(accent.copy(teal).multiplyScalar(left))
            .add(accent.copy(violet).multiplyScalar(right))
            .multiplyScalar(.42 + .58 * THREE.MathUtils.smoothstep(r, .71, .98));
        colors.push(color.r, color.g, color.b, 1 - THREE.MathUtils.smoothstep(r, 2, 4.8));
    }
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 4));
    const floor = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({
        vertexColors: true, transparent: true, depthWrite: false, roughness: .88
    }));
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    return floor;
}

// Intensities are in linear light. The key is the only shadow caster.
// A low, broad fill keeps the unlit contour readable on darker skin.
const presets = {
    soft:   {key:0xfff0e2, power:2.28, angle:32, elevation:4.7, fill:1.04, bounce:.55,
             rim:0xe6f4ff, edge:1.05, accent:0xffe6d9, kick:.4, radius:4, ao:.57},
    sculpt: {key:0xffead6, power:2.95, angle:53, elevation:3.4, fill:.59, bounce:.38,
             rim:0xc2e4ff, edge:1.65, accent:0xffdbbd, kick:.52, radius:2.6, ao:.91},
    stage:  {key:0xffdfce, power:2.62, angle:40, elevation:4.2, fill:.45, bounce:.42,
             rim:0x50caff, edge:2.35, accent:0xff5eb9, kick:2.15, radius:2, ao:.79}
};

export function setupStudio(scene,renderer,stage,pole) {
    renderer.shadowMap.enabled=true;
    renderer.shadowMap.type=THREE.PCFShadowMap;
    renderer.shadowMap.autoUpdate=false;
    const key=new THREE.DirectionalLight();
    const rim=new THREE.DirectionalLight(), accent=new THREE.DirectionalLight();
    const bounce=new THREE.DirectionalLight(0xfff0e7);
    const fill=new THREE.HemisphereLight(0xeff4ff,0xe2cadd);
    key.castShadow=true;
    const size=Math.min(2048,renderer.capabilities.maxTextureSize);
    key.shadow.mapSize.set(size,size);
    Object.assign(key.shadow.camera,{left:-1.85,right:1.85,bottom:-2,top:2,near:.4,far:11});
    key.shadow.camera.updateProjectionMatrix();
    key.shadow.normalBias=.004;
    key.shadow.bias=-.000065;
    key.target.position.y=1.1;
    for(const light of [rim,accent,bounce]) light.target=key.target;
    stage.traverse(node=>{
        if(node.isMesh) node.receiveShadow=node.castShadow=true;
    });
    pole.castShadow=pole.receiveShadow=true;
    const sky=createSkybox(), floor=createFloor();
    const galaxyFloor=floor.material;
    const shadows=new THREE.ShadowMaterial({opacity:.32,depthWrite:false});
    const daylight=new THREE.Color(0xece9e3);
    let world,club,loft;
    function environment(name,color) {
        if(world!==name) azimuth=undefined;
        world=name;
        if(name==='neon' && !club) {
            club=createClub();
            scene.add(club);
        }
        if(club) club.visible=name==='neon';
        if(name==='loft' && !loft) {
            loft=createLoft();
            scene.add(loft);
        }
        if(loft) loft.visible=name==='loft';
        scene.background=name==='loft' ? daylight : null;
        sky.visible=name!=='neon' && name!=='loft';
        const uniforms=sky.material.uniforms;
        uniforms.environmentId.value=['galaxy','dark','loft','neon','golden'].indexOf(name);
        uniforms.backdrop.value.set(color);
        floor.material=name==='galaxy' ? galaxyFloor : shadows;
        floor.visible=sky.visible;
    }
    scene.add(sky,floor,key.target,key,rim,accent,bounce,fill,stage,pole);
    let active,azimuth;
    function select(name) {
        active=presets[name];
        key.color.set(active.key);
        key.intensity=active.power;
        // Keep the shadow filter inside the surface offset on grazing angles.
        key.shadow.radius=active.radius*.52;
        fill.intensity=active.fill;
        rim.color.set(active.rim);
        rim.intensity=active.edge;
        accent.color.set(active.accent);
        accent.intensity=active.kick;
        bounce.intensity=active.bounce;
        azimuth=undefined;
    }
    function orient(camera,target) {
        if (club?.visible) club.userData.update(camera);
        if (loft?.visible) loft.userData.update(camera);
        const golden=world==='golden';
        const yaw=Math.atan2(camera.position.x-target.x,camera.position.z-target.z);
        if(azimuth===undefined || Math.abs(yaw-azimuth)>1e-5) {
            azimuth=yaw;
            function place(light,angle,height) {
                const a=yaw+THREE.MathUtils.degToRad(angle);
                light.position.set(4*Math.sin(a),1.1+height,4*Math.cos(a));
            }
            key.color.set(golden ? 0xffc089 : active.key);
            key.intensity=active.power*(golden ? 1.24 : 1);
            if(golden) key.position.copy(key.target.position).addScaledVector(sun,5);
            else place(key,-active.angle,active.elevation);
            place(bounce,36,-.75);
            // The sun becomes a backlight from the initial vantage point.
            if(golden) place(rim,46,2.8);
            else place(rim,129,2.4);
            place(accent,-143,1.3);
            renderer.shadowMap.needsUpdate=true;
        }
        return active.ao;
    }
    select('sculpt');
    return {select,orient,environment};
}
