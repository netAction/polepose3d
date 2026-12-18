import assert from 'node:assert/strict';
import test from 'node:test';
import {loadRig,pole} from './rig.mjs';
import {prepareBodyCheck} from './body-check.mjs';
import {triangleGaps} from './geometry.mjs';
import {fullPoses,fullPosesR2,fullPosesR3,fullPosesR4} from './poses.js';
import {contactBands,landmarks,fit} from './work/chopper/r4/geometry.js';
import refs from './work/chopper/r4/photos.json' with {type:'json'};
import {Quaternion,Vector3 as V} from '../vendor/three/three.module.js';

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
rig.apply(fullPosesR4.Chopper,'sport');
const p=landmarks(rig),deg=180/Math.PI;
test('Alle Galerien verwenden dieselbe Chopper-Pose',()=>{
    for(const poses of [fullPosesR2,fullPosesR3,fullPosesR4])
        assert.equal(poses.Chopper,fullPoses.Chopper);
});
test('Chopper R4 - rechte Hand und untere Wirbelsäule',()=>{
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
test('Chopper R4 - Profil relativ zur Stange, beide Knie und Füße separat',()=>{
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
test('Chopper R4 - zwei getrennte Griffe und Kontakt auf beiden Seiten der Pole',()=>{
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
test('Chopper R4 - reproduzierbarer Abgleich mit den zwei Messreihen',()=>{
    for(const ref of refs){
        const result=fit(ref,p);
        assert.ok(result.rms<(ref.view==='side'?30:80));
        assert.ok(result.errors.high<24 && result.errors.low<24);
    }
});
