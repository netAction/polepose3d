import { Box3, Vector3 } from '../../vendor/three/three.module.js';

// Cache world positions so rotating never has to skin the character again.
export function measurePose(character) {
    const bounds=new Box3(), point=new Vector3(), points=[];
    character.updateMatrixWorld(true);
    character.traverseVisible(mesh=>{
        if (!mesh.isMesh) return;
        for (let i=0;i<mesh.geometry.attributes.position.count;i++) {
            mesh.getVertexPosition(i,point).applyMatrix4(mesh.matrixWorld);
            bounds.expandByPoint(point);
            points.push(point.x,point.y,point.z);
        }
    });
    const center=bounds.getCenter(new Vector3());
    for (let i=0;i<points.length;i+=3) {
        points[i]-=center.x;
        points[i+1]-=center.y;
        points[i+2]-=center.z;
    }
    return {center,points:new Float32Array(points),distance:4.9};
}

// Use the neutral orbit distance so deliberate zoom and pan remain independent.
// A lens shift centers the projected silhouette without moving the orbit pivot.
export function centerView(camera,frame,w,h) {
    camera.updateMatrix();
    const m=camera.matrix.elements;
    const {points,distance}=frame;
    let left=Infinity,right=-Infinity,bottom=Infinity,top=-Infinity;
    for (let i=0;i<points.length;i+=3) {
        const x=points[i], y=points[i+1], z=points[i+2];
        const depth=distance-(m[8]*x+m[9]*y+m[10]*z);
        const u=(m[0]*x+m[1]*y+m[2]*z)/depth;
        const v=(m[4]*x+m[5]*y+m[6]*z)/depth;
        left=Math.min(left,u);
        right=Math.max(right,u);
        bottom=Math.min(bottom,v);
        top=Math.max(top,v);
    }
    // Keep the opening scale unless a wider or taller angle needs more room.
    frame.width ??= right-left;
    frame.height ??= top-bottom;
    const usableHeight=Math.min(.81,Math.max(.55,1-146/h));
    const span=Math.max(Math.max(frame.height,top-bottom)/usableHeight,
        Math.max(frame.width,right-left)*h/(.84*w));
    camera.fov=360/Math.PI*Math.atan(span/2);
    camera.setViewOffset(w,h,(left+right)*h/(2*span),-(top+bottom)*h/(2*span),w,h);
}
