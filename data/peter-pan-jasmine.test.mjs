import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Vector3 } from '../vendor/three/three.module.js';
import { triangleGaps } from './geometry.mjs';
import { loadRig, pole } from './rig.mjs';
import { preparePoleCheck } from './pole-contacts.mjs';
import { fullPoses } from './poses.js';

for (const [title, id, revision] of [['Peter Pan', 'peter-pan', 5], ['Jasmine', 'jasmine', 1]]) {
    test(title + ' hält Kontaktflächen, Beugeseiten und freie Gliedmaßen beim Export', async () => {
        const load = name => JSON.parse(readFileSync(
            new URL('./work/' + id + '/' + revision + '/run-1/' + name + '.json', import.meta.url)
        ));
        const rig = await loadRig();
        const pose = fullPoses[title];
        const target = load('targets');
        assert.deepEqual(pose, load('candidate'));
        assert.ok(pose.meta.heelsActive);
        rig.apply(load('ik').preCorrective, 'editor');
        assert.deepEqual(rig.snapshot().bones, pose.bones);
        rig.apply(pose, 'viewer');
        const result = preparePoleCheck(rig, target.poleContacts)();
        assert.ok(result.depthCheckPassed);
        assert.ok(result.contacts.every(c => c.status === 'ok'));
        const pos = n => rig.position(n).applyAxisAngle(new Vector3(0, 1, 0), -target.yawRad);
        const chainAngles = ['elbowLDeg', 'elbowRDeg', 'kneeLDeg', 'kneeRDeg'];
        for (const [i, [base, mid, end, hint, aim]] of target.chains.entries()) {
            const a = pos(base), b = pos(mid), c = pos(end);
            for (const [point, goal] of [[b, hint], [c, aim]]) {
                assert.ok(point.toArray().every((x, k) => Math.abs(x - goal[k]) <= target.positionTolerance));
            }
            const angle = b.clone().sub(a).angleTo(c.clone().sub(b)) * 180 / Math.PI;
            const [low, high] = target.bounds[chainAngles[i]];
            assert.ok(angle >= low && angle <= high, mid + ' ' + angle);
        }
        if (id === 'peter-pan') {
            assert.deepEqual(result.contacts.map(c => c.id),
                ['L-palm', 'L-fingers', 'L-thumb', 'R-thigh', 'R-calf', 'waist', 'back', 'back-band']);
            const left = pos('upper_armL'), right = pos('upper_armR');
            const front = left.clone().sub(right).cross(new Vector3(0, 1, 0)).normalize();
            const checkDepth = (key, value) => {
                const [min, max] = target.bounds[key];
                assert.ok(value >= min && value <= max, key + ' ' + value);
            };
            checkDepth('shoulderDepth', left.clone().lerp(right, .5).dot(front));
            checkDepth('headDepth', pos('spine006').dot(front));
            checkDepth('pelvisZ', pos('thighL').lerp(pos('thighR'), .5).z);
            assert.ok(left.z > 0 && right.z > 0);
            const arm = pos('handL').sub(left);
            assert.ok(arm.angleTo(new Vector3(0, 1, 0)) * 180 / Math.PI <= target.bounds.armTiltDegMax);

            // Die Haut muss an zwei getrennten Höhen anliegen, auch ohne Rückenband.
            const waist = result.contacts.find(c => c.id === 'waist');
            const back = result.contacts.find(c => c.id === 'back');
            assert.equal(waist.mesh, 'Body');
            assert.equal(back.mesh, 'Body');
            checkDepth('waistDepthMm', -waist.minGapMm);
            checkDepth('backGapMm', back.minGapMm);
            const body = rig.meshes.find(m => m.name === 'Body');
            const vertices = rig.vertices(body);
            const heights = ({ triangle }) => Array.from(
                body.geometry.index.array.slice(3 * triangle, 3 * triangle + 3), i => vertices[i].y
            );
            assert.ok(Math.min(...heights(back)) - Math.max(...heights(waist)) >= target.bounds.waistBackSeparationMin);

            // Die Verdrehung um die Rumpfachse bleibt auch bei geneigtem Oberkörper messbar.
            const hips = pos('thighL').sub(pos('thighR'));
            const shoulders = left.clone().sub(right);
            const trunk = left.clone().lerp(right, .5).sub(pos('thighL').lerp(pos('thighR'), .5));
            assert.ok(hips.angleTo(shoulders) * 180 / Math.PI <= target.bounds.axisAngleDegMax);
            const twist = hips.projectOnPlane(trunk).angleTo(shoulders.projectOnPlane(trunk));
            assert.ok(twist * 180 / Math.PI <= target.bounds.twistDegMax);

            // Die Wade kreuzt hinter der Pole. Der Knöchel darf wieder nach vorne kommen.
            const calf = result.contacts.find(c => c.id === 'R-calf');
            const [low, high] = target.bounds.calfDepthMm;
            assert.ok(-calf.minGapMm >= low && -calf.minGapMm <= high);
            const knee = pos('shinR'), ankle = pos('footR');
            assert.ok(knee.x < -.10 && ankle.x > .18);
            const crossing = knee.clone().lerp(ankle, -knee.x / (ankle.x - knee.x));
            assert.ok(crossing.z < -pole.radius);
            const hip = pos('thighR');
            assert.ok(hip.x > 0 && hip.clone().lerp(knee, hip.x / (hip.x - knee.x)).z > pole.radius);
            const thigh = result.contacts.find(c => c.id === 'R-thigh');
            assert.ok(-thigh.minGapMm >= thigh.targetMm[0] && -thigh.minGapMm <= thigh.targetMm[1]);
            assert.ok(Math.abs(ankle.y - knee.y) <= target.bounds.calfSlopeMax);
            assert.ok(pos('footL').x > 1 && pos('footL').y < pos('shinL').y);
            assert.ok(pos('handR').x < -.60 && pos('handR').y < right.y);
            assert.ok(pos('handL').y > pos('spine006').y + target.bounds.handAboveHeadMin);
            const shoes = rig.meshes.find(m => m.name === 'Shoes');
            assert.ok(Math.min(...triangleGaps(shoes, rig.vertices(shoes), pole)) > .005);
        } else {
            assert.deepEqual(result.contacts.map(c => c.id),
                ['L-palm', 'L-fingers', 'L-thumb', 'R-knee', 'R-calf', 'L-thigh']);
            assert.ok(pos('shinR').y > pos('thighR').y + .22 && pos('footR').x < pos('shinR').x);
            assert.ok(pos('handR').y > pos('spine006').y && pos('handR').x > pos('spine006').x);
            assert.ok(pos('handL').y < pos('forearmL').y && pos('forearmL').y < pos('upper_armL').y);
        }
        const { localDirection, axisOrigin, halfLength } = target.grip;
        const matrix = rig.bones.handL.matrixWorld;
        const direction = new Vector3(...localDirection).transformDirection(matrix);
        assert.ok(direction.angleTo(new Vector3(0, id === 'peter-pan' ? 1 : -1, 0)) <= Math.PI / 60);
        for (const distance of [-halfLength, halfLength]) {
            const p = new Vector3(...axisOrigin).applyMatrix4(matrix).addScaledVector(direction, distance);
            assert.ok(Math.hypot(p.x, p.z) <= .001);
        }
    });
}

test('Peter Pan legt die Rückenbänder an und gibt sie beim Posewechsel wieder frei', async () => {
    const rig = await loadRig();
    const top = rig.meshes.find(m => m.name === 'Top');
    const gaps = () => triangleGaps(top, rig.vertices(top), pole);
    rig.apply(fullPoses.Jasmine, 'viewer');
    const initial = rig.vertices(top);
    for (let i = 0; i < 2; i++) {
        rig.apply(fullPoses['Peter Pan'], 'viewer');
        const d = gaps();
        assert.ok(Math.min(...d) >= 0);
        assert.ok(Math.min(d[99], d[418]) < .0005);
        assert.ok(Math.min(d[21], d[344]) < .0005);
        rig.apply(fullPoses.Jasmine, 'viewer');
        assert.deepEqual(rig.vertices(top), initial);
    }
});
