import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { directedTypes, measureDirection } from '../tools/direction-metrics.mjs';
import { categories, categoryCheckTypes, getSpecification, makeDraft, validatePreflight, validateAcceptance, validateFootwearRelease, documentHash } from '../tools/preflight.mjs';

// Synthetic contract fixture only. It is not a reference study or a solved pose.
function fixture(footwear='bare'){
    const spec=getSpecification('fireman-spin'), plan=makeDraft(spec,footwear);
    plan.equipmentPlan={footwear,geometryId:'fixture-'+footwear,footContactPolicy:'Fixture',notes:'Fixture',shaftGrip:'same-as-bare-leg',classicPoseRelation:'same-pose'};
    plan.state='specified';plan.poleFrontAxis=[0,0,1];
    plan.sideMapping={innerArm:'L',innerLeg:'L',notes:'Fixture role mapping',
        roles:{straightArm:'L',rearFoot:'L',frontFoot:'R'}};
    plan.sources=[
        {id:'image1',kind:'reference',locator:'fixture front observation',observation:'Synthetic',view:'front',variant:'fixture'},
        {id:'image2',kind:'reference',locator:'fixture profile observation',observation:'Synthetic',view:'left-profile',variant:'fixture'}
    ];
    const targets={footwear,targets:[],poleContacts:[]};
    for(const r of plan.requirements){
        const id='TEST-'+r.id;
        r.state='specified';r.sourceIds=['image1','image2'];r.observation='Synthetic fixture statement';r.targetIds=[id];
        targets.targets.push({id,requirementIds:[r.id],priority:r.priority,metric:'Synthetic measure',frame:'world',
            interval:[0,1],tolerance:'Fixture',method:'Fixture',views:['front','left-profile'],sourceIds:['image1','image2']});
    }
    const typed=(req,type,side,id)=>{
        const t={...targets.targets.find(t=>t.requirementIds.includes(req)),id,checkType:type,side,proposal:{basis:'Synthetic geometry',evidence:'Fixture'}};
        if(type==='thighElevation'){t.interval=[-90,90];t.proposal.landmarks={hip:[0,0,0],knee:[1,1,0]};}
        if(type==='headFacing'){t.interval=[0,180];t.proposal.landmarks={head:[1,0,0],faceFront:[0,0,1]};}
        targets.targets.push(t);plan.requirements.find(r=>r.id===req).targetIds.push(id);return id;
    };
    for(const r of spec.requirements)for(const type of r.checkTypes??[])typed(r.id,type,r.checkSide??(r.id.endsWith('-L')?'L':r.id.endsWith('-R')?'R':'both'),'typed-'+r.id+'-'+type);
    for(const key of categories){
        const side=key.startsWith('left')?'L':key.startsWith('right')?'R':'both';
        const typedIds=(categoryCheckTypes[key]??[]).map(type=>typed('FREI',type,side,'category-'+key+'-'+type));
        plan.checklist[key]={state:'specified',notes:'Synthetic fixture',targetIds:typedIds.length?typedIds:targets.targets.map(t=>t.id)};
    }
    for(const [req,side,region] of [['ARM-ANDERS','R','forearm'],['UNTERSCHENKEL-L','L','lowerLeg'],['UNTERSCHENKEL-R','R','lowerLeg'],['FUSS-KONTAKT-L','L','foot'],['FUSS-KONTAKT-R','R','foot']]){
        const carrier=region==='foot'?(footwear==='bare'?'bare-foot':'shoe-platform'):region==='lowerLeg'&&footwear==='overknee'?'boot-shaft':'skin';
        const visibleMesh='mesh-'+req, surfaceType=['skin','bare-foot'].includes(carrier)?'body':'equipment';
        targets.poleContacts.push({id:'patch-'+req,mesh:visibleMesh,region:'rigid',role:'clamp',triangles:[0,1,2]});
        plan.contactPlan.push({id:'contact-'+req,side,anatomicalRegion:region,surface:'Fixture surface',surfaceType,carrier,visibleMesh,surfacePatch:'fixture patch',counterface:'pole',role:'clamp',
            extent:region==='foot'?'patch':'long',broad:region==='foot',minWidthMm:10,minAreaMm2:300,direction:'Fixture direction',patchIds:['patch-'+req],requirementIds:[req],targetIds:region==='foot'?['TEST-'+req,'typed-'+req+'-footContact']:['TEST-'+req],
            span:{segmentStart:'a',segmentEnd:'b',regionRange:[.2,.9],minLengthMm:60,minCoverageFraction:.6,sampleStepMm:5,maxGapMm:10,basis:'Fixture'}});
    }
    plan.pairChecks=[{id:'clamp',contactIds:['contact-UNTERSCHENKEL-L','contact-UNTERSCHENKEL-R'],sideRelation:'opposite',
        mode:'overlap',minOverlapMm:40,sampleYStepMm:10,requirementIds:['BEINE-KLEMME'],targetIds:['TEST-BEINE-KLEMME']}];
    return {spec,plan,targets};
}
const check=({spec,plan,targets})=>validatePreflight(plan,targets,spec);

test('Fireman braucht an jedem Fuß eine Fläche, auch mit Schuhen',()=>{
    for(const mode of ['bare','classic','overknee'])for(const side of ['L','R']){
        const f=fixture(mode);
        const foot=f.plan.contactPlan.find(c=>c.side===side&&c.anatomicalRegion==='foot');
        foot.extent='point';
        foot.broad=false;
        assert.equal(check(f).specified,false);
    }
});

test('Alle Beschreibungen liefern explizite Merkmals-IDs für die Vorabprüfung',()=>{
    const s=readFileSync(new URL('../data/pose-descriptions.md',import.meta.url),'utf8');
    for(const m of s.matchAll(/^### ([a-z0-9-]+) /gm)){
        assert.ok(getSpecification(m[1]).requirements.length>0,m[1]);
    }
    const ids=id=>getSpecification(id).requirements.map(q=>q.id);
    for(const key of ['ARM-INNEN-STRECKUNG','ARM-INNEN-RICHTUNG','KNIE-HOEHE','UNTERSCHENKEL-L','UNTERSCHENKEL-R','FUESSE'])
        assert.ok(ids('front-hook-spin').includes(key),key);
    for(const key of ['FUSS-INNEN-OBEN','FUSS-INNEN-HINTEN','WADE-INNEN','GRIFF-INNEN-HOEHE','ELLENBOGEN-INNEN','SEITENKOPPLUNG'])
        assert.ok(ids('butterfly').includes(key),key);
    assert.deepEqual(ids('chopper').slice(0,2),['ARM-L','ARM-R']);
});
test('Vollständiger synthetischer Prüfplan besteht die formale Prüfung; Entwurf nicht',()=>{
    const f=fixture(),result=check(f);
    assert.ok(result.specified, result.errors.join('\n'));
    const draft=makeDraft(f.spec);
    assert.equal(validatePreflight(draft,{targets:[],poleContacts:[]},f.spec).specified,false);
});
test('Vorabcheck sperrt veraltete Beschreibung und fehlende Einzelmerkmale',()=>{
    const f=fixture();f.plan.descriptionSha256='stale';
    f.plan.requirements=f.plan.requirements.filter(q=>q.id!=='FUSS-PAAR');
    f.plan.checklist.leftArm.state='unknown';
    const result=check(f);
    assert.equal(result.specified,false);
    assert.ok(result.errors.some(e=>e.includes('Description hash')));
    assert.ok(result.errors.some(e=>e.includes('Missing description requirement FUSS-PAAR')));
    assert.ok(result.errors.some(e=>e.includes('Checklist leftArm')));
});
test('Vorabcheck sperrt einseitige Referenz und offene Widersprüche',()=>{
    const f=fixture();f.plan.sources[1].view='front';f.plan.conflicts=[{state:'unknown'}];
    const result=check(f);
    assert.equal(result.specified,false);
    assert.ok(result.errors.some(e=>e.includes('depth-revealing')));
    assert.ok(result.errors.some(e=>e.includes('contradiction')));
});
test('Ein Punktkontakt ersetzt keine lange Wade oder langen Unterarm',()=>{
    const f=fixture();f.plan.contactPlan[0].extent='point';
    f.plan.contactPlan[1].span.minLengthMm=0;
    f.plan.contactPlan[2].side='L';
    const result=check(f);assert.equal(result.specified,false);
    assert.ok(result.errors.some(e=>e.includes('ARM-ANDERS: missing required long')));
    assert.ok(result.errors.some(e=>e.includes('positive minimum length')));
    assert.ok(result.errors.some(e=>e.includes('UNTERSCHENKEL-R: missing required long')));
});
test('Vorabcheck sperrt falsche Arm-Fuß-Zuordnung und falsches Kontaktpaar',()=>{
    const f=fixture();f.plan.sideMapping.roles.rearFoot='R';
    f.plan.pairChecks[0].contactIds[0]='contact-ARM-ANDERS';
    const result=check(f);assert.equal(result.specified,false);
    assert.ok(result.errors.some(e=>e.includes('ARM-FUSS-KOPPLUNG: side roles')));
    assert.ok(result.errors.some(e=>e.includes('FUSS-PAAR: side roles')));
    assert.ok(result.errors.some(e=>e.includes('BEINE-KLEMME: missing required overlap pair')));
});


test('Unabhängige Richtungs- und Ausrüstungs-ID-Pflichten',()=>{
    const checks={ 'chair-spin':['GRIFF-RECHTS-VON-VORN','SCHULTER-LINKS'], 'front-hook-spin':['KNIE-RECHTS-AUSSEN','FUESSE-ZUEINANDER','RUMPF-HINTEN'], 'chopper':['BLICK-WEG','KNIE-LINIE-KOPFSEITE','SCHRITT-POLE','ARME-AM-KOERPER-L','ARME-AM-KOERPER-R'], 'butterfly':['OBERSCHENKEL-INNEN-OBEN','OBERSCHENKEL-AUSSEN-OBEN']};
    for(const [id,keys] of Object.entries(checks))for(const key of keys)assert.ok(getSpecification(id).requirements.find(q=>q.id===key)?.checkTypes?.length,id+' '+key);
    for(const id of ['fireman-spin','crucifix','inverted-crucifix'])for(const side of ['L','R'])assert.ok(getSpecification(id).requirements.find(q=>q.id==='FUSS-KONTAKT-'+side)?.contact?.footwearContact);
    assert.ok(getSpecification('cupid').requirements.find(q=>q.id==='FUSS')?.contact?.footwearContact);
});
test('Vorabcheck sperrt fehlende Schulterprüfung und pauschale Prüfersetzung',()=>{
    const f=fixture();f.plan.checklist.leftShoulder.targetIds=f.plan.checklist.rightShoulder.targetIds;
    const t=f.targets.targets.find(t=>t.id==='typed-FUSS-KONTAKT-L-footContact');t.checkType='footOrientation';
    const result=check(f);assert.equal(result.specified,false);
    assert.ok(result.errors.some(e=>e.includes('Checklist leftShoulder')&&e.includes('shoulderTwist')));
    assert.ok(result.errors.some(e=>e.includes('FUSS-KONTAKT-L: missing independent footContact')));
});
test('Drei Schuhvarianten mit getrennten sichtbaren Kontaktträgern; kein Ersatz durch Wadenkontakt',()=>{
    for(const mode of ['bare','classic','overknee']){const f=fixture(mode);assert.ok(check(f).specified,check(f).errors.join('\n'));}
    const f=fixture('classic');f.plan.contactPlan.find(c=>c.id==='contact-FUSS-KONTAKT-L').carrier='bare-foot';
    assert.equal(check(f).specified,false);assert.ok(check(f).errors.some(e=>e.includes('hidden barefoot')));
    const g=fixture('overknee');g.plan.equipmentPlan.shaftGrip='higher';g.plan.contactPlan.find(c=>c.id==='contact-UNTERSCHENKEL-R').carrier='skin';
    assert.equal(check(g).specified,false);assert.ok(check(g).errors.some(e=>e.includes('covered lower leg')));assert.ok(check(g).errors.some(e=>e.includes('shaft grip')));
    const h=fixture('classic');h.plan.contactPlan=h.plan.contactPlan.filter(c=>c.id!=='contact-FUSS-KONTAKT-R');
    assert.ok(check(h).errors.some(e=>e.includes('FUSS-KONTAKT-R: missing required')));
});

function acceptedFixture(mode){
    const {plan,targets,spec}=fixture(mode);
    const candidate={footwear:mode,equipmentGeometryId:plan.equipmentPlan.geometryId,modelSha256:'a'.repeat(64),pose:{frame:mode==='bare'?22:23}};
    const checks={footwear:mode,equipmentGeometryId:candidate.equipmentGeometryId,contacts:targets.poleContacts.map(p=>({...p,status:'ok',minGapMm:0.5})),modelSha256:candidate.modelSha256,preflightSha256:documentHash(plan),targetsSha256:documentHash(targets),candidateSha256:documentHash(candidate),depthCheckPassed:true,violations:[],bodyCheckPassed:true,jointCheckPassed:true,equipmentCheckPassed:true,exportCheckPassed:true,
        views:['front','back','left-profile','right-profile','above','below'].map(view=>({view,status:'pass',evidence:'Fixture'})),
        results:targets.targets.map(t=>({id:t.id,status:'pass',actual:directedTypes.has(t.checkType)?measureDirection(t.checkType,t.proposal.landmarks):0.5,landmarks:t.proposal?.landmarks,views:t.views,evidence:'Synthetic evidence'}))};
    return {plan,targets,spec,candidate,checks};
}
test('Abnahme prüft Istwert, Pflichtansicht und unveränderte Zieldefinition',()=>{
    const f=acceptedFixture('bare'), validate=()=>validateAcceptance(f.plan,f.targets,f.candidate,f.checks,f.spec);
    assert.ok(validate().approved,validate().errors.join('\n'));
    f.checks.results[0].actual=-1;assert.ok(validate().errors.some(e=>e.includes('actual result contradicts')));
    f.checks.views=f.checks.views.filter(v=>v.view!=='back');assert.ok(validate().errors.some(e=>e.includes('missing passed view back')));
    f.targets.targets[0].interval=[-1,1];assert.ok(validate().errors.some(e=>e.includes('changed plan, targets or candidate')));
});
test('Freigabe erfordert alle Schuhvarianten mit identischem Heels/Overknee-Frame',()=>{
    const runs=['bare','classic','overknee'].map(acceptedFixture), spec=runs[0].spec;
    const good=validateFootwearRelease(runs,spec);assert.ok(good.approved,good.errors.join('\n'));
    assert.ok(validateFootwearRelease(runs.slice(0,2),spec).errors.some(e=>e.includes('missing overknee')));
    runs[2].candidate.pose.frame=29;runs[2].checks.candidateSha256=documentHash(runs[2].candidate);
    assert.ok(validateFootwearRelease(runs,spec).errors.some(e=>e.includes('same heel pose')));
});

test('Butterfly-Richtung und Chair-Griffpolung können nicht in Gegenrichtung spezifiziert werden',()=>{
    const testTarget=(pose,req,type,t,side,reason)=>{
        const spec=getSpecification(pose),plan=makeDraft(spec,'classic');plan.sideMapping.innerLeg='L';plan.requirements.find(r=>r.id===req).targetIds=['wrong'];
        const targets={footwear:'classic',targets:[{id:'wrong',requirementIds:[req],checkType:type,side,priority:'P1',...t}]};
        assert.ok(validatePreflight(plan,targets,spec).errors.some(e=>e.includes(reason)));
    };
    testTarget('butterfly','OBERSCHENKEL-INNEN-OBEN','thighElevation',{interval:[-60,-5]},'L','contradicts required direction');
    testTarget('butterfly','OBERSCHENKEL-AUSSEN-OBEN','thighElevation',{interval:[5,60]},'L','missing independent thighElevation');
    testTarget('chair-spin','GRIFF-RECHTS-VON-VORN','gripPolarity',{expected:'thumb-down'},'R','contradicts required direction');
    testTarget('chopper','BLICK-WEG','headFacing',{interval:[0,70]},'midline','contradicts required direction');
});
test('Abnahme akzeptiert keinen ausgelassenen Fußkontakt oder abweichende Schuhgeometrie',()=>{
    const f=acceptedFixture('classic');f.checks.contacts=f.checks.contacts.filter(c=>c.id!=='patch-FUSS-KONTAKT-R');
    assert.ok(validateAcceptance(f.plan,f.targets,f.candidate,f.checks,f.spec).errors.some(e=>e.includes('failed visible contact patch-FUSS-KONTAKT-R')));
    f.checks.equipmentGeometryId='different';assert.ok(validateAcceptance(f.plan,f.targets,f.candidate,f.checks,f.spec).errors.some(e=>e.includes('wrong footwear geometry')));
});

test('Vor der IK werden gerichtete Landmarken gemessen, nicht nur Sollwerte übernommen',()=>{
    const f=fixture(),t=f.targets.targets.find(t=>t.id==='category-leftThighDirection-thighElevation');
    t.interval=[10,70];t.proposal.landmarks.knee=[1,-1,0];
    assert.ok(check(f).errors.some(e=>e.includes('proposed directed landmarks outside target interval')));
    t.proposal.landmarks.knee=[1,1,0];assert.ok(check(f).specified,check(f).errors.join('\n'));
});

test('Offene Rückfragen in der Beschreibung sperren auch einen lokal geschlossenen Plan',()=>{
    const question='Rückfrage [KNIE] Welche Seite liegt an?';
    const spec=getSpecification('probe','### probe - Probe\n- **KNIE** - Kontakt\n'+question);
    assert.deepEqual(makeDraft(spec).conflicts,[{state:'open',question}]);
    for(const mode of ['bare','classic','overknee']){
        const f=fixture(mode);
        f.spec.questions=spec.questions;
        f.plan.conflicts=[{state:'resolved',reason:'Local assumption'}];
        assert.ok(check(f).errors.some(e=>e.includes(question)));
    }
});
