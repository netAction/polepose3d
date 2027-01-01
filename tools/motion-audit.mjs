// Compare the same FK samples in Blender and after the web export.
import {readFileSync,writeFileSync} from 'node:fs';
import {Vector3} from '../vendor/three/three.module.js';
import {intersectionCheck,auditGallery,prepareJoints,prepareSkin} from './anatomy.mjs';
import {loadRig} from './rig.mjs';
const root=new URL('../.scratch/motions/',import.meta.url);

function nativeReader(rig,path){
    const bytes=readFileSync(path);
    const data=new Float32Array(bytes.buffer,bytes.byteOffset,bytes.byteLength/4);
    const stride=data.length/(rig.times.length+1);
    if(!Number.isInteger(stride/3))throw Error('Missing native sample');
    const lookup=new Map();
    const key=p=>p.toArray().map(x=>Math.round(x*1e6)).join('/');
    const v=new Vector3();
    for(let i=0;i<stride;i+=3)lookup.set(key(v.fromArray(data,i)),i);
    const map=new Map();
    for(const mesh of rig.torso){
        const {position}=mesh.geometry.attributes;
        const indices=Array.from({length:position.count},(_,i)=>{
            const k=key(v.fromBufferAttribute(position,i));
            if(!lookup.has(k))throw Error('Missing reference vertex '+k);
            return lookup.get(k);
        });
        map.set(mesh,indices);
    }
    return (mesh,frame)=>map.get(mesh).map(i=>new Vector3().fromArray(data,i+frame*stride));
}

const results=[];
for(const mode of ['base','shared']){
    const dir=new URL(mode+'/',root);
    const rig=await loadRig(new URL('motion.glb',dir));
    const labels=rig.bones['DEF-spine'].parent.userData.motionLabels;
    if(labels.length!==rig.times.length||labels[0]!=='neutral')throw Error('Invalid motion clip');
    const joints=prepareJoints(rig),web=rig.vertices,collisions=intersectionCheck(rig);
    const native=nativeReader(rig,new URL('native.bin',dir));
    const volume=nativeReader(rig,new URL('volume.bin',dir));
    let frame=0;
    const inspectors={};
    for(const [name,read] of Object.entries({web,native,volume})){
        const sample={...rig,vertices:mesh=>read(mesh,frame)};
        inspectors[name]=prepareSkin(sample);
    }
    for(const label of labels){
        rig.apply({frame:++frame},'sport');
        const row={mode,label,joints:joints(frame).failures,intersections:collisions()};
        for(const [name,inspect] of Object.entries(inspectors))row[name]=inspect();
        let max=0,sum=0,count=0;
        for(const mesh of rig.torso){
            const reference=native(mesh,frame);
            web(mesh).forEach((p,i)=>{
                const d=p.distanceTo(reference[i])*1000;
                max=Math.max(max,d);sum+=d*d;count++;
            });
        }
        row.maxMm=max;row.rmsMm=Math.sqrt(sum/count);
        results.push(row);
    }
    const rows=results.filter(r=>r.mode===mode);
    console.log(mode,rows.length,Object.fromEntries(['joints','web','native','volume','intersections'].map(k=>[k,rows.filter(r=>r[k].length).length])));
}
writeFileSync(new URL('report.json',root),JSON.stringify(results,null,2));

// Minimum regression suite for the supported rig, independent of legacy poses.
for(const row of results.filter(r=>r.mode==='shared')){
    if(row.joints.length)throw Error('Motion limit violated by '+row.label);
    if(/^(forward|reach)-/.test(row.label)&&row.intersections.some(({key})=>
        /(?:hand|f_|thumb|palm|forearm).*L.*(?:hand|f_|thumb|palm|forearm).*R|(?:hand|f_|thumb|palm|forearm).*R.*(?:hand|f_|thumb|palm|forearm).*L/.test(key)))
        throw Error('Crossing forearms or hands in '+row.label);
    if(/^(neutral|arm_roll-|(?:elbow|knee)-|lateral-(?:0|15|30|45|60|75|90|105|120)$)/.test(row.label)&&row.web.length)
        throw Error('Skin regression in '+row.label);
    if(!Number.isFinite(row.maxMm)||!Number.isFinite(row.rmsMm))throw Error('Non-finite mesh comparison');
}
// Skin weights and new supports must never displace a grip or an existing joint.
const before=await loadRig(new URL('gallery.glb',root));
const after=await loadRig(new URL('supported.glb',root));
for(const side of ['L','R'])for(const kind of ['elbow','knee','hip','deltoid']){
    if(!after.bones['DEF-'+kind+'_support'+side])throw Error('Missing hinge support');
}
for(let frame=1;frame<=before.times.length;frame++){
    before.apply({frame},'sport');
    after.apply({frame},'sport');
    for(const [name,bone] of Object.entries(before.bones)){
        const current=after.bones[name].matrixWorld.elements;
        if(!bone.matrixWorld.elements.every((v,i)=>Math.abs(v-current[i])<1e-5))
            throw Error('Support changed '+name+' in frame '+frame);
    }
}
const gallery=[];
for(const file of ['gallery','supported']){
    const rows=await auditGallery(new URL(file+'.glb',root),undefined,true);
    for(const row of rows)gallery.push({file,...row});
    console.log(file,rows.length,'variants',rows.filter(r=>r.joints.length).length,'joint flags,',
        rows.filter(r=>r.skin.length).length,'skin flags,',rows.reduce((n,r)=>n+r.skin.length,0),'skin findings');
}
writeFileSync(new URL('gallery.json',root),JSON.stringify(gallery,null,2));
const lines=['# Rig-Prüfung','',
    'Zahlen je Bewegung geben die Anzahl der Teststellungen mit mindestens einem Befund an. Beide Seiten werden geprüft. Die Hautspalten vergleichen die ursprüngliche Bindung mit der gemeinsamen Bindung im Webexport. Die letzte Spalte zählt Stellungen mit neuen Dreiecksschnitten gegenüber der Neutralstellung. Einzelmessungen stehen in [report.json](report.json).','',
    '| Bewegung | Tests | Gelenke vorher | Gelenke neu | Haut vorher | Haut neu | Überschneidungen neu |',
    '|---|---:|---:|---:|---:|---:|---:|'];
const labels=new Set(results.map(r=>r.label.split('-')[0]));
for(const group of [...labels,'Gesamt']){
    const rows=results.filter(r=>group==='Gesamt'||r.label.split('-')[0]===group);
    const count=(mode,k)=>rows.filter(r=>r.mode===mode&&r[k].length).length;
    lines.push('| '+[group,rows.length/2,count('base','joints'),count('shared','joints'),count('base','web'),count('shared','web'),count('shared','intersections')].join(' | ')+' |');
}
lines.push('','## Galerie ohne Formschlüssel','',
    'Die gespeicherten Bewegungen und Griffe bleiben erhalten. Die drei Schuhvarianten stehen in der Reihenfolge barfuß, Heels, Overknees. Die letzte Spalte zählt Knochenpaare mit neuen Dreiecksüberschneidungen gegenüber der Ruhehaltung. Auch Beugefalten sind enthalten. [Messwerte](gallery.json)','',
    '| Pose | Gelenke mit Stützknochen | Haut vorher | Haut mit Stützknochen | Überschneidungen mit Stützknochen |',
    '|---|---:|---:|---:|---:|');
for(const name of new Set(gallery.map(r=>r.name))){
    const counts=(file,k)=>gallery.filter(r=>r.file===file&&r.name===name).map(r=>r[k].length).join(' / ');
    lines.push('| '+[name,counts('supported','joints'),counts('gallery','skin'),counts('supported','skin'),counts('supported','intersections')].join(' | ')+' |');
}
writeFileSync(new URL('report.md',root),lines.join('\n')+'\n');
if(process.argv.includes('--strict') && (
    results.some(r=>r.mode==='shared'&&(r.joints.length||r.web.length||r.intersections.length))||
    gallery.some(r=>r.file==='supported'&&(r.joints.length||r.skin.length||r.intersections.length))))process.exitCode=1;
