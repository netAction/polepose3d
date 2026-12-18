import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadRig, pole } from './rig.mjs';
import { fullPoses } from './poses.js';
import { triangleGaps } from './geometry.mjs';

const rig = await loadRig();
const ref = JSON.parse(readFileSync(new URL('./rig-reference.json',import.meta.url)));
const point = key => rig.position('DEF-'+key);

// Identify the dominant surface region for regression checks. This does
// not replace the per-triangle contact assignments of preparePoleCheck.
function distances() {
    const gaps = {}, floor = {}, contact = {};
    for (const mesh of rig.torso) {
        const points = rig.vertices(mesh);
        const {index,attributes:{skinIndex,skinWeight}} = mesh.geometry;
        const names = points.map((p,i) => {
            let k = 0;
            for (let j=1; j<4; j++)
                if (skinWeight.getComponent(i,j)>skinWeight.getComponent(i,k)) k=j;
            const key = mesh.skeleton.bones[skinIndex.getComponent(i,k)].name.slice(4)
                .replace(/^(f_.*|palm.*|thumb.*)(L|R)$/, 'digits$2');
            floor[key] = Math.min(floor[key] ?? Infinity, p.y - pole.bottom);
            return key;
        });
        triangleGaps(mesh,points,pole).forEach((gap,i)=>{
            const key = names[index.getX(i*3)];
            if (gap<=.002 && (key==='thighL001' || key==='shinL')) {
                const center=points[index.getX(i*3)].clone()
                    .add(points[index.getX(i*3+1)]).add(points[index.getX(i*3+2)]).divideScalar(3);
                (contact[key]??=[]).push(center);
            }
            gaps[key] = Math.min(gaps[key] ?? Infinity,gap);
        });
    }
    return { gaps, floor, contact };
}

test('Eine Figur, 16 unterschiedliche Standbilder, keine alten Winkel',()=>{
    assert.equal(Object.keys(rig.bones).length,73);
    assert.equal(new Set(Object.values(fullPoses).map(p=>p.frame)).size,16);
    assert.equal(rig.torso.reduce((n,m)=>n+m.geometry.index.count/3,0),21160);
    assert.throws(()=>rig.apply({frame:0}));
    assert.throws(()=>rig.apply({frame:rig.times.length+1}));
    assert.throws(()=>rig.apply({bones:{}}));
});

const anchors = {
    'Back Hook Spin':['digitsL','digitsR','thighL001','shinL'],
    'Hello Boys (Wrist Sit)':['digitsL','digitsR','thighL'],
    'Bird of Paradise':['thighR001','spine003','upper_armL001','forearmL'],
    'Forearm Stand':['shinL001','shinR001'],
    'Pole Sit':['digitsL','thighR','thighL'],
    'Peter Pan':['digitsL','spine002','thighR','shinR'],
    'Jasmine':['digitsL','shinR','thighR001','thighL'],
    'Cupid':['thighR001','shinR','toeL'],
    'Ayesha':['digitsL','digitsR'],
    'Chair Spin':['digitsL','digitsR'],
    'Front Hook Spin':['digitsL','digitsR','thighL001','shinL'],
    'Fireman Spin':['digitsL','digitsR','shinL001','shinR001'],
    'Crucifix':['thighL001','thighR001','shinL','shinR'],
    'Inverted Crucifix':['thighL001','thighR001','shinL','shinR'],
    'Chopper':['digitsL','digitsR'],
    'Butterfly':['digitsL','digitsR','thighL001','shinL']
};
for (const [name,pose] of Object.entries(fullPoses)) {
    test(name+' · Rigify, Kontaktregionen, Bühne und Wechsel des Outfits',()=>{
        rig.apply(pose);
        const suit = rig.suit;
        assert.ok(suit.visible && rig.torso.every(m=>m.material===rig.skin));
        const geometry = suit.geometry;
        const points = rig.vertices(suit);
        assert.equal(geometry.index.count/3,32960);
        assert.ok(points.every(p=>Number.isFinite(p.lengthSq()) && p.y>pole.bottom));
        // Track the two existing contacts with the pole separately.
        const clothGap = Math.min(...triangleGaps(suit,points,pole));
        const baseline = {'Peter Pan':-.0076,'Bird of Paradise':-.0035};
        assert.ok(clothGap >= (baseline[name] ?? 0));
        for (const {joints,lengths} of Object.values(ref.chains)) {
            const [a,b,c] = joints.map(rig.position);
            assert.ok(Math.abs(a.distanceTo(b)-lengths[0])<.00001);
            assert.ok(Math.abs(b.distanceTo(c)-lengths[1])<.00001);
        }
        const {gaps,floor,contact} = distances();
        assert.ok(Math.min(...Object.values(floor))>=0);
        assert.ok(Math.min(...Object.values(gaps))>=-.012);
        for (const k of anchors[name]) assert.ok(gaps[k]<=.002,k+' '+gaps[k]);
        if (name==='Front Hook Spin') {
            // Close to the pole on the same side is not a knee hook.
            const mean=ps=>ps.reduce((a,p)=>a.add(p),ps[0].clone().setScalar(0)).divideScalar(ps.length);
            const thigh=mean(contact.thighL001), calf=mean(contact.shinL);
            assert.ok(thigh.y>calf.y+.035);
            assert.ok(thigh.setY(0).dot(calf.setY(0))<0);
            const hip=point('thighL').setY(0), knee=point('shinL').setY(0);
            assert.ok(hip.dot(knee)<0);
            assert.ok(gaps.upper_armL>0 && gaps.upper_armL001>0);
        }
        if (name==='Back Hook Spin') {
            assert.ok(Math.abs(point('forearmL').y-point('thighL').y)<.015);
            assert.ok(point('handR').y > point('spine006').y);
        }
        if (name==='Forearm Stand') {
            for (const key of ['digitsL','digitsR','forearmL','forearmR']) assert.ok(floor[key] < .002);
            assert.ok(floor.spine006>.02);
        }
        if (name==='Pole Sit') assert.ok(point('thighL').y>point('thighR').y);
        if (name==='Jasmine') assert.ok(point('shinR').y>point('thighR').y);
        if (name==='Bird of Paradise') {
            const leg = s=>point('foot'+s).sub(point('thigh'+s));
            assert.ok(leg('L').angleTo(leg('R'))>165*Math.PI/180);
        }
        const wrist=point('handL');
        rig.reset();
        rig.apply(pose,'sport');
        assert.ok(!suit.visible && rig.sport.every(mat=>rig.torso.some(m=>m.material===mat)));
        assert.ok(wrist.distanceTo(point('handL'))<1e-6);
        rig.apply(pose);
        assert.equal(rig.suit.geometry,geometry);
    });
}
