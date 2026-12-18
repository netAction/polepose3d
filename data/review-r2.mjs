// R2 candidate review. Measurements are evidence, not a passed preflight or
// a demonstration of physical load capacity. R1 stays the default.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { Vector3 as V, Quaternion as Q } from '../vendor/three/three.module.js';
import { loadRig, pole } from './rig.mjs';
import { fullPosesR2, fullPoses } from './poses.js';
import { triangleGaps } from './geometry.mjs';
import { prepareBodyCheck } from './body-check.mjs';
import { createHeels } from '../assets/models/heels.js';
import { getSpecification, makeDraft } from './preflight.mjs';

const rig=await loadRig(), heels=createHeels(rig), bodyCheck=prepareBodyCheck(rig);
const mm=v=>v*1000, deg=r=>r*180/Math.PI, p=k=>rig.position('DEF-'+k);
const dir=(a,b)=>p(b).sub(p(a)), bend=(a,b,c)=>deg(dir(a,b).angleTo(dir(b,c)));
const head=rig.bones['DEF-spine006'], front=new V(0,0,1).applyQuaternion(head.getWorldQuaternion(new Q()).invert());
const abdomen=rig.bones['DEF-spine002'], abdominalFront=new V(0,0,1).applyQuaternion(abdomen.getWorldQuaternion(new Q()).invert());
const hash=(url,binary=false)=>{const a=readFileSync(new URL(url,import.meta.url));return createHash('sha256').update(binary?a:a.toString().replaceAll('\r\n','\n')).digest('hex')};
const modelSha=hash('../assets/models/RealisticFemale.glb',true);
const restRef=JSON.parse(readFileSync(new URL('./rig-reference.json',import.meta.url)));
const skinData=rig.torso.map(mesh=>{
    const {index,attributes:{skinIndex,skinWeight,position}}=mesh.geometry;
    const names=Array.from({length:position.count},(_,i)=>{
        let k=0;for(let j=1;j<4;j++)if(skinWeight.getComponent(i,j)>skinWeight.getComponent(i,k))k=j;
        return mesh.skeleton.bones[skinIndex.getComponent(i,k)].name.slice(4);
    });
    return {mesh,index,names};
});
function surfaces(){
    const patches={},foot={L:[],R:[]},regions={};
    for(const {mesh,index,names} of skinData){
        const verts=rig.vertices(mesh), gaps=triangleGaps(mesh,verts,pole);
        for(let i=0;i<verts.length;i++)for(const s of ['L','R'])if(new RegExp('^(foot|toe)'+s).test(names[i]))foot[s].push(verts[i]);
        for(let i=0;i<gaps.length;i++){
            const key=names[index.getX(i*3)],gap=mm(gaps[i]);
            const region=key.replace(/^(thigh|shin|forearm)([LR])(?:001)?$/,'$1$2').replace(/^(f_.*|palm.*|thumb.*)(L|R)$/,'digits$2');
            regions[region]=Math.min(regions[region]??Infinity,gap);
            if(gap>2||!(/^(thigh|shin|forearm)[LR]$/.test(region)))continue;
            const s=region.at(-1), segment=region.slice(0,-1), a=p(segment==='forearm'?'forearm'+s:segment+s), b=p((segment==='thigh'?'shin':segment==='shin'?'foot':'hand')+s);
            const axis=b.clone().sub(a).normalize(), points=[0,1,2].map(j=>verts[index.getX(i*3+j)]);
            const span=patches[region]??={positions:[],heights:[],triangles:0};
            // Bound the near-contact triangle set, not actual continuous area.
            span.triangles++;
            for(const q of points){span.positions.push(mm(q.clone().sub(a).dot(axis)));span.heights.push(mm(q.y))}
        }
    }
    const contact=Object.fromEntries(Object.entries(patches).map(([k,v])=>[k,{
        minGapMm:regions[k], segmentIntervalMm:[Math.min(...v.positions),Math.max(...v.positions)], 
        heightIntervalMm:[Math.min(...v.heights),Math.max(...v.heights)],
        spanMm:Math.max(...v.positions)-Math.min(...v.positions), trianglesWithin2mm:v.triangles
    }]));
    return {regions,contact,footGapMm:distance(foot.L,foot.R)};
}
function distance(a,b){let d=Infinity;for(const x of a)for(const y of b)d=Math.min(d,x.distanceToSquared(y));return mm(Math.sqrt(d))}
function metrics(name,skin){
    const res=[];const add=(id,actual,interval,unit,method)=>res.push({id,actual,interval,unit,method,status:actual>=interval[0]&&actual<=interval[1]?'pass':'fail'});
    const elbow=s=>bend('upper_arm'+s,'forearm'+s,'hand'+s), knee=s=>bend('thigh'+s,'shin'+s,'foot'+s);
    const vertical=s=>deg(dir('upper_arm'+s,'hand'+s).angleTo(new V(0,1,0)));
    const horizontal=s=>Math.abs(deg(Math.asin(dir('shin'+s,'foot'+s).normalize().y)));
    const span=k=>skin.contact[k]?.spanMm??0;
    const grip=s=>add('grip-'+s,skin.regions['digits'+s],[ -5,2 ],'mm','dominant digit triangles, minimum gap only');
    const long=(key,k,l=120)=>add(key,span(k),[l,450],'mm','extent of near-contact triangles, not continuity proof');
    if(name==='Chair Spin'){
        grip('L');grip('R');add('ARM-INNEN',vertical('L'),[5,45],'deg','shoulder to wrist vs world up');
        const axis=abdominalFront.clone().applyQuaternion(abdomen.getWorldQuaternion(new Q()));
        add('ARM-AUSSEN',mm(p('forearmR').sub(p('spine002')).dot(axis)),[90,320],'mm','local anterior distance from abdomen centre; surface clearance requires visual check');
        for(const s of ['L','R'])add('SIT-'+s,Math.abs(deg(Math.asin(dir('thigh'+s,'shin'+s).normalize().y))),[0,15],'deg','thigh vs horizontal');
    }else if(name==='Front Hook Spin'){
        grip('L');grip('R');add('ARM-INNEN-STRECKUNG',elbow('L'),[0,3],'deg','elbow bend from straight');
        add('ARM-INNEN-RICHTUNG',vertical('L'),[0,5],'deg','upper grip vs world up');
        add('KNIE-HOEHE',mm(Math.abs(p('shinL').y-p('shinR').y)),[0,15],'mm','joint centres');
        for(const s of ['L','R'])add('UNTERSCHENKEL-'+s,horizontal(s),[0,5],'deg','shin vs horizontal');
        add('HAKEN-THIGH',skin.regions.thighL,[-6,2],'mm','triangle gap');
        add('HAKEN-CALF',skin.regions.shinL,[-5,2],'mm','triangle gap');
        add('FUESSE',skin.footGapMm,[0,20],'mm','nearest surface vertex pair, not intersection proof');
    }else if(name==='Fireman Spin'){
        grip('L');grip('R');add('ARM-LANG',elbow('L'),[0,3],'deg','elbow bend from straight');
        long('ARM-ANDERS','forearmR',100);long('UNTERSCHENKEL-L','shinL');long('UNTERSCHENKEL-R','shinR');
        add('FUSS-HINTEN-L',mm(p('footL').z),[-200,-10],'mm','+Z front in chosen pose');
        add('FUSS-VORN-R',mm(p('footR').z),[10,200],'mm','+Z front in chosen pose');
    }else if(name.endsWith('Crucifix')){
        const axis=front.clone().applyQuaternion(head.getWorldQuaternion(new Q()));
        const toPole=p('spine006').multiplyScalar(-1);toPole.y=0;
        add('GESICHT',deg(axis.angleTo(toPole)),[0,60],'deg','head local front vs pole direction');
        const sign=name==='Inverted Crucifix'?-1:1;
        add('FUSS-HINTEN-L',mm(sign*p('footL').z),[-200,-10],'mm','front axis follows chosen facing');
        add('FUSS-VORN-R',mm(sign*p('footR').z),[10,200],'mm','front axis follows chosen facing');
        for(const s of ['L','R']){
            long('OBERSCHENKEL-'+s,'thigh'+s,90);long('UNTERSCHENKEL-'+s,'shin'+s,120);
            add('KNIE-'+s,knee(s),[5,30],'deg','slightly bent; 5–25° initial estimate, 30° review tolerance');
            add('ARM-'+s,elbow(s),[0,3],'deg','elbow bend from straight');
        }
    }else{
        grip('L');grip('R');add('ELLENBOGEN-INNEN',elbow('L'),[0,3],'deg','elbow bend from straight');
        add('GRIFF-INNEN-HOEHE',mm(p('handL').y-p('shinL').y),[20,350],'mm','wrist above knee');
        add('FUSS-INNEN-HINTEN',mm(p('footL').z),[-250,-20],'mm','+Z front, chosen plane');
        add('FUSS-INNEN-OBEN',mm(p('footL').y-p('shinL').y),[150,400],'mm','ankle above knee');
        add('WADE-INNEN',skin.regions.shinL,[-5,2],'mm','calf triangle gap');
        add('BEIN-AUSSEN',knee('R'),[0,3],'deg','knee bend from straight');
    }
    return res;
}
for(const [name,pose] of Object.entries(fullPosesR2).filter(([n,p])=>p.frame!==fullPoses[n].frame)){
    const id=name.toLowerCase().replaceAll(' ','-'), spec=getSpecification(id,readFileSync(new URL('./work/history/gallery-seven-r2-spec.md',import.meta.url),'utf8'));
    heels.release();rig.apply(pose,'wine');
    const self=bodyCheck(),pairs={};
    for(const {a,b} of self){const key=[a.bone,b.bone].sort().join('/');pairs[key]=(pairs[key]??0)+1}
    const rotations=Object.fromEntries(Object.entries(rig.bones).map(([k,b])=>[k,{localQuaternion:b.quaternion.toArray(),worldPosition:rig.position(k).toArray()}]));
    const variants={};
    for(const style of ['bare','classic','overknee']){
        heels.release();rig.apply(pose,'wine');heels.update(pose,style!=='bare','#19151b',style);
        const skin=surfaces(), accessories=heels.pair.flatMap(x=>x.group.visible?x.parts.filter(p=>p.visible):[]);
        if(style==='overknee')accessories.push(heels.boots.mesh,...heels.boots.toes);
        const lengthErrorMm=Math.max(...Object.values(restRef.chains).flatMap(({joints,lengths})=>joints.slice(1).map((k,i)=>mm(Math.abs(rig.position(k).distanceTo(rig.position(joints[i]))-lengths[i])))));
        variants[style]={...skin,metrics:metrics(name,skin),lengthErrorMm,
            floorMm:mm(Math.min(...[...rig.meshes,rig.suit,...accessories].flatMap(m=>rig.vertices(m).map(p=>p.y-pole.bottom)))),
            clothGapMm:mm(Math.min(...triangleGaps(rig.suit,rig.vertices(rig.suit),pole))),
            accessories:accessories.map(m=>({name:m.name,minGapMm:mm(Math.min(...triangleGaps(m,rig.vertices(m),pole)))})),
            shoeVertexGapMm:style==='bare'?null:distance(...heels.pair.map(o=>o.parts.filter(m=>m.visible).flatMap(m=>rig.vertices(m))))
        };
    }
    const checks={name,pose,modelSha256:modelSha,status:'blocked',variants,
        selfIntersections:{count:self.length,byDominantBonePair:pairs,triangles:self,method:'triangle crossings; adjacent welded vertices and neutral baseline excluded'},
        visual:'Early R2 candidates viewed from front, right profile and back in the local preview. Arm and leg collision corrections followed. Final all-view approval not completed.',
        limitations:'No continuous contact-area, opposing-sector, anatomical twist, garment, shoe-pair triangle or full-reference validation. Preflight draft remains open. Do not equate these measurements with approval.'};
    if(process.argv.includes('--assert-core') && variants.bare.metrics.some(m=>m.status==='fail'))process.exitCode=1;
    console.log(name,JSON.stringify({failed:variants.bare.metrics.filter(m=>m.status==='fail').map(m=>[m.id,m.actual]),self:self.length,shoeGaps:variants.classic.accessories.map(a=>[a.name,Math.round(a.minGapMm*10)/10]),shoeVertexGap:variants.classic.shoeVertexGapMm}));
    if(process.argv.includes('--write')){
        const dest=new URL('./work/'+id+'/r2/rigify-a/',import.meta.url);mkdirSync(dest,{recursive:true});
        const dump=(f,v)=>writeFileSync(new URL(f,dest),JSON.stringify(v,null,2)+'\n');
        if(!existsSync(new URL('preflight.json',dest))){
            const draft=makeDraft(spec); // historical, not a current preflightdraft.poleFrontAxis=[0,0,name==='Inverted Crucifix'?-1:1];
            draft.sideMapping={innerArm:name.endsWith('Crucifix')?'not-applicable':'L',innerLeg:['Front Hook Spin','Butterfly'].includes(name)?'L':'not-applicable',notes:'Chosen candidate mapping, not preflight-approved.',roles:{...(name==='Fireman Spin'?{straightArm:'L',rearFoot:'L',frontFoot:'R'}:{}),...(name.endsWith('Crucifix')?{rearFoot:'L',frontFoot:'R'}:{})}};
            draft.sources=[{id:'user-r2',kind:'user',locator:'data/pose-descriptions.md#'+id,observation:'User corrections; reference links in the same section require variant verification.'}];
            dump('preflight.json',draft);
        }
        dump('targets.json',{status:'retrospective-review-only',note:'Intervals from the user description and initial tolerances; not a completed prior gate.',targets:variants.bare.metrics.map(({id,interval,unit,method})=>({id,interval,unit,method,priority:'P1'}))});
        dump('ik.json',{frame:pose.frame,source:'assets/models/blender/build-gallery.py, Rigify A, fixed chain lengths, mesh search; calibrated grip based on frame 5',units:'m, quaternion XYZW',rotations});
        dump('checks.json',checks);dump('candidate.json',{pose,modelSha256:modelSha});
        dump('manifest.json',{format:1,id,revision:'r2',run:'rigify-a',status:'blocked',descriptionSha256:spec.descriptionSha256,modelSha256:modelSha,rigReferenceSha256:hash('./rig-reference.json'),poleContactsSha256:hash('./pole-contacts.mjs'),solverSha256:hash('../assets/models/blender/build-gallery.py'),solver:'mesh-supported two-segment IK / Rigify A',limitations:checks.limitations});
    }
}

