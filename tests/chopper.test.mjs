import assert from 'node:assert/strict';
import test from 'node:test';
import {loadRig,pole} from '../tools/rig.mjs';
import {prepareBodyCheck} from '../tools/body-check.mjs';
import {triangleGaps} from '../tools/geometry.mjs';
import {fullPoses} from '../data/poses.js';
import {Quaternion,Vector3 as V} from '../vendor/three/three.module.js';

// Camera-independent profile. Use the horizontal normal to the hip line,
// oriented toward the pelvis, with the pole as the origin.
function basis(rig){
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
function landmarks(rig){
    const {axis,lateral,hip,shoulder,p}=basis(rig);
    const head=rig.bones['DEF-spine006'].localToWorld(new V(0,.085,0));
    const out={hip,shoulder,head};
    for(const s of ['L','R']){
        out['hip'+s]=p('thigh'+s);
        out['knee'+s]=p('shin'+s);
        out['ankle'+s]=p('foot'+s);
        out['tip'+s]=rig.bones['DEF-toe'+s].localToWorld(new V(0,.055,0));
        const grip=p('f_middle02'+s);
        out[s==='L'?'high':'low']=new V(0,grip.y,0);
    }
    return Object.fromEntries(Object.entries(out).map(([k,v])=>[k,new V(v.dot(axis),v.y,v.dot(lateral))]));
}

// Intersect the actual forearm and flank triangles with horizontal planes.
function contactBands(rig,radius){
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

const rig=await loadRig(), check=prepareBodyCheck(rig);
function anterior(k){
    const bone=rig.bones['DEF-'+k];
    const v=new V(0,0,1).applyQuaternion(bone.getWorldQuaternion(new Quaternion()).invert());
    return ()=>v.clone().applyQuaternion(bone.getWorldQuaternion(new Quaternion()));
}
const face=anterior('spine006'), belly=anterior('spine002'), pelvis=anterior('spine');
const rotation=k=>rig.bones['DEF-'+k].getWorldQuaternion(new Quaternion());
const lumbar=['spine','spine001','spine002','spine003'];
const inverseRest=lumbar.map(k=>rotation(k).invert());
rig.apply(fullPoses.Chopper,'sport');
const p=landmarks(rig),deg=180/Math.PI;
test('Chopper - rechte Hand und untere Wirbelsäule',()=>{
    const joint=k=>rig.position('DEF-'+k);
    const wrist=joint('handR');
    const forearm=wrist.clone().sub(joint('forearmR'));
    const palm=joint('f_middle01R').sub(wrist);
    assert.ok(forearm.angleTo(palm)*deg<50);
    const turns=lumbar.map((k,i)=>rotation(k).multiply(inverseRest[i]));
    assert.ok(turns[0].angleTo(turns[1])*deg<7);
    assert.ok(turns[1].angleTo(turns[2])*deg<16);
    assert.ok(turns[0].angleTo(turns[3])*deg<30);
});
test('Chopper - Profil relativ zur Stange, beide Knie und Füße separat',()=>{
    const slope=deg*Math.atan2(p.hip.y-p.shoulder.y,p.hip.x-p.shoulder.x);
    assert.ok(slope>38 && slope<56);
    assert.ok(Math.acos(pelvis().y)*deg>slope);
    assert.ok(face().y>.8 && belly().y>.5);
    const head=rig.position('DEF-spine006');
    head.y=0;
    assert.ok(face().dot(head)>0);
    assert.ok(p.hip.x>pole.radius && p.head.x<-pole.radius);
    for(const s of ['L','R']){
        assert.ok(p['knee'+s].x<-pole.radius);
        const ankle=p['ankle'+s],tip=p['tip'+s];
        assert.ok(ankle.y>p.head.y+.25 && ankle.x<p.head.x+.13);
        assert.ok(tip.x<p.head.x+.04 && Math.abs(tip.x-p.head.x)<.14);
    }
    const leg=s=>p['knee'+s].clone().sub(p['hip'+s]);
    const spread=leg('L').angleTo(leg('R'))*deg;
    assert.ok(spread>95 && spread<130);
});
test('Chopper - zwei getrennte Griffe und Kontakt auf beiden Seiten der Pole',()=>{
    assert.ok(p.high.y-p.low.y>.095);
    const gaps={L:1,R:1};
    for(const m of rig.torso){
        const {index,attributes:{skinIndex,skinWeight}}=m.geometry;
        triangleGaps(m,rig.vertices(m),pole).forEach((gap,i)=>{
            const id=index.getX(3*i);
            let k=0;
            for(let j=1;j<4;j++)if(skinWeight.getComponent(id,j)>skinWeight.getComponent(id,k))k=j;
            const name=m.skeleton.bones[skinIndex.getComponent(id,k)].name;
            if(/^DEF-(f_|thumb)/.test(name))gaps[name.at(-1)]=Math.min(gaps[name.at(-1)],gap);
            if(/^DEF-(thigh|shin)/.test(name))assert.ok(gap>0);
        });
    }
    for(const gap of Object.values(gaps))assert.ok(gap>=-.005 && gap<=.001);
    const opposed=contactBands(rig,pole.radius).filter(({arm:a,waist:w})=>
        Math.max(a.gap,w.gap)<=2 && Math.min(a.gap,w.gap)>=-5 &&
        a.x*w.x+a.z*w.z<-.6*Math.hypot(a.x,a.z)*Math.hypot(w.x,w.z));
    assert.ok(opposed.length>0);
    for(const {a,b} of check()){
        const bones=[a.bone,b.bone];
        const hands=bones.filter(n=>/arm|hand|palm|thumb|f_/.test(n));
        if(hands.length)assert.ok(!bones.some(n=>/thigh|shin/.test(n)),bones.join('/'));
        if(hands.length===2){
            const side=n=>n.match(/([LR])\d*$/)[1];
            assert.equal(side(a.bone),side(b.bone));
        }
    }
});
