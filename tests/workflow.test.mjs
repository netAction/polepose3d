import test from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from '../vendor/three/three.module.js';
import { contactLimits, preparePoleCheck } from '../tools/pole-contacts.mjs';
import { BufferGeometry, Float32BufferAttribute } from '../vendor/three/three.module.js';
import { loadRig, pole } from '../tools/rig.mjs';
import { axialTwistRad, twoBoneSeed, radialGap } from '../tools/geometry.mjs';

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
    return { torso: [mesh], meshes: [mesh], depths, vertices: () => depths.flatMap((d, i) => {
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

test('Die Schutzmaske sperrt Kopf und mittleres Becken des Rigify-Modells', async () => {
    const rig = await loadRig();
    const areas = [
        p => p.y > 1.5,
        p => Math.abs(p.x)<.04 && p.y>.78 && p.y<.85 && p.z>.04
    ];
    for (const check of areas) {
        let found = false;
        for (const mesh of rig.torso) {
            const g = mesh.geometry;
            const i = g.index.array.findIndex(id => check(v().fromBufferAttribute(g.attributes.position,id)));
            if (i<0) continue;
            const contact = { ...patch('thighMedial', Math.floor(i/3)), mesh:mesh.name };
            assert.throws(() => preparePoleCheck(rig,[contact]), /Geschütztes Dreieck/);
            found=true;
        }
        assert.ok(found);
    }
});

test('Sichtbares Schuhmesh: harter Kontakt, Durchdringung und falsche Kompression',()=>{
    const rig=testSurfaces(), mesh=rig.meshes[0];
    // Register the fixture's mesh under a separate stable equipment ID, not as body.
    rig.meshes=[];rig.torso=[];rig.depths.splice(0,2,0,0);
    const contact={id:'platform',mesh:'shoe-L-platform',region:'rigid',role:'load',triangles:[0,1]};
    const equipment=[{id:'shoe-L-platform',mesh}];
    assert.ok(preparePoleCheck(rig,[contact],equipment)().depthCheckPassed);
    rig.depths.splice(0,2,3,0);assert.equal(preparePoleCheck(rig,[contact],equipment)().depthCheckPassed,false);
    assert.throws(()=>preparePoleCheck(rig,[{...contact,region:'calf'}],equipment));
    // An explicitly calibrated shaft may use the underlying calf limits.
    assert.ok(preparePoleCheck(rig,[{...contact,region:'calf'}],[{...equipment[0],compressionRegions:['calf']}])().depthCheckPassed);
});
