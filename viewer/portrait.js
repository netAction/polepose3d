import * as THREE from '../vendor/three/three.module.js';

// Periodic, mipmapped pore relief. No photos or external texture requests.
// Generate gradients of a height field rather than unrelated RGB noise.
function skinRelief() {
    const n=256, data=new Uint8Array(n*n*4);
    let seed=137;
    const heights=Float32Array.from({length:n*n},()=>{
        seed=(Math.imul(seed,1664525)+1013904223)>>>0;
        return (seed/4294967296)**3;
    });
    const h=(x,y)=>heights[(y&255)*n+(x&255)];
    for(let y=0;y<n;y++) for(let x=0;x<n;x++) {
        const i=4*(y*n+x);
        const u=h(x+1,y)-h(x-1,y),v=h(x,y+1)-h(x,y-1);
        const scale=127/Math.hypot(u,v,1);
        data[i]=128+scale*u;
        data[i+1]=128+scale*v;
        data[i+2]=128+scale;
        data[i+3]=255;
    }
    const map=new THREE.DataTexture(data,n,n);
    map.wrapS=map.wrapT=THREE.RepeatWrapping;
    map.repeat.set(3,3);
    map.generateMipmaps=true;
    map.minFilter=THREE.LinearMipmapLinearFilter;
    map.magFilter=THREE.LinearFilter;
    map.needsUpdate=true;
    return map;
}


// Local nail beds in the neutral mesh (mm). The depth gate keeps colour
// off the fingertip pads and soles when the digits curl around the pole.
const nails = `
float polishMask(vec2 uv, float depth) {
    vec2 sq = uv*uv;
    return (1.-smoothstep(.76,1.15,dot(sq,sq))) * smoothstep(-3.,-1.6,depth);
}
float fingerNail(vec3 p, vec3 centre, vec2 axis, vec2 size) {
    vec3 d = p-centre;
    return polishMask(vec2(dot(d.yz,axis),dot(d.yz,vec2(axis.y,-axis.x)))/size,d.x);
}
float toeNail(vec3 p, vec3 centre, vec2 size, float slope, float drift) {
    vec3 d = p-centre;
    return polishMask(vec2(d.x-drift*d.z,d.z)/size,d.y+slope*d.z);
}
float nailPolish(vec3 p) {
    p.x = abs(p.x);
    if (p.y<30. && p.z>88. && p.x>130.) {
        if (p.x<153.) return toeNail(p,vec3(142.,22.7,137.),vec2(6.6,6.3),.08,.12);
        if (p.x<171.) return toeNail(p,vec3(165.,16.5,130.),vec2(4.,4.1),.47,.21);
        if (p.x<182.) return toeNail(p,vec3(177.,16.,118.6),vec2(3.55,3.55),.68,.22);
        if (p.x<191.) return toeNail(p,vec3(187.,15.,106.5),vec2(3.1,3.05),.78,.15);
        return toeNail(p,vec3(194.3,13.7,95.),vec2(2.7,2.55),.6,.15);
    }
    if (p.x>335. && p.y>690. && p.y<815.) {
        if (p.x<375. && p.z>124.) {
            vec3 d=p-vec3(353.6,799.7,137.5);
            return polishMask(vec2(d.x+.24*d.y,.73*d.z-.68*d.y)/vec2(5.45,7.6),
                              .73*d.y+.68*d.z);
        }
        if (p.z>115.) return fingerNail(p,vec3(410.6,729.,131.),vec2(-.854,.52),vec2(6.6,4.35));
        if (p.z>85.) return fingerNail(p,vec3(421.,706.,103.),vec2(-.92,.392),vec2(7.05,4.45));
        if (p.z>48.) return fingerNail(p,vec3(414.5,703.,71.1),vec2(-.94,.34),vec2(6.65,4.1));
        return fingerNail(p,vec3(406.9,713.,27.),vec2(-.997,.08),vec2(5.6,3.6));
    }
    return 0.;
}
`;

// Paint in bind space. This keeps small details aligned with the face across
// the boundaries of the source model's UDIM tiles and during skinning.
function paint(material, uniforms, fragment) {
    material.customProgramCacheKey = () => fragment;
    material.onBeforeCompile = shader => {
        Object.assign(shader.uniforms, uniforms);
        shader.vertexShader = 'varying vec3 rest;\n' + shader.vertexShader.replace(
            '#include <begin_vertex>', '#include <begin_vertex>\nrest = position * 1000.;');
        shader.fragmentShader = `
            ${fragment===face ? nails : ''}
            varying vec3 rest;
            uniform float styleLevel;
            uniform vec3 iris;
            uniform vec3 brow;
            float bell(float d) { return exp(-d*d); }
            float noiseAt(vec3 p) {
                p = fract(p*.1031);
                p += dot(p,p.yzx+33.33);
                return fract((p.x+p.y)*p.z);
            }
        ` + shader.fragmentShader.replace('#include <color_fragment>',
            '#include <color_fragment>\n' + fragment);
        if(fragment===face) shader.fragmentShader=shader.fragmentShader.replace(
            '#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
            if(styleLevel>.5) {
                float sheen=bell((rest.y-1320.)/110.)+bell((rest.y-700.)/165.);
                roughnessFactor=clamp(roughnessFactor-.055*sheen
                    +.03*sin(rest.y*.06+rest.x*.025)*sin(rest.z*.04),.32,.82);
                roughnessFactor=mix(roughnessFactor,.24,lacquer);
            }`);
    };
}

const face = `
float lacquer = styleLevel>1.5 ? nailPolish(rest) : 0.;
if (styleLevel > .5) {
    float x = abs(rest.x), y = rest.y, z = rest.z;
    float glam = (styleLevel-1.)*.5;
    float grain = noiseAt(floor(rest*2.));
    float warmth=bell((y-438.)/54.)+.7*bell((y-1200.)/108.)+.55*bell((y-820.)/94.);
    diffuseColor.rgb*=mix(vec3(1.),vec3(1.035,.946,.935),warmth);
    diffuseColor.rgb *= 1. + .032*(grain-.5) + .011*sin(rest.y*.26+sin(rest.z*.3))*sin(rest.x*.27);
    // The inside of the mouth shares the skin material. Shade the cavity
    // even when neck flexion pulls the two lips slightly apart.
    if (y>1430. && y<1500. && z>30. && z<123. && x<39.) {
        float cavity = (1.-smoothstep(102.,123.,z)) * smoothstep(30.,54.,z)
                     * (1.-smoothstep(32.,39.,x)) * (1.-smoothstep(20.,35.,abs(y-1465.)));
        diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.039,.008,.013),cavity);
    }
    if (y>1410. && z>83.) {
        vec3 c = diffuseColor.rgb;
        float blush = bell((x-46.)/22.) * bell((y-1509.)/13.);
        c *= mix(vec3(1.),vec3(1.13,.61,.65),blush*(.32+.54*glam));

        float u = (x-32.)/14.;
        float lid = 1532. + 1.45*u + 7.2*max(0.,1.-u*u);
        float shade = bell((y-lid-2.)/6.7)*bell((x-36.)/16.);
        c = mix(c,vec3(.068,.025,.048),(.17+.77*glam)*shade);
        float wing = max(0.,u-1.);
        float liner = bell((y-lid-10.*wing)/(.94+glam*1.35))
                     * smoothstep(-1.,-.28,u)*(1.-smoothstep(.85,1.12+.48*glam,u));
        c = mix(c,vec3(.012,.006,.012),liner*(.67+.33*glam));
        c *= 1.-.24*bell((y-1528.-u*1.6-u*u*3.)/1.1)*bell(u);

        float t = (x-14.)/41.;
        float arch = 1548.7 + 5.4*sin(t*3.1)-2.4*t*t;
        float thickness = 2.85 - 1.8*clamp(t,0.,1.);
        float brows = bell((y-arch+.32*sin(4.*x-y))/thickness)
                    * smoothstep(0.,.14,t)*(1.-smoothstep(.74,1.,t));
        c = mix(c,brow,brows*(.78+.22*glam));

        float mouth = 1466.2 + 1.1*bell((x-8.)/5.)-.38*bell(x/4.);
        float edge = max(0.,1.-pow(x/22.5,1.7));
        float low = 1466.4 - 8.6*edge;
        float high = mouth + (9.1 + 2.3*bell((x-6.)/4.))*edge;
        float lips = smoothstep(low-1.,low+.7,y)*(1.-smoothstep(high-.8,high+1.,y))
                   * (1.-smoothstep(20.,23.,x));
        vec3 tint = mix(c*vec3(.91,.42,.49),vec3(.395,.012,.055),glam*.91);
        tint *= 1.-.55*bell((y-mouth)/1.05);
        tint += vec3(.12,.063,.071)*bell((y-1462.)/1.3)*bell(x/10.)*glam;
        c = mix(c,tint,lips);
        diffuseColor.rgb = mix(diffuseColor.rgb,c,smoothstep(83.,113.,z));
    }
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.58,.006,.019),lacquer);
}`;

const eye = `
if (styleLevel > .5) {
    vec2 p = (rest.xy - vec2(0.,.32))*.79;
    float r = length(p);
    float a = atan(p.y,p.x);
    float fibres = .095*sin(39.*a+r) + .08*sin(75.*a+sin(28.*a)) + .07*sin(121.*a);
    vec3 ring = iris*(.62 + .64*bell((r-3.5)/1.6) + fibres);
    ring *= 1.-.8*smoothstep(4.65,5.75,r);
    ring = mix(vec3(.004,.003,.006),ring,smoothstep(2.03,2.4,r));
    vec3 white = vec3(.82,.785,.75) * (1.-.35*smoothstep(5.,11.,r));
    diffuseColor.rgb = mix(ring,white,smoothstep(5.62,6.1,r));
    diffuseColor.rgb *= 1.-.44*smoothstep(1.,5.,p.y);
    diffuseColor.rgb += vec3(.88)*bell(length(p-vec2(-1.7,1.65))/.91);
}`;

// Eyeballs are rigid children of the head, but the eyelids are skinned.
// Follow their mean displacement in head space, always from the rest frame.
function eyeAnchor(eye, body) {
    const position = body.geometry.attributes.position;
    const side = Math.sign(eye.position.x);
    const samples = [];
    for (let i=0; i<position.count; i++) {
        const x = side*position.getX(i), y = position.getY(i);
        if (Math.abs(x-.032)<.006 && Math.abs(y-1.534)<.007 && position.getZ(i)>.131)
            samples.push(i);
    }
    if (!samples.length) return () => {};
    const point = new THREE.Vector3();
    function center() {
        const sum = new THREE.Vector3();
        for (const i of samples) sum.add(body.getVertexPosition(i,point));
        return sum.divideScalar(samples.length).applyMatrix4(body.matrixWorld)
            .applyMatrix4(eye.parent.matrixWorld.clone().invert());
    }
    const offset = eye.position.clone().sub(center());
    return () => eye.position.copy(center()).add(offset);
}

export function createPortrait(rig) {
    const uniforms = {
        styleLevel: {value:1}, iris:{value:new THREE.Color()}, brow:{value:new THREE.Color()}
    };
    const eyes = new THREE.MeshStandardMaterial({roughness:.29});
    const anchors = [];
    const body = rig.torso.find(m => m.material === rig.skin);
    rig.character.traverse(o => {
        if (!o.isMesh || !o.name.includes('realisticeye')) return;
        o.material = eyes;
        anchors.push(eyeAnchor(o,body));
    });
    paint(eyes, uniforms, eye);
    rig.skin.normalMap=skinRelief();
    paint(rig.skin, uniforms, face);
    return (style, iris, hair) => {
        for (const follow of anchors) follow();
        uniforms.styleLevel.value = style;
        uniforms.iris.value.set(iris);
        uniforms.brow.value.set(hair).multiplyScalar(.34);
        rig.skin.roughness = [.76,.59,.49,.42][style];
        rig.skin.normalScale.setScalar([0,.16,.12,.1][style]);
        eyes.color.copy(rig.skin.color);
        eyes.roughness = style ? .31 : .76;
    };
}
