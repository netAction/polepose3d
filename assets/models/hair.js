import { createLooseHair } from './loose-hair.js?outsideHang';
import { createPonytail } from './ponytail.js?hangPosture';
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
        shader.vertexShader='varying vec3 strand; varying float rootDistance;\n'+shader.vertexShader.replace(
            '#include <begin_vertex>', '#include <begin_vertex>\nrootDistance=1.-uv.y; strand = '+(coil?'vec3(uv,0.)':'position')+';');
        shader.fragmentShader='varying vec3 strand; varying float rootDistance;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
            #include <color_fragment>
            ${coil ? 'float a=6.283185*(strand.y+1.0*strand.x);' :
            'float a=atan(strand.x,strand.y-1565.)+.0018*strand.z+.013*sin(.074*strand.z);'}
            float flow=a+.025*sin(5.*a+.003*strand.z);
            float locks=.52*sin(9.*flow)+.31*cos(15.*flow+.6)+.17*sin(27.*flow);
            float lightHair=smoothstep(.04,.55,diffuseColor.r);
            float lengthwise=${coil?'1.':'smoothstep(-.15,.84,rootDistance*.78+(110.-strand.z)*.0018+.11*locks)'};
            vec3 root=mix(vec3(.64),vec3(.23,.18,.15),lightHair);
            diffuseColor.rgb*=mix(root,vec3(1.),lengthwise);
            float fine = sin(148.*a+2.*locks)+sin(237.*a+.65*cos(35.*a));
            float detail=1.-smoothstep(.004,.03,fwidth(a));
            diffuseColor.rgb *= 1.+.085*locks+.035*detail*fine;
        `);
    };
    return mat;
}

export function createHair(rig) {
    const root=new THREE.Group(), head=rig.bones['DEF-spine006'];
    root.name='Hair';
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
    const cap=add(scalp(rig.torso.find(m=>m.material===rig.skin)),hair);
    // Flatten only the hair where the skull rests against the pole.
    const positions=cap.geometry.attributes.position, neutral=positions.clone();
    const local=new THREE.Matrix4(), point=new V();
    let compressed=false;
    rig.character.addEventListener('posed',()=>{
        const world=cap.matrixWorld;
        point.set(0,1549,49).applyMatrix4(world);
        if (!compressed && Math.hypot(point.x,point.z)>.15) return;
        const restore=compressed;
        compressed=false;
        local.copy(world).invert();
        for (let i=0;i<positions.count;i++) {
            point.fromBufferAttribute(neutral,i).applyMatrix4(world);
            const radius=Math.hypot(point.x,point.z);
            if(radius<.024) {
                point.x*=.024/radius;
                point.z*=.024/radius;
                compressed=true;
                point.applyMatrix4(local);
                positions.setXYZ(i,point.x,point.y,point.z);
            } else if(restore) positions.copyAt(i,neutral,i);
        }
        if(restore || compressed) {
            positions.needsUpdate=true;
            cap.geometry.computeVertexNormals();
        }
    });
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
    // Swing tied styles around the skull when the pole occupies the knot.
    const rest=coils.map(mesh=>[mesh.position.clone(),mesh.quaternion.clone()]);
    const pivot=new V(0,1550,49), swing=new THREE.Quaternion();
    rig.character.addEventListener('posed',()=>{
        point.set(0,1565,-62).applyMatrix4(root.matrixWorld);
        const angle=Math.hypot(point.x,point.z)<.065 ? -.41 : 0;
        swing.setFromAxisAngle(new V(0,1,0),angle);
        coils.forEach((mesh,i)=>{
            mesh.position.copy(rest[i][0]).sub(pivot).applyQuaternion(swing).add(pivot);
            mesh.quaternion.copy(rest[i][1]).premultiply(swing);
            mesh.updateMatrixWorld(true);
        });
    });
    let ponytail, loose;
    function style(name,key) {
        root.visible=name!=='none';
        for(const mesh of coils) mesh.visible=name==='bun';
        if(name==='pony') {
            ponytail ??= createPonytail(rig,root,hair);
            ponytail.fit(key,swing,pivot);
        }
        const open=name==='bob' || name==='waves';
        if(open) {
            loose ??= createLooseHair(rig,root,hair);
            loose.fit(name,key);
        }
        if(loose) loose.mesh.visible=open;
        if(ponytail) ponytail.group.visible=name==='pony';
    }
    return {root, style, setColor(color) {hair.color.set(color);coil.color.copy(hair.color).multiplyScalar(1.04);}};
}
