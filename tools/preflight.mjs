// Structural preflight gate for a new pose. Does not verify images or solve IK.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { directedTypes, measureDirection } from './direction-metrics.mjs';

const descriptions = new URL('../data/pose-descriptions.md', import.meta.url);
export const categories = [
    'variant','sides','torso','head','leftArm','rightArm','leftHand','rightHand',
    'leftLeg','rightLeg','feet','relations','contacts','freeSpace','equipment','reachability',
    'leftShoulder','rightShoulder','leftGripPolarity','rightGripPolarity',
    'leftThighDirection','rightThighDirection','leftFootDirection','rightFootDirection',
    'headDirection','pelvisPoleRelation','armTorsoRelation'
];
// These explicit, independent checks prevent a single contact or angle from
// serving as evidence for unrelated parts of the pose.
export const footwearModes = ['bare','classic','overknee'];
export const categoryCheckTypes = {
    leftShoulder:['shoulderTwist','shoulderAlignment','shoulderSurface'],
    rightShoulder:['shoulderTwist','shoulderAlignment','shoulderSurface'],
    leftGripPolarity:['gripApproach','gripPolarity'], rightGripPolarity:['gripApproach','gripPolarity'],
    leftThighDirection:['thighElevation'], rightThighDirection:['thighElevation'],
    leftFootDirection:['footOrientation'], rightFootDirection:['footOrientation'],
    headDirection:['headFacing'], pelvisPoleRelation:['pelvisPoleProximity'],
    armTorsoRelation:['armTorsoRelation','armClearance'], equipment:['equipmentClearance','equipmentIntegrity']
};
const sideCategories = {leftShoulder:'L',rightShoulder:'R',leftGripPolarity:'L',rightGripPolarity:'R',leftThighDirection:'L',rightThighDirection:'R',leftFootDirection:'L',rightFootDirection:'R'};
const typedChecks=new Set([...Object.values(categoryCheckTypes).flat(),'footContact','kneeOutward','kneeBendPlane','footConvergenceLeft','footConvergenceRight','elbowPosition','torsoPoleDepth','kneeLineHeadward']);
const equipmentCarriers=new Set(['shoe-upper','shoe-platform','shoe-outsole','shoe-heel','boot-shaft','sticky-outfit','other-equipment']);
const footCarriers=new Set(['bare-foot','shoe-upper','shoe-platform','shoe-outsole','shoe-heel']);
const views = new Set(['front','back','left-profile','right-profile','oblique','above','below','detail']);
const clean = value => typeof value === 'string' && value.trim().length > 0;
const arr = value => Array.isArray(value) ? value : [];
const nonempty = value => Array.isArray(value) && value.length > 0;
const finite = value => typeof value === 'number' && Number.isFinite(value);
const within = (value,min,max) => finite(value) && value >= min && value <= max;
const interval = value => Array.isArray(value) && value.length === 2 && value.every(finite) && value[0] <= value[1];
const hash = text => createHash('sha256').update(text).digest('hex');
const normalize = text => text.replace(/\r\n?/g,'\n');

export function getSpecification(id, text = readFileSync(descriptions,'utf8')) {
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)) throw Error('Invalid pose ID: '+id);
    const sections = normalize(text).split(/(?=^### )/m);
    const matches = sections.filter(s => s.startsWith('### '+id+' '));
    if(matches.length!==1) throw Error('Expected exactly one description for '+id);
    const section = matches[0].split(/^---\s*$/m)[0].trim();
    const requirements = new Map();
    function add(label, description) {
        const priority = label.match(/\bP[0-3]\b/)?.[0] ?? 'P1';
        const annotation=description.match(/<!--\s*preflight:\s*(.*?)\s*-->/);
        const gates=annotation ? JSON.parse(annotation[1]) : {};
        description=description.replace(/<!--\s*preflight:.*?-->/,'').trim();
        // Existing descriptions use both table IDs and grouped bullet IDs.
        for(const raw of label.replace(/\s*[·(]\s*P[0-3]\)?\s*$/,'').split(/\s*[/,]\s*/)){
            const key=raw.trim();
            if(!key || key==='Prüfstand') continue;
            if(requirements.has(key)) throw Error('Duplicate requirement '+key+' in '+id);
            requirements.set(key,{id:key,priority,description:description.trim(),...gates});
        }
    }
    let table=false;
    for(const line of section.split('\n')){
        if(/^\|\s*ID\s*\|/.test(line)){table=true;continue;}
        if(table&&!line.startsWith('|'))table=false;
        if(table&&!/^\|\s*---/.test(line)){
            const parts=line.split('|').slice(1,-1).map(x=>x.trim());
            if(parts.length>=2)add(parts[0],parts.slice(1).join(' | '));
        }
        const bullet=line.match(/^- \*\*(.+?)\*\*\s*[-–—]\s*(.+)$/);
        if(bullet)add(bullet[1],bullet[2]);
    }
    if(!requirements.size)throw Error('Missing explicit requirement IDs: '+id);
    const questions=section.split('\n').filter(line=>/^Rückfrage\b/i.test(line.trim()));
    return {id,questions,descriptionSha256:hash(section),requirements:[...requirements.values()]};
}

export function makeDraft(spec, footwear = null) {
    if (footwear!==null && !footwearModes.includes(footwear)) throw Error('Unknown footwear: '+footwear);
    return {
        version:2,
        footwear,
        equipmentPlan:{geometryId:'',footwear,footContactPolicy:'',shaftGrip:'',classicPoseRelation:'',notes:''},
        pose:spec.id,
        descriptionSha256:spec.descriptionSha256,
        state:'draft',
        // Signed distance to the horizontal plane-normal through the pole.
        poleFrontAxis:[null,null,null],
        sideMapping:{innerArm:'',innerLeg:'',notes:'',roles:{}},
        sources:[],
        checklist:Object.fromEntries(categories.map(id=>[id,{state:'unknown',notes:'',targetIds:[]} ])),
        requirements:spec.requirements.map(q=>({...q,state:'unknown',observation:'',sourceIds:[],targetIds:[]})),
        contactPlan:[],
        pairChecks:[],
        conflicts:(spec.questions??[]).map(question=>({state:'open',question}))
    };
}

export function validatePreflight(plan, targetDoc, spec) {
    const errors=[];
    const require=(condition,msg)=>{if(!condition)errors.push(msg);};
    for(const question of spec.questions??[]) errors.push('Pending user clarification: '+question);
    require(plan?.version===2,'Preflight format version must be 2');
    const footwear=plan?.footwear, equipment=plan?.equipmentPlan;
    require(footwearModes.includes(footwear)&&targetDoc?.footwear===footwear,'Explicit matching footwear in plan and targets required');
    require(equipment?.footwear===footwear&&clean(equipment?.geometryId)&&clean(equipment?.footContactPolicy)&&clean(equipment?.notes),'Equipment: exact footwear geometry, contact policy and notes required');
    if(footwear==='overknee'){
        require(equipment?.shaftGrip==='same-as-bare-leg','Overknee shaft grip must equal bare-leg grip assumption');
        require(equipment?.classicPoseRelation==='same-pose','Overknees use the classic heel pose; validate geometry separately');
    }
    require(plan?.pose===spec.id,'Wrong variant');
    require(plan?.descriptionSha256===spec.descriptionSha256,'Description hash changed; create/review new preflight');
    require(plan?.state==='specified','Preflight must be specified after reference and feasibility review');
    const axis=plan?.poleFrontAxis;
    require(Array.isArray(axis)&&axis.length===3&&axis.every(finite)&&Math.abs(axis[1])<1e-6&&Math.abs(Math.hypot(...axis)-1)<1e-5,
        'Define signed horizontal pole front axis as a unit vector');
    const mapping=plan?.sideMapping;
    const validMapping=v=>['L','R','symmetric','not-applicable'].includes(v);
    require(validMapping(mapping?.innerArm)&&validMapping(mapping?.innerLeg)&&clean(mapping?.notes),
        'Define inner/outer arm and leg roles independently, including symmetry and coupling');
    const ids=(items,label)=>{
        const map=new Map();
        for(const o of arr(items)){
            if(!clean(o?.id)||map.has(o.id)){errors.push('Missing/duplicate '+label+' ID');continue;}
            map.set(o.id,o);
        }
        return map;
    };
    const source=ids(plan?.sources,'source');
    const req=ids(plan?.requirements,'requirement');
    const target=ids(targetDoc?.targets,'target');
    const contacts=ids(plan?.contactPlan,'contact');
    const pairs=ids(plan?.pairChecks,'pair');
    const patches=ids(targetDoc?.poleContacts,'pole patch');
    const knownReq=new Map(spec.requirements.map(q=>[q.id,q]));
    const allRefs=(items,map)=>nonempty(items)&&items.every(id=>map.has(id));
    for(const [id,s] of source){
        require(['user','reference','calibration','design'].includes(s.kind)&&clean(s.locator)&&clean(s.observation),
            'Source '+id+': kind, locator and actual observation required');
        if(s.kind==='reference')require(views.has(s.view)&&clean(s.variant),'Reference '+id+': view and exact variant/phase required');
    }
    const refs=[...source.values()].filter(s=>s.kind==='reference');
    require(new Set(refs.map(s=>s.locator+'|'+s.view)).size>=2,'At least two informative reference observations required');
    require(refs.some(s=>['left-profile','right-profile','oblique','above','below','back'].includes(s.view)),
        'At least one depth-revealing reference view required');
    require(Array.isArray(plan?.conflicts) && plan.conflicts.every(c=>c?.state==='resolved'&&clean(c.reason)),
        'Unresolved or undocumented contradiction');
    for(const [id,t] of target){
        require(['P0','P1','P2','P3'].includes(t.priority),'Target '+id+': priority missing');
        require(allRefs(t.requirementIds,knownReq),'Target '+id+': requirement links missing or invalid');
        require(clean(t.metric)&&clean(t.frame)&&clean(t.method)&&clean(t.tolerance),'Target '+id+': metric, frame, method and tolerance required');
        require(interval(t.interval)||(Object.hasOwn(t,'expected')&&(typeof t.expected==='boolean'||finite(t.expected)||clean(t.expected))),
            'Target '+id+': numeric interval or explicit expected value required');
        require(allRefs(t.sourceIds,source),'Target '+id+': source links missing or invalid');
        require(nonempty(t.views)&&t.views.every(v=>views.has(v)),'Target '+id+': required control views missing');
        if(t.checkType!==undefined)require(typedChecks.has(t.checkType),'Target '+id+': unknown checkType');
        if(t.checkType!==undefined){
            require(['L','R','both','midline','not-applicable'].includes(t.side),'Target '+id+': explicit anatomical side required');
            require(clean(t.proposal?.evidence)&&clean(t.proposal?.basis),'Target '+id+': pre-IK proposal/feasibility evidence required');
            if(directedTypes.has(t.checkType)){
                let value;
                try{value=measureDirection(t.checkType,t.proposal?.landmarks);}catch(e){errors.push('Target '+id+': '+e.message);}
                require(finite(value)&&interval(t.interval)&&within(value,...t.interval),'Target '+id+': proposed directed landmarks outside target interval');
            }
            if(['gripApproach','gripPolarity'].includes(t.checkType)&&Object.hasOwn(t,'expected'))
                require(t.proposal?.actual===t.expected,'Target '+id+': proposed grip approach/polarity contradicts target');
        }
    }
    for(const q of spec.requirements){
        const r=req.get(q.id);
        require(!!r,'Missing description requirement '+q.id);
        if(!r)continue;
        require(r.priority===q.priority,'Requirement '+q.id+': priority changed from description');
        require(r.state==='specified'&&clean(r.observation),'Requirement '+q.id+': unresolved observation');
        require(allRefs(r.sourceIds,source),'Requirement '+q.id+': source evidence missing');
        require(allRefs(r.targetIds,target),'Requirement '+q.id+': numerical/checkable target IDs missing');
        for(const tid of arr(r.targetIds)){
            const t=target.get(tid);
            if(t){
                require(arr(t.requirementIds).includes(q.id),'Requirement '+q.id+': target '+tid+' is not linked back');
                if(q.priority==='P0'||q.priority==='P1')require(['P0','P1'].includes(t.priority),'Requirement '+q.id+': mandatory target downgraded');
            }
        }
        // Every target for a requirement must also appear in its own plan.
        for(const [tid,t] of target){
            if(arr(t.requirementIds).includes(q.id))require(arr(r.targetIds).includes(tid),'Requirement '+q.id+': target '+tid+' omitted from preflight');
        }
    }
    for(const id of req.keys())require(knownReq.has(id),'Unknown description requirement '+id);
    for(const k of categories){
        const c=plan?.checklist?.[k];
        require(c?.state==='specified'&&clean(c.notes),'Checklist '+k+': unresolved or missing explanation');
        require(allRefs(c?.targetIds,target),'Checklist '+k+': missing target links');
        for(const type of categoryCheckTypes[k]??[]){
            // A category cannot borrow a target about another joint or the other side.
            require(arr(c?.targetIds).some(tid=>{
                const t=target.get(tid);
                return t?.checkType===type&&(!sideCategories[k]||t.side===sideCategories[k])&&['P0','P1'].includes(t.priority);
            }), 'Checklist '+k+': missing independent mandatory '+type+' target');
        }
    }
    require(contacts.size>0,'Explicit contact plan required');
    const patchUse=new Set();
    for(const [id,c] of contacts){
        require(['L','R','midline','both'].includes(c.side)&&clean(c.surface)&&clean(c.anatomicalRegion)&&clean(c.counterface)&&clean(c.role)&&clean(c.direction),
            'Contact '+id+': anatomical side/region, surface, counterface, role and direction required');
        require(['point','patch','long','grip'].includes(c.extent),'Contact '+id+': extent must be explicit');
        require(allRefs(c.requirementIds,knownReq),'Contact '+id+': missing description requirement links');
        require(allRefs(c.targetIds,target),'Contact '+id+': missing target links');
        for(const qid of arr(c.requirementIds)) require(arr(c.targetIds).some(tid=>arr(target.get(tid)?.requirementIds).includes(qid)), 'Contact '+id+': no target for '+qid);
        require(clean(c.visibleMesh)&&clean(c.surfacePatch),'Contact '+id+': visible mesh and surface patch required');
        const bodyCarrier=['skin','bare-foot'].includes(c.carrier), equipmentCarrier=equipmentCarriers.has(c.carrier);
        require((bodyCarrier&&c.surfaceType==='body')||(equipmentCarrier&&c.surfaceType==='equipment')||(c.carrier==='other'&&c.surfaceType==='other'), 'Contact '+id+': surface type and actual carrier must agree');
        require(!(footwear==='bare'&&equipmentCarrier&&c.carrier!=='sticky-outfit'&&c.carrier!=='other-equipment'),'Contact '+id+': shoe surface not present barefoot');
        require(!(footwear!=='bare'&&c.carrier==='bare-foot'),'Contact '+id+': hidden barefoot surface cannot be a shoe contact');
        require(!(footwear!=='overknee'&&c.carrier==='boot-shaft'),'Contact '+id+': boot shaft absent');
        if(footwear==='overknee'&&['calf','lowerLeg','shin','ankle'].includes(c.anatomicalRegion))
            require(c.carrier==='boot-shaft','Contact '+id+': covered lower leg must use visible boot shaft');
        if(c.counterface==='pole'){
            require(allRefs(c.patchIds,patches),'Contact '+id+': visible pole patch IDs missing or invalid');
            for(const pid of arr(c.patchIds)){
                patchUse.add(pid);
                const patch=patches.get(pid);
                require(patch?.mesh===c.visibleMesh&&nonempty(patch?.triangles)&&patch.triangles.every(n=>Number.isInteger(n)&&n>=0),'Contact '+id+': patch must identify triangles of the visible carrier mesh');
                if(['shoe-platform','shoe-outsole','shoe-heel'].includes(c.carrier))require(patch?.region==='rigid','Contact '+id+': rigid shoe parts cannot compress');
            }
        }
        require(['body','equipment','other'].includes(c.surfaceType),'Contact '+id+': surface type required');
        if(c.extent==='long'){
            const l=c.span;
            require(clean(l?.segmentStart)&&clean(l?.segmentEnd)&&l.segmentStart!==l.segmentEnd&&interval(l?.regionRange)&&
                l.regionRange[0]>=0&&l.regionRange[1]<=1&&l.regionRange[0]<l.regionRange[1],
                'Long contact '+id+': segment landmarks and intended fraction range required');
            require(finite(l?.minLengthMm)&&l.minLengthMm>0&&within(l?.minCoverageFraction,0.01,1)&&
                within(l?.sampleStepMm,0.1,5)&&finite(l?.maxGapMm)&&l.maxGapMm>=0&&l.maxGapMm<l.minLengthMm&&clean(l?.basis),
                'Long contact '+id+': positive minimum length/coverage, <=5 mm sampling, maximum gap and reference basis required');
        }
        if(c.extent==='patch'||c.broad===true){
            require(finite(c.minWidthMm)&&c.minWidthMm>0&&finite(c.minAreaMm2)&&c.minAreaMm2>0,
                'Broad contact '+id+': positive minimum transverse width AND area required');
        }
    }
    for(const id of patches.keys())require(patchUse.has(id),'Pole patch '+id+' has no planned visible contact');
    for(const [id,p] of pairs){
        require(Array.isArray(p.contactIds)&&p.contactIds.length===2&&new Set(p.contactIds).size===2&&allRefs(p.contactIds,contacts),
            'Pair '+id+': two distinct planned contacts required');
        require(allRefs(p.targetIds,target)&&clean(p.sideRelation),'Pair '+id+': side relationship and target links required');
        require(allRefs(p.requirementIds,knownReq),'Pair '+id+': missing description requirement links');
        for(const qid of arr(p.requirementIds))require(arr(p.targetIds).some(tid=>arr(target.get(tid)?.requirementIds).includes(qid)), 'Pair '+id+': no target for '+qid);
        if(p.mode==='overlap'){
            require(finite(p.minOverlapMm)&&p.minOverlapMm>0&&within(p.sampleYStepMm,.1,10),'Pair '+id+': positive axial overlap & <=10 mm cross-section sampling required');
        }else if(p.mode==='staggered')require(clean(p.order),'Pair '+id+': height/depth order required');
        else require(false,'Pair '+id+': choose overlap or staggered');
    }
    // Machine-readable contact gates are bound to the DESCRIPTION, never the draft's
    // own editable requirements. A long contact cannot silently become a point.
    for(const q of spec.requirements){
        if(q.contact){
            const g=q.contact;
            const matches=[...contacts.values()].filter(c=>arr(c.requirementIds).includes(q.id)&&
                c.counterface==='pole'&&(g.extent==='any'||c.extent===g.extent||g.extent==='patch-or-long'&&['patch','long'].includes(c.extent))&&(g.side==='any'||g.side===c.side||(mapping?.[g.side]??mapping?.roles?.[g.side])===c.side)&&(!g.region||g.region===c.anatomicalRegion)&&(!g.broad||c.broad===true)&&
                (!g.footwearContact||(footwear==='bare'?c.carrier==='bare-foot':footCarriers.has(c.carrier)&&c.carrier!=='bare-foot')&&['load','clamp'].includes(c.role)&&arr(c.targetIds).some(tid=>target.get(tid)?.checkType==='footContact'&&target.get(tid)?.side===c.side)));
            require(matches.length>=g.minCount,'Requirement '+q.id+': missing required '+g.extent+' pole contact on '+g.side);
        }
        for(const type of q.checkTypes??[]){
            const sideFor=role=>mapping?.[role]??mapping?.roles?.[role];
            const side=q.checkSide?.startsWith('opposite:')?({L:'R',R:'L'}[sideFor(q.checkSide.slice(9))]):
                ['L','R'].includes(q.checkSide)?q.checkSide:q.checkSide?sideFor(q.checkSide):null;
            const candidates=arr(req.get(q.id)?.targetIds).map(tid=>target.get(tid)).filter(t=>t?.checkType===type&&['P0','P1'].includes(t.priority)&&(!q.checkSide||['L','R'].includes(side)&&t.side===side));
            require(candidates.length>0,'Requirement '+q.id+': missing independent '+type+' target');
            const c=q.constraints?.[type];
            if(c){
                const conforms=t=>Object.hasOwn(c,'expected')?t.expected===c.expected&&!Object.hasOwn(t,'interval'):
                    interval(t.interval)&&(!Object.hasOwn(c,'minExclusive')||t.interval[0]>c.minExclusive)&&(!Object.hasOwn(c,'maxExclusive')||t.interval[1]<c.maxExclusive)&&(!Object.hasOwn(c,'max')||t.interval[1]<=c.max);
                require(candidates.length>0&&candidates.every(conforms),'Requirement '+q.id+': '+type+' target contradicts required direction/polarity');
            }
        }
        if(q.roleRelation){
            const roles=q.roleRelation.roles.map(role=>mapping?.[role]??mapping?.roles?.[role]);
            require(roles.every(side=>side==='L'||side==='R')&&new Set(roles).size===(q.roleRelation.kind==='same'?1:roles.length),
                'Requirement '+q.id+': side roles '+q.roleRelation.roles.join('/')+' must be '+q.roleRelation.kind);
        }
        if(q.pair){
            const g=q.pair;
            const matches=[...pairs.values()].filter(p=>arr(p.requirementIds).includes(q.id)&&p.mode===g.mode&&
                (!g.members||g.members.every(member=>arr(p.contactIds).some(cid=>arr(contacts.get(cid)?.requirementIds).includes(member)))));
            require(matches.length>=g.minCount,'Requirement '+q.id+': missing required '+g.mode+' pair check');
        }
    }
    return {specified:errors.length===0,errors};
}

// Bind the reviewed results to the exact approved plan; a changed plan, outfit,
// candidate or numerical interval invalidates the approval. This validates
// recorded evidence, not the truth of photographs or physical load capacity.
export const documentHash = doc => hash(JSON.stringify(doc)??'undefined');
export function validateAcceptance(plan, targets, candidate, checks, spec) {
    const pre=validatePreflight(plan,targets,spec),errors=[...pre.errors];
    const require=(v,m)=>{if(!v)errors.push(m)};
    require(checks?.preflightSha256===documentHash(plan)&&checks?.targetsSha256===documentHash(targets)&&checks?.candidateSha256===documentHash(candidate),'Acceptance: changed plan, targets or candidate');
    require(candidate?.footwear===plan.footwear&&checks?.footwear===plan.footwear&&candidate?.equipmentGeometryId===plan.equipmentPlan?.geometryId&&checks?.equipmentGeometryId===candidate.equipmentGeometryId,'Acceptance: wrong footwear geometry');
    require(/^[0-9a-f]{64}$/.test(candidate?.modelSha256??'')&&checks?.modelSha256===candidate.modelSha256&&Number.isInteger(candidate?.pose?.frame)&&candidate.pose.frame>0,'Acceptance: exact export/frame required');
    require(checks?.depthCheckPassed===true&&Array.isArray(checks?.violations)&&checks.violations.length===0,'Acceptance: pole depth check failed or missing');
    for(const patch of arr(targets?.poleContacts)){
        const reports=arr(checks?.contacts).filter(c=>c.id===patch.id);
        require(reports.length===1&&reports[0].mesh===patch.mesh&&reports[0].region===patch.region&&reports[0].role===patch.role&&reports[0].status==='ok'&&
            (patch.role==='free'||finite(reports[0].minGapMm)&&reports[0].minGapMm<=2), 'Acceptance: missing or failed visible contact '+patch.id);
    }
    require(checks?.bodyCheckPassed===true&&checks?.jointCheckPassed===true&&checks?.equipmentCheckPassed===true&&checks?.exportCheckPassed===true,'Acceptance: mandatory body, joints, equipment or reloaded export check missing');
    for(const view of ['front','back','left-profile','right-profile','above','below'])
        require(arr(checks?.views).some(v=>v.view===view&&v.status==='pass'&&clean(v.evidence)),'Acceptance: missing passed view '+view);
    const results=new Map();
    for(const r of arr(checks?.results)){
        require(clean(r?.id)&&!results.has(r.id),'Acceptance: missing/duplicate target result');
        if(r?.id)results.set(r.id,r);
    }
    for(const t of arr(targets?.targets)){
        const r=results.get(t.id), mandatory=['P0','P1'].includes(t.priority);
        if(!mandatory)continue;
        require(r?.status==='pass'&&clean(r?.evidence),'Acceptance: mandatory '+t.id+' not passed with evidence');
        require(r!==undefined&&(interval(t.interval)?finite(r.actual)&&within(r.actual,...t.interval):r.actual===t.expected),'Acceptance: actual result contradicts target '+t.id);
        if(directedTypes.has(t.checkType)){
            let measured;try{measured=measureDirection(t.checkType,r?.landmarks);}catch(e){errors.push('Acceptance: '+t.id+' '+e.message);}
            require(finite(measured)&&finite(r?.actual)&&Math.abs(measured-r.actual)<1e-6,'Acceptance: '+t.id+' actual not reproduced by export landmarks');
        }
        for(const view of arr(t.views))require(arr(r?.views).includes(view)&&arr(checks?.views).some(v=>v.view===view&&v.status==='pass'&&clean(v.evidence)),'Acceptance: '+t.id+' missing required view '+view);
    }
    return {approved:errors.length===0,errors};
}
export function validateFootwearRelease(runs,spec){
    const errors=[], byMode=new Map();
    for(const r of arr(runs)){
        const mode=r?.plan?.footwear;
        if(!footwearModes.includes(mode)||byMode.has(mode)){errors.push('Release: duplicate or invalid footwear');continue;}
        byMode.set(mode,r);
        errors.push(...validateAcceptance(r.plan,r.targets,r.candidate,r.checks,spec).errors.map(e=>mode+': '+e));
    }
    for(const mode of footwearModes)if(!byMode.has(mode))errors.push('Release: missing '+mode+' acceptance');
    const c=byMode.get('classic')?.candidate,o=byMode.get('overknee')?.candidate;
    if(c&&o&&(documentHash(c.pose)!==documentHash(o.pose)||c.modelSha256!==o.modelSha256))errors.push('Release: overknees must use same heel pose and model');
    if(c&&byMode.get('bare')?.candidate?.modelSha256!==c.modelSha256)errors.push('Release: footwear variants must use same exported model');
    return {approved:errors.length===0,errors};
}

async function cli([first,second,third,fourth,fifth]){
    const json=path=>JSON.parse(readFileSync(path,'utf8'));
    const print=result=>{if(!result.approved){console.error(result.errors.join('\n'));process.exitCode=1;}else console.log('Recorded evidence structurally approved; inspect actual evidence before publication.');};
    if(first==='--accept'){
        const plan=json(second);print(validateAcceptance(plan,json(third),json(fourth),json(fifth),getSpecification(plan.pose)));return;
    }
    if(first==='--release'){
        const input=json(second),root=dirname(resolve(second));
        const runs=input.runs.map(r=>Object.fromEntries(['plan','targets','candidate','checks'].map(k=>[k,json(resolve(root,r[k]))])));
        const result=validateFootwearRelease(runs,getSpecification(input.pose));
        const model=input.modelPath?readFileSync(resolve(root,input.modelPath)):readFileSync(new URL('../assets/models/RealisticFemale.glb',import.meta.url));
        const exportedHash=createHash('sha256').update(model).digest('hex');
        if(runs.some(r=>r.candidate.modelSha256!==exportedHash)){result.approved=false;result.errors.push('Release: model file differs from reviewed export');}
        if(result.approved){
            const {reviewer}=await import('./anatomy.mjs');
            const audit=await reviewer(input.modelPath?resolve(root,input.modelPath):undefined);
            for(const {candidate} of runs){
                const {joints,skin}=audit.inspect(candidate.pose,candidate.footwear);
                for(const f of [...joints,...skin])
                    result.errors.push('Release: '+candidate.footwear+' '+f.key+' '+f.value+' outside ['+f.min+', '+f.max+']');
            }
            result.approved=result.errors.length===0;
        }
        print(result);return;
    }
    if(first==='--init'){
        if(!second||!third||!footwearModes.includes(fourth))throw Error('Usage: node tools/preflight.mjs --init <pose-id> <preflight.json> <bare|classic|overknee>');
        const path=resolve(third),spec=getSpecification(second);
        mkdirSync(dirname(path),{recursive:true});
        writeFileSync(path,JSON.stringify(makeDraft(spec,fourth),null,2)+'\n',{flag:'wx'});
        console.log('Draft created ('+spec.id+', '+spec.requirements.length+' requirements). Complete before IK.');
        return;
    }
    if(!first||!second)throw Error('Usage: node tools/preflight.mjs <preflight.json> <targets.json>');
    const plan=JSON.parse(readFileSync(first,'utf8')),targets=JSON.parse(readFileSync(second,'utf8'));
    const result=validatePreflight(plan,targets,getSpecification(plan.pose));
    if(!result.specified){
        console.error(result.errors.map(e=>'- '+e).join('\n'));
        console.error('Preflight blocked: '+result.errors.length+' issue(s). Do not start IK.');
        process.exitCode=1;
    }else console.log('Preflight specified. Verify the documented evidence and feasibility before IK; no pose approval yet.');
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url)await cli(process.argv.slice(2));

