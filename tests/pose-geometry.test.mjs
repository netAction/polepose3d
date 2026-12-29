import assert from 'node:assert/strict';
import test from 'node:test';
import {loadRig,pole} from '../tools/rig.mjs';
import {prepareBodyCheck,prepareBodyReview,kneeFoldSide,hipFoldSide} from '../tools/body-check.mjs';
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

test('Martini – nur lokale Überschneidungen in der linken Kniekehle und den Hüftbeugen',()=>{
    const review=prepareBodyReview(rig);
    rig.apply(fullPoses.Martini,'sport');
    const {violations,folds,hipFolds}=review();
    for(const side of ['L','R']){
        assert.ok(hipFolds[side].length<=(side==='L'?48:5));
        const pair=hipFolds[side][0];
        if(!pair) continue;
        const hip=rig.position('DEF-thigh'+side);
        assert.equal(hipFoldSide(rig,{...pair,points:[...pair.points,hip]}),null);
        assert.equal(hipFoldSide(rig,{...pair,b:{bone:'DEF-shin'+side}}),null);
        assert.equal(hipFoldSide(rig,{...pair,b:{...pair.b,bone:side==='L'?'DEF-thighR':'DEF-thighL'}}),null);
    }
    assert.deepEqual(violations,[]);
    assert.equal(folds.R.length,0);
    assert.ok(folds.L.length<=47);
});

test('Kniekehle – Peter Pan als Referenz, tiefe und fremde Treffer bleiben Fehler',()=>{
    const review=prepareBodyReview(rig);
    rig.apply(fullPoses['Peter Pan'],'sport');
    const {folds,violations}=review();
    assert.ok(folds.R.length>0 && folds.R.length<=61);
    assert.equal(folds.L.length,0);
    assert.ok(!violations.some(({a,b})=>[a,b].every(t=>/^DEF-(shinR|thighR001)$/.test(t.bone))));
    const pair=folds.R[0];
    const knee=rig.position('DEF-shinR');
    const moved=point=>kneeFoldSide(rig,{...pair,points:[...pair.points,point]});
    assert.equal(moved(knee),null);
    assert.equal(moved(knee.clone().multiplyScalar(2).sub(pair.points[0])),null);
    assert.equal(moved(rig.position('DEF-footR')),null);
    assert.equal(kneeFoldSide(rig,{...pair,b:{bone:'DEF-shinL'}}),null);
    assert.equal(kneeFoldSide(rig,{...pair,b:{bone:'DEF-forearmR'}}),null);
    rig.reset();
    assert.equal(kneeFoldSide(rig,pair),null);
});

test('Martini – kombinierte Normalen am Gesäß stimmen mit der Oberfläche überein',()=>{
    rig.apply(fullPoses.Martini,'sport');
    const sums=new Map(), samples=[];
    for(const mesh of rig.torso){
        const {attributes:{position,normal},index,morphAttributes}=mesh.geometry;
        const points=Array.from({length:position.count},(_,i)=>{
            const rest=new V().fromBufferAttribute(position,i);
            const key=rest.toArray().join('/');
            if(!sums.has(key)) sums.set(key,new V());
            const sum=sums.get(key);
            if(rest.y>.77 && rest.y<.95 && rest.z<-.03 && Math.abs(rest.x)<.18){
                const n=new V().fromBufferAttribute(normal,i);
                mesh.morphTargetInfluences.forEach((weight,k)=>{
                    if(weight) n.addScaledVector(new V().fromBufferAttribute(morphAttributes.normal[k],i),weight);
                });
                samples.push({sum,n:mesh.applyBoneTransform(i,n).sub(mesh.applyBoneTransform(i,new V())).normalize()});
            }
            return {sum,p:mesh.getVertexPosition(i,new V())};
        });
        for(let i=0;i<index.count;i+=3){
            const tri=[0,1,2].map(j=>points[index.getX(i+j)]);
            const face=Triangle.getNormal(tri[0].p,tri[1].p,tri[2].p,new V());
            for(const v of tri) v.sum.add(face);
        }
    }
    assert.ok(samples.length>50);
    for(const {n,sum} of samples) assert.ok(n.dot(sum.normalize())>.999);
});

test('Martini – Knie, Gesäß und beide Oberschenkel folgen nur dem Skelett',()=>{
    rig.apply(fullPoses.Martini,'sport');
    for(const mesh of rig.torso){
        const {position}=mesh.geometry.attributes;
        for(let i=0;i<position.count;i++){
            const y=position.getY(i);
            const knee=y>.28 && y<=.635 && position.getX(i)>0;
            const rear=y>.635 && y<.99 && position.getZ(i)<=-.003 && Math.abs(position.getX(i))<.21;
            const front=y>.49 && y<(position.getX(i)>0 ? .72 : .76) && position.getZ(i)>.03 && Math.abs(position.getX(i))<.21;
            const hip=y>.635 && y<.97 && Math.abs(position.getX(i))<.21;
            if(!hip && !knee && !rear && !front) continue;
            const skinned=mesh.applyBoneTransform(i,new V().fromBufferAttribute(position,i));
            assert.ok(mesh.getVertexPosition(i,new V()).distanceTo(skinned)<1e-6,
                mesh.name+' – zusätzliche Verformung an Punkt '+i);
        }
    }
});

// Track the visible skin independently of bone angles. Fit the transverse
// orientation of each section to its rest coordinates, with the centroid
// removed so soft tissue can shift without being counted as rotation.
function thighRoll(rig,side){
    const hip=rig.position('DEF-thigh'+side);
    const axis=rig.position('DEF-shin'+side).sub(hip).normalize();
    const slices=Array.from({length:6},()=>[]);
    for(const mesh of rig.torso){
        const {position,skinIndex}=mesh.geometry.attributes;
        for(let i=0;i<position.count;i++){
            const bone=mesh.skeleton.bones[skinIndex.getX(i)].name;
            if(!bone.startsWith('DEF-thigh'+side)) continue;
            const y=position.getY(i);
            const bin=Math.floor((y-.493)/.05);
            if(!slices[bin])continue;
            const p=mesh.getVertexPosition(i,new V()).applyMatrix4(mesh.matrixWorld).sub(hip).projectOnPlane(axis);
            slices[bin].push([position.getX(i),position.getZ(i),p]);
        }
    }
    const frames=slices.map(section=>{
        assert.ok(section.length>=3,'Missing thigh section');
        const mean=new V();
        for(const [,,p] of section)mean.add(p);
        mean.divideScalar(section.length);
        const across=new V();
        for(const [x,z,p] of section){
            p.sub(mean);
            across.addScaledVector(p,x).addScaledVector(p.clone().cross(axis),z);
        }
        return across.normalize();
    });
    return Math.max(...frames.flatMap(a=>frames.map(b=>a.angleTo(b)*180/Math.PI)));
}

test('Galerie – Beinachsen und Längsdrall ab Neutralstellung',()=>{
    rig.reset();
    const rotation=k=>rig.bones['DEF-'+k].getWorldQuaternion(new Quaternion());
    const rest=new Map(Object.keys(rig.bones).map(k=>[k.slice(4),rotation(k.slice(4)).invert()]));
    const lateral=k=>new V(1,0,0).applyQuaternion(rotation(k).multiply(rest.get(k)));
    const direction=(a,b)=>rig.position('DEF-'+b).sub(rig.position('DEF-'+a)).normalize();
    for(const [name,pose] of Object.entries(fullPoses)){
        for(const frame of new Set([pose.frame,pose.heelFrame??pose.frame])){
            rig.apply({frame},'sport');
            for(const side of 'LR'){
                const id=name+' '+side;
                const roll=thighRoll(rig,side);
                const maxRoll=id==='Butterfly L'?56:name==='Martini'?25:40;
                assert.ok(roll<=maxRoll,id+' Oberflächendrall '+roll.toFixed(1)+'°');
                const thigh='thigh'+side, shin='shin'+side, foot='foot'+side;
                const check=(a,b,limit,part)=>{
                    const angle=a.angleTo(b)*180/Math.PI;
                    assert.ok(angle<=limit,id+' '+part+' '+angle.toFixed(1)+'°');
                };
                // Remove knee flexion before comparing the two local transverse axes.
                const flex=new Quaternion().setFromUnitVectors(direction(thigh,shin),direction(shin,foot));
                // The whole leg can rotate at the hip with no twist between
                // its segments. Resolve the knee plane in the pelvic frame.
                const femur=direction(thigh,shin), calf=direction(shin,foot);
                const pelvis=lateral('spine').projectOnPlane(femur);
                const bent=femur.angleTo(calf)>Math.PI/6;
                if(bent && pelvis.lengthSq()>1e-4){
                    const hinge=femur.clone().cross(calf).normalize();
                    const limit=({'Back Hook Spin L':75,'Peter Pan R':123,'Butterfly L':118})[id]??60;
                    check(pelvis,hinge,limit,'Hüftrotation');
                    if(id==='Martini L'){
                        // X-leg alignment: knee medial to its hip in the pelvic frame.
                        assert.ok(femur.dot(lateral('spine'))<0,'Left knee must move medially');
                        assert.ok(pelvis.clone().cross(hinge).dot(femur)>0,'Left hip must rotate inward');
                        const localAxis=(k,v)=>v.applyQuaternion(rotation(k).multiply(rest.get(k)));
                        const instep=localAxis(foot,new V(0,1,0));
                        assert.ok(instep.dot(lateral(shin))<0,'Left instep must turn inward');
                        assert.ok(localAxis('spine006',new V(0,0,1)).dot(lateral('spine003'))<0,'Head must turn right');
                        check(pelvis,hinge,25,'Knieebene');
                        check(pelvis,lateral(thigh).projectOnPlane(femur),20,'Hüfte');
                    }
                }else{
                    // With a straight knee the cross product is unstable.
                    // Transport the neutral transverse axis with the thigh.
                    const down=new V(0,-1,0).applyQuaternion(rotation('spine').multiply(rest.get('spine')));
                    const neutral=lateral('spine').applyQuaternion(new Quaternion().setFromUnitVectors(down,femur));
                    check(neutral,lateral(shin).applyQuaternion(flex.clone().invert()),65,'Hüftrotation');
                }
                check(lateral(thigh).applyQuaternion(flex),lateral(shin),id==='Butterfly L'?127:90,'Beindrall');
                check(lateral('spine'),lateral(shin),({'Bird of Paradise R':145,'Peter Pan R':119})[id]??115,'Becken/Knie');
                check(lateral(shin),lateral(foot),40,'Sprunggelenk');
                if(name==='Martini'){
                    check(lateral(thigh).applyQuaternion(flex),lateral(shin),30,'Knie');
                    if(side==='R') check(pelvis,lateral(shin).applyQuaternion(flex.clone().invert()).projectOnPlane(femur),25,'Streckbein');
                }
            }
        }
    }
});
