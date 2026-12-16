import test from 'node:test';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from '../vendor/three/three.module.js';
import { contactLimits, preparePoleCheck } from './pole-contacts.mjs';
import { BufferGeometry, Float32BufferAttribute } from '../vendor/three/three.module.js';
import { loadRig, pole } from './rig.mjs';
import { axialTwistRad, twoBoneSeed, radialGap, triangleGaps } from './geometry.mjs';

const v = (x, y, z) => new Vector3(x, y, z);
const close = (x, y, eps = 1e-8) => assert.ok(Math.abs(x - y) < eps, x + ' != ' + y);

test('IK erhält beide Segmentlängen, weist falsche Reichweite und unklare Richtung zurück', () => {
    const a = v(0, 0, 0), b = v(3, 0, 0), h = v(1, -1, 0);
    const { joint } = twoBoneSeed(a, b, h, 2, 2.5);
    close(joint.distanceTo(a), 2);
    close(joint.distanceTo(b), 2.5);
    assert.ok(joint.y < 0);
    assert.throws(() => twoBoneSeed(a, b, h, 1, 1));
    assert.throws(() => twoBoneSeed(a, b, b, 2, 2));
    assert.ok(twoBoneSeed(a, b, h, 2, 1).singular);
});

test('Swing und Twist bleiben auch bei geneigter Ruhelage getrennt', () => {
    const x = v(1, 0, 0), y = v(0, 1, 0);
    const rest = new Quaternion().setFromAxisAngle(x, 0.3);
    const swing = rest.clone().multiply(new Quaternion().setFromAxisAngle(x, 1.8));
    close(axialTwistRad(rest, swing, y), 0);
    close(axialTwistRad(rest, swing.multiply(new Quaternion().setFromAxisAngle(y, -3.1)), y), -3.1);
    assert.throws(() => axialTwistRad(rest, rest.clone().multiply(new Quaternion().setFromAxisAngle(x, Math.PI)), y));
});

test('Stange trifft Dreieck auch bei freien Eckpunkten, Höhenintervall gilt', () => {
    const tri = [v(-1, 1, 1), v(1, 1, 1), v(0, 1, -1)];
    close(radialGap(tri, pole), -pole.radius);
    close(radialGap([v(0.022, 1, -1), v(0.022, 1, 1), v(1, 1, 0)], pole), 0);
    assert.equal(radialGap(tri.map(p => p.clone().setY(5)), pole), Infinity);
    close(radialGap([v(0, 0, 0), v(1, 1, 0), v(1, 1, 1)], pole), pole.bottom - pole.radius);
});

test('GLB, Editor-Korrekturen und Viewer bleiben unterscheidbar und reproduzierbar', async () => {
    const rig = await loadRig();
    const reset = rig.snapshot();
    assert.equal(Object.keys(reset.bones).length, 43);
    const wrist = rig.position('handR');
    rig.apply({ ...reset, bones: {} }, 'viewer');
    close(wrist.distanceTo(rig.position('handR')), 0.04269036, 1e-7);
    rig.apply(reset, 'viewer');
    close(wrist.distanceTo(rig.position('handR')), 0);
    for (const heels of [true, false]) {
        rig.reset(heels);
        const input = rig.snapshot();
        input.globalRotation.z = 0.312;
        input.globalPosition.x += 0.03;
        input.bones.upper_armL.x += 0.1;
        input.bones.handR.y += 0.3;
        rig.apply(input, 'editor');
        const result = rig.snapshot();
        close(result.bones.shoulderL.x - reset.bones.shoulderL.x, 0.015);
        close(result.bones.forearmR.y - reset.bones.forearmR.y, 0.15);
        const before = rig.meshes.map(m => rig.vertices(m));
        rig.apply(JSON.parse(JSON.stringify(result)), 'viewer');
        for (const [k, mesh] of rig.meshes.entries()) {
            const vertices = rig.vertices(mesh);
            assert.ok(vertices.every((p, i) => p.distanceTo(before[k][i]) < 1e-8));
            assert.equal(triangleGaps(mesh, vertices, pole).length, mesh.geometry.index.count / 3);
            if (mesh.name === 'Shoes') assert.equal(mesh.visible, heels);
        }
    }
});

test('30 Flächenanker lassen sich auf dem richtigen Bein rekonstruieren', async () => {
    const ref = JSON.parse(readFileSync(new URL('./rig-reference.json', import.meta.url)));
    const rig = await loadRig();
    rig.reset(false);
    const mesh = rig.meshes.find(m => m.name === 'Body');
    const points = rig.vertices(mesh), index = mesh.geometry.index.array;
    for (const [side, regions] of Object.entries(ref.surfaceSeeds)) {
        const markers = Object.values(regions).flat();
        assert.equal(markers.length, 15);
        for (const { triangle, bary, offset } of markers) {
            assert.ok(bary.every(value => value >= 0 && value <= 1));
            close(bary[0] + bary[1] + bary[2], 1, 2e-8);
            const p = new Vector3();
            bary.forEach((weight, i) => p.addScaledVector(points[index[3 * triangle + i]], weight));
            assert.ok((side === 'L' ? p.x : -p.x) > 0);
            assert.ok(p.y < rig.position('thigh' + side).y && offset > 0);
        }
    }
    assert.ok(ref.gripDiagnostic.L.fingers.minGapAtPoleRadius < -0.012);
    close(ref.gripDiagnostic.R.palm.minGapAtPoleRadius, -pole.radius);
});

// Zwei voneinander getrennte Testflächen. Die Stange liegt zwischen ihnen.
function testSurfaces() {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute([
        0.1, 1, -0.02, 0.1, 1, 0.02, 0.1, 1.1, 0,
        -0.1, 1, -0.02, -0.1, 1, 0.02, -0.1, 1.1, 0
    ], 3));
    geometry.setIndex([0, 1, 2, 3, 4, 5]);
    const mesh = { name: 'Body', visible: true, geometry };
    const depths = [8, 8];
    return { meshes: [mesh], depths, vertices: () => depths.flatMap((d, i) => {
        const x = (i ? -1 : 1) * (pole.radius - d / 1000);
        return [v(x, 1, -0.02), v(x, 1, 0.02), v(x, 1.1, 0)];
    }) };
}

const patch = (region, i = 0, role = 'clamp') =>
    ({ id: 'area' + i, mesh: 'Body', region, role, triangles: [i] });

test('8 mm beidseits zulässig, 12 mm Grenze je Seite, keine Verrechnung', () => {
    const rig = testSurfaces();
    const check = preparePoleCheck(rig, [patch('thighMedial'), patch('thighMedial', 1)]);
    assert.ok(check().depthCheckPassed);
    close(check().contacts[0].targetErrorMm, 0);
    rig.depths[0] = 12;
    assert.ok(check().depthCheckPassed);
    close(check().contacts[0].targetErrorMm, 4);
    rig.depths[0] = 12.01;
    assert.equal(check().depthCheckPassed, false);
    close(check().violations[0].excessMm, 0.01);
    rig.depths[0] = 22;
    assert.equal(check().contacts[0].status, 'tooDeep');
    rig.depths[0] = -2.01;
    assert.equal(check().contacts[0].status, 'missing');
});

test('Handflächen und Finger haben eigene Grenzen. Leichte Berührung bleibt enger', () => {
    const rig = testSurfaces();
    const check = preparePoleCheck(rig, [patch('palm'), patch('fingers', 1)]);
    rig.depths.splice(0, 2, 4, 3);
    assert.ok(check().depthCheckPassed);
    rig.depths[1] = 3.01;
    assert.equal(check().violations[0].id, 'area1');
    assert.equal(contactLimits('palm', 'touch').maxMm, 1);
    assert.equal(contactLimits('thighMedial', 'guide').maxMm, 6);
    assert.equal(contactLimits('thumb', 'load').maxMm, 3);
});

test('Schutz, freie und nicht benannte Flächen erlauben kein Eindringen', () => {
    const rig = testSurfaces();
    rig.depths.splice(0, 2, 0.01, 0.01);
    for (const name of ['head', 'pubic', 'rigid']) {
        assert.equal(preparePoleCheck(rig, [patch(name)])().violations.length, 2);
    }
    const check = preparePoleCheck(rig, [patch('palm', 0, 'free')]);
    rig.depths.splice(0, 2, -4.9, 0);
    assert.equal(check().contacts[0].status, 'tooClose');
    rig.depths[0] = -5;
    assert.ok(check().depthCheckPassed);
    assert.throws(() => preparePoleCheck(rig, [patch('unknown')]));
    assert.throws(() => preparePoleCheck(rig, [patch('palm'), { ...patch('thumb'), id: 'other' }]));
});

test('Am GLB bleiben Schutzbereiche auch bei falscher Kontaktzuordnung gesperrt', async () => {
    const rig = await loadRig();
    const body = rig.meshes.find(m => m.name === 'Body');
    const g = body.geometry;
    const top = Array.from(g.index.array).findIndex(i => g.attributes.position.getY(i) > 2.1);
    assert.ok(top >= 0);
    for (const t of [20, Math.floor(top / 3)]) {
        assert.throws(() => preparePoleCheck(rig, [patch('thighMedial', t)]), /Geschütztes Dreieck/);
    }
    const check = preparePoleCheck(rig, [patch('thighMedial', 504)]);
    assert.ok(check().violations.length > 0);
    const p = rig.snapshot();
    p.globalPosition.x += 1;
    rig.apply(p, 'viewer');
    assert.equal(check().violations.length, 0);
    assert.equal(check().contacts[0].status, 'missing');
});
