// Reproducible historical R1 review of the seven gallery extensions.
// Do NOT use these results as approval of the corrected R2 descriptions.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { Vector3 as V } from '../vendor/three/three.module.js';
import { loadRig, pole } from './rig.mjs';
import { fullPoses as gallery } from './poses.js';
// R1 measures the original right-high grip, unlike the current gallery.
const fullPoses = { ...gallery, 'Chair Spin': { frame: 15 }, 'Front Hook Spin': { frame: 16 },
    'Fireman Spin': {frame:17,heelCalfSpread:[.4,-.62]}, 'Crucifix': {frame:18}, 'Inverted Crucifix': {frame:19} };
import { preparePoleCheck } from './pole-contacts.mjs';
import { prepareBodyCheck } from './body-check.mjs';
import { axialTwistRad, triangleGaps } from './geometry.mjs';
import { createHeels } from '../assets/models/heels.js';
const rig = await loadRig(), heels=createHeels(rig), checkBody=prepareBodyCheck(rig);
const json=p=>JSON.parse(readFileSync(new URL(p,import.meta.url)));
const hash=(p,binary=false)=>{const a=readFileSync(new URL(p,import.meta.url));return createHash('sha256').update(binary?a:a.toString().replaceAll('\r\n','\n')).digest('hex')};
const hand=json('./work/ayesha/r1/rigify-a/targets.json').poleContacts, ref=json('./rig-reference.json');
const point=k=>rig.position('DEF-'+k),dir=(a,b)=>point(b).sub(point(a)),deg=(a,b)=>a.angleTo(b)*180/Math.PI;
const bend=(a,b,c)=>deg(dir(a,b),dir(b,c)),mm=x=>x*1000;
const rest=Object.fromEntries(Object.entries(rig.bones).map(([k,b])=>[k,b.quaternion.clone()]));
const axes=Object.fromEntries(Object.entries(rig.bones).map(([k,b])=>[k,b.children.find(c=>c.isBone)?.position.clone().normalize()]));
// Select anatomical patches in unposed rest coordinates, not by using posed penetrations.
function patch(id,suffix,region,side,role,predicate){
    const mesh=rig.torso.find(m=>m.name.endsWith(suffix)), {index,attributes:{position}}=mesh.geometry;
    const triangles=[];
    for(let i=0;i<index.count;i+=3){
        const p=[0,1,2].map(j=>new V().fromBufferAttribute(position,index.getX(i+j))).reduce((a,b)=>a.add(b)).multiplyScalar(1000/3);
        if(side*p.x>0&&predicate(Math.abs(p.x),p.y,p.z))triangles.push(i/3);
    }
    return {id,mesh:mesh.name,region,role,triangles};
}
const hook=[
    patch('L-kneeBack','_3','kneeBack',1,'clamp',(x,y,z)=>x>40&&x<185&&y>500&&y<650&&z<0),
    patch('L-calf','_1','calf',1,'load',(x,y,z)=>x>85&&x<180&&y>285&&y<405&&z<-50)
];
const clamp=[1,-1].flatMap(s=>[
    patch((s===1?'L':'R')+'-medial-thigh','_3','thighMedial',s,'clamp',(x,y,z)=>x<85&&y>450&&y<545&&z>-65&&z<45),
    patch((s===1?'L':'R')+'-medial-calf','_1','calf',s,'clamp',(x,y,z)=>x<85&&y>405&&y<460&&z>-55&&z<35)
]);
const ankles=[1,-1].map(s=>patch((s===1?'L':'R')+'-ankle','_1','ankle',s,'clamp',(x,y,z)=>x>85&&x<112&&y>25&&y<115&&z>-45&&z<25));
const rules={
    'Chair Spin': {id:'chair-spin',patches:hand,targets:[['kneeL',80,105],['kneeR',80,105],['handR.y-handL.y',500,950],['forearmL.y-thighL.y',80,290],['shinL.y-thighL.y',-45,45],['shinR.y-thighR.y',-45,45]]},
    'Front Hook Spin': {id:'front-hook-spin',patches:[...hand,...hook],targets:[['kneeL',90,125],['kneeR',60,120],['handR.y-handL.y',350,850],['forearmL.y-thighL.y',50,290],['shinL.y-thighL.y',30,150]]},
    'Fireman Spin': {id:'fireman-spin',patches:[...hand,...ankles],targets:[['kneeL',35,75],['kneeR',35,75],['handR.y-handL.y',100,270],['footL.x',25,80],['footR.x',-80,-25],['footL.y-footR.y',-40,40]]},
    'Crucifix': {id:'crucifix',patches:clamp,targets:[['elbowL',0,3],['elbowR',0,3],['kneeL',0,12],['kneeR',0,12],['spine006.y-thighL.y',450,750]]},
    'Inverted Crucifix': {id:'inverted-crucifix',patches:clamp,targets:[['elbowL',0,3],['elbowR',0,3],['kneeL',0,12],['kneeR',0,12],['thighL.y-spine006.y',450,750]]},
    'Butterfly': {id:'butterfly',patches:[...hand,...hook],targets:[['kneeL',90,125],['kneeR',0,3],['elbowL',0,7],['elbowR',20,60],['handR.y-handL.y',450,700],['thighL.y-spine006.y',400,750]]}
};
function measure(k){
    if(k==='straddle')return deg(dir('thighL','footL'),dir('thighR','footR'));
    if(k.startsWith('knee')||k.startsWith('elbow')){
        const names=k.startsWith('knee')?['thigh','shin','foot']:['upper_arm','forearm','hand'];
        return bend(...names.map(n=>n+k.at(-1)));
    }
    return k.split('-').map(t=>{const [key,axis]=t.split('.');return mm(point(key)[axis]);}).reduce((x,y)=>x-y);
}
function samples(patch){
    const mesh=rig.torso.find(m=>m.name===patch.mesh),v=rig.vertices(mesh),ix=mesh.geometry.index,hits=[];
    for(const t of patch.triangles){
        const [a,b,c]=[0,1,2].map(j=>v[ix.getX(t*3+j)]);
        for(let i=0;i<=12;i++)for(let j=0;j<=12-i;j++){
            const p=a.clone().multiplyScalar(i/12).addScaledVector(b,j/12).addScaledVector(c,1-(i+j)/12);
            const d=mm(Math.hypot(p.x,p.z)-pole.radius);
            if(d<=2&&p.y>=pole.bottom&&p.y<=pole.top&&hits.every(q=>q.point.distanceTo(p)>=.002))hits.push({point:p,d});
        }
    }
    return {count:hits.length,points:hits.filter((_,i)=>i % Math.max(1,Math.floor(hits.length/12))===0).map(({point,d})=>({xyz:point.toArray(),gapMm:d}))};
}
function gaps(mesh){return mm(Math.min(...triangleGaps(mesh,rig.vertices(mesh),pole)))}
function checksFor(pose,rule,style){
    heels.release();rig.apply(pose,'wine');heels.update(pose,style!=='bare','#19151b',style);
    const patches=rule.patches.filter(p=>style==='bare'||rule.id!=='fireman-spin'||p.region!=='ankle');
    const result=preparePoleCheck(rig,patches)();
    const coverage=Object.fromEntries(patches.map(p=>[p.id,samples(p)]));
    const accessories=heels.pair.flatMap(x=>x.group.visible?x.parts.filter(p=>p.visible):[]);
    if(style==='overknee')accessories.push(heels.boots.mesh,...heels.boots.toes);
    const floor=mm(Math.min(...[...rig.meshes,rig.suit,...accessories].flatMap(m=>rig.vertices(m).map(p=>p.y-pole.bottom))));
    const accessoryGaps=accessories.map((mesh,i)=>({name:mesh.name||mesh.parent?.name||'part '+i,minGapMm:gaps(mesh)}));
    const conditions=rule.targets.map(([key,lo,hi])=>({key,interval:[lo,hi],actual:measure(key),status:measure(key)>=lo&&measure(key)<=hi?'pass':'fail'}));
    const lengthErrorMm=Math.max(...Object.values(ref.chains).flatMap(({joints,lengths})=>joints.slice(1).map((k,i)=>mm(Math.abs(rig.position(k).distanceTo(rig.position(joints[i]))-lengths[i])))));
    let ankleShoeGapsMm;
    if(rule.id==='fireman-spin'&&style==='classic') ankleShoeGapsMm=heels.pair.map(o=>gaps(o.parts[1]));
    if(rule.id==='fireman-spin'&&style==='overknee'){
        const m=heels.boots.mesh,v=rig.vertices(m),index=m.geometry.index,g=triangleGaps(m,v,pole);
        ankleShoeGapsMm=[1,-1].map(s=>mm(Math.min(...g.filter((_,t)=>s*v[index.getX(t*3)].x>0))));
    }
    return {...result,coverage,conditions,floorMm:floor,lengthErrorMm,accessoryGaps,ankleShoeGapsMm};
}
for(const [name,rule] of Object.entries(rules)){
    const pose=fullPoses[name];heels.release();rig.apply(pose,'wine');
    const selfIntersections=checkBody(),bodyPairs={};
    for(const {a,b} of selfIntersections){const k=[a.bone,b.bone].sort().join('/');bodyPairs[k]=(bodyPairs[k]??0)+1;}
    const rotations=Object.fromEntries(Object.entries(rig.bones).map(([k,b])=>[k,{localQuaternion:b.quaternion.toArray(),worldPosition:rig.position(k).toArray(),twistRad:axes[k]?.lengthSq()?(()=>{try{return axialTwistRad(rest[k],b.quaternion,axes[k])}catch{return null}})():null}]));
    const variants=Object.fromEntries(['bare','classic','overknee'].map(style=>[style,checksFor(pose,rule,style)]));
    const checks={name,pose,variants,selfIntersections:{count:selfIntersections.length,byDominantBonePair:bodyPairs,triangles:selfIntersections,method:'Spatial hash + triangle edge intersections; welded adjacent vertices and identical neutral crossings excluded; coplanar overlap and fully enclosed components not proven.'}};
    const concise=Object.fromEntries(Object.entries(variants).map(([style,c])=>[style,{
        depth:c.depthCheckPassed,violations:c.violations.length,contacts:c.contacts.map(p=>[p.id,Math.round(p.minGapMm*10)/10,p.status,c.coverage[p.id].count]),conditions:c.conditions.filter(x=>x.status==='fail'),floor:c.floorMm,accessoryGaps:c.accessoryGaps.filter(x=>x.minGapMm<0)
    }]));
    console.log(name,JSON.stringify(concise),'body',JSON.stringify(bodyPairs));
    for (const c of Object.values(variants)) {
        if(!c.depthCheckPassed || c.conditions.some(q=>q.status==='fail') || c.floorMm<0 || c.lengthErrorMm>.01 || Object.values(c.coverage).some(q=>q.count<3) || c.accessoryGaps.some(q=>q.minGapMm < (q.name==='Sticky Overknees'?-8:0))) process.exitCode=1;
    }
    if(process.argv.includes('--write')){
        const dest=new URL('./work/'+rule.id+'/r1/rigify-a/',import.meta.url);mkdirSync(dest,{recursive:true});
        const dump=(f,data)=>writeFileSync(new URL(f,dest),JSON.stringify(data,null,2)+'\n');
        const target={world:'XYZ, Y up. Angles in degrees, lengths in mm unless labelled.',origin:'data/pose-descriptions.md',targets:rule.targets.map(([key,lo,hi])=>({id:key,priority:'P1',key,interval:[lo,hi],unit:key.includes('.')?'mm':'deg'})),poleContacts:rule.patches};
        const detail=hash('../assets/models/RealisticFemale.glb',true);
        dump('targets.json',target);
        dump('ik.json',{frame:pose.frame,source:'assets/models/blender/build-gallery.py, two-segment IK and calibrated grip frame 5, Rigify A FK controls',worldUnits:'m',rotationUnits:'rad',rotations});
        dump('candidate.json',{pose,modelSha256:detail});
        dump('checks.json',{...checks,modelSha256:detail,visual:'Candidate views were reviewed from the front, back, profiles and oblique angles. Some later adjustments were checked numerically; the final six-view recheck and saved image evidence are incomplete. Adjacent joint folds remain; no physical grip simulation; no claim of full anatomical certification.'});
        dump('manifest.json',{format:1,id:rule.id,revision:'r1',run:'rigify-a',status:'solved',solver:'build-gallery.py / rig_controls.py',modelSha256:detail,rigReferenceSha256:hash('./rig-reference.json'),descriptionRevision:'r1',supersededBy:'r2',descriptionsSha256:hash('./work/history/gallery-seven-r1.md'),poleContactsSha256:hash('./pole-contacts.mjs'),unit:'m',limitations:'Numerical pole and target checks passed. Adjacent skin-fold intersections remain; final complete visual acceptance and image evidence are pending. Fireman overknee ankle gaps exceed 2 mm. No full anatomical or physical approval.'});
    }
}

