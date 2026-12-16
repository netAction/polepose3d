// Aus dem Projektstamm mit Node 24 aufrufen: node assets/models/outfits/build-wine.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { crc32, deflateSync } from 'node:zlib';
import { loadRig } from '../../../data/rig.mjs';
import { Vector3 } from '../../../vendor/three/three.module.js';

const { meshes } = await loadRig();
const body = meshes.find(m => m.name === 'Body');
const { position, normal, skinIndex, skinWeight } = body.geometry.attributes;
const indices = body.geometry.index.array;
const point = (a, i) => new Vector3().fromBufferAttribute(a, i);

// Schnitt auf der Bindepose in mm. Positive Werte liegen im Stoff.
// Der Anteil des Oberschenkels am Skinning begrenzt den Beinausschnitt.
const { abs, max, min, hypot } = Math;
const clamp = t => max(0, min(1, t));
const smooth = t => clamp(t) ** 2 * (3 - 2 * clamp(t));
function pattern(x, y, z, thigh) {
    if (y < 1100 || y > 1860 || x > 214) return -100;
    const front = z > 0;
    const wrap = smooth(abs(z) / 118);

    // Der Bund steigt vom tiefen V bis über die Hüftfalte an.
    // Auf der Seite laufen Vorder- und Rückenteil auf derselben Höhe aus.
    if (y < 1450) {
        const belt = beltHeight(x, z);
        const bottom = brief(x, y, z, thigh);
        // Kreuzbänder an der Bundlinie abschließen, auch bei schrägem Verlauf.
        return max(bottom, min(straps(x, y, front), y - belt));
    }

    // Durchgehendes Unterbrustband und geschwungener Herzausschnitt.
    // Auf der Schulter stimmen die Träger von Vorder- und Rückseite überein.
    const strap = min(16 - abs(x - 97), y - (front ? 1710 : 1780));
    const hem = 1584 - (front ? 21 : 0) * wrap;
    const neckline = 1628 + (front ? wrap * (111 - .0058 * (x - 96) ** 2) : 0);
    const top = min(y - hem, neckline - y, 192 - x);
    return max(top, strap, straps(x, y, front));
}

function straps(x, y, front) {
    if (front) {
        // Zwei sich zur Mitte verjüngende Bänder verbinden Oberteil und Bund.
        const t = abs(y - 1485);
        return min(14 + .09 * t - abs(x - .83 * t), y - 1300, 1595 - y);
    }
    const t = abs(y - 1612);
    return min(15 + .01 * t - abs(x - .55 * t), y - 1330, 1794 - y);
}

function brief(x, y, z, thigh) {
    const belt = beltHeight(x, z);
    const band = 12 - abs(y - belt);

    // Schmaler Steg mit weichem Übergang im Schritt. Nach oben öffnet
    // sich das Vorderteil zum V, der String erst kurz vor dem Bund.
    const h = max(0, y - 1160);
    // An der Leistenfalte die Kante nach innen ziehen, bevor die
    // seitlichen Dreiecke beim Anheben des Beins auseinanderlaufen.
    const panel = 20 + .19 * h + .00042 * h ** 2 - 31 * max(0, thigh - .13);
    const back = 10 + .0036 * max(0, y - 1270) ** 2;
    const width = back + (panel - back) * smooth((z + 95) / 138);
    const insert = min(width - x, belt - y, y - 1137 - .72 * x);
    return min(max(insert, band), 110 * (.46 - thigh));
}

// Zweiter Schnitt mit freier Taille, offenem Rücken und Ärmeln bis
// kurz vor dem Handgelenk. s und r folgen der Armachse in der Bindepose.
function longSleeve(x, y, z, thigh) {
    const s = .855 * (x - 159) - .519 * (y - 1790);
    const r = .519 * (x - 159) + .855 * (y - 1790);
    const front = z > 0;
    if (y < 1450 && x < 230) {
        const insert = brief(x, y, z, thigh);
        return max(insert, waist(x, y, z));
    }
    const sleeve = min(x - 135, 597 - s, r + 76, 80 - r);
    // Offene Innenseite am Oberarm und Armbeuge. Das breite Außenband
    // verbindet Schulter, Unterarm und Manschette.
    const inside = min(s - 26, 169 - s, -14 - r - .003 * (s - 100) ** 2);
    const elbow = min(114 - abs(s - 312), max(z - 9 - .3 * r, -r - 17) - .0008 * (s - 312) ** 2);
    const slash = min(48 - abs(s - 504), -r - 15 - .008 * (s - 504) ** 2);
    const arm = min(sleeve, -max(inside, elbow, slash));

    const side = smooth(max(0, z) / 118);
    const hem = 1588 - 27 * side;
    const heart = 1620 + side * (114 - .008 * (x - 95) ** 2);
    const cups = min(y - hem, heart - y, 186 - x);
    const bridge = min(17 - abs(x - 5), y - 1606, 1640 - y);
    const plunge = min(24 - x, y - 1624 - 1.3 * x);
    const bust = min(max(cups, front ? bridge : -100), front ? -plunge : 100);
    // Geschwungene Träger von den Cups über die äußere Schulter. Das
    // Schulterblatt bleibt frei, die Rückenbänder enden unterhalb davon.
    const strap = min(19 - abs(x - (103 + .46 * (y - 1700))), y - 1700, z + 25);
    const back = min(12 - abs(x - (83 + .39 * (y - 1605))), y - 1600, 1754 - y, -z);
    return max(arm, bust, strap, back, waist(x, y, z));
}

function waist(x, y, z) {
    if (z <= 0) return min(12 - abs(x - (66 - .12 * (y - 1380))), y - beltHeight(x, z), 1600 - y);
    const t = (y - 1474) / 98;
    const center = 22 + 39 * t * t;
    const band = min(13 + 6 * abs(t) - abs(x - center), y - 1347, 1595 - y);
    return min(band, y - beltHeight(x, z));
}

function beltHeight(x, z) {
    return 1420 - (z > 0 ? 129 : 88) * clamp(1 - x / 150) ** 1.15;
}

// Geschwungener Stiefelrand oberhalb des Knies, hinten etwas tiefer.
function bootTop(z) {
    return 846 + 30 * Math.tanh(z / 64);
}

function details(name, x, y, z, d) {
    let gold = false;
    let shade = d < 1.8 ? .63 : d < 3.6 ? 1.17 : 1;
    if (name === 'Overknees') {
        // Schmale Paspel, umlaufender Rand und Schnürung an der Außenseite.
        const seam = z + 21 - .048 * (y - 370);
        const outer = x > 129 && y > 265 && d > 39;
        if (d < 34 || (outer && abs(seam) < 20)) shade = .72;
        if (abs(d - 30) < 2 || (outer && abs(abs(seam) - 20) < 2)) shade = 1.22;
        if (outer && abs(seam) < 15) {
            const row = abs((y - 265) % 31 - 15.5);
            if (abs(row - abs(seam)) < 2.4) shade = 1.44;
            gold = hypot(abs(seam) - 12, row - 12) < 3.6;
        }
    } else if (name === 'LongSleeve') {
        const s = .855 * (x - 159) - .519 * (y - 1790);
        const wire = hypot((x - 94) * .93, (y - 1666) * .88);
        if (z > 100 && y < 1666 && abs(wire - 75) < 4) shade = .55;
        if (s > 562 && x > 590) shade = .78;
        gold = (x > 590 && abs(s - 570) < 2.2) ||
            (z > 90 && (abs(hypot(x, y - 1615) - 9) < 3 || abs(y - 1474) < 3));
    } else {
        gold = z > 0 && ((abs(y - 1766) < 4 && abs(x - 97) < 16) ||
            abs(hypot(x, y - 1485) - 13) < 3.2);
    }
    return [shade, gold];
}


const thighJoints = new Set(body.skeleton.bones.flatMap((bone, i) =>
    /^thigh[LR]$/.test(bone.name) ? [i] : []));
function thighWeight(j) {
    let weight = 0;
    for (let k = 0; k < 4; k++) {
        if (thighJoints.has(skinIndex.getComponent(j, k))) weight += skinWeight.getComponent(j, k);
    }
    return weight;
}

// Pro Körperdreieck eine eigene UV-Insel. In der Ruhe zuschneiden, damit die
// Schnittkanten exakt der linearen Interpolation der verformten Haut folgen.
build('MetallicWine', pattern, 1100, 1860, 214, 100);
build('LongSleeve', longSleeve, 1100, 1860, 710, 90);
build('Overknees', (x, y, z) => bootTop(z) - y, 0, 880, 230, 72);

function build(name, cut, low, high, limit, tile) {
    const padding = 6, span = tile - 2 * padding;
    const faces = [];
    for (let i = 0; i < indices.length; i += 3) {
        const ids = Array.from(indices.subarray(i, i + 3));
        const [a, b, c] = ids.map(j => point(position, j).multiplyScalar(1000));
        if ([a, b, c].every(v => abs(v.x) > limit || v.y < low || v.y > high)) continue;
        const [wa, wb, wc] = ids.map(thighWeight);
        const u = b.sub(a), v = c.sub(a);
        const pixels = Buffer.alloc(tile * tile * 4);
        let used = false;
        for (let y = 0; y < tile; y++) {
            for (let x = 0; x < tile; x++) {
                // Über den Rand hinaus abtasten, damit Filterung keine weißen Nähte erzeugt.
                const s = (x + .5 - padding) / span, t = (y + .5 - padding) / span;
                if (s + t > 1.15) continue;
                const X = abs(a.x + s*u.x + t*v.x), Y = a.y + s*u.y + t*v.y, Z = a.z + s*u.z + t*v.z;
                const d = cut(X, Y, Z, wa + s * (wb - wa) + t * (wc - wa));
                if (d >= -1 && s >= -.02 && t >= -.02 && s + t <= 1.03) used = true;
                const [hem, clasp] = details(name, X, Y, Z, d);
                const k = 4 * (y * tile + x);
                pixels[k] = clasp ? 248 : 156 * hem;
                pixels[k + 1] = clasp ? 186 : 34 * hem;
                pixels[k + 2] = clasp ? 124 : 69 * hem;
                pixels[k + 3] = Math.round(255 * clamp(.5 + d));
            }
        }
        if (used) faces.push({ ids, pixels });
    }
    const columns = Math.ceil(Math.sqrt(faces.length)), width = columns * tile;
    const height = Math.ceil(faces.length / columns) * tile;
    const stride = width * 4 + 1;
    const image = Buffer.alloc(height * stride);
    const positions = [], normals = [], joints = [], weights = [], uv = [], anchors = [];
    for (const [i, { ids, pixels }] of faces.entries()) {
        const left = i % columns * tile, top = Math.floor(i / columns) * tile;
        for (let y = 0; y < tile; y++) {
            pixels.copy(image, (top + y) * stride + left * 4 + 1, y * tile * 4, (y + 1) * tile * 4);
        }
        for (const [corner, j] of ids.entries()) {
            anchors.push(j);
            const n = point(normal, j);
            const p = point(position, j);
            // Leicht gepolsterte, zur Mitte und nach oben modellierte Cups.
            let offset = .0018;
            if (name === 'LongSleeve' && p.z > .125) {
                const cup = smooth(1 - hypot((abs(p.x) - .095) / .094, (p.y - 1.65) / .085));
                offset += .009 * cup;
                p.y += .008 * cup;
                p.x -= Math.sign(p.x) * .006 * cup;
            }
            // Dünne Auflage an der Unterarmrückseite für den Forearm Stand.
            if (name === 'LongSleeve' && abs(p.x) > .39 && p.z < -.015) offset = .0004;
            if (name === 'Overknees') {
                // Im Wadenbereich flach anlegen, am Fuß und oberen Abschluss mehr Volumen.
                const calf = smooth((p.y - .24) / .1) * smooth((.68 - p.y) / .14);
                offset = .0025 - .0016 * calf;
            }
            positions.push(...p.addScaledVector(n, offset).toArray());
            normals.push(...n.toArray());
            for (let k = 0; k < 4; k++) {
                joints.push(skinIndex.getComponent(j, k));
                weights.push(skinWeight.getComponent(j, k));
            }
            uv.push((left + padding + (corner === 1 ? span : 0)) / width,
                    (top + padding + (corner === 2 ? span : 0)) / height);
        }
    }

    function word(n) {
        const b = Buffer.alloc(4);
        b.writeUInt32BE(n);
        return b;
    }
    function chunk(type, bytes) {
        const payload = Buffer.concat([Buffer.from(type), bytes]);
        return Buffer.concat([word(bytes.length), payload, word(crc32(payload))]);
    }
    const png = Buffer.concat([
        Buffer.from('89504e470d0a1a0a', 'hex'),
        chunk('IHDR', Buffer.concat([word(width), word(height), Buffer.from([8, 6, 0, 0, 0])])),
        chunk('IDAT', deflateSync(image, { level: 9 })), chunk('IEND', Buffer.alloc(0))
    ]);

    // Das GLB enthält nur den Anzug und das zugehörige Skelett, keine zweite Figur.
    const src = readFileSync(new URL('../Female_Character.glb', import.meta.url));
    const end = 20 + src.readUInt32LE(12);
    const original = JSON.parse(src.toString('utf8', 20, end));
    const skin = original.skins[0];
    const root = original.scenes[original.scene].nodes[0];
    const keep = [...skin.joints, root];
    const nodes = keep.map(id => {
        const node = { ...original.nodes[id] };
        if (node.children) node.children = node.children.filter(i => keep.includes(i)).map(i => keep.indexOf(i));
        return node;
    });
    nodes[keep.indexOf(root)].children.push(nodes.length);
    nodes.push({ name, mesh: 0, skin: 0 });
    const views = [], accessors = [], parts = [];
    let length = 0;
    function block(bytes) {
        const id = views.push({ buffer: 0, byteOffset: length, byteLength: bytes.length }) - 1;
        const padding = (4 - bytes.length % 4) % 4;
        parts.push(bytes, Buffer.alloc(padding));
        length += bytes.length + padding;
        return id;
    }
    function attribute(array, type, count, componentType = 5126) {
        const attr = { bufferView: block(Buffer.from(array.buffer)), componentType, count, type };
        if (array === xyz) {
            const axis = [0, 1, 2].map(j => array.filter((_, i) => i % 3 === j));
            attr.min = axis.map(a => min(...a));
            attr.max = axis.map(a => max(...a));
        }
        return accessors.push(attr) - 1;
    }
    const count = positions.length / 3, xyz = Float32Array.from(positions);
    const attributes = {
        // Verweis auf die Körpergeometrie für Posen mit Formkorrektur.
        _BODYINDEX: attribute(Float32Array.from(anchors), 'SCALAR', count),
        POSITION: attribute(xyz, 'VEC3', count),
        NORMAL: attribute(Float32Array.from(normals), 'VEC3', count),
        TEXCOORD_0: attribute(Float32Array.from(uv), 'VEC2', count),
        JOINTS_0: attribute(Uint8Array.from(joints), 'VEC4', count, 5121),
        WEIGHTS_0: attribute(Float32Array.from(weights), 'VEC4', count)
    };
    const ibm = original.accessors[skin.inverseBindMatrices];
    const start = end + 8 + (original.bufferViews[ibm.bufferView].byteOffset ?? 0) + (ibm.byteOffset ?? 0);
    const inverseBindMatrices = attribute(new Float32Array(Uint8Array.from(src.subarray(start, start + ibm.count * 64)).buffer), 'MAT4', ibm.count);
    const texture = block(png);
    const gltf = {
        asset: { version: '2.0', generator: 'PolePose3D / ' + (name === 'MetallicWine' ? 'Metallic Wine' : name) },
        scene: 0, scenes: [{ nodes: [keep.indexOf(root)] }], nodes,
        skins: [{ inverseBindMatrices, joints: skin.joints.map(i => keep.indexOf(i)) }],
        meshes: [{ primitives: [{ attributes, material: 0 }] }],
        images: [{ bufferView: texture, mimeType: 'image/png' }], textures: [{ source: 0 }],
        materials: [{
            name: name === 'MetallicWine' ? 'Metallic Wine' : name, alphaMode: 'MASK', alphaCutoff: .48,
            pbrMetallicRoughness: { baseColorTexture: { index: 0 }, metallicFactor: .3, roughnessFactor: .38 }
        }],
        buffers: [{ byteLength: length }], bufferViews: views, accessors
    };
    const json = Buffer.from(JSON.stringify(gltf));
    const padded = Buffer.concat([json, Buffer.alloc((4 - json.length % 4) % 4, 32)]);
    const header = ns => Buffer.concat(ns.map(n => word(n).reverse()));
    const glb = Buffer.concat([
        header([0x46546c67, 2, 28 + padded.length + length, padded.length, 0x4e4f534a]),
        padded, header([length, 0x004e4942]), ...parts
    ]);
    writeFileSync(new URL('./' + name + '.glb', import.meta.url), glb);
    console.log(name, faces.length, 'Dreiecke,', width, '×', height, 'Pixel,', glb.length, 'Bytes');
}
