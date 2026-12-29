import test from 'node:test';
import assert from 'node:assert/strict';
import { Box3, Matrix4, Quaternion, Ray, Triangle, Vector3 } from '../vendor/three/three.module.js';
import { loadRig, pole } from '../tools/rig.mjs';
import { fullPoses, poseForFootwear } from '../data/poses.js';
import { prepareBodyCheck, prepareBodyReview } from '../tools/body-check.mjs';
import { triangleGaps } from '../tools/geometry.mjs';
import { createHeels } from '../assets/models/heels.js';
import { createJewelry } from '../assets/models/jewelry.js';
import { createHair } from '../assets/models/hair.js';
import { patternForMeshes } from '../assets/models/wine.js';
import { createPortrait } from '../viewer/portrait.js';

const rig = await loadRig();
const heels = createHeels(rig);
const bun = createHair(rig);
const paint = createPortrait(rig);
const pattern = patternForMeshes(rig.torso);
const gusset = pattern.pieces.findIndex(piece => piece.name === 'Gusset');
const rear = pattern.pieces[gusset].grid;
// Each panel is stored as two grids, outer surface followed by lining.
const start = pattern.pieces.slice(0,gusset)
    .reduce((n,piece) => n + 2*piece.grid.length*piece.grid[0].length,0);
const cols = rear[0].length;
const layer = cols*rear.length;
const backLength = cols*rear.findIndex(row => row[Math.floor(cols/2)].rest.z>=-10);
const joints = ['DEF-toeL','DEF-toeR','DEF-shinR','DEF-footL'].map(name => rig.bones[name]);

function triangles(mesh, include = () => true) {
    const points = rig.vertices(mesh), index = mesh.geometry.index.array;
    const result = [];
    for (let i=0; i<index.length; i+=3) {
        if (!include(index[i]) || !include(index[i+1]) || !include(index[i+2])) continue;
        const vertices = [points[index[i]], points[index[i+1]], points[index[i+2]]];
        result.push({vertices, box:new Box3().setFromPoints(vertices)});
    }
    return result;
}

const ray = new Ray(), hit = new Vector3();
function crosses(a,b) {
    for (let i=0; i<3; i++) {
        ray.origin.copy(a[i]);
        ray.direction.subVectors(a[(i+1)%3],a[i]);
        const length = ray.direction.length();
        if (length<1e-8) continue;
        ray.direction.normalize();
        if (ray.intersectTriangle(...b,false,hit) && ray.origin.distanceTo(hit)<length) return true;
    }
    return false;
}

function intersects(first,second) {
    const bounds = first.reduce((box,t) => box.union(t.box),new Box3());
    const nearby = second.filter(t => bounds.intersectsBox(t.box));
    return first.some(a => nearby.some(b => a.box.intersectsBox(b.box) &&
        (crosses(a.vertices,b.vertices) || crosses(b.vertices,a.vertices))));
}

for (const [name, pose] of Object.entries(fullPoses)) {
    test(name + ' – hinterer String bleibt schmal und schneidet die Haut nicht', () => {
        rig.apply(pose,'wine');
        const points = rig.vertices(rig.suit);
        const inBack = i => i>=start && i<start+2*layer && (i-start)%layer<backLength;
        const strip = triangles(rig.suit,inBack);
        assert.ok(strip.length>0);
        assert.ok(!intersects(strip,rig.torso.flatMap(mesh => triangles(mesh))));
        for (let j=0; j<rear.length; j++) {
            if (rear[j][0].tuck<.99) continue;
            const i = start+j*cols;
            const width = points[i].distanceTo(points[i+cols-1]);
            assert.ok(width>.004 && width<.009, 'Breite in mm: '+width*1000);
        }
    });

    if(name==='Martini' || name==='Hello Boys (Wrist Sit)'){
        test(name+' – Metallic Wine liegt im Schritt glatt und ohne Hautdurchtritt',()=>{
            rig.apply(pose,'wine');
            const points=rig.vertices(rig.suit);
            const patch=triangles(rig.suit,i=>i>=start && i<start+2*layer &&
                (i-start)%layer>=40*cols && (i-start)%layer<82*cols);
            assert.ok(patch.length && !intersects(patch,rig.torso.flatMap(mesh=>triangles(mesh))));
            for(let j=1;j<rear.length-1;j++){
                const {rest,half}=rear[j][12];
                if(rest.z< -10 || rest.z>26) continue;
                const i=start+j*cols;
                const span=points[i].distanceTo(points[i+cols-1])*1000;
                assert.ok(span>29 && span>1.9*half);
                for(const k of [i,i+12,i+cols-1]){
                    const a=points[k].clone().sub(points[k-cols]);
                    const b=points[k+cols].clone().sub(points[k]);
                    assert.ok(a.angleTo(b)<Math.PI/6);
                }
            }
        });
    }

    test(name + ' – Platz für Dutt und Heels, Rückkehr zur Barfußpose', () => {
        rig.apply(pose,'wine');
        const original = joints.map(bone => bone.quaternion.clone());
        paint(2,'#507cac','#39201b');
        const shod=poseForFootwear(pose,'classic');
        rig.apply(shod,'wine');
        heels.update(shod,true,'#16121b');
        const shoes = heels.pair.map(({parts}) => parts.flatMap(mesh => triangles(mesh)));
        const body = [...rig.torso,rig.suit].flatMap(mesh => triangles(mesh));
        assert.ok(shoes[0].length+shoes[1].length <= 3000, 'Polygonbudget');
        assert.ok(!intersects(...shoes), 'Schuhe ineinander');
        for (const shoe of shoes) assert.ok(!intersects(shoe,body), 'Schuh schneidet Körper oder Body');

        for (const group of [bun.root,...heels.pair.map(o => o.group)]) {
            assert.ok(group.visible);
            for (const mesh of group.children) {
                const vertices = rig.vertices(mesh);
                assert.ok(vertices.every(p => Number.isFinite(p.lengthSq()) && p.y>pole.bottom),
                    group.name+' – Bühnenoberfläche');
                assert.ok(triangleGaps(mesh,vertices,pole).every(d => d>0),group.name+' – Pole');
            }
        }

        heels.release();
        rig.apply(pose,'sport');
        heels.update(pose,false,'#16121b');
        assert.ok(heels.pair.every(({group}) => !group.visible));
        joints.forEach((bone,i) => assert.ok(bone.quaternion.equals(original[i]), bone.name));
    });
}

// Subdivide by the hair bounds before testing against the full body.
function hairIntersectsBody(hair,body) {
    if(!hair.length || !body.length) return false;
    if(hair.length<100) return intersects(hair,body);
    const box=hair.reduce((b,t)=>b.union(t.box),new Box3());
    const near=body.filter(t=>box.intersectsBox(t.box));
    const mid=Math.floor(hair.length/2);
    return hairIntersectsBody(hair.slice(0,mid),near) || hairIntersectsBody(hair.slice(mid),near);
}

test('Short Bob und Loose Waves – Haarfall, Farbwechsel und Freiraum in allen Posen',()=>{
    rig.reset();
    const hair=createHair(rig);
    const samples=[...Object.entries(fullPoses),['Cupid Heels',poseForFootwear(fullPoses.Cupid,'classic')]];
    for(const [name,pose] of samples) {
        rig.apply(pose,'sport');
        const body=rig.torso.flatMap(mesh=>triangles(mesh));
        for(const style of ['bob','waves']) {
            const label=name+' / '+style;
            hair.style(style,pose.frame);
            rig.character.updateMatrixWorld(true);
            const mesh=hair.root.getObjectByName('Loose hair');
            assert.ok(mesh.visible && !hair.root.children[1].visible,label);
            hair.setColor('#86562a');
            assert.equal(mesh.material.color.getHexString(),'86562a');
            const points=rig.vertices(mesh);
            assert.ok(points.every(v=>Number.isFinite(v.lengthSq()) && v.y>pole.bottom),label+' – Boden');
            assert.ok(triangleGaps(mesh,points,pole).every(d=>d>0),label+' – Pole');
            assert.ok(!hairIntersectsBody(triangles(mesh),body),label+' – Körper');
            const uv=mesh.geometry.attributes.uv;
            // Check attachment in head-local mm, then fall in world metres.
            const local=mesh.geometry.attributes.position;
            const roots=points.map((_,i)=>i).filter(i=>uv.getX(i)===0 && uv.getY(i)===0);
            for(const sign of [-1,1]) {
                const side=roots.filter(i=>local.getY(i)<1580 && sign*local.getX(i)>62);
                assert.ok(side.length>=10,label+' – seitlicher Haaransatz');
            }
            const nape=roots.filter(i=>local.getY(i)<1540 && local.getZ(i)<0);
            assert.ok(nape.length>=12,label+' – Nacken');
            if(name==='Ayesha' || name==='Chopper') {
                const top=roots.filter(i=>local.getY(i)>1630);
                const fall=top.map(i=>{
                    let j=i, length=0;
                    while(length<.04 && uv.getY(j)<1) {
                        const prev=j;
                        do { j++; } while(uv.getX(j)!==0);
                        length+=points[prev].distanceTo(points[j]);
                    }
                    return points[i].y-points[j].y;
                });
                assert.ok(fall.reduce((a,b)=>a+b,0)/fall.length>.016,label+' – Scheitel');
            }
            if(name==='Chopper') {
                // In head-local mm, the front curtain should cover the part
                // well above the forehead, even without the scalp mesh.
                const {index}=mesh.geometry;
                const a=new Vector3(), b=new Vector3(), c=new Vector3(), hit=new Vector3();
                for(const y of [1625,1640,1650]) for(let x=-20;x<=20;x+=5) {
                    const ray=new Ray(new Vector3(x,y,200),new Vector3(0,0,-1));
                    let covered=false;
                    for(let k=0;k<index.count;k+=3) {
                        a.fromBufferAttribute(local,index.getX(k));
                        b.fromBufferAttribute(local,index.getX(k+1));
                        c.fromBufferAttribute(local,index.getX(k+2));
                        if(ray.intersectTriangle(a,b,c,false,hit) && hit.z>60) {
                            covered=true;
                            break;
                        }
                    }
                    assert.ok(covered,label+' – Lücke am Scheitel bei '+x+', '+y);
                }
                // View the back of the head along gravity. Require hair
                // beyond the scalp across the central 8 cm from below.
                const center=new Vector3(0,1549,49).applyMatrix4(hair.root.matrixWorld);
                for(let x=-4;x<=4;x++) for(let z=-4;z<=4;z++) {
                    const origin=center.clone().add(new Vector3(x*.01,-.6,z*.01));
                    const ray=new Ray(origin,new Vector3(0,1,0));
                    let covered=false;
                    for(let k=0;k<index.count;k+=3) {
                        const [a,b,c]=[points[index.getX(k)],points[index.getX(k+1)],points[index.getX(k+2)]];
                        if(ray.intersectTriangle(a,b,c,false,hit) && hit.y<center.y-.115) {
                            covered=true;
                            break;
                        }
                    }
                    assert.ok(covered,label+' – Untersicht bei '+x+', '+z);
                }
            }
            if(name==='Forearm Stand') {
                const level=pole.bottom+.04;
                let previous, crossings=0, curved=0;
                for(let i=0;i<points.length;i++) {
                    if(uv.getX(i)!==0) continue;
                    const p=points[i];
                    if(uv.getY(i)>0 && previous.y>level && p.y<=level) {
                        crossings++;
                        const horizontal=Math.hypot(p.x-previous.x,p.z-previous.z);
                        if(horizontal>.55*p.distanceTo(previous)) curved++;
                    }
                    previous=p;
                }
                assert.ok(crossings>0 && curved>.8*crossings,label+' – Bogen vor Bodenkontakt');
            }
            const tips=points.filter((_,i)=>uv.getY(i)===1);
            const crown=points.filter((_,i)=>uv.getY(i)===0);
            const meanHeight=list=>list.reduce((sum,p)=>sum+p.y,0)/list.length;
            const drop=meanHeight(crown)-meanHeight(tips);
            const available=meanHeight(crown)-pole.bottom;
            assert.ok(drop>Math.min(available*.15,style==='waves' ? .09 : .025),label+' – Fallhöhe '+drop);
        }
        hair.style('bun');
        assert.equal(hair.root.getObjectByName('Loose hair').visible,false);
    }
});

test('High Ponytail – Schwerkraft, Körper, Pole und Bühne in allen Posen', () => {
    rig.reset();
    const hair=createHair(rig);
    for(const [name,pose] of Object.entries(fullPoses)) {
        rig.apply(pose,'wine');
        hair.style('pony',pose.frame);
        rig.character.updateMatrixWorld(true);
        const pony=hair.root.getObjectByName('High Ponytail');
        const tail=pony.getObjectByName('Strähnen');
        const points=rig.vertices(tail);
        assert.ok(points[0].y-points.at(-1).y>.09,name+' – Fallrichtung');
        for(const mesh of pony.children) {
            const vertices=rig.vertices(mesh);
            assert.ok(vertices.every(v=>v.y>pole.bottom),name+' – Boden');
            assert.ok(triangleGaps(mesh,vertices,pole).every(d=>d>0),name+' – Stange');
        }
        // Exclude the roots tucked into the tie.
        const uv=tail.geometry.attributes.uv;
        const free=triangles(tail,i=>uv.getY(i)>.1);
        assert.ok(!intersects(free,rig.torso.flatMap(m=>triangles(m))),name+' – Körper');
        assert.ok(!intersects(free,triangles(hair.root.children[0])),name+' – Kopfhaar');
        hair.style('bun');
        assert.ok(!pony.visible && hair.root.children[1].visible);
        hair.style('none');
        assert.ok(!hair.root.visible);
    }
});

test('Ellenbogen – Beugerichtung relativ zur neutralen Gelenkachse', () => {
    heels.release();
    // A distance-based angle alone cannot distinguish flexion from extension.
    // Transport the neutral hinge axis with both bones adjacent to the elbow.
    for (const side of ['L','R']) {
        rig.reset();
        const point=k=>rig.position('DEF-'+k+side);
        const upper=()=>point('forearm').sub(point('upper_arm')).normalize();
        const lower=()=>point('hand').sub(point('forearm')).normalize();
        const hinge=upper().cross(lower()).normalize();
        const axes=['upper_arm'+side+'001','forearm'+side].map(name=>{
            const rotation=()=>rig.bones['DEF-'+name].getWorldQuaternion(new Quaternion());
            const local=hinge.clone().applyQuaternion(rotation().invert());
            return ()=>local.clone().applyQuaternion(rotation());
        });
        for (const [name,pose] of Object.entries(fullPoses)) {
            rig.apply(pose,'sport');
            const a=upper(), b=lower(), angle=a.angleTo(b)*180/Math.PI;
            const bend=a.cross(b).normalize();
            const [up,down]=axes.map(axis=>axis().dot(bend));
            const label=name+' '+side+' ('+angle.toFixed(1)+'°)';
            // The plane becomes ambiguous close to full extension.
            if (angle>5) assert.ok(up+down>0,label);
            if (name==='Extended Butterfly')
                assert.ok(angle<10 && up>.9 && down>.7,label);
            if (name==='Chair Spin' && side==='L') {
                assert.ok(angle>5 && angle<15,label);
                assert.ok(up>.9 && down>.7,label);
            }
            if (name==='Front Hook Spin' && side==='R')
                assert.ok(up>.85 && down>.5,label);
        }
    }
    rig.reset();
});

test('Chair Spin – links oben, rechts vor dem Bauch, unverändert bei Frisurwechsel', () => {
    rig.reset();
    const hair=createHair(rig);
    const pose=fullPoses['Chair Spin'];
    rig.apply(pose);
    const joint=name=>rig.position('DEF-'+name);
    assert.ok(joint('handL').y>joint('forearmL').y);
    assert.ok(joint('forearmL').y>joint('upper_armL').y);
    assert.ok(joint('forearmR').y<joint('upper_armR').y);
    assert.ok(joint('forearmR').z>joint('spine').z+.12);
    assert.ok(joint('thumb02R').y>joint('f_pinky01R').y+.05);
    const arms=Object.entries(rig.bones).filter(([name])=>/shoulder|upper_arm|forearm|hand/.test(name));
    const before=arms.map(([,bone])=>bone.matrixWorld.clone());
    for(const style of ['pony','none','bun','bob','waves']) {
        hair.style(style,pose.frame);
        rig.character.updateMatrixWorld(true);
        arms.forEach(([name,bone],i)=>assert.ok(before[i].equals(bone.matrixWorld),name));
    }
});

test('Back Hook Spin – rechte Schulter und Oberarm ohne Selbstüberschneidungen', () => {
    heels.release();
    const inspect=prepareBodyCheck(rig);
    rig.apply(fullPoses['Back Hook Spin'],'gigi');
    const shoulder=part=>/^DEF-(shoulderR|upper_armR)/.test(part.bone);
    assert.deepEqual(inspect().filter(({a,b})=>shoulder(a)||shoulder(b)),[]);
    rig.reset();
});

test('Back Hook Spin – Schattierung der rechten Schulter folgt der Oberfläche', () => {
    heels.release();
    rig.apply(fullPoses['Back Hook Spin'],'gigi');
    let samples=0, inverted=0;
    for (const mesh of rig.torso) {
        const {index,attributes:{normal,position},morphAttributes}=mesh.geometry;
        const k=mesh.morphTargetDictionary['Raised arm contour'];
        const points=rig.vertices(mesh);
        for (let j=0;j<index.count;j+=3) {
            const i=index.getX(j);
            if (position.getX(i)>-.1 || position.getY(i)<1.17 || position.getY(i)>1.36) continue;
            const d=new Vector3().fromBufferAttribute(morphAttributes.normal[k],i);
            if (!d.lengthSq()) continue;
            const face=new Vector3().subVectors(points[index.getX(j+1)],points[i])
                .cross(new Vector3().subVectors(points[index.getX(j+2)],points[i]));
            const n=new Vector3();
            for (let c=0;c<3;c++) {
                const v=index.getX(j+c);
                const local=new Vector3().fromBufferAttribute(normal,v)
                    .add(new Vector3().fromBufferAttribute(morphAttributes.normal[k],v));
                n.add(mesh.applyBoneTransform(v,local).sub(mesh.applyBoneTransform(v,new Vector3())).normalize());
            }
            if (face.dot(n)<=0) inverted++;
            samples++;
        }
    }
    rig.reset();
    // Allow isolated triangles at the armpit crease, not a whole inverted patch.
    assert.ok(samples>300 && inverted/samples<.01, `${inverted}/${samples}`);
});

test('Back Hook Spin - Armrotation ohne lokale Verdrehung', () => {
    heels.release();
    rig.reset();
    const orientation=name=>rig.bones['DEF-'+name].getWorldQuaternion(new Quaternion());
    for (const side of ['L','R']) {
        const chain=['spine003','shoulder'+side,'upper_arm'+side,'upper_arm'+side+'001',
            'forearm'+side,'forearm'+side+'001','hand'+side];
        const rest=chain.map(orientation);
        rig.apply(fullPoses['Back Hook Spin']);
        const rotations=chain.map((k,i)=>orientation(k).multiply(rest[i].clone().invert()));
        for(let i=1;i<chain.length;i++) {
            const q=rotations[i-1].clone().invert().multiply(rotations[i]);
            const axis=new Vector3(0,1,0).applyQuaternion(rest[i]);
            const twist=2*Math.atan2(Math.abs(axis.dot(new Vector3(q.x,q.y,q.z))),Math.abs(q.w));
            assert.ok(twist<Math.PI/3,chain[i]+' twist '+twist*180/Math.PI);
            if(i===2) assert.ok(axis.angleTo(axis.clone().applyQuaternion(q))<120*Math.PI/180);
        }
        if(side==='L') {
            const forward=new Vector3(0,0,1).applyQuaternion(rotations[0]);
            const shoulder=rig.position('DEF-upper_armL');
            const elbow=rig.position('DEF-forearmL');
            assert.ok(elbow.sub(shoulder).dot(forward)>.11, 'Linker Ellenbogen nach vorn');
            assert.ok(shoulder.sub(rig.position('DEF-shoulderL')).dot(forward)<-.015, 'Linke Schulter zurück');
        }
        rig.reset();
    }
});

test('Front Hook Spin – beide Daumen oben, Armführung und Beinlinie', () => {
    heels.release();
    rig.reset();
    const orientation=name=>rig.bones['DEF-'+name].getWorldQuaternion(new Quaternion());
    const rest=Object.fromEntries(['handL','handR','forearmL001','forearmR001'].map(k=>[k,orientation(k)]));
    const delta=k=>orientation(k).multiply(rest[k].clone().invert());
    const pose=fullPoses['Front Hook Spin'];
    const joint=name=>rig.position('DEF-'+name);
    for(const style of ['bare','classic','overknee']) {
        rig.apply(pose);
        heels.update(pose,style!=='bare','#16121b',style);
        const region=pattern=>rig.torso.flatMap(mesh=>{
            const {skinWeight:w,skinIndex:s}=mesh.geometry.attributes;
            return triangles(mesh,i=>{
                let k=0;
                for(let j=1;j<4;j++) if(w.getComponent(i,j)>w.getComponent(i,k)) k=j;
                return pattern.test(mesh.skeleton.bones[s.getComponent(i,k)].name);
            });
        });
        const arm=region(/forearmR|handR|upper_armR001/);
        assert.ok(!intersects(arm,region(/spine|breast|pelvis/)));
        assert.ok(!intersects(arm,triangles(rig.suit)));
        const left=joint('upper_armL'), elbow=joint('forearmL'), wrist=joint('handL');
        assert.ok(wrist.y-left.y>.48);
        assert.ok(elbow.clone().sub(left).angleTo(wrist.clone().sub(elbow))<3*Math.PI/180);
        assert.ok(joint('forearmR').z-joint('upper_armR').z>.20);
        assert.ok(Math.abs(joint('handR').y-joint('spine003').y)<.16);
        assert.ok(joint('shinL').distanceTo(joint('shinR'))>.5);
        assert.ok(Math.abs(joint('shinL').y-joint('shinR').y)<.002);
        for(const [side,other] of [['L','R'],['R','L']]) {
            assert.ok(joint('thumb02'+side).y-joint('f_pinky01'+side).y>.05);
            // Isolate axial twist relative to the distal forearm in the rest pose.
            const hand='hand'+side;
            const q=delta('forearm'+side+'001').invert().multiply(delta(hand));
            const axis=new Vector3(0,1,0).applyQuaternion(rest[hand]);
            const twist=2*Math.atan2(Math.abs(axis.dot(new Vector3(q.x,q.y,q.z))),Math.abs(q.w));
            assert.ok(twist<10*Math.PI/180,style+' wrist twist '+side);
            const incoming=joint(hand).sub(joint('forearm'+side));
            const palm=joint('f_middle01'+side).sub(joint(hand));
            assert.ok(incoming.angleTo(palm)<(side==='L'?57:33)*Math.PI/180,style+' wrist bend '+side);
            const knee=joint('shin'+side), ankle=joint('foot'+side);
            assert.ok(joint('thigh'+side).y-knee.y>.24);
            assert.ok(Math.abs(knee.y-ankle.y)<.002);
            const across=joint('foot'+other).sub(ankle).normalize();
            assert.ok(joint('toe'+side).sub(ankle).normalize().dot(across)>.2,style+' '+side);
        }
        heels.release();
    }
});

test('Extended Butterfly - split, straight legs and left shoe contact', () => {
    const pose=fullPoses['Extended Butterfly'];
    heels.release();
    rig.apply(pose);
    const joint=k=>rig.position('DEF-'+k);
    const axis=(a,b,s)=>joint(b+s).sub(joint(a+s));
    for (const s of ['L','R']) {
        assert.ok(axis('thigh','shin',s).angleTo(axis('shin','foot',s))<5*Math.PI/180);
    }
    assert.ok(axis('thigh','foot','L').angleTo(axis('thigh','foot','R'))>110*Math.PI/180);
    assert.ok(joint('footL').y>joint('handL').y+.5);
    assert.ok(joint('footR').x<joint('thighR').x-.65);
    assert.ok(joint('handL').y>joint('handR').y+.8);
    // Measure the far side relative to the chest, independent of camera azimuth.
    const away=joint('upper_armL').add(joint('upper_armR')).setY(0).negate().normalize();
    for (const style of ['bare','classic','overknee']) {
        rig.apply(pose);
        heels.update(pose,style!=='bare','#111',style);
        const ankle=joint('footL');
        assert.ok(ankle.dot(away)>.045,style+' ankle behind pole');
        const outward=away.clone().cross(new Vector3(0,1,0));
        assert.ok(joint('toeL').sub(ankle).dot(outward)>.015,style+' left toes turned out');
        const surfaces=style==='bare' ? rig.torso :
            [style==='classic' ? heels.pair[0].parts[1] : heels.boots.mesh];
        let gap=Infinity;
        for (const mesh of surfaces) {
            const points=rig.vertices(mesh), index=mesh.geometry.index.array;
            triangleGaps(mesh,points,pole).forEach((d,i)=>{
                if (d>=gap) return;
                const center=new Vector3();
                for (let j=0;j<3;j++) center.add(points[index[3*i+j]]);
                center.divideScalar(3);
                // Inversion puts the hollow on the shin side below the ankle in world Y.
                if (style==='bare' && center.y>ankle.y-.006) return;
                if (center.distanceTo(ankle)<.065 && center.dot(away)>.008) gap=d;
            });
        }
        assert.ok(gap>=(style==='bare'?-.001:0) && gap<.001,style+' ankle gap '+gap);
        heels.release();
    }
});

test('Butterfly – linker Stützarm ohne Einschnürungen und Selbstüberschneidungen', () => {
    heels.release();
    const inspect=prepareBodyCheck(rig);
    const chain=['upper_armL','upper_armL001','forearmL','forearmL001','handL'];
    const rotations=()=>chain.map(k=>rig.bones['DEF-'+k].getWorldQuaternion(new Quaternion()));
    const rest=rotations();
    rig.apply(fullPoses.Butterfly,'sport');
    // Compare neighboring skin transforms after removing each bone's rest orientation.
    const delta=rotations().map((q,i)=>q.multiply(rest[i].invert()));
    for (let i=1;i<chain.length;i++) {
        const angle=delta[i-1].angleTo(delta[i])*180/Math.PI;
        assert.ok(angle<45,chain[i]+' '+angle);
    }
    const arm=new Set([...chain,'shoulderL'].map(k=>'DEF-'+k));
    assert.deepEqual(inspect().filter(({a,b})=>arm.has(a.bone)||arm.has(b.bone)),[]);
    rig.reset();
});

function checkHoopContacts(model,hoops,name) {
    const surfaces = model.torso.map(mesh => ({vertices:model.vertices(mesh),index:mesh.geometry.index.array}));
    for (const hoop of hoops) {
        const ring = hoop.children[0], {radius,tube} = ring.geometry.parameters;
        const origin = hoop.position;
        const near = [], point = new Vector3();
        for (const {vertices,index} of surfaces) {
            for (let i=0; i<index.length; i+=3) {
                const a=vertices[index[i]], b=vertices[index[i+1]], c=vertices[index[i+2]];
                if (Math.min(a.distanceTo(origin),b.distanceTo(origin),c.distanceTo(origin)) < .10)
                    near.push(new Triangle(a,b,c));
            }
        }
        const label = name+' '+hoop.name+' '+radius;
        for (const sign of [-1,1]) {
            let exit = Infinity;
            let previous = origin;
            for (let i=1;i<=12 && !Number.isFinite(exit);i++) {
                const angle = sign*i*.001/radius;
                const end = new Vector3(Math.sin(angle)*radius,-Math.cos(angle)*radius,0)
                    .applyQuaternion(ring.quaternion).add(ring.position).add(origin);
                const ray = new Ray(previous,end.clone().sub(previous).normalize());
                for (const {a,b,c} of near) {
                    if (ray.intersectTriangle(a,b,c,false,point) && point.distanceTo(previous)<=.001)
                        exit = Math.min(exit,point.distanceTo(origin));
                }
                previous=end;
            }
            assert.ok(exit > .002 && exit < .009,label+' lobe depth '+exit);
        }
        // Sample more densely than the fitting code, including between its samples.
        for (let i=0; i<256; i++) {
            const angle = 2*Math.PI*i/256;
            const p = new Vector3(Math.sin(angle)*radius,-Math.cos(angle)*radius,0)
                .applyQuaternion(ring.quaternion).add(ring.position).add(origin);
            assert.ok(p.y > pole.bottom+tube && Math.hypot(p.x,p.z) > pole.radius+tube,label);
            if (p.distanceTo(origin) < .008) continue;
            assert.ok(!near.some(face=>face.closestPointToPoint(p,point).distanceTo(p)<tube),label+' skin collision');
        }
    }
}

test('Hoops follow the ears and the crystal choker stays continuous across poses', async () => {
    const model = await loadRig();
    const jewelry = createJewelry(model);
    const hoops = ['L','R'].map(side => model.character.getObjectByName('Hoop '+side));
    // In the upright bind pose the top of each ring passes through the lobe.
    for (const style of ['mini','statement']) {
        jewelry(style,false);
        for (const hoop of hoops) {
            assert.equal(hoop.children.length,1);
            const ring = hoop.children[0];
            const radius = ring.geometry.parameters.radius;
            assert.ok(ring.position.distanceTo(new Vector3(0,-radius,0)) < 1e-6);
            const top = new Vector3(0,-radius,0).applyQuaternion(ring.quaternion).add(ring.position);
            assert.ok(top.length() < 1e-6);
            assert.ok(Math.abs(Math.abs(hoop.position.x)-.0775) < .0001);
            assert.ok(Math.abs(hoop.position.y-1.489) < .0001);
        }
        checkHoopContacts(model,hoops,'Upright');
    }
    const poses = [...Object.entries(fullPoses), ['Cupid Heels',poseForFootwear(fullPoses.Cupid,'classic')]];
    for (const [name,pose] of poses) {
        model.apply(pose,'gigi');
        jewelry('statement',true);
        model.character.updateMatrixWorld(true);
        const choker = model.character.getObjectByName('Crystal Choker');
        assert.ok(choker.visible);
        const [links,stones] = choker.children;
        const matrix = new Matrix4();
        const points = Array.from({length:links.count}, (_,i) => {
            links.getMatrixAt(i,matrix);
            return new Vector3().setFromMatrixPosition(matrix);
        });
        for (const [i,p] of points.entries()) {
            const gap = p.distanceTo(points[(i+1)%points.length]);
            assert.ok(gap > .002 && gap < .010, name+' link spacing '+gap);
        }
        assert.ok(stones.boundingSphere.radius < .10, name);
        for (const hoop of hoops) {
            const ring = hoop.children[0];
            // On a sideways head the upper hoop can rest against the ear.
            const upperEar = hoop.position.y - stones.boundingSphere.center.y > .075;
            assert.ok(hoop.visible && ring.position.y < (upperEar ? .007 : 0), name);
            assert.ok(Math.abs(ring.position.length() - .031) < 1e-6, name);
            assert.ok(Math.abs(ring.quaternion.length()-1) < 1e-6, name);
            assert.ok(hoop.position.distanceTo(stones.boundingSphere.center) < .20, name);
        }
        checkHoopContacts(model,hoops,name);
        jewelry('mini',false);
        checkHoopContacts(model,hoops,name);
        assert.ok(!choker.visible && hoops.every(h => h.visible && h.children[0].position.length() < .010));
        jewelry('none',true);
        assert.ok(choker.visible && hoops.every(h => !h.visible));
    }
});

test('Martini – Sitz, Schienbeinkontakt und Griff am oberen Schienbein mit allen Schuhvarianten', () => {
    const pose=fullPoses.Martini;
    const rightShin=rig.bones['DEF-shinR'];
    for (const style of ['bare','classic','overknee']) {
        heels.release();
        rig.apply(pose,'gigi');
        heels.update(pose,style!=='bare','#101010',style);
        const boot=style==='overknee';
        checkMartiniContact(boot);
        const hand=[],surface=[];
        const knee=rightShin.getWorldPosition(new Vector3());
        const axis=rig.position('DEF-footR').sub(knee).normalize();
        for (const mesh of rig.torso) {
            const {skinIndex}=mesh.geometry.attributes;
            const bone=i=>mesh.skeleton.bones[skinIndex.getX(i)].name;
            rig.vertices(mesh).forEach((p,i)=>{
                const part=bone(i).match(/^DEF-(f_[a-z]+|thumb|palm)\d+L$/);
                if(part) hand.push({p,part:part[1]});
            });
            surface.push(...triangles(mesh,i=>/^DEF-(thighR001|shinR)$/.test(bone(i))));
        }
        if (boot) surface.push(...triangles(heels.boots.mesh));
        const near=surface.filter(t=>t.box.distanceToPoint(knee)<.15)
            .map(t=>new Triangle(...t.vertices)).filter(t=>t.getArea()>1e-12);
        const q=new Vector3(),contacts=new Set();
        for(const {p,part} of hand) {
            let distance=Infinity, signed;
            for(const tri of near) {
                tri.closestPointToPoint(p,q);
                if (q.distanceTo(p)>=distance) continue;
                distance=q.distanceTo(p);
                signed=tri.getNormal(new Vector3()).dot(p.clone().sub(q))<0 ? -distance : distance;
            }
            if(distance>.015) continue;
            assert.ok(signed>=-.003,style+' '+part+' intersects shin');
            const along=p.clone().sub(knee).dot(axis);
            if(along>=.01 && along<=.12 && signed<=.002) contacts.add(part);
        }
        for(const part of ['palm','f_middle','f_ring','f_pinky'])
            assert.ok(contacts.has(part),style+' missing upper shin contact at '+part);
    }
    heels.release();
});

// Measure separate contacts on the actual skin. A continuous row of
// contacts would force the shape of the thigh to match the cylinder.
function checkMartiniContact(boot) {
    const joint=k=>rig.position('DEF-'+k+'L');
    const hip=joint('thigh'), knee=joint('shin'), ankle=joint('foot');
    const axis=knee.clone().sub(hip).normalize();
    const shin=ankle.clone().sub(knee).normalize();
    const posterior=shin.clone().projectOnPlane(axis).normalize();
    const outside=axis.clone().cross(posterior);
    let lateral=false, fold=false;
    for(const mesh of rig.torso){
        const points=rig.vertices(mesh), {index,attributes:{position}}=mesh.geometry;
        triangleGaps(mesh,points,pole).forEach((gap,t)=>{
            if(gap>.002) return;
            assert.ok(gap>=-.003,'Body penetrates pole by '+(-gap*1000)+' mm');
            const ids=[0,1,2].map(j=>index.getX(3*t+j));
            const rest=ids.map(i=>new Vector3().fromBufferAttribute(position,i));
            const p=new Triangle(...ids.map(i=>points[i])).getMidpoint(new Vector3());
            const r=new Triangle(...rest).getMidpoint(new Vector3());
            if(r.x<-.015 && r.x>-.13 && r.y>.73 && r.y<.82 && r.z<-.045) fold=true;
            if(r.x<=0) return;
            // Interim contact on the outer upper shin. The target is the knee itself.
            const lower=p.clone().sub(knee);
            if(r.y>.30 && r.y<.50 && lower.dot(shin)<.15 &&
                lower.projectOnPlane(shin).normalize().dot(outside)>.65) lateral=true;
        });
    }
    assert.ok(fold,'Right gluteal fold');
    assert.ok(lateral,'Outer knee or proximal shin');
    checkShin(boot,knee,ankle,hip);
    assert.ok(ankle.x < -pole.radius,'Left ankle left of pole');
}

function checkShin(boot,knee,ankle,hip){
    const arm=[], surface=[];
    for(const mesh of rig.torso){
        const bone=i=>mesh.skeleton.bones[mesh.geometry.attributes.skinIndex.getX(i)].name;
        // Sample triangle interiors too. The forearm has long edges.
        for(const {vertices:[a,b,c]} of triangles(mesh,i=>bone(i).startsWith('DEF-forearmL'))){
            if(a.distanceTo(knee)>.24) continue;
            const steps=8;
            for(let i=0;i<=steps;i++) for(let j=0;j<=steps-i;j++)
                arm.push(a.clone().multiplyScalar(i/steps).addScaledVector(b,j/steps)
                    .addScaledVector(c,1-(i+j)/steps));
        }
        if(!boot) surface.push(...triangles(mesh,i=>bone(i).startsWith('DEF-shinL')));
    }
    if(boot) surface.push(...triangles(heels.boots.mesh));
    const near=surface.filter(t=>t.box.distanceToPoint(knee)<.18).map(t=>new Triangle(...t.vertices));
    const axis=ankle.clone().sub(knee).normalize();
    const front=knee.clone().sub(hip).projectOnPlane(axis).normalize();
    const q=new Vector3(),contact=new Vector3();
    let gap=Infinity;
    for(const p of arm){
        if(p.distanceTo(knee)>.19) continue;
        let signed=Infinity;
        const nearest=new Vector3();
        for(const t of near){
            t.closestPointToPoint(p,q);
            const d=q.distanceTo(p);
            if(d>=Math.abs(signed)) continue;
            nearest.copy(q);
            signed=t.getNormal(new Vector3()).dot(p.clone().sub(q))<0?-d:d;
        }
        if(signed<gap){gap=signed;contact.copy(nearest);}
    }
    assert.ok(gap>=-.003 && gap<=.002,'Forearm/shin gap '+gap);
    const along=contact.clone().sub(knee).dot(axis);
    assert.ok(along>.035 && along<.16,'Upper shin');
    // The rig axis runs off-centre in the lower leg. Measure the actual
    // cross section in the knee plane, with the bone as orientation only.
    const side=axis.clone().cross(front);
    const section=new Box3();
    const height=p=>axis.dot(p.clone().sub(contact));
    for(const {a,b,c} of near){
        for(const [u,v] of [[a,b],[b,c],[c,a]]){
            const h=height(u),k=height(v);
            if(h<=0 || k>0) continue;
            const d=u.clone().lerp(v,h/(h-k)).sub(contact);
            section.expandByPoint(new Vector3(d.dot(front),d.dot(side),0));
        }
    }
    assert.ok(!section.isEmpty());
    const outward=section.getCenter(new Vector3()).negate().normalize();
    assert.ok(outward.x>.6,'Shin, not calf');
}

test('Outside Leg Hang – Körper und Zehenbindung in allen Schuhvarianten',()=>{
    heels.release();
    rig.reset();
    const weights=rig.torso.map(mesh=>mesh.geometry.attributes.skinWeight);
    const review=prepareBodyReview(rig);
    try {
        for(const style of ['bare','classic','overknee']){
            heels.release();
            const pose=poseForFootwear(fullPoses['Outside Leg Hang'],style);
            rig.apply(pose,'sport');
            heels.update(pose,style!=='bare','#16121b',style);
            const {violations,folds,hipFolds}=review();
            assert.deepEqual(violations,[],style);
            assert.equal(hipFolds.L.length+hipFolds.R.length+folds.R.length,0);
            assert.ok(folds.L.length<=47);
        }
    } finally {
        heels.release();
    }
    rig.torso.forEach((mesh,i)=>assert.equal(mesh.geometry.attributes.skinWeight,weights[i]));
});
