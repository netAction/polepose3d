import test from 'node:test';
import assert from 'node:assert/strict';
import { Box3, PerspectiveCamera, Vector3 } from '../vendor/three/three.module.js';
import { loadRig } from '../tools/rig.mjs';
import { fullPoses } from '../data/poses.js';
import { centerView, measurePose } from '../viewer/framing.js';

test('Galerie bleibt bei Drehung und schmaler Szene mittig im Bild', async () => {
    const rig=await loadRig();
    const camera=new PerspectiveCamera(), point=new Vector3();
    for (const [name,pose] of Object.entries(fullPoses)) {
        rig.apply(pose);
        const frame=measurePose(rig.character);
        for (const [yaw,pitch] of [[0,.2],[1.57,0],[2.5,-.75],[3.14,.55],[4.7,1.35]]) {
            camera.position.setFromSphericalCoords(frame.distance,Math.PI/2-pitch,yaw).add(frame.center);
            camera.lookAt(frame.center);
            camera.updateMatrixWorld();
            for (const width of [1280,220]) {
                centerView(camera,frame,width,800);
                const bounds=new Box3();
                for (let i=0;i<frame.points.length;i+=3) {
                    point.fromArray(frame.points,i).add(frame.center).project(camera);
                    bounds.expandByPoint(point);
                }
                const mid=bounds.getCenter(point);
                assert.ok(Math.abs(mid.x)<1e-5 && Math.abs(mid.y)<1e-5,name);
                assert.ok(bounds.max.x<=.841 && bounds.max.y<=.811,name);
            }
        }
    }
});
