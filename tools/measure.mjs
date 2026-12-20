import { loadRig, pole } from './rig.mjs';
import { fullPoses } from '../data/poses.js';
import { triangleGaps } from './geometry.mjs';

const rig = await loadRig();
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
console.log(JSON.stringify({units:'m',pole,meshes,chains,rest,samples},null,2));
