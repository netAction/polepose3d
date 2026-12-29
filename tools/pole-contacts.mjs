import { Box3, Triangle, Vector3 } from '../vendor/three/three.module.js';
import { triangleGaps } from './geometry.mjs';
import { pole } from './rig.mjs';

// Visuelle Startwerte in mm. Positive Tiefe bedeutet Eindringen.
// Je Region [unteres Ziel, oberes Ziel, absolutes Maximum] bei tragendem Kontakt.
export const compressionMm = {
    thighMedial: [4, 8, 12],
    thighLateral: [2, 4, 6],
    buttock: [3, 6, 10],
    kneeBack: [2, 5, 8],
    calf: [2, 4, 6],
    abdomen: [2, 5, 8],
    armpit: [2, 5, 8],
    palm: [1, 3, 4],
    fingers: [1, 2, 3],
    thumb: [1, 2, 3],
    shinFront: [0, 1, 2],
    ankle: [0, 1, 2],
    pubic: [0, 0, 0],
    head: [0, 0, 0],
    rigid: [0, 0, 0]
};

export function contactLimits(region, role) {
    if (!Object.hasOwn(compressionMm, region)) throw new Error('Unbekannte Region ' + region);
    const [low, high, max] = compressionMm[region];
    switch (role) {
        case 'load':
        case 'clamp': return { targetMm: [low, high], maxMm: max };
        case 'guide': return { targetMm: [0, high / 2], maxMm: max / 2 };
        case 'touch': return { targetMm: [0, 0], maxMm: Math.min(1, max / 2) };
        case 'free': return { targetMm: null, maxMm: 0 };
        default: throw new Error('Unbekannte Kontaktrolle ' + role);
    }
}

// Schutzmaske im untransformierten GLB. Ein Dreieck bleibt auch nach dem
// Skinning geschützt. Konservativ ganze Dreiecke an den Grenzflächen sperren.
const pelvis = new Box3(new Vector3(-0.06, 0.76, 0), new Vector3(0.06, 0.90, 0.2));
function protection(mesh) {
    const { index, attributes: { position } } = mesh.geometry;
    const mask = new Set();
    const t = new Triangle();
    for (let i = 0; i < index.count; i += 3) {
        t.a.fromBufferAttribute(position, index.array[i]);
        t.b.fromBufferAttribute(position, index.array[i + 1]);
        t.c.fromBufferAttribute(position, index.array[i + 2]);
        if (Math.max(t.a.y, t.b.y, t.c.y) >= 1.39 || pelvis.intersectsTriangle(t)) mask.add(i / 3);
    }
    return mask;
}

const epsilonMm = 1e-6; // nur Gleitkommafehler
const visible = mesh => { for(let m=mesh;m;m=m.parent)if(m.visible===false)return false;return true; };

// Einmal je Flächenauswahl vorbereiten. Nach jedem rig.apply() check() aufrufen.
// Alle sichtbaren Meshes werden geprüft, auch wenn keine Kontakte angegeben sind.
export function preparePoleCheck(rig, contacts = [], equipmentMeshes = []) {
    const plan = new Map(rig.meshes.map(mesh => [mesh.name, {
        mesh, assigned: new Map(), protectedIds: protection(mesh), compressionRegions: null
    }]));
    // Equipment is explicit: generated shoe meshes may be unnamed. Register unique
    // stable IDs, including free rigid parts, and actual visible geometry. Only
    // calibrated soft shaft/upper regions may opt in to visual compression.
    for (const { id, mesh, compressionRegions = [] } of equipmentMeshes) {
        if(typeof id!=='string'||!id.trim()||plan.has(id)||[...plan.values()].some(p=>p.mesh===mesh)||!mesh?.geometry?.index||
            !Array.isArray(compressionRegions)||compressionRegions.some(r=>!['calf','thighMedial','thighLateral','kneeBack','ankle','shinFront'].includes(r)))
            throw new Error('Invalid equipment surface '+id);
        plan.set(id,{mesh,assigned:new Map(),protectedIds:new Set(),compressionRegions:new Set(compressionRegions)});
    }
    const ids = new Set();
    const patches = contacts.map(({ id, mesh, region, role, triangles }) => {
        if (typeof id !== 'string' || !id.trim() || ids.has(id)) throw new Error('Ungültige Kontakt-ID ' + id);
        ids.add(id);
        const item = plan.get(mesh);
        if (!item || !Array.isArray(triangles) || !triangles.length) throw new Error('Kontaktfläche fehlt für ' + id);
        const limits = contactLimits(region, role);
        if (limits.maxMm > 0 && (item.compressionRegions ? !item.compressionRegions.has(region) : !rig.torso.includes(item.mesh))) {
            throw new Error('Keine Kompression auf ' + mesh);
        }
        const patch = { id, mesh, region, role, ...limits };
        for (const t of triangles) {
            if (!Number.isInteger(t) || t < 0 || t >= item.mesh.geometry.index.count / 3) {
                throw new Error('Ungültiges Dreieck bei ' + id);
            }
            if (item.assigned.has(t)) throw new Error('Doppelte Zuordnung ' + mesh + '/' + t);
            if (limits.maxMm > 0 && item.protectedIds.has(t)) {
                throw new Error('Geschütztes Dreieck ' + mesh + '/' + t + ' bei ' + id);
            }
            item.assigned.set(t, patch);
        }
        return patch;
    });

    return function check() {
        const violations = [];
        const results = new Map(patches.map(p => [p.id, { ...p, minGapMm: null, triangle: null }]));
        for (const [meshId,{ mesh, assigned }] of plan) {
            if (!visible(mesh)) continue;
            const points = rig.vertices(mesh);
            if (!points.every(p => Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.z))) {
                throw new Error('Ungültige Geometrie in ' + mesh.name);
            }
            const gaps = triangleGaps(mesh, points, pole);
            for (const [t, gap] of gaps.entries()) {
                if (gap === Infinity) continue;
                const gapMm = gap * 1000;
                const patch = assigned.get(t);
                const maxMm = patch?.maxMm ?? 0;
                if (gapMm < -maxMm - epsilonMm) {
                    violations.push({ id: patch?.id ?? null, mesh: meshId, triangle: t,
                        depthMm: -gapMm, maxMm, excessMm: -gapMm - maxMm });
                }
                if (!patch) continue;
                const result = results.get(patch.id);
                if (result.minGapMm === null || gapMm < result.minGapMm) {
                    result.minGapMm = gapMm;
                    result.triangle = t;
                }
            }
        }
        // The procedural garment has separate topology and no skin weights.
        if (rig.suit?.visible) {
            const gaps = triangleGaps(rig.suit, rig.vertices(rig.suit), pole);
            for (const [triangle,gap] of gaps.entries()) {
                const depthMm = -gap * 1000;
                if (depthMm > epsilonMm) violations.push({ id:null, mesh:rig.suit.name, triangle, depthMm, maxMm:0, excessMm:depthMm });
            }
        }
        for (const result of results.values()) {
            const gap = result.minGapMm;
            if (result.role === 'free') {
                result.status = gap === null || gap >= 5 - epsilonMm ? 'ok' : 'tooClose';
            } else if (gap === null) {
                result.status = 'missing';
            } else {
                const [low, high] = result.targetMm;
                result.targetErrorMm = Math.max(0, low + gap, -gap - high);
                result.status = gap > 2 + epsilonMm ? 'missing' :
                    gap < -result.maxMm - epsilonMm ? 'tooDeep' : 'ok';
            }
            if (!visible(plan.get(result.mesh).mesh)) result.status = 'hidden';
        }
        const contacts = [...results.values()];
        return { depthCheckPassed: !violations.length && contacts.every(c => c.status === 'ok'),
            contacts, violations };
    };
}
