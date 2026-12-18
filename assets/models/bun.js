import { createPonytail } from './ponytail.js?v=2';
import * as THREE from '../../vendor/three/three.module.js';

const tau=2*Math.PI;
const V=THREE.Vector3;
const {sin,cos}=Math;

// Sample the outer head surface once in the neutral frame. A radial cap
// keeps its shape when the neck flexes, and leaves the ears exposed.
function scalp(body) {
    const {index,attributes:{position}}=body.geometry;
    const points=Array.from({length:position.count},(_,i)=>
        new V().fromBufferAttribute(position,i).multiplyScalar(1000));
    const triangles=[];
    for (let i=0;i<index.count;i+=3) {
        const tri=[0,1,2].map(j=>points[index.getX(i+j)]);
        if (tri.some(p=>p.y>1460) && !tri.every(p=>p.z>134 && p.y<1560)) triangles.push(tri);
    }
    const ray=new THREE.Ray(new V(0,1549,49)), hit=new V();
    // Frontal hairline, temples, ear and nape, in degrees.
    const edge=[[0,21],[14,23],[30,20],[42,13],[52,10],[58,-6],
        [64,-4],[71,2],[83,1],[94,-10],[101,-28],[120,-36],[148,-47],[180,-50]];
    const surface=new THREE.PlaneGeometry(1,1,80,22);
    const pos=surface.attributes.position;
    for (let i=0;i<pos.count;i++) {
        const a=i%81/80*tau;
        const deg=Math.min(i%81,80-i%81)*4.5;
        let j=1;
        while (edge[j][0]<deg) j++;
        const [l,h]=edge[j-1], [r,k]=edge[j];
        const start=(h+(k-h)*(deg-l)/(r-l))*Math.PI/180;
        const t=Math.floor(i/81)/22;
        const elevation=start+(Math.PI/2-start)*t;
        ray.direction.set(sin(a)*cos(elevation),sin(elevation),cos(a)*cos(elevation));
        let distance=0;
        for (const [a,b,c] of triangles) {
            if(ray.intersectTriangle(a,b,c,false,hit)) {
                if (Math.abs(hit.x)>76 && hit.y<1544 && hit.z<72) continue;
                distance=Math.max(distance,ray.origin.distanceTo(hit));
            }
        }
        const radius=distance || 1/Math.hypot(ray.direction.x/76,ray.direction.y/94,ray.direction.z/94);
        const locks=(1.6*sin(a*7+elevation*2)+1.4*cos(a*13))*cos(elevation);
        const lift=1.2+Math.min(t*12,1)*(6.2+locks);
        ray.at(radius+lift,hit);
        pos.setXYZ(i,hit.x,hit.y,hit.z);
    }
    surface.computeVertexNormals();
    return surface;
}

function hairMaterial(coil) {
    const mat=new THREE.MeshStandardMaterial({roughness:.6,side:THREE.DoubleSide});
    mat.customProgramCacheKey=()=>coil?'coil':'scalp';
    mat.onBeforeCompile=shader=>{
        shader.vertexShader='varying vec3 strand;\n'+shader.vertexShader.replace(
            '#include <begin_vertex>', '#include <begin_vertex>\nstrand = '+(coil?'vec3(uv,0.)':'position')+';');
        shader.fragmentShader='varying vec3 strand;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
            #include <color_fragment>
            ${coil ? 'float a=6.283185*(strand.y+1.0*strand.x);' :
            'float a=atan(strand.x,strand.y-1565.)+.0018*strand.z+.013*sin(.074*strand.z);'}
            float locks = sin(17.*a+sin(7.*a));
            float fine = sin(148.*a+2.*locks)+sin(237.*a+.65*cos(35.*a));
            float detail=1.-smoothstep(.004,.03,fwidth(a));
            diffuseColor.rgb *= .90+.21*locks+.105*detail*fine+.13*sin(43.*a);
        `);
    };
    return mat;
}

export function createBun(rig) {
    const root=new THREE.Group(), head=rig.bones['DEF-spine006'];
    root.name='Dutt';
    root.matrix.copy(head.matrixWorld).invert().scale(new V(.001,.001,.001));
    root.matrixAutoUpdate=false;
    const hair=hairMaterial(false), coil=hairMaterial(true);
    function add(geo,mat,x=0,y=0,z=0) {
        const mesh=new THREE.Mesh(geo,mat);
        mesh.position.set(x,y,z);
        mesh.castShadow=true;
        root.add(mesh);
        return mesh;
    }
    add(scalp(rig.torso.find(m=>m.material===rig.skin)),hair);
    const core=add(new THREE.SphereGeometry(1,24,16),coil,0,1565,-62);
    core.scale.set(43,39,34);
    const wrap=add(new THREE.TorusGeometry(29,15,12,52),coil,0,1566,-73);
    wrap.rotation.x=.22;
    wrap.scale.set(1.05,.95,1);
    const spiral=Array.from({length:52},(_,i)=>{
        const t=i/51,a=t*tau*1.52+.5,r=6+t*34;
        return new V(r*cos(a),1566+r*sin(a),-91+16*t*t+6*sin(2*a));
    });
    add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(spiral),64,7.2,8),coil);
    head.add(root);
    const coils=root.children.slice(1);
    let ponytail;
    function style(name,key) {
        root.visible=name!=='none';
        for(const mesh of coils) mesh.visible=name==='bun';
        if(name==='pony') {
            ponytail ??= createPonytail(rig,root,hair);
            ponytail.fit(key);
        }
        if(ponytail) ponytail.group.visible=name==='pony';
    }
    return {root, style, setColor(color) {hair.color.set(color);coil.color.copy(hair.color).multiplyScalar(1.13);}};
}
