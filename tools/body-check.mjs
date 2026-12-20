import { Box3, Ray, Vector3 } from '../vendor/three/three.module.js';

// Exact triangle edge tests after spatial hash broad phase. Weld rest positions
// across material seams; ignore triangles which share a topological vertex.
export function prepareBodyCheck(rig) {
    const topology = [];
    for (const mesh of rig.torso) {
        const {index,attributes:{position,skinWeight,skinIndex}}=mesh.geometry;
        const restKey=i=>[0,1,2].map(j=>Math.round(position.getComponent(i,j)*1e6)).join(':');
        const keys=Array.from({length:position.count},(_,i)=>restKey(i));
        const bone=i=>{
            let k=0;
            for(let j=1;j<4;j++) if(skinWeight.getComponent(i,j)>skinWeight.getComponent(i,k)) k=j;
            return mesh.skeleton.bones[skinIndex.getComponent(i,k)].name;
        };
        for(let t=0;t<index.count/3;t++) {
            const ids=[0,1,2].map(j=>index.getX(3*t+j));
            topology.push({mesh,t,ids,keys:ids.map(i=>keys[i]),bone:bone(ids[0])});
        }
    }
    const ray=new Ray(),hit=new Vector3(),box=new Box3();
    function crosses(a,b) {
        for(let i=0;i<3;i++) {
            ray.origin.copy(a[i]);ray.direction.subVectors(a[(i+1)%3],a[i]);
            const length=ray.direction.length();
            if(length<1e-8)continue;
            ray.direction.multiplyScalar(1/length);
            if(ray.intersectTriangle(...b,false,hit) && ray.origin.distanceTo(hit)<length-1e-7 &&
                ray.origin.distanceTo(hit)>1e-7) return true;
        }
        return false;
    }
    const cell=.035;
    function inspect() {
        const vertices=new Map(rig.torso.map(m=>[m,rig.vertices(m)]));
        const grid=new Map(),triangles=[],pairs=[];
        for(const [i,t] of topology.entries()) {
            const p=t.ids.map(j=>vertices.get(t.mesh)[j]);
            const bounds=new Box3().setFromPoints(p);
            const min=bounds.min.clone().divideScalar(cell).floor(),max=bounds.max.clone().divideScalar(cell).floor();
            const candidate=new Set();
            for(let x=min.x;x<=max.x;x++)for(let y=min.y;y<=max.y;y++)for(let z=min.z;z<=max.z;z++){
                const k=x+':'+y+':'+z;
                let list=grid.get(k);
                if(!list)grid.set(k,list=[]);
                for(const other of list)candidate.add(other);
                list.push(i);
            }
            for(const j of candidate) {
                const b=triangles[j],u=topology[j];
                if(!bounds.intersectsBox(b.bounds)||t.keys.some(k=>u.keys.includes(k)))continue;
                if(crosses(p,b.p)||crosses(b.p,p)) pairs.push({key:j+':'+i,a:{mesh:u.mesh.name,triangle:u.t,bone:u.bone},b:{mesh:t.mesh.name,triangle:t.t,bone:t.bone}});
            }
            triangles.push({p,bounds});
        }
        return pairs;
    }
    rig.reset();
    const baseline=new Set(inspect().map(p=>p.key));
    return ()=>inspect().filter(p=>!baseline.has(p.key));
}

