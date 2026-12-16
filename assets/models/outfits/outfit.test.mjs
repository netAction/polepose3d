import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { loadRig, pole } from '../../../data/rig.mjs';
import { contactLimits } from '../../../data/pole-contacts.mjs';
import { stageHeight } from '../../stage.js';
import { radialGap } from '../../../data/geometry.mjs';
import { fullPoses } from '../../../data/poses.js';
import { Vector3 } from '../../../vendor/three/three.module.js';

// Der Rig-Loader hat Three.js bereits für Node aufgelöst.
const { GLTFLoader } = await import('../../../vendor/three/addons/loaders/GLTFLoader.js');
const { attachOutfit, attachPiece } = await import('./wardrobe.js');

async function loadSuit(name = 'MetallicWine') {
    // Nur für diesen Test die Textur aus dem JSON entfernen. Node hat keinen Bilddecoder.
    const bytes = readFileSync(new URL('./' + name + '.glb', import.meta.url));
    const end = 20 + bytes.readUInt32LE(12);
    const json = JSON.parse(bytes.toString('utf8', 20, end));
    assert.equal(json.materials[0].alphaMode, 'MASK');
    assert.equal(json.materials[0].pbrMetallicRoughness.baseColorTexture.index, 0);
    delete json.materials[0].pbrMetallicRoughness.baseColorTexture;
    bytes.fill(32, 20, end);
    bytes.write(JSON.stringify(json), 20);
    const { scene } = await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, '');
    return scene.getObjectByName(name);
}

test('Bodysuit folgt dem Körper in der Grundpose und allen gespeicherten Posen', async () => {
    const rig = await loadRig();
    const body = rig.meshes.find(m => m.name === 'Body');
    const suit = await loadSuit();
    const change = attachOutfit(body.parent, suit);
    assert.equal(suit.skeleton, body.skeleton);
    const attr = body.geometry.attributes;
    const pos = suit.geometry.attributes.position;
    const anchors = Array.from({ length: attr.position.count }, (_, i) =>
        new Vector3().fromBufferAttribute(attr.position, i)
            .addScaledVector(new Vector3().fromBufferAttribute(attr.normal, i), .0018));
    const src = Array.from({ length: pos.count }, (_, i) => {
        const p = new Vector3().fromBufferAttribute(pos, i);
        const j = suit.geometry.attributes._bodyindex.getX(i);
        assert.ok(Number.isInteger(j) && j >= 0 && j < anchors.length);
        assert.ok(p.distanceTo(anchors[j]) < 1e-6);
        const { skinIndex, skinWeight } = suit.geometry.attributes;
        for (let k = 0; k < 4; k++) {
            assert.equal(skinIndex.getComponent(i, k), attr.skinIndex.getComponent(j, k));
            // GLTFLoader normalisiert die Float32-Gewichte bei jedem Import.
            assert.ok(Math.abs(skinWeight.getComponent(i, k) - attr.skinWeight.getComponent(j, k)) < 1e-7);
        }
        return j;
    });

    for (const [name, pose] of Object.entries({ Reset: rig.snapshot(), ...fullPoses })) {
        rig.apply(pose, 'viewer');
        for (const value of ['original', 'wine']) {
            change(value);
            assert.equal(suit.visible, value === 'wine');
            for (const part of ['Top', 'Bottom']) {
                assert.equal(body.parent.getObjectByName(part).visible, !suit.visible);
            }
            assert.equal(body.parent.getObjectByName('Shoes').visible, pose.meta.heelsActive);
        }
        const skin = rig.vertices(body), cloth = rig.vertices(suit);
        const gap = Math.max(...cloth.map((v, i) => v.distanceTo(skin[src[i]])));
        assert.ok(gap <= .00181, name + ': Abstand ' + gap);
        if (name === 'Reset') continue; // Der Reset überlagert die Pole.
        const torso = torsoLimits(body, skin, name);
        for (let i = 0; i < cloth.length; i += 3) {
            const gap = radialGap(cloth.slice(i, i + 3), pole);
            const limit = torso.get(src.slice(i, i + 3).join(',')) ?? 0;
            assert.ok(gap >= limit, name + ': Bodysuit an der Pole, Dreieck ' + i / 3);
        }
    }
});

// PNG aus build-wine.mjs: RGBA, ein IDAT-Block, ungefilterte Zeilen.
// Nur sichtbare Texel im Dreieck prüfen, ohne den Rand der UV-Insel.
function readMask(name) {
    const bytes = readFileSync(new URL('./' + name + '.glb', import.meta.url));
    const end = 20 + bytes.readUInt32LE(12);
    const json = JSON.parse(bytes.toString('utf8', 20, end));
    const image = json.bufferViews[json.images[0].bufferView];
    const png = bytes.subarray(end + 8 + image.byteOffset);
    const width = png.readUInt32BE(16), height = png.readUInt32BE(20);
    assert.equal(png.toString('ascii', 37, 41), 'IDAT');
    const pixels = inflateSync(png.subarray(41, 41 + png.readUInt32BE(33)));
    const stride = 4 * width + 1;
    assert.equal(pixels.length, height * stride);
    for (let y = 0; y < height; y++) assert.equal(pixels[y * stride], 0);
    return { pixels, width, height, stride, cutoff: 255 * json.materials[0].alphaCutoff };
}

function visitFabric(suit, mask, visit, include = () => true) {
    const { uv } = suit.geometry.attributes;
    const { width, height, pixels, stride, cutoff } = mask;
    for (let i = 0; i < uv.count; i += 3) {
        if (!include(i)) continue;
        const x0 = Math.round(uv.getX(i) * width), y0 = Math.round(uv.getY(i) * height);
        const size = Math.round(uv.getX(i + 1) * width) - x0;
        for (let y = 0; y < size; y++) {
            for (let x = 0; x < size - y; x++) {
                const alpha = pixels[stride * (y0 + y) + 1 + 4 * (x0 + x) + 3];
                if (alpha < cutoff) continue;
                const s = (x + .5) / size, t = (y + .5) / size;
                visit(i, s, t);
            }
        }
    }
}

test('Sichtbarer Stoff wird nirgendwo überwiegend vom Oberarm oder Oberschenkel bewegt', async () => {
    const suit = await loadSuit();
    const { uv, skinIndex, skinWeight, position } = suit.geometry.attributes;
    const weight = Array.from({ length: uv.count }, (_, i) => {
        let w = 0;
        for (let j = 0; j < 4; j++) {
            const bone = suit.skeleton.bones[skinIndex.getComponent(i, j)];
            if (/^(thigh|upper_arm)[LR]$/.test(bone.name)) w += skinWeight.getComponent(i, j);
        }
        return w;
    });
    let maximum = 0, upper = 0, lower = 0;
    visitFabric(suit, readMask(suit.name), (i, s, t) => {
        const w = (1 - s - t) * weight[i] + s * weight[i + 1] + t * weight[i + 2];
        maximum = Math.max(maximum, w);
        if (position.getY(i) > 1.55) upper++;
        if (position.getY(i) < 1.4) lower++;
    });
    assert.ok(upper > 0 && lower > 0);
    assert.ok(maximum < .47, 'Arm- oder Beingewicht auf dem Stoff: ' + maximum);
});


// Am Rumpf folgt der Anzug der Haut mit 1,8 mm Materialabstand.
// Nur die ausdrücklich vorgesehenen Körperdreiecke dürfen anliegen.
function torsoLimits(body, skin, title) {
    const limits = new Map();
    if (title !== 'Peter Pan') return limits;
    const url = new URL('../../../data/work/peter-pan/5/run-1/targets.json', import.meta.url);
    const { poleContacts } = JSON.parse(readFileSync(url));
    for (const patch of poleContacts) {
        if (patch.mesh !== 'Body' || !['waist', 'back'].includes(patch.id)) continue;
        for (const t of patch.triangles) {
            const face = Array.from(body.geometry.index.array.slice(3 * t, 3 * t + 3));
            const skinGap = radialGap(face.map(i => skin[i]), pole);
            limits.set(face.join(','), skinGap - .00181);
        }
    }
    return limits;
}

// Nur der Lack über der vorgesehenen Kontaktfläche darf die Pole berühren.
// Die UV-Inseln im Schaft enthalten dieselben drei Körperindizes in derselben Reihenfolge.
function bootPatches(body, title) {
    const plan = {
        'Forearm Stand': ['forearm-stand', 1, 'WADE-L', 'WADE-R'],
        'Peter Pan': ['peter-pan', 5, 'R-calf'],
        'Jasmine': ['jasmine', 1, 'R-knee', 'R-calf']
    }[title];
    if (!plan) return [];
    const [id, revision, ...ids] = plan;
    const url = new URL('../../../data/work/' + id + '/' + revision + '/run-1/targets.json', import.meta.url);
    const { poleContacts } = JSON.parse(readFileSync(url));
    return ids.map(key => {
        const { region, role, triangles } = poleContacts.find(p => p.id === key);
        const faces = triangles.map(t => body.geometry.index.array.slice(3 * t, 3 * t + 3));
        return { key, faces, min: Infinity, maxMm: contactLimits(region, role).maxMm };
    });
}

test('Ärmel und Stiefelschäfte folgen dem Körper, die Kontaktfenster bleiben frei', async () => {
    const rig = await loadRig();
    const body = rig.meshes.find(m => m.name === 'Body');
    const reset = rig.snapshot();
    for (const name of ['LongSleeve', 'Overknees']) {
        const piece = attachPiece(body.parent, await loadSuit(name));
        const source = piece.geometry.attributes._bodyindex;
        const mask = readMask(name);
        assert.equal(piece.skeleton, body.skeleton);
        assert.equal(piece.frustumCulled, false);
        assert.ok(source.count > 0);
        for (const [title, pose] of Object.entries({ ...fullPoses, Reset: reset })) {
            rig.apply(pose, 'viewer');
            const skin = rig.vertices(body), cloth = rig.vertices(piece);
            const gap = Math.max(...cloth.map((v, i) => v.distanceTo(skin[source.getX(i)])));
            const label = name + ' / ' + title;
            assert.ok(gap <= (name === 'Overknees' ? .00251 : .014), label + ' Hautabstand ' + gap);
            if (title === 'Reset' || (name === 'Overknees' && !pose.meta.heelsActive)) continue;

            assert.ok(cloth.every(v => v.y >= stageHeight), label + ' schneidet die Bühne');
            const patches = name === 'Overknees' ? bootPatches(body, title) : [];
            const torso = name === 'LongSleeve' ? torsoLimits(body, skin, title) : new Map();
            const free = { min: Infinity };
            const zones = new Map();
            for (let i = 0; i < cloth.length; i += 3) {
                if (radialGap(cloth.slice(i, i + 3), pole) >= .02) continue;
                const limit = torso.get([0, 1, 2].map(k => source.getX(i + k)).join(','));
                if (limit !== undefined) {
                    assert.ok(radialGap(cloth.slice(i, i + 3), pole) >= limit, label + ' Rumpf ' + i / 3);
                    continue;
                }
                zones.set(i, patches.find(p => p.faces.some(face =>
                    face.every((id, k) => source.getX(i + k) === id))) ?? free);
            }
            visitFabric(piece, mask, (i, s, t) => {
                const a = cloth[i], b = cloth[i + 1], c = cloth[i + 2];
                const x = (1 - s - t) * a.x + s * b.x + t * c.x;
                const z = (1 - s - t) * a.z + s * b.z + t * c.z;
                const zone = zones.get(i);
                zone.min = Math.min(zone.min, Math.hypot(x, z) - pole.radius);
            }, i => zones.has(i));
            assert.ok(free.min >= .005, label + ' Abstand zur Pole ' + free.min);
            for (const { key, min, maxMm } of patches) {
                const maxGap = title === 'Jasmine' ? .002 : 0;
                assert.ok(min <= maxGap && min >= -maxMm / 1000, label + ' ' + key + ' Spalt ' + min * 1000 + ' mm');
            }
        }
    }
});
