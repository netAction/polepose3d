import assert from 'node:assert/strict';
import test from 'node:test';
import {loadRig,pole} from '../tools/rig.mjs';
import {prepareBodyCheck} from '../tools/body-check.mjs';
import {triangleGaps} from '../tools/geometry.mjs';
import {fullPoses} from '../data/poses.js';
import {Vector3 as V, Triangle, Quaternion} from '../vendor/three/three.module.js';
const rig=await loadRig();
for(const [name,pose] of [['Butterfly',fullPoses.Butterfly],['Chopper',fullPoses.Chopper]]){
    test(name+' - relative Drehungen ab Neutralstellung',()=>{
        rig.reset();
        const rotation=k=>rig.bones[k].getWorldQuaternion(new Quaternion());
        const rest=Object.fromEntries(Object.keys(rig.bones).map(k=>[k,rotation(k)]));
        rig.apply(pose);
        const delta=k=>rotation(k).multiply(rest[k].clone().invert());
        function limit(child,parent,maxTwist,maxAngle=180){
            const q=delta('DEF-'+parent).invert().multiply(delta('DEF-'+child));
            const axis=new V(0,1,0).applyQuaternion(rest['DEF-'+child]);
            const twist=360/Math.PI*Math.atan2(Math.abs(axis.dot(new V(q.x,q.y,q.z))),Math.abs(q.w));
            const angle=q.angleTo(new Quaternion())*180/Math.PI;
            assert.ok(twist<=maxTwist && angle<=maxAngle,child+' / '+parent+' '+twist+'° axial, '+angle+'° gesamt');
        }
        limit('spine','spine003',30,50);
        for(const s of ['L','R']){
            limit('shoulder'+s,'spine003',35,50);
            limit('hand'+s,'forearm'+s+'001',40,80);
            for(const segment of ['upper_arm','forearm','thigh','shin']){
                limit(segment+s+'001',segment+s,45,50);
            }
        }
    });
}
const joint=k=>rig.position('DEF-'+k);
// Signed distance to the nearest torso triangle in the elbow region.
// A local approximation, not a penetration test for the entire arm.
function elbowGaps(){
    const trunk=[], elbows={L:[],R:[]};
    for(const mesh of rig.torso){
        const ps=rig.vertices(mesh), {index,attributes:{skinIndex,skinWeight}}=mesh.geometry;
        for(let i=0;i<index.count;i+=3){
            const id=index.getX(i);
            let k=0;
            for(let j=1;j<4;j++)if(skinWeight.getComponent(id,j)>skinWeight.getComponent(id,k))k=j;
            const name=mesh.skeleton.bones[skinIndex.getComponent(id,k)].name;
            if(/spine|breast|pelvis/.test(name))trunk.push(new Triangle(ps[id],ps[index.getX(i+1)],ps[index.getX(i+2)]));
            for(const s of ['L','R'])if(name.includes('arm'+s)&&ps[id].distanceTo(joint('forearm'+s))<.055)elbows[s].push(ps[id]);
        }
    }
    return Object.values(elbows).map(points=>Math.min(...points.map(p=>{
        let min=Infinity, sign=1;
        const q=new V();
        for(const tri of trunk){
            const d=p.distanceTo(tri.closestPointToPoint(p,q));
            if(d>=min)continue;
            min=d;
            sign=Math.sign(tri.getNormal(new V()).dot(p.clone().sub(q)));
        }
        return min*sign*1000;
    })));
}
test('Chopper - beide Ellenbogen gestreckt und am Rumpf',()=>{
    rig.apply(fullPoses.Chopper);
    straight('L'); straight('R');
    for(const gap of elbowGaps())assert.ok(gap>=-3 && gap<=2);
});
function straight(side){
    const elbow=joint('forearm'+side);
    const bend=elbow.clone().sub(joint('upper_arm'+side)).angleTo(joint('hand'+side).sub(elbow));
    assert.ok(bend<5*Math.PI/180,side+' '+(bend*180/Math.PI).toFixed(1)+'°');
}
test('Gerichtete Gelenkbeziehungen am exportierten Rig',()=>{
    rig.reset();
    const checkBody=prepareBodyCheck(rig); // captures neutral mesh and resets the rig
    rig.apply(fullPoses['Chair Spin']);
    assert.ok(joint('thumb02R').y-joint('f_pinky01R').y>.05);
    rig.apply(fullPoses['Front Hook Spin']);
    const right=joint('thighR').sub(joint('thighL')).normalize();
    assert.ok(joint('shinR').sub(joint('thighR')).dot(right)>.2);
    assert.ok(joint('forearmR').z-joint('upper_armR').z>.2);
    assert.ok(Math.abs(joint('shinR').y-joint('shinL').y)<.015);
    for(const s of ['L','R'])assert.ok(Math.abs(joint('shin'+s).y-joint('foot'+s).y)<.015);
    straight('L');
    rig.apply(fullPoses['Fireman Spin']);
    const upper=joint('forearmL').sub(joint('upper_armL'));
    const lower=joint('handL').sub(joint('forearmL'));
    assert.ok(upper.angleTo(lower)>Math.PI/2 && lower.y>.2);
    rig.apply(fullPoses.Butterfly);
    straight('L');
    for(const s of ['L','R'])assert.ok(joint('shin'+s).y-joint('thigh'+s).y>.04);
    const hand=joint('handL'), knee=joint('shinL'), ankle=joint('footL');
    assert.ok(hand.y<joint('thighL').y && knee.y>hand.y && ankle.y<knee.y);
    assert.ok(joint('spine').y-joint('spine006').y>.40);
    const fingers=[],thigh=[];
    for(const body of rig.torso){
        const {skinIndex,skinWeight}=body.geometry.attributes;
        rig.vertices(body).forEach((v,i)=>{
            if(Math.hypot(v.x,v.z)>.10)return;
            let k=0;
            for(let j=1;j<4;j++)if(skinWeight.getComponent(i,j)>skinWeight.getComponent(i,k))k=j;
            const bone=body.skeleton.bones[skinIndex.getComponent(i,k)].name;
            if(/thighL/.test(bone))thigh.push(v.y);
            if(/f_.*L|handL|thumb.*L|palm.*L/.test(bone))fingers.push(v.y);
        });
    }
    assert.ok(fingers.length && thigh.length && Math.max(...fingers)+.005<Math.min(...thigh));
    const legGap=(re,minY)=>Math.min(...rig.torso.map(body=>{
        const points=rig.vertices(body), {index,attributes:{skinIndex,skinWeight}}=body.geometry;
        let gap=Infinity;
        triangleGaps(body,points,pole).forEach((distance,i)=>{
            const id=index.getX(3*i);
            let k=0;
            for(let j=1;j<4;j++)if(skinWeight.getComponent(id,j)>skinWeight.getComponent(id,k))k=j;
            if(points[id].y>minY && re.test(body.skeleton.bones[skinIndex.getComponent(id,k)].name))
                gap=Math.min(gap,distance*1000);
        });
        return gap;
    }));
    assert.ok(legGap(/^DEF-thighL/,0)>=-4);
    const calf=legGap(/^DEF-shinL/,hand.y+.04);
    assert.ok(calf>=-4 && calf<=1.5);
    const hits=checkBody().filter(({a,b})=>{
        const parts=[a.bone,b.bone];
        return parts.some(n=>/armL|handL|palm.*L|thumb.*L|f_.*L/.test(n)) &&
            parts.some(n=>/thighL|shinL/.test(n));
    });
    assert.equal(hits.length,0,'Linker Arm oder Finger schneiden ins Bein');
});
