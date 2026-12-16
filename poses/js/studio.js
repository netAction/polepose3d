import * as THREE from '../../vendor/three/three.module.js';

// Give the sky its own perspective. With the gallery's orthographic projection
// all camera rays would otherwise sample the same point of the sky.
function createSkybox() {
    const material = new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        vertexShader: `
            varying vec3 ray;
            void main() {
                vec4 view = modelViewMatrix * vec4(position, 1.);
                ray = vec3(view.xy, -2.8) * mat3(viewMatrix);
                gl_Position = (projectionMatrix * view).xyww;
            }
        `,
        fragmentShader: `
            varying vec3 ray;
            float glow(float d) { return exp(-d * d); }
            void main() {
                vec3 d = normalize(ray);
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
                gl_FragColor = vec4(sky, 1.);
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

export function setupStudio(scene, renderer, stage, pole) {
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.shadowMap.autoUpdate = false;
    const key = new THREE.DirectionalLight(0xffefe3, 2.45);
    key.position.set(2.85, 5.55, 2.4);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    Object.assign(key.shadow.camera, { left: -3, right: 3, bottom: -3, top: 3, near: .5, far: 11 });
    key.shadow.camera.updateProjectionMatrix();
    key.shadow.normalBias = .006;
    key.shadow.bias = -.00015;
    const cool = new THREE.DirectionalLight(0x70dcff, 1.15);
    cool.position.set(-4, 2, -2);
    const pink = new THREE.DirectionalLight(0xff97d8, .96);
    pink.position.set(2, 1, -4);
    const fill = new THREE.HemisphereLight(0xe8edff, 0xead8df, 1.46);
    stage.traverse(node => {
        if (node.isMesh) node.receiveShadow = node.castShadow = true;
    });
    pole.castShadow = true;
    scene.add(createSkybox(), createFloor(), key, cool, pink, fill, stage, pole);
}
