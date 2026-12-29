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
    function intersections(a,b,points) {
        for(let i=0;i<3;i++) {
            ray.origin.copy(a[i]);ray.direction.subVectors(a[(i+1)%3],a[i]);
            const length=ray.direction.length();
            if(length<1e-8)continue;
            ray.direction.multiplyScalar(1/length);
            if(ray.intersectTriangle(...b,false,hit) && ray.origin.distanceTo(hit)<length-1e-7 &&
                ray.origin.distanceTo(hit)>1e-7) points.push(hit.clone());
        }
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
                const points=[];
                intersections(p,b.p,points);
                intersections(b.p,p,points);
                if(points.length) pairs.push({key:j+':'+i,points,a:{mesh:u.mesh.name,triangle:u.t,bone:u.bone},b:{mesh:t.mesh.name,triangle:t.t,bone:t.bone}});
            }
            triangles.push({p,bounds});
        }
        return pairs;
    }
    rig.reset();
    const baseline=new Set(inspect().map(p=>p.key));
    return ()=>inspect().filter(p=>!baseline.has(p.key));
}

// Preserve the raw intersection list. Only a narrow zone behind a deeply
// flexed knee is eligible for visual review. Distances are rig-specific.
export function kneeFoldSide(rig,{a,b,points}) {
    for(const side of ['L','R']){
        const segments=['DEF-thigh'+side+'001','DEF-shin'+side];
        if(!segments.includes(a.bone) || !segments.includes(b.bone)) continue;
        const knee=rig.position('DEF-shin'+side);
        const thigh=rig.position('DEF-thigh'+side).sub(knee).normalize();
        const calf=rig.position('DEF-foot'+side).sub(knee).normalize();
        const bend=180-thigh.angleTo(calf)*180/Math.PI;
        if(bend<100 || bend>140) continue;
        const inward=thigh.clone().add(calf).normalize();
        const across=thigh.clone().sub(calf).normalize();
        if(points.length && points.every(point=>{
            const d=point.clone().sub(knee);
            if(d.length()>.16 || d.dot(inward)<.008 || Math.abs(d.dot(across))>.035) return false;
            if(a.bone===b.bone && d.length()>.065) return false;
            // Keep the entire contact away from both shafts.
            return [thigh,calf].every(axis=>d.clone().projectOnPlane(axis).length()>=.03);
        })) return side;
    }
    return null;
}

// Restrict review to the anterior crease between pelvis and proximal thigh.
// Both the original triangles and the full posed intersection must qualify.
export function hipFoldSide(rig,{a,b,points}) {
    for(const side of ['L','R']){
        const segments=['DEF-pelvis'+side,'DEF-thigh'+side];
        if(![a,b].every(t=>segments.includes(t.bone))) continue;
        const sign=side==='L'?1:-1;
        if(![a,b].every(t=>{
            const mesh=rig.torso.find(m=>m.name===t.mesh);
            if(!mesh) return false;
            const {index,attributes:{position:p}}=mesh.geometry;
            return [0,1,2].every(j=>{
                const i=index.getX(3*t.triangle+j);
                return sign*p.getX(i)>=-.001 && p.getZ(i)>.025 && p.getY(i)>.69 && p.getY(i)<.985;
            });
        })) continue;
        const hip=rig.position('DEF-thigh'+side), base=rig.position('DEF-spine');
        const leg=rig.position('DEF-shin'+side).sub(hip).normalize();
        const up=rig.position('DEF-spine003').sub(base).normalize();
        const angle=leg.angleTo(up)*180/Math.PI;
        if(angle<25 || angle>90) continue;
        const inward=leg.clone().add(up).normalize(), across=leg.clone().sub(up).normalize();
        if(points.length && points.every(point=>{
            const d=point.clone().sub(hip);
            return d.length()>=.08 && d.length()<=.15 && d.dot(inward)>=.04 &&
                Math.abs(d.dot(across))<=.055 && d.projectOnPlane(leg).length()>=.055 &&
                point.clone().sub(base).projectOnPlane(up).length()>=.055;
        })) return side;
    }
    return null;
}

export function prepareBodyReview(rig) {
    const inspect=prepareBodyCheck(rig);
    return ()=>{
        const violations=[], hipFolds={L:[],R:[]}, folds={L:[],R:[]};
        for(const pair of inspect()){
            const side=kneeFoldSide(rig,pair);
            if(side) folds[side].push(pair);
            else {
                const hip=hipFoldSide(rig,pair);
                (hip ? hipFolds[hip] : violations).push(pair);
            }
        }
        return {violations,folds,hipFolds};
    };
}
