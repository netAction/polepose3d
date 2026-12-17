import test from 'node:test';
import assert from 'node:assert/strict';
import { loadRig, pole } from './rig.mjs';
import { triangleGaps } from './geometry.mjs';
import { fullPoses } from './poses.js';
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
        assert.ok(hip(918)<0 && hip(948)>0 && hip(885)>0);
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
            rig.apply(pose,cut);
            heels.update(pose,style!=='bare','#741332',style);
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
