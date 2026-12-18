import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3, Triangle, Box3 } from '../vendor/three/three.module.js';
import { patternForMeshes, fitMeshes } from '../assets/models/wine.js';
import { radialGap, triangleGaps } from './geometry.mjs';
import { loadRig, pole } from './rig.mjs';
import { fullPoses } from './poses.js';

const rig = await loadRig();
const { meshes, bones, position: pos } = rig;

test('Export enthält das vollständige Basisnetz, UVs und normierte Gewichte', () => {
    assert.equal(Object.keys(bones).length, 73);
    assert.equal(meshes.reduce((sum, m) => sum + m.geometry.index.count / 3, 0), 21160);
    for (const mesh of meshes) {
        const { position, uv, skinIndex, skinWeight } = mesh.geometry.attributes;
        assert.equal(uv.count, position.count);
        assert.equal(skinWeight.count, position.count);
        assert.equal(skinIndex.count, position.count);
        assert.equal(skinWeight.itemSize, 4);
        for (let i = 0; i < position.count; i++) {
            let sum = 0;
            for (let j = 0; j < 4; j++) {
                const w = skinWeight.getComponent(i, j);
                assert.ok(w >= 0 && w <= 1);
                assert.ok(mesh.skeleton.bones[skinIndex.getComponent(i, j)]);
                sum += w;
            }
            assert.ok(Math.abs(sum - 1) < 1e-5);
        }
    }
});

test('Die sieben Quellframes treffen ihre Referenzpunkte auf einen Millimeter genau', () => {
    const targets = [
        ['DEF-handL', .342, .856, .045],
        ['DEF-handL', .266, 1.799, .051],
        ['DEF-footR', -.138, .475, .365],
        ['DEF-footR', -.780, .497, .055],
        ['DEF-handL', -.047, 1.993, .068],
        ['DEF-footR', .270, .600, -.235],
        ['DEF-handL', .1688, .4852, -.1435]
    ];
    targets.forEach(([key, ...xyz], i) => {
        rig.apply({frame:i+1}, 'sport');
        assert.ok(pos(key).distanceTo(new Vector3(...xyz)) < .001, key);
    });
});

test('Metallic Wine behält Stoffdicke und Schnittbreite', () => {
    rig.reset();
    const {torso} = rig;
    const pattern = patternForMeshes(torso);
    let reference;
    for (let frame = 1; frame <= rig.times.length; frame++) {
        rig.apply({frame}, 'sport');
        const { positions, ranges } = fitMeshes(pattern, torso);
        for (const {start, cols, rows, solid} of ranges) {
            if (solid) continue;
            const count = cols * rows;
            for (let i = start; i < start + count; i++) {
                const thickness = positions[i].distanceTo(positions[i + count]);
                assert.ok(Math.abs(thickness - 1.8) < .001, 'Dicke bei Punkt ' + i);
            }
        }
        const {start, cols, rows} = ranges.find(r => r.name === 'Gusset');
        const widths = Array.from({length: rows}, (_, j) => {
            const k = start + j * cols;
            let length = 0;
            for (let i = k + 1; i < k + cols; i++) length += positions[i].distanceTo(positions[i - 1]);
            return length;
        });
        reference ??= widths;
        assert.ok(widths.every((w, j) => Math.abs(w - reference[j]) < .01), 'Breite in Frame ' + frame);
        for(const piece of pattern.pieces.filter(p=>p.width)) {
            const panel=ranges.find(r=>r.name===piece.name);
            for(let j=0;j<panel.rows;j++) {
                const a=panel.start+j*panel.cols;
                assert.ok(Math.abs(positions[a].distanceTo(positions[a+panel.cols-1])-piece.width)<.01,
                    piece.name+' Breite in Frame '+frame);
            }
        }
        // Measure the scoop in the posed panel plane, including inverted frames.
        const rear=(j,i=0)=>positions[start+j*cols+(cols-1)/2+i];
        const up=rear(0).clone().sub(rear(14)).normalize();
        assert.ok(rear(0).distanceTo(rear(22))>95,'Rückteillänge '+frame);
        for(const side of [-1,1]) {
            const rise=i=>rear(0,side*i).clone().sub(rear(0)).dot(up);
            assert.ok(rise(12)>25 && rise(6)>5 && rise(6)<rise(12)*.45,'Rundung '+frame);
        }
        const cups=ranges.filter(r=>r.name.startsWith('Cup'));
        assert.equal(cups.length,2);
        if(frame===1) {
            // The rear seam starts almost vertically, then flares out into
            // the lower straps. The centre of the upper rim is recessed.
            for(const side of [-1,1]) {
                const edge=j=>positions[start+j*cols+(side>0?cols-1:0)];
                const slope=(a,b)=>side*(edge(b).x-edge(a).x)/(edge(b).y-edge(a).y);
                assert.ok(slope(22,18)<.25);
                assert.ok(slope(5,3)>1.5);
                assert.ok(edge(0).y-positions[start+(cols-1)/2].y>12);
            }
            const [a,b]=cups.map(r=>positions[r.start+7*r.cols]);
            assert.ok(b.x-a.x>40,'Offener Steg zwischen beiden Cups');
        }
    }
});

test('Bird of Paradise · Ellenbogen relativ zum Brustkorb, Split unverändert', () => {
    rig.reset();
    const chest = bones['DEF-spine003'];
    const rest = chest.matrixWorld.clone();
    // Frame 6 carries the original split before the arm correction.
    rig.apply({frame:6}, 'sport');
    const split = Object.fromEntries(Object.keys(bones)
        .filter(key => /^DEF-(thigh|shin|foot)[LR]$/.test(key))
        .map(key => [key, pos(key)]));
    rig.apply(fullPoses['Bird of Paradise'], 'sport');
    const toRest = rest.multiply(chest.matrixWorld.clone().invert());
    for (const side of ['L','R']) {
        const dir = pos('DEF-forearm' + side).sub(pos('DEF-upper_arm' + side)).transformDirection(toRest);
        // Three.js uses +Z towards the front of the neutral figure.
        const back = Math.asin(-dir.z) * 180 / Math.PI;
        assert.ok(back > 0 && back < (side === 'L' ? 16 : 29), side + ' ' + back);
        assert.ok(dir.y > .7);
        for (const limb of ['thigh', 'shin', 'foot']) {
            const name = 'DEF-' + limb + side;
            const original = split[name];
            assert.ok(pos(name).distanceTo(original) < .0001, name);
        }
    }
});

// Measure on skinned GLB triangles. Identify a patch by its dominant summed weights.
function poleGaps(pose) {
    rig.apply(pose, 'sport');
    const gaps = {};
    for (const mesh of meshes) {
        const { skinIndex, skinWeight } = mesh.geometry.attributes;
        const verts = rig.vertices(mesh);
        const distances = triangleGaps(mesh, verts, pole);
        distances.forEach((gap, i) => {
            if (gap > .03) return;
            const weights = {};
            const triangle = [];
            for (let k = 0; k < 3; k++) {
                const v = mesh.geometry.index.getX(3 * i + k);
                triangle.push(verts[v]);
                for (let j = 0; j < 4; j++) {
                    const name = mesh.skeleton.bones[skinIndex.getComponent(v, j)].name.slice(4);
                    weights[name] = (weights[name] ?? 0) + skinWeight.getComponent(v, j);
                }
            }
            const key = Object.keys(weights).sort((a,b) => weights[b] - weights[a])[0];
            gaps[key] = Math.min(gaps[key] ?? Infinity, gap * 1000);
            // Clip triangles to bands separated by 12 cm. Adjacent triangles
            // can share the closest point but have different centroid heights.
            if (mesh.material.name === 'Petrol') {
                const band = (bottom, top) => 1000 * radialGap(triangle, { ...pole, bottom, top });
                gaps.back = Math.min(gaps.back ?? Infinity, band(1.395, 1.44));
                if (key === 'spine002')
                    gaps.waist = Math.min(gaps.waist ?? Infinity, band(1.23, 1.275));
            }
        });
    }
    return gaps;
}

function checkPatch(gaps, name, min, max) {
    const mm = gaps[name];
    assert.ok(mm >= min && mm <= max, name + ' gap in mm ' + mm);
}

// Approximate contact by measuring vertices against the opposing surface.
// This is an upper bound on the gap and does not rule out intersections.
function handGap() {
    const hands = {L: [], R: []};
    for (const mesh of meshes) {
        const { index, attributes: { skinIndex, skinWeight } } = mesh.geometry;
        const points = new Map();
        for (let i = 0; i < skinIndex.count; i++) {
            let j = 0;
            for (let k = 1; k < 4; k++)
                if (skinWeight.getComponent(i, k) > skinWeight.getComponent(i, j)) j = k;
            const name = mesh.skeleton.bones[skinIndex.getComponent(i, j)].name;
            const side = /^DEF-(?:hand|palm|f_|thumb).*([LR])$/.exec(name)?.[1];
            if (side) points.set(i, {side, p: mesh.localToWorld(mesh.getVertexPosition(i, new Vector3()))});
        }
        for (let i = 0; i < index.count; i += 3) {
            const a = points.get(index.getX(i));
            if (!a) continue;
            const b = points.get(index.getX(i + 1)), c = points.get(index.getX(i + 2));
            if (b?.side === a.side && c?.side === a.side)
                hands[a.side].push(new Triangle(a.p, b.p, c.p));
        }
    }
    let best = Infinity;
    const near = new Vector3(), box = new Box3();
    for (const [source, target] of [[hands.L, hands.R], [hands.R, hands.L]]) {
        const vertices = new Set(source.flatMap(t => [t.a, t.b, t.c]));
        for (const triangle of target) {
            box.setFromPoints([triangle.a, triangle.b, triangle.c]);
            for (const v of vertices) {
                if (box.distanceToPoint(v) >= best) continue;
                triangle.closestPointToPoint(v, near);
                best = Math.min(best, near.distanceTo(v));
            }
        }
    }
    return best * 1000;
}

test('Peter Pan · Griff, Rücken, Taille und rechtes Bein an der 44-mm-Pole', () => {
    const g = poleGaps(fullPoses['Peter Pan']);
    for (const key of ['palm04L','thumb03L','f_index03L','f_middle03L','f_ring03L','f_pinky03L'])
        checkPatch(g, key, -4, 1);
    checkPatch(g, 'back', -.5, .5);
    checkPatch(g, 'spine002', -5, -2);
    checkPatch(g, 'waist', -5, -2);
    checkPatch(g, 'shinR001', -5, 0);
    checkPatch(g, 'thighR', -5, 0);
    assert.ok(Object.values(g).every(p => p > -5));
    const arm = pos('DEF-handL').sub(pos('DEF-upper_armL'));
    assert.ok(arm.angleTo(new Vector3(0, 1, 0)) < 8 * Math.PI / 180);
    const knee = pos('DEF-shinR'), ankle = pos('DEF-footR');
    const flexion = knee.clone().sub(pos('DEF-thighR')).angleTo(ankle.clone().sub(knee)) * 180 / Math.PI;
    assert.ok(Math.abs(flexion - 122) < 1, 'Kniebeugung ' + flexion);
    assert.ok(knee.x < 0 && ankle.x > 0 && knee.z < -.022 && ankle.z < -.022);
    assert.ok(pos('DEF-thighR').z > .022);
});

test('Bird of Paradise · invertierter Split und fünf Poleregionen im Webexport', () => {
    const g = poleGaps(fullPoses['Bird of Paradise']);
    assert.ok(handGap() < 1, 'Hände mehr als 1 mm auseinander');
    for (const key of ['thighR001','breastR','spine003','upper_armL001','forearmL'])
        checkPatch(g, key, -1, 2);
    assert.ok(Object.values(g).every(p => p >= -1));
    const leg = side => pos('DEF-foot' + side).sub(pos('DEF-thigh' + side));
    assert.ok(leg('L').angleTo(leg('R')) > 165 * Math.PI / 180);
    assert.ok(pos('DEF-spine006').y < pos('DEF-thighR').y);
    assert.ok(leg('L').y > 0 && leg('R').y < 0);
});
