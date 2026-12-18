import {Vector3 as V} from '../../../../vendor/three/three.module.js';

// Camera-independent profile. Use the horizontal normal to the hip line,
// oriented toward the pelvis, with the pole as the origin.
export function basis(rig){
    const p=k=>rig.position('DEF-'+k);
    const mid=k=>p(k+'L').lerp(p(k+'R'),.5);
    const hip=mid('thigh'), shoulder=mid('upper_arm');
    const lateral=p('thighR').sub(p('thighL'));
    lateral.y=0;
    lateral.normalize();
    const axis=new V(lateral.z,0,-lateral.x);
    if(axis.dot(hip.clone().sub(shoulder))<0)axis.negate();
    return {axis,lateral,hip,shoulder,p};
}
export function landmarks(rig){
    const {axis,lateral,hip,shoulder,p}=basis(rig);
    const head=rig.bones['DEF-spine006'].localToWorld(new V(0,.085,0));
    const out={hip,shoulder,head};
    for(const s of ['L','R']){
        out['hip'+s]=p('thigh'+s);
        out['shoulder'+s]=p('upper_arm'+s);
        out['elbow'+s]=p('forearm'+s);
        out['knee'+s]=p('shin'+s);
        out['ankle'+s]=p('foot'+s);
        out['tip'+s]=rig.bones['DEF-toe'+s].localToWorld(new V(0,.055,0));
        const grip=p('f_middle02'+s);
        out[s==='L'?'high':'low']=new V(0,grip.y,0);
    }
    return Object.fromEntries(Object.entries(out).map(([k,v])=>[k,new V(v.dot(axis),v.y,v.dot(lateral))]));
}

// Fit only the camera. One scale for both axes, registration on the pole,
// vertical translation and a limited range of yaw and elevation.
export function fit(photo,pts){
    const side=photo.view==='side', rad=Math.PI/180;
    const [[x,y],[x2,y2]]=photo.pole, slope=(x2-x)/(y2-y);
    const keys=Object.keys(photo.points);
    const names=keys.map(k=>side&&['knee','ankle','tip'].includes(k)?k+'R':k);
    let best;
    for(let yaw=side?-25:65;yaw<=(side?25:115);yaw++)for(let pitch=-18;pitch<=18;pitch++){
        const a=yaw*rad,b=pitch*rad;
        const raw=Object.fromEntries(Object.entries(pts).map(([k,v])=>[k,[
            Math.cos(a)*v.x+Math.sin(a)*v.z,
            -Math.cos(b)*v.y+Math.sin(b)*(Math.cos(a)*v.z-Math.sin(a)*v.x)
        ]]));
        const mean=arr=>arr.reduce((s,n)=>s+n,0)/arr.length;
        const cy=mean(keys.map(k=>photo.points[k][1])), ry=mean(names.map(k=>raw[k][1]));
        let num=0,den=0;
        keys.forEach((k,i)=>{
            const [px,py]=photo.points[k], [u,v]=raw[names[i]];
            num+=u*(px-x-slope*(py-y))+(v-ry)*(py-cy);
            den+=u*u+(v-ry)**2;
        });
        const scale=num/den,projected={};
        for(const [k,[u,v]] of Object.entries(raw)){
            const py=cy+scale*(v-ry);
            projected[k]=[Math.round(x+slope*(py-y)+scale*u),Math.round(py)];
        }
        const errors=keys.map((k,i)=>Math.hypot(...photo.points[k].map((n,j)=>n-projected[names[i]][j])));
        const rms=Math.sqrt(mean(errors.map(e=>e*e)));
        if(!best||rms<best.rms)best={scale,offset:cy-scale*ry,yaw,pitch,rms,projected,errors:Object.fromEntries(keys.map((k,i)=>[k,Math.round(errors[i])]))};
    }
    return best;
}

// Intersect the actual forearm and flank triangles with horizontal planes.
export function contactBands(rig,radius){
    const rows=new Map();
    for(const mesh of rig.torso){
        const {index,attributes:{position:p,skinIndex,skinWeight}}=mesh.geometry, ps=rig.vertices(mesh);
        for(let i=0;i<index.count;i+=3){
            const ids=[0,1,2].map(j=>index.getX(i+j)), id=ids[0];
            let k=0;
            for(let j=1;j<4;j++)if(skinWeight.getComponent(id,j)>skinWeight.getComponent(id,k))k=j;
            const name=mesh.skeleton.bones[skinIndex.getComponent(id,k)].name;
            const region=/^DEF-forearmR/.test(name)?'arm':
                /^DEF-(spine|pelvisR)/.test(name)&&ids.every(n=>p.getX(n)<-.08&&p.getY(n)>.98&&p.getY(n)<1.09)?'waist':null;
            if(!region)continue;
            const tri=ids.map(n=>ps[n]), heights=tri.map(v=>v.y*1000);
            for(let mm=Math.ceil(Math.min(...heights));mm<Math.max(...heights);mm++){
                const y=mm/1000, ends=[];
                tri.forEach((v,j)=>{
                    const w=tri[(j+1)%3];
                    if((v.y>y)!==(w.y>y))ends.push(v.clone().lerp(w,(y-v.y)/(w.y-v.y)));
                });
                if(ends.length!==2)continue;
                const [a,b]=ends, d=b.sub(a);
                a.addScaledVector(d,Math.max(0,Math.min(1,-a.dot(d)/(d.lengthSq()||1))));
                const gap=1000*(Math.hypot(a.x,a.z)-radius);
                const row=rows.get(mm)??{mm};
                if(!row[region]||row[region].gap>gap)row[region]={gap,x:a.x,z:a.z};
                rows.set(mm,row);
            }
        }
    }
    return [...rows.values()].filter(r=>r.arm&&r.waist).sort((a,b)=>a.mm-b.mm);
}
