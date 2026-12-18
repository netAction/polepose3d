// Directed landmark metrics for proposed IK targets AND exported landmarks.
// Parts pointing in opposite directions must not get the same measurement.
import { Vector3 } from '../vendor/three/three.module.js';
const deg=x=>x*180/Math.PI;
const vec=x=>x?.isVector3?x.clone():new Vector3(...x);
const unit=x=>{const v=vec(x);if(v.length()<1e-8||!Number.isFinite(v.lengthSq()))throw Error('Undefined anatomical direction');return v.normalize()};
const delta=(a,b)=>vec(b).sub(vec(a));
export const thighElevationDegrees=(hip,knee)=>{const v=unit(delta(hip,knee));return deg(Math.atan2(v.y,Math.hypot(v.x,v.z)))};
export const headPoleAngleDegrees=(head,faceFront)=>{const h=vec(head);return deg(unit(faceFront).angleTo(unit(new Vector3(-h.x,0,-h.z))))};
// sideAxis points anatomically outward on the tested side (never the camera).
export const kneeOutwardMm=(hip,knee,sideAxis)=>1000*delta(hip,knee).dot(unit(sideAxis));
// Both values must be positive for tips pointing toward each other. Use the
// actual foot/shoe longitudinal axis, not the shin or the ankle position alone.
export function footConvergence(leftCenter,rightCenter,leftForward,rightForward){
    const lr=unit(delta(leftCenter,rightCenter));
    return {left:unit(leftForward).dot(lr),right:unit(rightForward).dot(lr.clone().negate())};
}
// Plane normal is frozen from a depth-revealing reference before IK. Positive
// means headward of the crotch in that view; min requires the entire knee line.
export function kneeLineHeadwardMm(crotch,head,leftKnee,rightKnee,planeNormal){
    const n=unit(planeNormal),project=v=>v.addScaledVector(n,-v.dot(n));
    const axis=unit(project(delta(crotch,head)));
    const left=1000*project(delta(crotch,leftKnee)).dot(axis),right=1000*project(delta(crotch,rightKnee)).dot(axis);
    return {left,right,midpoint:(left+right)/2,min:Math.min(left,right)};
}

// The pre-IK pose card supplies the same landmark schema used after export.
export const directedTypes=new Set(['thighElevation','headFacing','kneeOutward','kneeLineHeadward','footConvergenceLeft','footConvergenceRight']);
export function measureDirection(type,landmarks){
    const l=landmarks??{};
    const point=k=>{const a=l[k];if(!Array.isArray(a)||a.length!==3||!a.every(Number.isFinite))throw Error('Missing proposed landmark '+k);return a;};
    switch(type){
        case 'thighElevation':return thighElevationDegrees(point('hip'),point('knee'));
        case 'headFacing':return headPoleAngleDegrees(point('head'),point('faceFront'));
        case 'kneeOutward':return kneeOutwardMm(point('hip'),point('knee'),point('sideAxis'));
        case 'kneeLineHeadward':return kneeLineHeadwardMm(point('crotch'),point('head'),point('leftKnee'),point('rightKnee'),point('planeNormal')).min;
        case 'footConvergenceLeft':case 'footConvergenceRight':return footConvergence(point('leftCenter'),point('rightCenter'),point('leftForward'),point('rightForward'))[type==='footConvergenceLeft'?'left':'right'];
        default:throw Error('Not a directed landmark metric '+type);
    }
}
