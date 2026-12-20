import { Vector3 } from '../vendor/three/three.module.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadRig, pole } from '../tools/rig.mjs';
import { triangleGaps } from '../tools/geometry.mjs';
import { fullPoses, poseForFootwear } from '../data/poses.js';
import { createHeels } from '../assets/models/heels.js';
import { cuts } from '../assets/models/polewear.js';

const rig=await loadRig();
const heels=createHeels(rig);
const styles=Object.keys(cuts);

function gap(mesh) {
    const points=rig.vertices(mesh);
    assert.ok(points.length>0 && points.every(p=>Number.isFinite(p.lengthSq()) && p.y>pole.bottom));
    return Math.min(...triangleGaps(mesh,points,pole));
}

// Test the actual clipped triangles, including the second Nova wrap.
// A vertical slice through the centre must intersect both diagonal straps.
function covers(mesh,x,y,front) {
    const {index,attributes:{pattern:a}}=mesh.geometry;
    for(let i=0;i<index.count;i+=3) {
        const ids=[index.getX(i),index.getX(i+1),index.getX(i+2)];
        if(ids.some(j=>front?a.getZ(j)<0:a.getZ(j)>0)) continue;
        const cross=ids.map((u,j)=>{
            const v=ids[(j+1)%3];
            return (a.getX(u)-x)*(a.getY(v)-y)-(a.getY(u)-y)*(a.getX(v)-x);
        });
        if(cross.some(v=>Math.abs(v)>1e-6) &&
            (cross.every(v=>v>=0) || cross.every(v=>v<=0))) return true;
    }
    return false;
}

test('Nova – Unterbrustbänder kreuzen vorne und hinten',()=>{
    rig.apply({frame:1},'nova');
    const [main,wrap]=rig.outfit.suit.children;
    for(const front of [true,false]) {
        for(const panel of [main,wrap]) assert.ok(covers(panel,0,1100,front));
        assert.ok(covers(main,70,1076,front));
        assert.ok(covers(wrap,-70,1076,front));
        assert.ok(!covers(main,-70,1076,front));
        assert.ok(!covers(wrap,70,1076,front));
    }
});

test('Gigi – Öffnungen und umgebende Stege, Imogen – freie Flanken',()=>{
    rig.apply({frame:1},'gigi');
    const [top]=rig.outfit.suit.children;
    for(const front of [true,false]) {
        assert.ok(!covers(top,0,1150,front));
        assert.ok(covers(top,0,1120,front));
        assert.ok(covers(top,0,1190,front));
    }
    for(const side of [-1,1]) {
        const hip=y=>cuts.gigi({x:side*150,y,z:14});
        assert.ok(hip(918)<0 && hip(948)>0 && hip(896)>0);
        for(const y of [980,1020,1080])
            assert.ok(cuts.imogen({x:side*115,y,z:42})<0);
    }
    rig.apply(fullPoses['Peter Pan'],'imogen');
    const [body]=rig.outfit.suit.children;
    const {pattern:a}=body.geometry.attributes;
    const points=rig.vertices(body);
    for(let i=0;i<a.count;i++) {
        if(a.getY(i)<960 || a.getY(i)>1100) continue;
        assert.ok(Math.hypot(points[i].x,points[i].z)>pole.radius,'Stoff am Taillenkontakt');
    }
});

for(const [name,pose] of Object.entries(fullPoses)) {
    test(name+' – Schnitte, Lackstiefel und unveränderte Sohlen',()=>{
        const dress=(cut,style)=>{
            heels.release();
            const fitted=poseForFootwear(pose,style);
            rig.apply(fitted,cut);
            heels.update(fitted,style!=='bare','#741332',style);
        };
        dress('sport','classic');
        const soles=heels.pair.map(({parts})=>parts[0].matrixWorld.clone());
        const joints=Object.values(rig.bones).map(b=>b.quaternion.clone());
        const outfits=[];
        for(const cut of styles) {
            dress(cut,'overknee');
            const {suit,material}=rig.outfit;
            assert.equal(material.userData.sticky,cut==='nova');
            assert.ok(suit.visible && outfits.every(s=>!s.visible));
            outfits.push(suit);
            for(const mesh of suit.children) assert.ok(gap(mesh)>-.008,cut);
            Object.values(rig.bones).forEach((b,i)=>assert.ok(b.quaternion.equals(joints[i]),b.name));
            heels.pair.forEach(({parts,group},i)=>{
                assert.ok(group.visible && parts[0].matrixWorld.equals(soles[i]));
                assert.ok(!parts[1].visible && !parts[2].visible);
            });
        }
        const {mesh,toes}=heels.boots;
        assert.ok(mesh.visible && mesh.material.userData.sticky);
        assert.equal(mesh.material.color.getHexString(),'741332');
        assert.ok(gap(mesh)>-.008);
        for(const toe of toes) assert.ok(toe.visible && gap(toe)>0);
        dress('sport','classic');
        assert.ok(!mesh.visible && toes.every(m=>!m.visible));
        assert.ok(heels.pair.every(({parts})=>parts[1].visible && parts[2].visible));
        dress('nova','bare');
        assert.ok(!mesh.visible && heels.pair.every(({group})=>!group.visible));
        for(const layer of rig.outfit.suit.children) assert.ok(gap(layer)>-.008);
    });
}

test('Gigi and Imogen keep the gusset centered in a wide straddle',()=>{
    heels.release();
    for (const name of ['Ayesha','Chopper']) for(const cut of ['gigi','imogen']) {
        rig.apply(fullPoses[name],cut);
        const {skeleton}=rig.torso[0],hip=rig.bones['DEF-spine'];
        const local=hip.matrixWorld.clone().multiply(skeleton.boneInverses[skeleton.bones.indexOf(hip)]).invert();
        const mesh=rig.outfit.suit.children[0],q=mesh.geometry.attributes.pattern;
        const points=rig.vertices(mesh);
        for(const z of [-40,-20,0,20]) {
            const edges=[];
            for(let i=0;i<q.count;i++) {
                if(Math.abs(q.getZ(i)-z)>7 || q.getY(i)<740 || q.getY(i)>790) continue;
                edges.push(points[i].clone().applyMatrix4(local).x*1000);
            }
            const left=Math.min(...edges),right=Math.max(...edges);
            assert.ok(left< -12 && right>12 && right-left<66 && Math.abs(left+right)<10,
                [name,cut,z,left,right].join(' '));
        }
    }
});

// Compare real surface edges at the same pattern height after posing.
function transverseSpan(mesh,y,side) {
    const {index,attributes:{position:p,pattern:q}}=mesh.geometry;
    const values=[];
    for(let i=0;i<index.count;i+=3) {
        const ids=[0,1,2].map(j=>index.getX(i+j));
        if(ids.every(k=>q.getW(k)===0))continue;
        for(let j=0;j<3;j++) {
            const a=ids[j],b=ids[(j+1)%3];
            if((q.getY(a)>y)===(q.getY(b)>y))continue;
            const t=(y-q.getY(a))/(q.getY(b)-q.getY(a));
            const x=q.getX(a)*(1-t)+q.getX(b)*t,z=q.getZ(a)*(1-t)+q.getZ(b)*t;
            // Exclude the separate Imogen suspender at the outside of each thigh.
            if(!side && Math.abs(x)>110)continue;
            if(z<0 || (side && side*x<=0))continue;
            values.push({x,p:new Vector3().fromBufferAttribute(p,a).lerp(new Vector3().fromBufferAttribute(p,b),t)});
        }
    }
    values.sort((a,b)=>a.x-b.x);
    return values.at(-1).p.distanceTo(values[0].p)*1000;
}

for (const cut of styles) {
    test(cut+' – Breite bei angehobenen Schultern und in der Grätsche',()=>{
        heels.release();
        function widths(frame,checkGusset) {
            rig.apply({frame},cut);
            const mesh=rig.outfit.suit.children[0];
            const values=[-1,1].map(side=>transverseSpan(mesh,1320,side));
            // Nova is continuous from waist to ankle, without a leg opening.
            if(checkGusset && cut!=='nova') for(const y of [774,788]) values.push(transverseSpan(mesh,y,0));
            return values;
        }
        const neutral=widths(1,true);
        for(const name of Object.keys(fullPoses)) {
            const straddle=['Peter Pan','Bird of Paradise','Ayesha','Chopper','Butterfly'].includes(name);
            widths(fullPoses[name].frame,straddle).forEach((width,i)=>{
                const factor=width/neutral[i];
                assert.ok(factor>=.83 && factor<=1.09,name+' '+i+' '+width+' / '+neutral[i]);
            });
        }
    });
}

test('Höhere Beinausschnitte und Imogen-Seitenbänder',()=>{
    for(const sign of [-1,1]) {
        for(const cut of ['imogen','gigi']) {
            assert.ok(cuts[cut]({x:sign*80,y:820,z:-98})<0);
            assert.ok(cuts[cut]({x:sign*25,y:850,z:-98})>0);
        }
        assert.ok(cuts.imogen({x:sign*148,y:932,z:43})>0);
        assert.ok(cuts.imogen({x:sign*169,y:800,z:48})>0);
        assert.ok(cuts.imogen({x:sign*125,y:706,z:88})>0);
    }
});

test('Gigi – schmales Rückteil, runde Übergänge und zusammenhängende Schnittteile',()=>{
    heels.release();
    const {skeleton}=rig.torso[0],hip=rig.bones['DEF-spine'];
    for(const [name,pose] of Object.entries(fullPoses)) {
        rig.apply(pose,'gigi');
        const local=hip.matrixWorld.clone().multiply(skeleton.boneInverses[skeleton.bones.indexOf(hip)]).invert();
        const mesh=rig.outfit.suit.children[0], {index}=mesh.geometry;
        const points=rig.vertices(mesh).map(p=>p.applyMatrix4(local).multiplyScalar(1000));
        const rear=points.filter(p=>p.z< -52);
        for(const [y,min,max] of [[810,37,51],[825,38,47],[845,50,64]]) {
            const row=rear.filter(p=>Math.abs(p.y-y)<3).map(p=>p.x);
            const width=Math.max(...row)-Math.min(...row);
            assert.ok(width>min && width<max,name+' Rückteil '+y+' / '+width);
        }
        // A raised thigh must not pick up a second stretch of the hip band.
        if(name==='Back Hook Spin') {
            const side=points.filter(p=>Math.abs(p.x)>105 && p.z< -20 && p.y<970);
            assert.ok(side.length && side.every(p=>p.y>890 && Math.abs(p.x)<145),name);
        }
        const parent=points.map((_,i)=>i);
        function root(i) {
            while(parent[i]!==i) i=parent[i]=parent[parent[i]];
            return i;
        }
        for(let i=0;i<index.count;i+=3) {
            const a=root(index.getX(i));
            parent[root(index.getX(i+1))]=a;
            parent[root(index.getX(i+2))]=a;
        }
        assert.equal(new Set(parent.map(root)).size,2,name+' – Top und Shorts');
    }
});

test('Gigi – Höhe und Breite beider Riemen im Beckenkoordinatensystem',()=>{
    heels.release();
    for(const name of ['Chair Spin','Fireman Spin']) {
        rig.apply(fullPoses[name],'gigi');
        const {skeleton}=rig.torso[0], hip=rig.bones['DEF-spine'];
        const local=hip.matrixWorld.clone().multiply(skeleton.boneInverses[skeleton.bones.indexOf(hip)]).invert();
        const points=rig.vertices(rig.outfit.suit.children[0]).map(p=>p.applyMatrix4(local).multiplyScalar(1000));
        for(const sign of [-1,1]) {
            const side=points.filter(p=>sign*p.x>103 && Math.abs(p.z+15)<4);
            for(const height of [897,947]) {
                const band=side.map(p=>p.y).filter(y=>Math.abs(y-height)<24);
                const width=Math.max(...band)-Math.min(...band);
                assert.ok(width>16 && width<25,name+' '+width);
            }
        }
    }
});

test('Plateaulaufsohle und Absatzfleck bleiben mattschwarz',()=>{
    for(const style of ['classic','overknee']) {
        heels.release();
        const pose=poseForFootwear(fullPoses.Cupid,style);
        rig.apply(pose);
        heels.update(pose,true,'#ff2277',style);
        for(const {parts} of heels.pair) {
            const {material,geometry}=parts[0];
            assert.equal(geometry.groups.filter(g=>g.materialIndex===1).length,2);
            assert.equal(material[0].color.getHexString(),'ff2277');
            assert.equal(material[1].color.getHexString(),'090909');
            assert.equal(material[1].roughness,1);
            assert.equal(material[1].metalness,0);
        }
        heels.release();
    }
});

test('Gigi – hintere Träger bleiben beidseits am Brustkorb',()=>{
    heels.release();
    const {skeleton}=rig.torso[0], chest=rig.bones['DEF-spine003'];
    for (const [name,pose] of Object.entries(fullPoses)) {
        rig.apply(pose,'gigi');
        const local=chest.matrixWorld.clone().multiply(skeleton.boneInverses[skeleton.bones.indexOf(chest)]).invert();
        const mesh=rig.outfit.suit.children[0], pattern=mesh.geometry.attributes.pattern;
        const vertices=rig.vertices(mesh);
        for (const side of [-1,1]) {
            const edge=vertices.filter((p,i)=>side*pattern.getX(i)>0 && pattern.getZ(i)<0 &&
                Math.abs(pattern.getY(i)-1320)<4).map(p=>side*p.applyMatrix4(local).x);
            assert.ok(edge.length && Math.max(...edge)<.135,name+' '+side);
        }
    }
});
