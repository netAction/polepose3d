import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { Box3, Euler, Quaternion, Ray, Triangle, Vector3 } from '../vendor/three/three.module.js';
import { boneConfig } from '../editor/bone_config.js';
import { handPoses } from '../editor/hand_poses.js';
import { loadRig, pivotY, pole, resetPosition, xyz } from './rig.mjs';
import { triangleGaps } from './geometry.mjs';

const rig = await loadRig();
const { bones, rest, position } = rig;
const inputs = ['assets/models/Female_Character.glb', 'editor/bone_config.js', 'editor/hand_poses.js',
    'editor/js/state.js', 'editor/js/main.js', 'editor/js/viewport.js', 'editor/js/gizmos.js',
    'poses/js/viewer.js', 'assets/models/pose-shapes.js', 'assets/stage.js', 'vendor/three/three.module.js', 'vendor/three/addons/loaders/GLTFLoader.js',
    'data/rig.mjs', 'data/geometry.mjs', 'data/measure.mjs'];
const sha256 = Object.fromEntries(inputs.map(path => {
    const bytes = readFileSync(new URL('../' + path, import.meta.url));
    return [path, createHash('sha256').update(path.endsWith('.glb') ? bytes :
        bytes.toString('latin1').replaceAll('\r\n', '\n'), 'latin1').digest('hex')];
}));

function bounds() {
    return Object.fromEntries(rig.meshes.filter(m => m.visible).map(mesh => {
        const box = new Box3().setFromPoints(rig.vertices(mesh));
        return [mesh.name, { min: xyz(box.min), max: xyz(box.max), triangles: mesh.geometry.index.count / 3 }];
    }));
}

function chain(names) {
    const [base, joint, end] = names;
    const a = position(base).distanceTo(position(joint));
    const b = position(joint).distanceTo(position(end));
    const angles = [], distances = [];
    // Beide Randwerte der X-Achse, alle festen Achsen wie nach Gizmo-Betätigung.
    // Die Längsachsen folgen hier bis auf Rundungsfehler +Y. Die erfassten
    // Intervalle sind auf diesen Ketten monoton, bei Rigwechsel erneut prüfen.
    const { x, y, z } = boneConfig[joint].limits;
    for (const limit of x) {
        rig.reset();
        const p = rig.snapshot();
        p.bones[joint] = { x: limit, y: y[0] === y[1] ? y[0] : rest[joint].y, z: z[0] };
        rig.apply(p, 'editor');
        distances.push(position(base).distanceTo(position(end)));
        const upper = position(joint).sub(position(base)), lower = position(end).sub(position(joint));
        angles.push(upper.angleTo(lower) * 180 / Math.PI);
    }
    rig.reset();
    return { names, lengths: [a, b], geometricReach: [Math.abs(a - b), a + b],
        editorXRad: x, deviationFromStraightDegAtX: angles, reachAtX: distances };
}

// Dreiecksnummern ab 0 im Body-Indexbuffer. Kandidaten für die Innenseiten,
// nur für diese Topologie. Normale, Kontaktverteilung und Umschluss separat prüfen.
const patches = {
    L: { palm: [1444, 1449, 1450, 1392], fingers: [1395, 1396, 1411, 1412, 1417, 1418, 1425, 1426],
        tips: [1419, 1420, 1432, 1439, 1440], thumb: [1463, 1464, 1475, 1476] },
    R: { palm: [2922, 2928, 2929, 2870], fingers: [2874, 2875, 2890, 2891, 2896, 2897, 2904, 2905],
        tips: [2898, 2899, 2911, 2918, 2919], thumb: [2942, 2943, 2954, 2955] }
};

function gripDiagnostic() {
    rig.reset();
    const pose = rig.snapshot();
    for (const [name, { x, y, z }] of Object.entries(handPoses['Griff an der Pole'])) {
        pose.bones[name] = { x, y, z };
        pose.bones[name.replace('L', 'R')] = { x, y: -y, z: -z };
    }
    rig.apply(pose, 'editor');
    const body = rig.meshes.find(m => m.name === 'Body');
    const center = new Vector3(0, 0.06, -0.03);
    const q = new Quaternion().setFromEuler(new Euler(1.2, 0, 1.2));
    const result = { stubRadius: 0.023, center: xyz(center),
        axis: xyz(new Vector3(0, 1, 0).applyQuaternion(q)), halfLength: 0.2 };
    for (const side of ['L', 'R']) {
        const inverse = bones['hand' + side].matrixWorld.clone().invert();
        const undo = q.clone().invert();
        const local = rig.vertices(body).map(p => p.applyMatrix4(inverse).sub(center).applyQuaternion(undo));
        const gaps = triangleGaps(body, local, { radius: pole.radius, bottom: -0.2, top: 0.2 });
        result[side] = Object.fromEntries(Object.entries(patches[side]).map(([key, ids]) =>
            [key, { triangles: ids, minGapAtPoleRadius: Math.min(...ids.map(i => gaps[i])) }]));
    }
    return result;
}

// Aus dem Inneren der jeweiligen Kette bis zur ersten Hautfläche.
// Nur Startpunkte für spätere Patch-Auswahl, keine Kontaktfreigabe.
function surfaceSeeds() {
    rig.reset(false);
    const body = rig.meshes.find(m => m.name === 'Body');
    const points = rig.vertices(body), index = body.geometry.index.array;
    function trace(origin, direction) {
        const ray = new Ray(origin, direction.normalize());
        let nearest = Infinity, hit;
        for (let i = 0; i < index.length; i += 3) {
            const a = points[index[i]], b = points[index[i+1]], c = points[index[i+2]];
            const p = ray.intersectTriangle(a, b, c, false, new Vector3());
            if (!p || p.distanceTo(origin) >= nearest) continue;
            nearest = p.distanceTo(origin);
            hit = { triangle: i / 3, bary: xyz(Triangle.getBarycoord(p, a, b, c, new Vector3())), offset: nearest };
        }
        if (!hit) throw new Error('Kein Oberflächentreffer');
        return hit;
    }
    const seeds = {};
    for (const side of ['L', 'R']) {
        const hip = position('thigh' + side), knee = position('shin' + side), ankle = position('foot' + side);
        const inward = new Vector3(side === 'L' ? -1 : 1, 0, 0);
        const front = new Vector3(0, 0, 1);
        const sample = (a, b, dir) => [0.25, 0.5, 0.75].map(t => trace(a.clone().lerp(b, t), dir));
        seeds[side] = {
            thighMedial: sample(hip, knee, inward), shinMedial: sample(knee, ankle, inward),
            shinFront: sample(knee, ankle, front), calfBack: sample(knee, ankle, front.clone().negate()),
            kneeBack: trace(knee, front.clone().negate()), ankleMedial: trace(ankle, inward),
            instep: trace(ankle.clone().lerp(position('toe' + side), 0.5), front)
        };
    }
    return seeds;
}

const reference = {
    version: 1, sha256, pole, pivotY, resetPosition,
    resetWithHeels: bounds(),
    bones: Object.fromEntries(Object.entries(bones).map(([name, bone]) => {
        const config = boneConfig[name];
        return [name, {
            parent: bone.parent.name, order: bone.rotation.order,
            restRad: xyz(rest[name]), resetRad: xyz(bone.rotation), resetWorld: xyz(position(name)),
            limitsRad: config.limits && ['x', 'y', 'z'].map(k => config.limits[k])
        }];
    })),
    chains: {}, gripDiagnostic: null
};
rig.apply({ ...rig.snapshot(), bones: {} }, 'viewer');
for (const [name, entry] of Object.entries(reference.bones)) {
    const raw = position(name);
    entry.restWorld = xyz(raw);
    entry.resetShift = raw.distanceTo(new Vector3(...entry.resetWorld));
}
rig.reset(false);
reference.resetBarefoot = bounds();
for (const s of ['L', 'R']) {
    reference.chains['arm' + s] = chain(['upper_arm' + s, 'forearm' + s, 'hand' + s]);
    reference.chains['leg' + s] = chain(['thigh' + s, 'shin' + s, 'foot' + s]);
}
reference.surfaceSeeds = surfaceSeeds();
reference.gripDiagnostic = gripDiagnostic();
const target = new URL('./rig-reference.json', import.meta.url);
const result = JSON.stringify(reference, (_, v) => typeof v === 'number' ? +v.toFixed(8) : v, 2)
    .replace(/\[\s+([-\d.e+,\s]+)\s+\]/g, (_, values) => '[' + values.trim().replace(/\s+/g, ' ') + ']') + '\n';
if (process.argv.includes('--write')) {
    writeFileSync(target, result);
    console.log('rig-reference.json aktualisiert');
} else if (readFileSync(target, 'utf8').replaceAll('\r\n', '\n') !== result) {
    throw new Error('Messstand abweichend. Quellen, Geometrie und Anker prüfen, erst danach --write.');
} else console.log('Rig und Messstand stimmen überein.');
