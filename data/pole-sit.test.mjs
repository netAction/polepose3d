import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Quaternion, Ray, Vector3 } from '../vendor/three/three.module.js';
import { fullPoses } from './poses.js';
import { loadRig, pole } from './rig.mjs';
import { preparePoleCheck } from './pole-contacts.mjs';

const load = name => JSON.parse(readFileSync(
    new URL('./work/pole-sit/1/run-1/' + name + '.json', import.meta.url)
));
const sit = fullPoses['Pole Sit'];
const targets = load('targets');
const up = new Vector3(0, 1, 0);
const local = v => v.applyAxisAngle(up, -targets.yawRad);

test('Pole Sit behält den geschlossenen linken Griff und beide Druckflächen', async () => {
    const rig = await loadRig();
    rig.apply(load('ik').preCorrective, 'editor');
    assert.deepEqual(rig.snapshot().bones, sit.bones);
    assert.deepEqual(sit, load('candidate'));
    rig.apply(sit, 'viewer');
    const check = preparePoleCheck(rig, targets.poleContacts)();
    assert.ok(check.depthCheckPassed);
    assert.deepEqual(check.contacts.map(c => c.id),
        ['L-palm', 'L-fingers', 'L-thumb', 'L-thigh', 'R-thigh']);
    for (const contact of check.contacts) {
        assert.equal(contact.status, 'ok', contact.id);
        assert.equal(contact.targetErrorMm, 0, contact.id);
    }
    const grip = targets.grip;
    const rotation = rig.bones.handL.getWorldQuaternion(new Quaternion());
    const axis = new Vector3(...grip.up).applyQuaternion(rotation);
    assert.ok(axis.angleTo(up) <= Math.PI / 60);
    for (const distance of grip.axisWindow) {
        const point = new Vector3(...grip.axisOrigin).applyQuaternion(rotation)
            .add(rig.position('handL')).addScaledVector(axis, distance);
        assert.ok(Math.hypot(point.x, point.z) <= .001);
    }
});

test('Pole Sit führt die Stange zwischen den Oberschenkeln und vor dem Becken', async () => {
    const rig = await loadRig();
    rig.apply(sit, 'viewer');
    const body = rig.meshes.find(m => m.name === 'Body');
    const points = rig.vertices(body).map(local);
    const indices = body.geometry.index.array;
    const bone = i => body.skeleton.bones[body.geometry.attributes.skinIndex.getX(i)].name;
    for (const y of targets.opposed.heights) {
        const ray = new Ray(new Vector3(-.4, y, 0), new Vector3(1, 0, 0));
        for (const [side, sign] of [['L', 1], ['R', -1]]) {
            const cuts = [];
            for (let i = 0; i < indices.length; i += 3) {
                const face = [indices[i], indices[i + 1], indices[i + 2]];
                if (!face.some(k => bone(k) === 'thigh' + side)) continue;
                const hit = ray.intersectTriangle(...face.map(k => points[k]), false, new Vector3());
                if (hit) cuts.push(hit.x * sign);
            }
            assert.ok(cuts.length >= 2 && Math.min(...cuts) > 0 && Math.max(...cuts) > pole.radius);
        }
    }
    const p = name => local(rig.position(name));
    assert.ok(sit.meta.heelsActive);
    for (const side of ['L', 'R']) assert.ok(p('thigh' + side).z < -.13);
    for (const name of ['thigh', 'shin', 'foot']) {
        assert.ok(p(name + 'L').y > p(name + 'R').y);
        assert.ok(p(name + 'L').x > p(name + 'R').x);
    }
    assert.ok(p('handR').x < p('forearmR').x);
    assert.ok(p('forearmL').z > p('upper_armL').z);
});
