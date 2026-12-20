import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadRig, pole } from '../tools/rig.mjs';
import { fullPoses } from '../data/poses.js';
import { radialGap, triangleGaps } from '../tools/geometry.mjs';

const rig = await loadRig();
const chains = ['L','R'].flatMap(side=>[
    {joints:['upper_arm','forearm','hand'].map(k=>'DEF-'+k+side), lengths:[.25432675,.2407863]},
    {joints:['thigh','shin','foot'].map(k=>'DEF-'+k+side), lengths:[.40224495,.3803498]}
]);
const point = key => rig.position('DEF-'+key);

// Identify the dominant surface region for regression checks. This does
// not replace the per-triangle contact assignments of preparePoleCheck.
function distances() {
    let crown=-Infinity;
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
            if (key==='spine006') crown=Math.max(crown,p.y);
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
    return { gaps, floor, contact, crown };
}

test('Eine Figur, nur belegte Galerieframes und Neutralstellung',()=>{
    assert.equal(Object.keys(rig.bones).length,73);
    const used = [1,...Object.values(fullPoses).flatMap(p=>p.heelFrame?[p.frame,p.heelFrame]:[p.frame])];
    assert.deepEqual(used.sort((a,b)=>a-b),Array.from(rig.times,(_,i)=>i+1));
    assert.equal(new Set(Object.values(fullPoses).map(p=>p.frame)).size,18);
    assert.equal(rig.torso.reduce((n,m)=>n+m.geometry.index.count/3,0),21160);
    assert.throws(()=>rig.apply({frame:0}));
    assert.throws(()=>rig.apply({frame:rig.times.length+1}));
    assert.throws(()=>rig.apply({bones:{}}));
});

const anchors = {
    'Back Hook Spin':['digitsL','digitsR','thighL001','shinL','upper_armL'],
    'Hello Boys (Wrist Sit)':['digitsL','digitsR','thighL'],
    'Bird of Paradise':['thighR001','spine003','upper_armL001','forearmL'],
    'Forearm Stand':['shinL001','shinR001','spine'],
    'Pole Sit':['digitsL','thighR','thighL'],
    'Peter Pan':['digitsL','spine002','thighR','shinR'],
    'Jasmine':['digitsL','shinR','thighR001','thighL'],
    'Cupid':['thighR001','shinR','toeL'],
    'Ayesha':['digitsL','digitsR'],
    'Inverted Pencil':['digitsL','digitsR'],
    'Chair Spin':['digitsL','digitsR'],
    'Front Hook Spin':['digitsL','digitsR','thighL001','shinL'],
    'Fireman Spin':['digitsL','digitsR','thighL001','thighR001','shinL','shinR','shinL001','shinR001','forearmL','forearmL001'],
    'Crucifix':['thighL001','thighR001','shinL','shinR'],
    'Inverted Crucifix':['thighL001','thighR001','shinL','shinR'],
    'Chopper':['digitsL','digitsR'],
    'Extended Butterfly':['digitsL','digitsR','shinL001'],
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
        for (const {joints,lengths} of chains) {
            const [a,b,c] = joints.map(rig.position);
            assert.ok(Math.abs(a.distanceTo(b)-lengths[0])<.00001);
            assert.ok(Math.abs(b.distanceTo(c)-lengths[1])<.00001);
        }
        const {gaps,floor,contact,crown} = distances();
        assert.ok(Math.min(...Object.values(floor))>=0);
        assert.ok(Math.min(...Object.values(gaps))>=-.012);
        for (const k of anchors[name]) assert.ok(gaps[k]<=.002,k+' '+gaps[k]);
        if (name==='Inverted Pencil') {
            const middle=k=>point(k+'L').lerp(point(k+'R'),.5);
            const up=point('footL').set(0,1,0);
            const degrees=(a,b)=>a.angleTo(b)*180/Math.PI;
            assert.ok(degrees(middle('thigh').sub(middle('upper_arm')),up)<10);
            assert.ok(point('handR').y-point('handL').y>.7);
            assert.ok(point('footL').distanceTo(point('footR'))<.12);
            assert.ok(Math.abs(point('footL').y-point('footR').y)<.015);
            for(const side of ['L','R']) {
                const hip=point('thigh'+side), knee=point('shin'+side), ankle=point('foot'+side);
                assert.ok(degrees(knee.clone().sub(hip),up)<9);
                assert.ok(degrees(knee.clone().sub(hip),ankle.clone().sub(knee))<4);
                assert.ok(point('toe'+side).y>ankle.y);
                const elbow=point('forearm'+side);
                const bend=degrees(elbow.clone().sub(point('upper_arm'+side)),point('hand'+side).sub(elbow));
                assert.ok(side==='L' ? bend<5 : bend>15 && bend<55);
            }
            for(const [region,gap] of Object.entries(gaps))
                assert.ok(/^(digits|hand)/.test(region) ? gap>=-.003 : gap>.005,region);
        }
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
            assert.ok(Math.abs(point('f_middle02L').y-crown)<.01);
            assert.ok(point('forearmL').y>point('upper_armL').y);
            assert.ok(point('handR').y > point('spine006').y);
            const elbow=point('forearmR');
            const upper=elbow.clone().sub(point('upper_armR'));
            assert.ok(upper.angleTo(point('handR').sub(elbow))<2*Math.PI/180);
            assert.ok(point('upper_armR').y-point('upper_armL').y<.13);
            assert.ok(point('spine006').x<-.10);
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

// Measure horizontal strips on the actual skinned triangles, in millimetres.
function profile(name) {
    rig.apply(fullPoses[name]);
    const near=[];
    for (const mesh of rig.torso) {
        const points=rig.vertices(mesh), ids=mesh.geometry.index.array;
        for(let i=0;i<ids.length;i+=3) {
            const tri=[points[ids[i]],points[ids[i+1]],points[ids[i+2]]];
            if (tri.some(p=>Math.hypot(p.x,p.z)<.06)) near.push(tri);
        }
    }
    return (mm,side=0)=>{
        const band={radius:pole.radius,bottom:(mm-.1)/1000,top:(mm+.1)/1000};
        return 1000*Math.min(...near.filter(tri=>tri[0].x*side>=0).map(tri=>radialGap(tri,band)));
    };
}

test('Cupid und Fireman Spin – durchgehende Kontaktstrecken',()=>{
    for (const [name,start,end] of [['Cupid',360,530],['Fireman Spin',1570,1680]]) {
        const gap=profile(name);
        for(let y=start;y<=end;y+=10) {
            const d=gap(y);
            assert.ok(d>=0 && d<=2,name+' '+y+' mm, Abstand '+d);
        }
    }
});

for (const [name,up] of [['Crucifix',1],['Inverted Crucifix',-1]]) {
    test(name+' – freie Knie zwischen zwei langen Kontaktstrecken',()=>{
        const gap=profile(name);
        assert.ok(point('footL').z*point('footR').z<0);
        for(const [side,sign] of [['L',1],['R',-1]]) {
            const knee=point('shin'+side), hip=point('thigh'+side), foot=point('foot'+side);
            const angle=knee.clone().sub(hip).angleTo(foot.sub(knee))*180/Math.PI;
            assert.ok(angle>5 && angle<30);
            const at=dy=>gap(knee.y*1000+up*dy,sign);
            for(const y of [-10,0,10]) assert.ok(at(y)>2);
            for(const [from,to] of [[40,120],[-190,-120]]) {
                for(let y=from;y<=to;y+=10) assert.ok(at(y)<=2,side+' '+y+' mm, Abstand '+at(y));
            }
        }
    });
}

test('Fireman Spin - freie Knie und beidseitige Kontakte',()=>{
    const gap=profile('Fireman Spin');
    for(const [side,sign] of [['L',1],['R',-1]]) {
        const knee=point('shin'+side).y*1000;
        const at=dy=>gap(knee+dy,sign);
        for(const y of [-10,0,10]) assert.ok(at(y)>2,side+' knee '+at(y));
        for(const y of [25,30,35,40]) assert.ok(at(y)<=2,side+' thigh '+at(y));
        for(let y=-200;y<=-90;y+=10) assert.ok(at(y)<=2,side+' '+y+' mm, Abstand '+at(y));
    }
});

test('Fireman Spin, Chair Spin und Hello Boys – gestrecktere Handgelenke',()=>{
    for(const [name,side,max] of [['Fireman Spin','L',50],['Chair Spin','L',34],['Chair Spin','R',26],['Hello Boys (Wrist Sit)','R',5]]) {
        rig.apply(fullPoses[name]);
        const wrist=point('hand'+side);
        const angle=wrist.clone().sub(point('forearm'+side)).angleTo(point('f_middle01'+side).sub(wrist));
        assert.ok(angle*180/Math.PI<max,name+' '+side);
    }
});
