import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { loadRig, pole } from './rig.mjs';
import { fullPoses } from './poses.js';
import { triangleGaps } from './geometry.mjs';

const rig = await loadRig();
const inputs = ['assets/models/RealisticFemale.glb','assets/models/character.js','assets/models/wine.js',
    'assets/models/tailor.js','assets/models/polewear.js',
    'assets/models/blender/RigifyBase.blend','assets/models/blender/build-gallery.py',
    'assets/models/blender/rig_controls.py','data/poses.js','data/rig.mjs','data/pole-contacts.mjs','data/geometry.mjs','assets/models/heels.js','data/direction-metrics.mjs','data/preflight.mjs'];
const sha256 = Object.fromEntries(inputs.map(path => {
    const bytes = readFileSync(new URL('../'+path,import.meta.url));
    const binary = /\.(glb|blend)$/.test(path);
    return [path, createHash('sha256').update(binary ? bytes : bytes.toString().replaceAll('\r\n','\n')).digest('hex')];
}));
const round = x => Math.round(x*1e7)/1e7;
const chains = {};
for (const side of ['L','R']) {
    for (const [chain, names] of [['arm',['upper_arm','forearm','hand']],['leg',['thigh','shin','foot']]]) {
        const joints = names.map(k => 'DEF-'+k+side);
        const [a,b,c] = joints.map(rig.position);
        chains[chain+side] = { joints, lengths: [round(a.distanceTo(b)), round(b.distanceTo(c))] };
    }
}
const meshes = rig.meshes.map(m=>({name:m.name, material:m.material.name, triangles:m.geometry.index.count/3}));
const rest = Object.fromEntries(Object.keys(rig.bones).map(name=>[name,rig.position(name).toArray().map(round)]));
const samples = {};
for (const [name,pose] of Object.entries(fullPoses)) {
    rig.apply(pose);
    const gaps = {};
    let floor = Infinity;
    for (const mesh of [...rig.meshes,rig.suit]) {
        const points = rig.vertices(mesh);
        for (const p of points) floor=Math.min(floor,p.y-pole.bottom);
        gaps[mesh.name] = round(Math.min(...triangleGaps(mesh,points,pole)));
    }
    samples[name] = { frame:pose.frame, floor:round(floor), minPoleGap:gaps };
}
const result = { units:'m', sha256, pole, meshes, chains, rest, samples };
const dest = new URL('./rig-reference.json',import.meta.url);
const json = JSON.stringify(result,null,2)+'\n';
if (process.argv.includes('--write')) writeFileSync(dest,json);
else if (readFileSync(dest,'utf8').replaceAll('\r\n','\n')!==json)
    throw new Error('Messstand abweichend. Modell und Prüfergebnisse vor --write überprüfen.');
console.log('Rigify ·',Object.keys(rest).length,'Knochen ·',Object.keys(samples).length,'Posen');
