import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Frustum, Matrix4, PerspectiveCamera, Vector3 } from '../vendor/three/three.module.js';
import { stageHeight } from '../assets/stage.js';
import { fullPoses } from './poses.js';
import { loadRig, xyz } from './rig.mjs';
import { preparePoleCheck } from './pole-contacts.mjs';

const stand = fullPoses['Forearm Stand'];
const load = name => JSON.parse(readFileSync(
    new URL('./work/forearm-stand/1/run-1/' + name + '.json', import.meta.url)
));
const target = load('targets');

test('Unterarmstand mit Heels hat beidseitige Auflage und freie Kopfhöhe', async () => {
    const rig = await loadRig();
    rig.apply(load('ik').preCorrective, 'editor');
    assert.deepEqual(rig.snapshot().bones, stand.bones);
    assert.deepEqual(stand, load('candidate'));
    rig.apply(stand, 'viewer');
    assert.ok(stand.meta.heelsActive);
    const body = rig.meshes.find(m => m.name === 'Body');
    const skin = rig.vertices(body);
    const hair = rig.vertices(rig.meshes.find(m => m.name === 'Hair'));
    const head = skin.filter((_, i) =>
        body.skeleton.bones[body.geometry.attributes.skinIndex.getX(i)].name === 'spine006');
    assert.ok(head.length && hair.length);
    assert.ok([...head, ...hair].every(v => v.y > stageHeight + .01));
    assert.ok(rig.meshes.every(m => rig.vertices(m).every(v => v.y >= stageHeight)));
    for (const [side, areas] of Object.entries(target.deck.patches)) {
        const support = {};
        for (const [name, area] of Object.entries(areas)) {
            const lowest = area.vertices.map(i => skin[i]).reduce((a, b) => a.y < b.y ? a : b);
            assert.ok(lowest.y <= stageHeight + .002, side + ' ' + name);
            assert.ok(Math.hypot(lowest.x, lowest.z) < target.deck.apothem);
            support[name] = lowest;
        }
        assert.ok(support.prox.distanceTo(support.dist) >= .2);
    }
});

test('Beide Waden führen an der Pole und das Becken liegt vor den Schultern', async () => {
    const rig = await loadRig();
    rig.apply(stand, 'viewer');
    const result = preparePoleCheck(rig, target.poleContacts)();
    assert.ok(result.depthCheckPassed);
    assert.deepEqual(result.contacts.map(c => c.id), ['WADE-L', 'WADE-R']);
    for (const c of result.contacts) assert.equal(c.status, 'ok');
    const center = name => rig.position(name + 'L').lerp(rig.position(name + 'R'), .5)
        .applyAxisAngle(new Vector3(0, 1, 0), -target.yawRad);
    const hip = center('thigh'), shoulder = center('upper_arm');
    assert.ok(hip.y - shoulder.y >= .38 && hip.z - shoulder.z >= .10);
    assert.ok(center('foot').z < 0 && hip.z - center('shin').z >= .16);
});

test('Die seitlichen Haarsträhnen werden nur im Unterarmstand angepasst', async () => {
    const rig = await loadRig();
    const hair = rig.meshes.find(m => m.name === 'Hair');
    function surface(pose) {
        rig.apply(pose, 'viewer');
        return rig.vertices(hair).flatMap(xyz);
    }
    const bird = fullPoses['Bird of Paradise'];
    const before = surface(bird);
    const raw = surface({ ...stand, meta: { ...stand.meta, shape: undefined } });
    const adjusted = surface(stand);
    assert.notDeepEqual(adjusted, raw);
    assert.deepEqual(surface(bird), before);
    assert.deepEqual(surface(stand), adjusted);
});

test('Nach dem Pole Sit bleiben die Heels beim Drehen des Unterarmstands im Bild', async () => {
    const rig = await loadRig();
    const shoes = rig.meshes.find(m => m.name === 'Shoes');
    rig.apply(fullPoses['Pole Sit'], 'viewer');
    shoes.computeBoundingSphere(); // Wie nach dem ersten Rendern mit Heels.
    rig.apply(stand, 'viewer');
    assert.ok(shoes.visible);
    const points = rig.vertices(shoes);
    const frustum = new Frustum();
    const projection = new Matrix4();
    // Gegenläufige Kameradrehung entspricht dem Drehen der Figur um die Pole.
    for (const width of [555, 867]) {
        const camera = new PerspectiveCamera(45, width / 765, .1, 30);
        const distance = 3.6 / Math.min(camera.aspect / .85, 1);
        for (let degrees = 0; degrees < 360; degrees++) {
            const angle = degrees * Math.PI / 180;
            camera.position.set(-distance * Math.sin(angle), 1.35, distance * Math.cos(angle));
            camera.lookAt(0, 1.1, 0);
            camera.updateMatrixWorld();
            frustum.setFromProjectionMatrix(projection.multiplyMatrices(
                camera.projectionMatrix, camera.matrixWorldInverse));
            assert.ok(points.every(p => frustum.containsPoint(p)), 'Bildausschnitt bei ' + degrees + '°');
            assert.ok(frustum.intersectsObject(shoes), 'Heels ausgeblendet bei ' + degrees + '°');
        }
    }
});
