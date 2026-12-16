import test from 'node:test';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { Euler, Quaternion } from '../vendor/three/three.module.js';
import { fullPoses } from './poses.js';
import { loadRig, xyz } from './rig.mjs';
import { axialTwistRad } from './geometry.mjs';
import { preparePoleCheck } from './pole-contacts.mjs';

const bird = fullPoses['Bird of Paradise'];

test('Bird of Paradise hält die fünf Kontakte bei reduzierter Längsdrehung', async () => {
    const rig = await loadRig();
    const url = new URL('./work/bird-of-paradise/1/run-2/targets.json', import.meta.url);
    const { poleContacts } = JSON.parse(readFileSync(url));
    rig.apply(bird, 'viewer');
    const { depthCheckPassed, contacts } = preparePoleCheck(rig, poleContacts)();
    assert.ok(depthCheckPassed);
    assert.equal(contacts.length, 5);
    for (const contact of contacts) assert.equal(contact.status, 'ok', contact.id);

    // Regressionsgrenzen für diese Figur relativ zur GLB-Ruhelage.
    for (const [name, max] of [['thighR', 45], ['upper_armR', 110]]) {
        const bone = rig.bones[name];
        const rest = new Quaternion().setFromEuler(new Euler(...xyz(rig.rest[name]), bone.rotation.order));
        const angle = axialTwistRad(rest, bone.quaternion, bone.children[0].position);
        assert.ok(Math.abs(angle) * 180 / Math.PI < max, name);
    }
});

test('Die Formkorrektur ist beim Posewechsel reversibel und summiert sich nicht', async () => {
    const rig = await loadRig();
    function surface(pose) {
        rig.apply(pose, 'viewer');
        return rig.meshes.flatMap(m => rig.vertices(m).flatMap(xyz));
    }
    const others = Object.values(fullPoses).filter(p => p !== bird);
    const before = others.map(surface);
    const raw = surface({ ...bird, meta: { ...bird.meta, shape: undefined } });
    const shaped = surface(bird);
    assert.notDeepEqual(shaped, raw);
    for (const [i, pose] of others.entries()) {
        assert.deepEqual(surface(pose), before[i]);
        assert.deepEqual(surface(bird), shaped);
    }
    assert.deepEqual(surface(bird), shaped);
});
