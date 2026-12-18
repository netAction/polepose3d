import assert from 'node:assert/strict';
import test from 'node:test';
import {loadRig,pole} from './rig.mjs';
import {prepareBodyCheck} from './body-check.mjs';
import {triangleGaps} from './geometry.mjs';
import {fullPosesR3,fullPosesR4,poseForFootwear} from './poses.js';
import {createHeels} from '../assets/models/heels.js';
import {Vector3 as V, Triangle, Quaternion} from '../vendor/three/three.module.js';
const rig=await loadRig(), heels=createHeels(rig);
// Approximate mesh area inside the 2 mm contact band by triangle subdivision.
// Sum per component for regression only. This does not establish grip or pressure.
function surface(mesh,include=()=>true){
    const ps=rig.vertices(mesh), gaps=triangleGaps(mesh,ps,pole), index=mesh.geometry.index;
    let min=Infinity, area=0;
    for(let i=0;i<gaps.length;i++){
        const id=j=>index?index.getX(3*i+j):3*i+j;
        if(gaps[i]>.01 || !include(id(0),ps[id(0)])) continue;
        min=Math.min(min,gaps[i]*1000);
        if(gaps[i]>.002) continue;
        const a=ps[id(0)], b=ps[id(1)].clone().sub(a), c=ps[id(2)].clone().sub(a);
        const n=Math.max(6,Math.ceil(Math.max(b.length(),c.length())*1000));
        const unit=5e5*b.clone().cross(c).length()/(n*n);
        for(let j=0;j<n;j++)for(let k=0;k<n-j;k++)for(const f of j+k===n-1?[1/3]:[1/3,2/3]){
            const p=a.clone().addScaledVector(b,(j+f)/n).addScaledVector(c,(k+f)/n);
            if(Math.hypot(p.x,p.z)<=pole.radius+.002)area+=unit;
        }
    }
    return [Math.round(min*10)/10,Math.round(area)];
}
for(const name of ['Fireman Spin','Crucifix','Inverted Crucifix'])for(const style of ['bare','classic','overknee']){
    test(name+' / '+style+' – Kontaktband beider Füße',()=>{
    const pose=poseForFootwear(fullPosesR3[name],style);
    heels.release(); rig.apply(pose,'sport'); heels.update(pose,style!=='bare','#111',style);
    for(const [i,s] of ['L','R'].entries()){
        const ankle=rig.position('DEF-foot'+s);
        const skin=rig.torso.map(m=>surface(m,id=>{const p=m.geometry.attributes.position;return p.getY(id)<.1&&p.getX(id)*(i?-1:1)>0}));
        const shoe=style==='bare'?[]:heels.pair[i].parts.filter(m=>m.visible).map(m=>surface(m));
        if(style==='overknee') shoe.push(surface(heels.boots.toes[i]),surface(heels.boots.mesh,(_,p)=>p.distanceTo(ankle)<.115&&p.distanceTo(ankle)<p.distanceTo(rig.position('DEF-foot'+(i?'L':'R')))));
        if(name==='Inverted Crucifix'){
            if(style!=='bare'){
                const [gap,area]=shoe[0];
                assert.ok(gap>=0 && gap<=.8 && area>=60,'Fester Schuhkörper muss anliegen');
            }else if(s==='L'){
                // Dorsum in rest coordinates, excluding ankle, sole and medial edge.
                const areas=rig.torso.map(m=>surface(m,id=>{
                    const {position:p,normal:n}=m.geometry.attributes;
                    return p.getX(id)>0 && p.getY(id)>.025 && p.getY(id)<.08 &&
                        p.getZ(id)>.017 && p.getZ(id)<.115 && n.getY(id)>.5;
                })[1]);
                assert.ok(Math.max(...areas)>500,'Linker Fußrücken muss anliegen');
            }
        }
        const contact=style==='bare'?skin:shoe;
        const area=contact.reduce((sum,[,a])=>sum+a,0);
        const gap=Math.min(...contact.map(([g])=>g));
        assert.ok(area>=300 && gap>=-4.5 && gap<=1, s+' '+area+' mm², '+gap+' mm');
        if(style!=='bare')assert.ok(shoe[0][0]>=0,'Plattform durchdringt die Pole');
    }
    });
}
for(const style of ['bare','classic','overknee']){
    test('Butterfly R3 - linker Fuß unabhängig von Wade und Schaft / '+style,()=>{
        const pose=poseForFootwear(fullPosesR3.Butterfly,style);
        heels.release();
        rig.apply(pose,'sport');
        heels.update(pose,style!=='bare','#111',style);
        const patches=style==='bare'?rig.torso.map(m=>surface(m,id=>{
            const p=m.geometry.attributes.position;
            return p.getY(id)<.1 && p.getX(id)>0;
        })):[surface(heels.pair[0].parts[0])];
        const gap=Math.min(...patches.map(([g])=>g));
        assert.ok(gap>=0 && gap<=.8 && patches.some(([,area])=>area>=50));
    });
}
for(const [name,pose] of [['Butterfly R3',fullPosesR3.Butterfly],['Chopper R4',fullPosesR4.Chopper]]){
    test(name+' - relative Drehungen ab Neutralstellung',()=>{
        heels.release();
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
test('Chopper R4 - beide Ellenbogen gestreckt und am Rumpf',()=>{
    rig.apply(fullPosesR4.Chopper);
    straight('L'); straight('R');
    for(const gap of elbowGaps())assert.ok(gap>=-3 && gap<=2);
});
function straight(side){
    const elbow=joint('forearm'+side);
    const bend=elbow.clone().sub(joint('upper_arm'+side)).angleTo(joint('hand'+side).sub(elbow));
    assert.ok(bend<5*Math.PI/180,side+' '+(bend*180/Math.PI).toFixed(1)+'°');
}
test('R3 – gerichtete Gelenkbeziehungen am exportierten Rig',()=>{
    heels.release();
    rig.reset();
    const checkBody=prepareBodyCheck(rig); // captures neutral mesh and resets the rig
    rig.apply(fullPosesR3['Chair Spin']);
    assert.ok(joint('thumb02R').y-joint('f_pinky01R').y>.05);
    rig.apply(fullPosesR3['Front Hook Spin']);
    const right=joint('thighR').sub(joint('thighL')).normalize();
    assert.ok(joint('shinR').sub(joint('thighR')).dot(right)>.2);
    assert.ok(joint('forearmR').z-joint('upper_armR').z>.2);
    assert.ok(Math.abs(joint('shinR').y-joint('shinL').y)<.015);
    for(const s of ['L','R'])assert.ok(Math.abs(joint('shin'+s).y-joint('foot'+s).y)<.015);
    straight('L');
    rig.apply(fullPosesR3['Fireman Spin']);
    straight('L');
    rig.apply(fullPosesR3.Butterfly);
    straight('L');
    for(const s of ['L','R'])assert.ok(joint('shin'+s).y-joint('thigh'+s).y>.04);
    const hand=joint('handL'), knee=joint('shinL'), ankle=joint('footL');
    assert.ok(hand.y<joint('thighL').y && knee.y>hand.y && ankle.y>knee.y);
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
    const legGap=(re,minY)=>Math.min(...rig.torso.map(body=>surface(body,(id,p)=>{
        const {skinIndex,skinWeight}=body.geometry.attributes;
        let k=0;
        for(let j=1;j<4;j++)if(skinWeight.getComponent(id,j)>skinWeight.getComponent(id,k))k=j;
        return p.y>minY && re.test(body.skeleton.bones[skinIndex.getComponent(id,k)].name);
    })[0]));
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
