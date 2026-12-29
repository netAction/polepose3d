import * as THREE from '../../vendor/three/three.module.js';
import { stageHeight } from '../stage.js';

const V=THREE.Vector3;
const anchor=new V(0,1614,-28);
const axis=new V(0,.565,-.825).normalize();
const down=new V(0,-1,0);
const {sin,cos,PI}=Math;

// Solve in world metres. Frames are independent, so selecting poses in
// different orders always gives the same fall, including in inversions.
function drape(rig,root) {
    const matrix=root.matrixWorld, inverse=matrix.clone().invert();
    const start=anchor.clone().applyMatrix4(matrix);
    const outward=axis.clone().transformDirection(matrix);
    const side=new V(1,0,0).transformDirection(matrix);
    const nearby=[], p=new V();
    for(const mesh of rig.torso) {
        for(let i=0;i<mesh.geometry.attributes.position.count;i++) {
            mesh.getVertexPosition(i,p).applyMatrix4(mesh.matrixWorld);
            if(p.distanceToSquared(start)<.46**2) nearby.push(p.clone());
        }
    }
    const points=[start], delta=new V(), normal=new V();
    const dir=outward.clone();
    const run=outward.clone().setY(0).normalize();
    for(let i=1;i<=32;i++) {
        const t=i/32, prev=points[i-1];
        // Stiff wrapped base, then a soft bend towards gravity.
        if(i>3) dir.lerp(down,.18).addScaledVector(side,.038*sin(10*t)).normalize();
        const q=prev.clone().addScaledVector(dir,.012);
        const radius=.039-.012*t;
        if(i>2) for(let k=0;k<4;k++) {
            normal.set(0,0,0);
            let penetration=0;
            for(const v of nearby) {
                const d2=q.distanceToSquared(v);
                if(d2>=radius*radius) continue;
                const d=Math.sqrt(d2);
                normal.addScaledVector(delta.subVectors(q,v),(radius-d)/Math.max(d,.00001));
                penetration=Math.max(penetration,radius-d);
            }
            q.addScaledVector(normal.normalize(),penetration);
            const r=Math.hypot(q.x,q.z);
            if(r<.023+radius) {
                q.x*=(.023+radius)/r;
                q.z*=(.023+radius)/r;
            }
            if(q.y<stageHeight+radius) {
                q.y=stageHeight+radius;
                q.addScaledVector(run,.008);
            }
            dir.subVectors(q,prev).normalize();
            q.copy(prev).addScaledVector(dir,.012);
        }
        points.push(q);
    }
    return new THREE.CatmullRomCurve3(points.map(v=>v.applyMatrix4(inverse)));
}

// Sweep overlapping locks along a transported frame, with individual
// lengths, elliptical sections, colour variation and feathered ends.
function locks(curve) {
    const positions=[], colors=[], indices=[], uv=[];
    const rows=56, sides=12, frames=curve.computeFrenetFrames(rows,false);
    for(let j=0;j<20;j++) {
        const core=j===0, fine=j>12;
        const length=core ? .87 : .88+.12*sin(j*4.3);
        const tint=core ? .76 : .96+.09*cos(j*2.7);
        const base=positions.length/3;
        for(let i=0;i<=rows;i++) {
            const t=i/rows, u=t*length;
            const f=u*rows, k=Math.min(rows-1,Math.floor(f));
            const a=j*2.4+.55*sin(6*u)+.32*sin(9*u+j);
            const n=frames.normals[k].clone().lerp(frames.normals[k+1],f-k);
            const b=frames.binormals[k].clone().lerp(frames.binormals[k+1],f-k);
            const radial=n.clone().multiplyScalar(cos(a)).addScaledVector(b,sin(a));
            const tangent=b.multiplyScalar(cos(a)).addScaledVector(n,-sin(a));
            const volume=(.56+.44*THREE.MathUtils.smoothstep(u,.04,.27))*(1-.38*u*u);
            const offset=core?0:volume*((fine?26:17)+3*sin(11*u+j)+4*t*t);
            const center=curve.getPointAt(u).addScaledVector(radial,offset);
            const size=(core?19:fine?1.55:9.1)*volume*(1-THREE.MathUtils.smoothstep(t,.61,1));
            for(let s=0;s<=sides;s++) {
                const angle=2*PI*s/sides;
                const point=center.clone().addScaledVector(radial,size*cos(angle))
                    .addScaledVector(tangent,size*sin(angle)*(core?1:1.26));
                positions.push(...point);
                colors.push(tint,tint,tint);
                uv.push(s/sides,u);
                if(i && s) {
                    const d=base+i*(sides+1)+s;
                    indices.push(d-sides-2,d-sides-1,d,d-sides-2,d,d-1);
                }
            }
        }
    }
    const geo=new THREE.BufferGeometry();
    geo.setIndex(indices);
    geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    geo.computeVertexNormals();
    return geo;
}

export function createPonytail(rig,root,hair) {
    const group=new THREE.Group();
    group.name='High Ponytail';
    root.add(group);
    const strands=new THREE.MeshStandardMaterial({roughness:.48,vertexColors:true,side:THREE.DoubleSide});
    strands.color=hair.color;
    strands.onBeforeCompile=shader=>{
        shader.vertexShader='varying vec2 lockUV;\n'+shader.vertexShader.replace(
            '#include <begin_vertex>', '#include <begin_vertex>\nlockUV=uv;');
        shader.fragmentShader='varying vec2 lockUV;\n'+shader.fragmentShader.replace(
            '#include <color_fragment>',`
            #include <color_fragment>
            float phase=lockUV.x*6.283185+.08*sin(13.*lockUV.y);
            float detail=1.-smoothstep(.03,.24,fwidth(phase));
            float fade=smoothstep(.03,.93,lockUV.y+.11*sin(3.*phase)+.65*(vColor.r-.95));
            float blond=smoothstep(.04,.55,diffuseColor.r);
            diffuseColor.rgb*=mix(vec3(.85,.82,.79),vec3(1.15,1.19,1.22),fade)*blond+vec3(1.-blond);
            diffuseColor.rgb*=1.+detail*(.055*sin(18.*phase)+.035*sin(31.*phase));`);
    };
    const tie=new THREE.MeshStandardMaterial({color:0x211c28,roughness:.52});
    const trim=new THREE.MeshStandardMaterial({color:0xe1b584,roughness:.32,metalness:.38});
    function band(geo,material,y) {
        const mesh=new THREE.Mesh(geo,material);
        mesh.quaternion.setFromUnitVectors(new V(0,1,0),axis);
        mesh.position.copy(anchor).addScaledVector(axis,y);
        group.add(mesh);
    }
    band(new THREE.SphereGeometry(20,24,16),hair,4);
    band(new THREE.CylinderGeometry(16,19,16,32),tie,18);
    for(const y of [14,23]) band(new THREE.CylinderGeometry(20-y*.14,20-y*.14,1.8,32),trim,y);
    const tail=new THREE.Mesh(new THREE.BufferGeometry(),strands);
    tail.name='Strähnen';
    group.add(tail);
    let last;
    function fit(key,swing,pivot) {
        if(last===key && key!==undefined) return;
        root.updateWorldMatrix(true,true);
        // A raised forearm can occupy the tie position in Chair Spin.
        const crown=anchor.clone().applyMatrix4(root.matrixWorld);
        const blocked=Object.entries(rig.bones).some(([name,bone])=>
            name.startsWith('DEF-forearm') && bone.getWorldPosition(new V()).distanceTo(crown)<.07);
        group.rotation.set(blocked ? -.54 : 0,0,0);
        group.position.set(0,blocked?1569:1614,blocked?-49:-28)
            .sub(anchor.clone().applyQuaternion(group.quaternion));
        group.position.sub(pivot).applyQuaternion(swing).add(pivot);
        group.quaternion.premultiply(swing);
        group.updateWorldMatrix(false,true);
        const geometry=locks(drape(rig,group));
        tail.geometry.dispose();
        tail.geometry=geometry;
        last=key;
    }
    return {group,fit};
}
