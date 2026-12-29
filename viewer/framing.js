import { Box3, Matrix4, Vector3 } from '../vendor/three/three.module.js';

// Cache world positions so rotating never has to skin the character again.
export function measurePose(character) {
    const bounds=new Box3(), point=new Vector3(), points=[];
    const instance=new Matrix4();
    character.updateMatrixWorld(true);
    character.traverseVisible(mesh=>{
        if (!mesh.isMesh) return;
        // The choker's shared geometry is at the origin. Only its instances are visible.
        const count=mesh.isInstancedMesh ? mesh.count : 1;
        for (let j=0;j<count;j++) {
            if (mesh.isInstancedMesh) {
                mesh.getMatrixAt(j,instance);
                instance.premultiply(mesh.matrixWorld);
            }
            const world=mesh.isInstancedMesh ? instance : mesh.matrixWorld;
            for (let i=0;i<mesh.geometry.attributes.position.count;i++) {
                mesh.getVertexPosition(i,point).applyMatrix4(world);
                bounds.expandByPoint(point);
                points.push(point.x,point.y,point.z);
            }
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

// Fit at the opening distance, but center at the current orbit distance.
// A lens shift centers the projected silhouette without moving the orbit pivot.
export function centerView(camera,frame,w,h,usableHeight=Math.min(.81,Math.max(.55,1-146/h)),
    target=frame.center) {
    camera.updateMatrix();
    const m=camera.matrix.elements;
    const orbitDistance=camera.position.distanceTo(target);
    const {points,distance}=frame;
    let left=Infinity,right=-Infinity,bottom=Infinity,top=-Infinity;
    let xMin=Infinity,xMax=-Infinity,yMin=Infinity,yMax=-Infinity;
    for (let i=0;i<points.length;i+=3) {
        const x=points[i], y=points[i+1], z=points[i+2];
        const zEye=m[8]*x+m[9]*y+m[10]*z;
        const u=m[0]*x+m[1]*y+m[2]*z;
        const v=m[4]*x+m[5]*y+m[6]*z;
        const fit=1/(distance-zEye);
        left=Math.min(left,u*fit);
        right=Math.max(right,u*fit);
        bottom=Math.min(bottom,v*fit);
        top=Math.max(top,v*fit);
        const zoom=1/Math.max(camera.near,orbitDistance-zEye);
        xMin=Math.min(xMin,u*zoom);
        xMax=Math.max(xMax,u*zoom);
        yMin=Math.min(yMin,v*zoom);
        yMax=Math.max(yMax,v*zoom);
    }
    // Keep the opening scale unless a wider or taller angle needs more room.
    frame.width ??= right-left;
    frame.height ??= top-bottom;
    const span=Math.max(Math.max(frame.height,top-bottom)/usableHeight,
        Math.max(frame.width,right-left)*h/(.84*w));
    camera.fov=360/Math.PI*Math.atan(span/2);
    camera.setViewOffset(w,h,(xMin+xMax)*h/(2*span),-(yMin+yMax)*h/(2*span),w,h);
}
