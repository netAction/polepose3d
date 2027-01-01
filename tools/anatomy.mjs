// Rig-specific engineering limits in degrees, not clinical ranges.
// Compute relative motion in neutral model space, not Euler angles in world space.
import {Ray, Vector3 as V, Quaternion, Euler, MathUtils} from '../vendor/three/three.module.js';
import {loadRig} from './rig.mjs';
import {fullPoses, poseForFootwear} from '../data/poses.js';
import {createHeels} from '../assets/models/heels.js';
import {pathToFileURL} from 'node:url';

import {readFileSync} from 'node:fs';
const limits=JSON.parse(readFileSync(new URL('../assets/models/blender/limits.json',import.meta.url),'utf8'));

const deg=MathUtils.radToDeg, Y=new V(0,1,0);
const abs=Math.abs;
export function hinge(upper,lower,normal){
    const lateral=lower.dot(normal);
    return [deg(Math.atan2(normal.dot(upper.clone().cross(lower)),upper.dot(lower))),
        deg(Math.asin(MathUtils.clamp(lateral,-1,1)))];
}
export function twist(q,axis){
    return deg(2*Math.atan2(abs(axis.dot(new V(q.x,q.y,q.z))),abs(q.w)));
}
export const kneeRotationLimit=bend=>10+25*MathUtils.clamp(bend/70,0,1);
export const shoulderLiftMin=elevation=>Math.min(14,elevation<55 ? Math.max(-20,(elevation-55)*.5) : (elevation-55)*.17);

export function prepareJoints(rig){
    const bone=k=>rig.bones['DEF-'+k];
    const pos=k=>rig.position('DEF-'+k);
    const dir=(a,b)=>pos(b).sub(pos(a)).normalize();
    const rotation=k=>bone(k).getWorldQuaternion(new Quaternion()).normalize();
    const rest=new Map(Object.keys(rig.bones).map(k=>[k.slice(4),rotation(k.slice(4)).invert()]));
    const neutral=new Map([...rest.keys()].map(k=>[k,pos(k)]));
    const axis=(a,b)=>neutral.get(b).clone().sub(neutral.get(a)).normalize();
    return frame=>{
        const offsets=bone('spine').parent.userData.hingeFrames?.[frame];
        if(offsets?.length!==32)throw Error('Missing hinge frames for '+frame);
        for(let i=0;i<32;i+=4){
            const q=new Quaternion().fromArray(offsets,i);
            if(!(abs(q.lengthSq()-1)<1e-4))throw Error('Invalid hinge rotation for '+frame);
        }
        const delta=k=>rotation(k).multiply(rest.get(k));
        const relative=(a,b)=>delta(a).invert().multiply(delta(b));
        const values={}, failures=[];
        function check(key,value,min,max){
            values[key]=value;
            if(!Number.isFinite(value)||value<min-1e-4||value>max+1e-4)
                failures.push({key,value,min,max});
        }
        function components(key,q,limits){
            const angles=new Euler().setFromQuaternion(q,'YXZ');
            for(const [i,k] of ['pitch','yaw','roll'].entries()){
                const limit=limits[i];
                check(key+'.'+k,deg(angles.toArray()[i]),...(Array.isArray(limit)?limit:[-limit,limit]));
            }
        }
        for(const [a,b] of [['spine','spine001'],['spine001','spine002'],['spine002','spine003']])
            components(a,relative(a,b),[32,25,30]);
        components('back',relative('spine','spine003'),[65,70,55]);
        components('neckLower',relative('spine003','spine004'),[45,45,35]);
        components('neckUpper',relative('spine004','spine006'),[45,55,35]);
        components('neck',relative('spine003','spine006'),[70,80,45]);
        for(const side of ['L','R']){
            const arm='upper_arm'+side,fore='forearm'+side,hand='hand'+side,clav='shoulder'+side;
            const thigh='thigh'+side,shin='shin'+side,foot='foot'+side;
            const test=(label,...args)=>check(side+'.'+label,...args);
            function control(k){
                const i=['thigh','upper_arm','shin','forearm'].indexOf(k.slice(0,-1));
                return delta(k).multiply(new Quaternion().fromArray(offsets,4*i+(side==='L'?0:16)));
            }
            const chest=delta('spine003').invert();
            const elevation=deg(dir(arm,fore).applyQuaternion(chest).angleTo(Y.clone().negate()));
            const lift=deg(Math.asin(dir(clav,arm).applyQuaternion(chest).y)-Math.asin(axis(clav,arm).y));
            test('clavicle.lift',lift,shoulderLiftMin(elevation),limits.clavicleLift);
            test('clavicle.rotation',deg(relative('spine003',clav).angleTo(new Quaternion())),0,limits.clavicleRotation);
            test('shoulder.swing',deg(axis(arm,fore).clone().applyQuaternion(relative(clav,arm)).angleTo(axis(arm,fore))),0,limits.shoulderSwing);
            test('shoulder.twist',twist(delta(clav).invert().multiply(control(arm)),axis(arm,fore)),0,limits.shoulderTwist);
            // The plane belongs to the proximal segment. A projected angle
            // distinguishes hyperextension from a positive bend of equal size.
            for(const [label,a,b,c] of [['knee',thigh,shin,foot],['elbow',arm,fore,hand]]){
                const u=axis(a,b), v=axis(b,c);
                const normal=u.clone().cross(v).normalize();
                const [bend,lateral]=hinge(u,dir(b,c).applyQuaternion(control(a).invert()),normal);
                const knee=label==='knee';
                test(label+'.bend',bend,-5,knee?limits.kneeBend:limits.elbowBend);
                test(label+'.lateral',lateral,knee?-10:-16,knee?10:16);
                const roll=twist(control(a).invert().multiply(control(b)),v);
                test(knee?'knee.rotation':'forearm.roll',roll,0,knee?kneeRotationLimit(bend):limits.forearmRoll);
                test(label+'.proximalTwist',twist(relative(a,a+'001'),u),0,45);
                test(label+'.distalTwist',twist(relative(b,b+'001'),v),0,45);
            }
            const wrist=control(fore).invert().multiply(delta(hand)), along=axis(hand,'f_middle01'+side);
            const across=axis('f_index01'+side,'f_pinky01'+side);
            const normal=along.clone().cross(across).normalize();
            const [deviation,flex]=hinge(along,along.clone().applyQuaternion(wrist),normal);
            test('wrist.deviation',deviation,-30,40);
            test('wrist.flexion',flex,-80,80);
            test('wrist.twist',twist(wrist,along),0,40);
            const hip=delta('pelvis'+side).invert().multiply(control(thigh));
            const leg=dir(thigh,shin).applyQuaternion(delta('pelvis'+side).invert());
            const spread=deg(Math.asin(MathUtils.clamp(leg.x,-1,1)))*(side==='L'?1:-1);
            test('hip.abduction',spread,-40,85);
            if(abs(spread)<89.99)test('hip.flexion',deg(Math.atan2(leg.z,-leg.y)),-40,145);
            test('hip.twist',twist(hip,axis(thigh,shin)),0,abs(spread)>60?50:60);
            components(side+'.ankle',control(shin).invert().multiply(delta(foot)),[[-30,60],35,30]);
        }
        return {values,failures};
    };
}

// A smooth surface can still collapse around a bone. Measure the first
// skin hit from inside each joint, including the outer bend and shaft.
// Millimetre limits are relative to this mesh's neutral dimensions.
export function skinRadiusMm(skin){
    const hit=new V();
    return (origin,dir)=>{
        const ray=new Ray(origin,dir);
        let best=Infinity;
        for(const {points,index} of skin){
            for(let i=0;i<index.length;i+=3){
                if(ray.intersectTriangle(points[index[i]],points[index[i+1]],points[index[i+2]],false,hit))
                    best=Math.min(best,hit.distanceTo(origin));
            }
        }
        return best*1000;
    };
}

function contourFailures(rig,skin){
    const failures=[],radius=skinRadiusMm(skin);
    const width=(origin,dir)=>radius(origin,dir)+radius(origin,dir.clone().negate());
    function measure(key,value,min,max){
        if(!Number.isFinite(value)||value<min||value>max)failures.push({key,value,min,max});
    }
    for(const side of ['L','R'])for(const knee of [false,true]){
        const chain=knee?['thigh','shin','foot']:['upper_arm','forearm','hand'];
        const [a,b,c]=chain.map(k=>rig.position('DEF-'+k+side));
        const u=b.clone().sub(a).normalize(),v=c.clone().sub(b).normalize();
        // Straight limbs have no reliable outside bisector.
        if(u.angleTo(v)<Math.PI/6)continue;
        const axis=u.clone().cross(v).normalize();
        const joint=(knee?'knee':'elbow')+side;
        measure(joint+'.outsideMm',radius(b,u.clone().sub(v).normalize()),knee?25:19,knee?75:52);
        measure(joint+'.widthMm',width(b,axis),knee?76:57,knee?130:100);
    }
    for(const side of ['L','R']){
        const a=rig.position('DEF-upper_arm'+side),b=rig.position('DEF-forearm'+side);
        const dir=b.clone().sub(a).normalize(),center=a.clone().lerp(b,.31);
        // Sample the outside arc from the clavicle to the humerus.
        // A normal shaft width alone does not guarantee a rounded shoulder.
        const clav=a.clone().sub(rig.position('DEF-shoulder'+side)).normalize();
        const arc=Math.PI-clav.angleTo(dir);
        const normal=clav.clone().cross(dir);
        if(normal.lengthSq()>1e-6){
            normal.normalize();
            let support=Infinity;
            for(let i=1;i<=5;i++){
                const ray=clav.clone().applyAxisAngle(normal,-arc*i/6);
                support=Math.min(support,radius(a,ray));
            }
            measure('shoulder'+side+'.supportMm',support,32,110);
        }
        // Probe several directions so the result does not depend on elbow roll.
        const x=dir.clone().cross(abs(dir.y)<.9?new V(0,1,0):new V(1,0,0)).normalize();
        let narrow=Infinity;
        for(let i=0;i<4;i++)narrow=Math.min(narrow,width(center,x.applyAxisAngle(dir,Math.PI/4)));
        measure('upper_arm'+side+'.widthMm',narrow,63,130);
    }
    return failures;
}

// Use the same triangle indices before and after skinning. Ignore tiny edges
// at seams. A sharp new fold is measured against the neighbouring face.
export function prepareSkin(rig){
    const batches=[];
    for(const mesh of rig.torso){
        const {index,attributes:{position,skinWeight,skinIndex}}=mesh.geometry;
        for(let i=0;i<position.count;i++){
            let sum=0;
            for(let j=0;j<4;j++){
                const w=skinWeight.getComponent(i,j);
                if(!Number.isFinite(w)||w<0||!mesh.skeleton.bones[skinIndex.getComponent(i,j)])
                    throw Error('Invalid bone influence at '+i);
                sum+=w;
            }
            if(abs(sum-1)>.001)throw Error('Unnormalized skin at '+i);
        }
        const rest=rig.vertices(mesh);
        const regions=rest.map((p,i)=>{
            let best=0;
            for(let j=1;j<4;j++) if(skinWeight.getComponent(i,j)>skinWeight.getComponent(i,best))best=j;
            const name=mesh.skeleton.bones[skinIndex.getComponent(i,best)].name.slice(4);
            return /^(hip_support|deltoid_support|elbow_support|knee_support|upper_arm|shoulder|breast|forearm|hand|spine|pelvis|thigh|shin|foot)/.test(name) && name!=='spine006' ? name:null;
        });
        const edges=new Map(),faces=[];
        function normal(points,a,b,c){
            return new V().subVectors(points[b],points[a]).cross(new V().subVectors(points[c],points[a]));
        }
        for(let i=0;i<index.count;i+=3){
            const a=index.getX(i),b=index.getX(i+1),c=index.getX(i+2);
            if(!regions[a]||!regions[b]||!regions[c])continue;
            const n=normal(rest,a,b,c);
            if(n.length()<.000008)continue;
            // Include the soft breast attachment in crease detection. The
            // limb stretch limits apply to triangles on the rigid links.
            const attachment=[a,b,c].some(i=>regions[i].startsWith('breast'));
            const f={a,b,c,area:n.length(),dir:n.normalize(),region:regions[a],attachment};
            faces.push(f);
            for(const [u,v] of [[a,b],[b,c],[c,a]]){
                const id=Math.min(u,v)*position.count+Math.max(u,v);
                const length=rest[u].distanceTo(rest[v]);
                if(length<.006)continue;
                if(edges.has(id))edges.get(id).other=f;
                else edges.set(id,{u,v,length,f});
            }
        }
        batches.push(skin=>{
            const points=rig.vertices(mesh),worst=new Map();
            skin.push({points,index:index.array});
            function report(key,value,min,max,indices){
                if(Number.isFinite(value)&&value>=min&&value<=max)return;
                const prev=worst.get(key);
                if(!prev || !Number.isFinite(value) || (value<min?value<prev.value:value>prev.value))
                    worst.set(key,{key,value,min,max,indices,mesh:mesh.name});
            }
            for(const f of faces){
                const {a,b,c}=f;
                f.current=normal(points,a,b,c);
                report(f.region+'.area',f.current.length()/f.area,.12,4,[a,b,c]);
                f.current.normalize();
            }
            for(const {u,v,length,f,other} of edges.values()){
                const ratio=points[u].distanceTo(points[v])/length;
                if(!f.attachment || (other && !other.attachment))
                    report(f.region+'.edge',ratio,.32,2.4,[u,v]);
                else report('axilla.compression',ratio,.32,Infinity,[u,v]);
                if(other && f.dir.dot(other.dir)>.8)
                    report(f.region+'.fold',f.current.dot(other.current),-.55,1.00001,[u,v]);
            }
            return [...worst.values()];
        });
    }
    return ()=>{
        const skin=[];
        const failures=batches.flatMap(check=>check(skin));
        return failures.concat(contourFailures(rig,skin));
    };
}

import {prepareBodyCheck} from './body-check.mjs';

export function intersectionCheck(rig){
    const inspect=prepareBodyCheck(rig);
    return ()=>{
        const counts=new Map();
        for(const {a,b} of inspect()){
            const key=[a.bone,b.bone].sort().join(' / ');
            counts.set(key,(counts.get(key)??0)+1);
        }
        return [...counts].map(([key,value])=>({key,value}));
    };
}

export async function reviewer(source,checkBody=false){
    const rig=await loadRig(source),joints=prepareJoints(rig),skin=prepareSkin(rig);
    const collisions=checkBody?intersectionCheck(rig):null;
    const heels=createHeels(rig);
    function sample(pose,mode){
        heels.release();
        rig.apply(pose,'sport');
        heels.update(pose,mode!=='bare','#16121b',mode);
    }
    function inspect(pose,mode){
        sample(pose,mode);
        const {values,failures}=joints(pose.frame);
        return {values,joints:failures,skin:skin(),intersections:collisions?.()};
    }
    // Local rebuilds may retain an unchanged legacy pose. Never compare
    // against a list of allowed failures. Release checks have no fallback.
    function snapshot(pose,mode,includeHinges=true){
        sample(pose,mode);
        const data=[];
        for(const b of Object.values(rig.bones))data.push(...b.matrixWorld.elements);
        for(const mesh of rig.torso)for(const p of rig.vertices(mesh))data.push(p.x,p.y,p.z);
        if(includeHinges)data.push(...rig.bones['DEF-spine'].parent.userData.hingeFrames[pose.frame]);
        return data;
    }
    return {inspect,snapshot,frames:rig.times.length,hasHinges:!!rig.bones['DEF-spine'].parent.userData.hingeFrames};
}

export async function auditGallery(source,previous,checkBody=false){
    const current=await reviewer(source,checkBody), baseline=previous && await reviewer(previous);
    const rows=[],seen=new Set([1]);
    for(const [name,descriptor] of Object.entries(fullPoses)){
        for(const mode of ['bare','classic','overknee']){
            const pose=poseForFootwear(descriptor,mode);
            seen.add(pose.frame);
            const {joints,skin,intersections}=current.inspect(pose,mode);
            let unchanged=false;
            if(baseline && (joints.length||skin.length) && pose.frame<=baseline.frames){
                const prior=baseline.snapshot(pose,mode,baseline.hasHinges), next=current.snapshot(pose,mode,baseline.hasHinges);
                unchanged=prior.length===next.length && next.every((v,i)=>abs(v-prior[i])<1e-6);
            }
            rows.push({name,mode,joints,skin,intersections,unchanged});
        }
    }
    for(let i=1;i<=current.frames;i++)if(!seen.has(i))throw Error('Unregistered pose frame '+i);
    return rows;
}

if(process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url){
    const [arg,source,previous]=process.argv.slice(2);
    const build=arg==='--stage'||arg==='--shared';
    const rows=await auditGallery(build?source:undefined,build?previous:undefined,arg==='--shared');
    if(arg==='--json')console.log(JSON.stringify(rows,null,2));
    else for(const row of rows){
        const {name,mode,joints,skin,unchanged,intersections}=row;
        if(intersections?.length)console.log(name,mode,'intersections',intersections.length);
        if(!build || (!unchanged && (joints.length||skin.length)))
            console.log(name,mode,joints.length,skin.length,[...joints,...skin].map(f=>f.key+'='+f.value.toFixed(2)).join(' '));
    }
    const blocked=rows.filter(r=>!r.unchanged && (r.joints.length||r.skin.length||r.intersections?.length));
    console.error('Checked '+rows.length+' variants, blocked '+blocked.length+', unchanged with findings '+rows.filter(r=>r.unchanged).length);
    if(blocked.length)process.exitCode=1;
}
