import test from 'node:test';
import assert from 'node:assert/strict';
import { Box3, Ray, Vector3 } from '../vendor/three/three.module.js';
import { loadRig, pole } from './rig.mjs';
import { fullPoses } from './poses.js';
import { triangleGaps } from './geometry.mjs';
import { createHeels } from '../assets/models/heels.js';
import { createBun } from '../assets/models/bun.js';
import { patternForMeshes } from '../assets/models/wine.js';
import { createPortrait } from '../poses/js/portrait.js';

const rig = await loadRig();
const heels = createHeels(rig);
const bun = createBun(rig);
const paint = createPortrait(rig);
const pattern = patternForMeshes(rig.torso);
const gusset = pattern.pieces.findIndex(piece => piece.name === 'Gusset');
const rear = pattern.pieces[gusset].grid;
// Each panel is stored as two grids, outer surface followed by lining.
const start = pattern.pieces.slice(0,gusset)
    .reduce((n,piece) => n + 2*piece.grid.length*piece.grid[0].length,0);
const cols = rear[0].length;
const layer = cols*rear.length;
const backLength = cols*rear.findIndex(row => row[Math.floor(cols/2)].rest.z>=-10);
const joints = ['DEF-toeL','DEF-toeR','DEF-shinR','DEF-footL'].map(name => rig.bones[name]);

function triangles(mesh, include = () => true) {
    const points = rig.vertices(mesh), index = mesh.geometry.index.array;
    const result = [];
    for (let i=0; i<index.length; i+=3) {
        if (!include(index[i]) || !include(index[i+1]) || !include(index[i+2])) continue;
        const vertices = [points[index[i]], points[index[i+1]], points[index[i+2]]];
        result.push({vertices, box:new Box3().setFromPoints(vertices)});
    }
    return result;
}

const ray = new Ray(), hit = new Vector3();
function crosses(a,b) {
    for (let i=0; i<3; i++) {
        ray.origin.copy(a[i]);
        ray.direction.subVectors(a[(i+1)%3],a[i]);
        const length = ray.direction.length();
        if (length<1e-8) continue;
        ray.direction.normalize();
        if (ray.intersectTriangle(...b,false,hit) && ray.origin.distanceTo(hit)<length) return true;
    }
    return false;
}

function intersects(first,second) {
    const bounds = first.reduce((box,t) => box.union(t.box),new Box3());
    const nearby = second.filter(t => bounds.intersectsBox(t.box));
    return first.some(a => nearby.some(b => a.box.intersectsBox(b.box) &&
        (crosses(a.vertices,b.vertices) || crosses(b.vertices,a.vertices))));
}

for (const [name, pose] of Object.entries(fullPoses)) {
    test(name + ' – hinterer String bleibt schmal und schneidet die Haut nicht', () => {
        rig.apply(pose,'wine');
        const points = rig.vertices(rig.suit);
        const inBack = i => i>=start && i<start+2*layer && (i-start)%layer<backLength;
        const strip = triangles(rig.suit,inBack);
        assert.ok(strip.length>0);
        assert.ok(!intersects(strip,rig.torso.flatMap(mesh => triangles(mesh))));
        for (let j=0; j<rear.length; j++) {
            if (rear[j][0].tuck<.99) continue;
            const i = start+j*cols;
            const width = points[i].distanceTo(points[i+cols-1]);
            assert.ok(width>.004 && width<.009, 'Breite in mm: '+width*1000);
        }
    });

    test(name + ' – Platz für Dutt und Heels, Rückkehr zur Barfußpose', () => {
        rig.apply(pose,'wine');
        const original = joints.map(bone => bone.quaternion.clone());
        paint(2,'#507cac','#39201b');
        heels.update(pose,true,'#16121b');
        const shoes = heels.pair.map(({parts}) => parts.flatMap(mesh => triangles(mesh)));
        const body = [...rig.torso,rig.suit].flatMap(mesh => triangles(mesh));
        assert.ok(shoes[0].length+shoes[1].length <= 3000, 'Polygonbudget');
        assert.ok(!intersects(...shoes), 'Schuhe ineinander');
        for (const shoe of shoes) assert.ok(!intersects(shoe,body), 'Schuh schneidet Körper oder Body');

        for (const group of [bun.root,...heels.pair.map(o => o.group)]) {
            assert.ok(group.visible);
            for (const mesh of group.children) {
                const vertices = rig.vertices(mesh);
                assert.ok(vertices.every(p => Number.isFinite(p.lengthSq()) && p.y>pole.bottom),
                    group.name+' – Bühnenoberfläche');
                assert.ok(triangleGaps(mesh,vertices,pole).every(d => d>0),group.name+' – Pole');
            }
        }

        heels.release();
        rig.apply(pose,'sport');
        heels.update(pose,false,'#16121b');
        assert.ok(heels.pair.every(({group}) => !group.visible));
        joints.forEach((bone,i) => assert.ok(bone.quaternion.equals(original[i]), bone.name));
    });
}
