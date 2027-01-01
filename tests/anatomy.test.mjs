import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from '../vendor/three/three.module.js';
import {loadRig} from '../tools/rig.mjs';
import {intersectionCheck,hinge,kneeRotationLimit,shoulderLiftMin,prepareJoints,prepareSkin,skinRadiusMm,reviewer} from '../tools/anatomy.mjs';
import {fullPoses} from '../data/poses.js';

test('Körperprüfung erkennt neue Überschneidungen unabhängig vom Gelenkwinkel',async()=>{
    const rig=await loadRig(), check=intersectionCheck(rig);
    assert.deepEqual(check(),[]);
    const hand=rig.bones['DEF-handL'],original=hand.position.clone();
    const target=rig.position('DEF-spine006');
    hand.position.copy(hand.parent.worldToLocal(target));
    hand.updateWorldMatrix(true,true);
    assert.ok(check().some(({key,value})=>/hand|forearm|thumb|palm/.test(key)&&value>0));
    hand.position.copy(original);
    hand.updateWorldMatrix(true,true);
    assert.deepEqual(check(),[]);
});

test('Beugeebene trennt Überstreckung, Beugung und seitliches Ausweichen',()=>{
    const up=new Vector3(0,1,0),x=new Vector3(1,0,0);
    for(const angle of [-25,25,130]){
        const [bend,lateral]=hinge(up,up.clone().applyAxisAngle(x,angle*Math.PI/180),x);
        assert.ok(Math.abs(bend-angle)<1e-6 && lateral===0);
    }
    assert.equal(hinge(up,x,x)[1],90);
    assert.ok(kneeRotationLimit(0)<kneeRotationLimit(80));
    assert.ok(shoulderLiftMin(90)>0);
});

test('Crucifix in beiden Richtungen – bewegte Schlüsselbeine und intakte Haut',async()=>{
    const check=await reviewer();
    for(const name of ['Crucifix','Inverted Crucifix']){
        for(const mode of ['bare','classic','overknee']){
            const {values,joints,skin}=check.inspect(fullPoses[name],mode);
            assert.deepEqual(joints,[]);
            assert.deepEqual(skin,[]);
            for(const side of ['L','R'])assert.ok(values[side+'.clavicle.lift']>10);
        }
    }
});

test('Verdrehungen und defekte Haut unabhängig vom Zielpunkt ablehnen',async()=>{
    const rig=await loadRig(), joints=prepareJoints(rig), skin=prepareSkin(rig);
    const pose=fullPoses['Inverted Crucifix'];
    rig.apply(pose,'sport');
    for(const [name,region] of [['footL','L.ankle'],['forearmL','L.forearm'],['thighR','R.hip'],
        ['shinR','R.knee'],['upper_armL','L.shoulder'],['handR','R.wrist'],['spine006','neck']]){
        const bone=rig.bones['DEF-'+name],saved=bone.quaternion.clone();
        bone.rotateY(2.7);
        rig.character.updateMatrixWorld(true);
        assert.ok(joints(pose.frame).failures.some(f=>f.key.startsWith(region)),name);
        bone.quaternion.copy(saved);
        rig.character.updateMatrixWorld(true);
    }
    const arm=rig.bones['DEF-upper_armL'];
    arm.scale.setScalar(.05);
    rig.character.updateMatrixWorld(true);
    assert.ok(skin().some(f=>f.key.startsWith('upper_armL.')));
});

test('Chair Spin and Front Hook Spin keep both joint chains and skin intact',async()=>{
    const check=await reviewer();
    for(const name of ['Chair Spin','Front Hook Spin']){
        for(const mode of ['bare','classic','overknee']){
            const {joints,skin}=check.inspect(fullPoses[name],mode);
            assert.deepEqual({joints,skin},{joints:[],skin:[]},name+' / '+mode);
        }
    }
});

test('Contour check catches a collapsed knee even with unchanged bones',async()=>{
    const rig=await loadRig(),skin=prepareSkin(rig),joints=prepareJoints(rig);
    const pose=fullPoses['Chair Spin'];
    rig.apply(pose,'sport');
    const knee=rig.position('DEF-shinR'),vertices=rig.vertices.bind(rig);
    rig.vertices=mesh=>vertices(mesh).map(p=>p.distanceTo(knee)<.11?p.lerp(knee,.48):p);
    assert.deepEqual(joints(pose.frame).failures,[]);
    assert.ok(skin().some(f=>f.key==='kneeR.widthMm'));
});

test('Spins – continuous thigh and calf profiles on the free legs',async()=>{
    const rig=await loadRig();
    for(const name of ['Chair Spin','Front Hook Spin']){
        rig.apply(fullPoses[name],'sport');
        const radius=skinRadiusMm(rig.torso.map(mesh=>({
            points:rig.vertices(mesh),index:mesh.geometry.index.array
        })));
        // The hooked leg has a separate contact constraint at the calf.
        for(const side of name==='Chair Spin'?['L','R']:['R']){
            const [hip,knee,ankle]=['thigh','shin','foot'].map(k=>rig.position('DEF-'+k+side));
            const thigh=knee.clone().sub(hip).normalize(),shin=ankle.clone().sub(knee).normalize();
            const axis=thigh.clone().cross(shin).normalize();
            for(const dir of [thigh.negate(),shin])for(const sign of [-1,1]){
                const normal=axis.clone().cross(dir).multiplyScalar(sign);
                const radii=Array.from({length:10},(_,i)=>radius(knee.clone().addScaledVector(dir,.065+i*.02),normal));
                for(let i=1;i<radii.length-1;i++){
                    const deviation=radii[i]-(radii[i-1]+radii[i+1])/2;
                    assert.ok(Math.abs(deviation)<2.5,name+' '+side+' '+(dir===shin?'calf':'thigh')+' at '+(65+i*20)+' mm');
                }
            }
        }
    }
});
