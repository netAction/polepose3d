import { Quaternion, Vector3 } from '../vendor/three/three.module.js';
import { loadRig } from './rig.mjs';
import { fullPoses } from '../data/poses.js';
import { prepareBodyCheck } from './body-check.mjs';

// Sample the exported surface after skinning and corrective morphs. A
// cross-section follows the posed bone, even when skin slides along it.
function prepareContour(rig,side) {
    const joints=()=>['upper_arm','forearm','hand'].map(k=>rig.position('DEF-'+k+side));
    const [shoulder,elbow]=joints();
    const axis=elbow.clone().sub(shoulder).normalize();
    const samples=[];
    for (const mesh of rig.torso) {
        const {position,skinWeight,skinIndex}=mesh.geometry.attributes;
        for (let i=0;i<position.count;i++) {
            let slot=0;
            for (let k=1;k<4;k++)
                if (skinWeight.getComponent(i,k)>skinWeight.getComponent(i,slot)) slot=k;
            const bone=mesh.skeleton.bones[skinIndex.getComponent(i,slot)].name;
            const upper=bone.startsWith('DEF-upper_arm'+side)||bone==='DEF-deltoid_support'+side;
            if (!upper && !bone.startsWith('DEF-forearm'+side) && bone!=='DEF-elbow_support'+side) continue;
            const rest=new Vector3().fromBufferAttribute(position,i);
            const near=rest.distanceTo(elbow)<.060;
            if (near || rest.sub(shoulder).dot(axis)<.245) samples.push({mesh,i,near,upper});
        }
    }
    return row=>{
        const [a,b,c]=joints();
        const u=b.clone().sub(a).normalize(),v=c.clone().sub(b).normalize();
        const outside=u.clone().sub(v).normalize();
        const x=u.clone().cross(v);
        if (x.lengthSq()<1e-8) x.crossVectors(u,Math.abs(u.y)<.9?new Vector3(0,1,0):new Vector3(1,0,0));
        x.normalize();
        const y=x.clone().cross(u);
        let tip=-Infinity;
        const shaft=[];
        for (const {mesh,i,near,upper} of samples) {
            const p=mesh.getVertexPosition(i,new Vector3()).applyMatrix4(mesh.matrixWorld);
            if (near) tip=Math.max(tip,1000*(p.dot(outside)-b.dot(outside)));
            if (!upper) continue;
            p.sub(a).multiplyScalar(1000);
            shaft.push({d:p.dot(u),x:p.dot(x),y:p.dot(y)});
        }
        // Allow room for the deltoid, then constrain the shaft more tightly.
        for (const [d,limit] of [[65,32],[90,20],[120,14],[145,14],[170,14],[195,14]]) {
            const ring=shaft.filter(p=>Math.abs(p.d-d)<15);
            if (!ring.length) throw Error('Missing upper arm section '+side+' at '+d+' mm');
            const mid=k=>(Math.min(...ring.map(p=>p[k]))+Math.max(...ring.map(p=>p[k])))/2;
            const offset=Math.hypot(mid('x'),mid('y'));
            if (offset>limit) row['shaftOffsetMm'+d]=Math.ceil(offset);
        }
        // A rounded-off elbow loses the prominence on the outer bisector.
        if (u.angleTo(v)>Math.PI/3 && !(tip>=13)) row.elbowTipMm=Math.floor(tip);
    };
}

// Compare skin transforms, including twist bones. A correct hand position
// and even a correct elbow angle can hide large rotations between them.
export async function auditArms() {
    const rig=await loadRig(), inspect=prepareBodyCheck(rig);
    const rotation=k=>rig.bones['DEF-'+k].getWorldQuaternion(new Quaternion());
    const rest=new Map(Object.keys(rig.bones).map(k=>[k.slice(4),rotation(k.slice(4))]));
    const delta=k=>rotation(k).multiply(rest.get(k).clone().invert());
    const contour={L:prepareContour(rig,'L'),R:prepareContour(rig,'R')};
    const rows={};
    const samples=Object.entries(fullPoses);
    for (const [name,pose] of Object.entries(fullPoses)) {
        if (pose.heelFrame) samples.push([name+' Heels',{frame:pose.heelFrame}]);
    }
    for (const [name,pose] of samples) {
        rig.apply(pose,'sport');
        const pairs=inspect();
        for (const s of ['L','R']) {
            const row={};
            contour[s](row);
            const shoulder='shoulder'+s, upper='upper_arm'+s, lower='forearm'+s, hand='hand'+s;
            function measure(label,parent,child,twistLimit,angleLimit) {
                const q=delta(parent).invert().multiply(delta(child));
                const axis=new Vector3(0,1,0).applyQuaternion(rest.get(child));
                const twist=360/Math.PI*Math.atan2(Math.abs(axis.dot(new Vector3(q.x,q.y,q.z))),Math.abs(q.w));
                const angle=q.angleTo(new Quaternion())*180/Math.PI;
                if (twist>twistLimit) row[label+'Twist']=Math.ceil(twist);
                if (angle>angleLimit) row[label+'Angle']=Math.ceil(angle);
            }
            measure('clavicle','spine003',shoulder,35,50);
            measure('shoulder',shoulder,upper,65,125);
            measure('upper',upper,upper+'001',45,50);
            measure('elbow',upper+'001',lower,55,155);
            measure('lower',lower,lower+'001',45,50);
            measure('wrist',lower+'001',hand,40,80);
            const bones=new Set([shoulder,upper,upper+'001',lower,lower+'001',hand].map(k=>'DEF-'+k));
            for (const {a,b} of pairs) {
                if (!bones.has(a.bone) && !bones.has(b.bone)) continue;
                const pair=[a.bone,b.bone].map(k=>k.slice(4));
                // Separate the shoulder fold from distal arm and hand collisions.
                const key=pair.some(k=>k.startsWith(hand))?'handPairs':
                    pair.some(k=>k.startsWith(lower)||k===upper+'001')?'armPairs':'shoulderPairs';
                row[key]=(row[key]??0)+1;
            }
            if (Object.keys(row).length) rows[name+' '+s]=row;
        }
    }
    return rows;
}

if (import.meta.main) console.log(JSON.stringify(await auditArms(),null,2));
