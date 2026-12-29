import test from 'node:test';
import assert from 'node:assert/strict';
import { Box3, PerspectiveCamera, Vector3 } from '../vendor/three/three.module.js';
import { createJewelry } from '../assets/models/jewelry.js';
import { createHair } from '../assets/models/hair.js';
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

test('Gleiche Ränder bei Zoom, auch wenn die Pose über den Bildrand reicht', async ()=>{
    const rig=await loadRig(), camera=new PerspectiveCamera(28,1,.04,35);
    const point=new Vector3();
    for(const name of ['Hello Boys (Wrist Sit)','Martini']){
        rig.apply(fullPoses[name]);
        const frame=measurePose(rig.character);
        let cropped=false;
        for(const [distance,yaw,pitch] of [[4.9,0,.06],[3.1,.8,-.72],[1.65,-1.2,.7],[7.8,2,.4]]){
            camera.position.setFromSphericalCoords(distance,Math.PI/2-pitch,yaw).add(frame.center);
            camera.lookAt(frame.center);
            camera.updateMatrixWorld();
            for(const [w,h] of [[921,900],[390,810],[1400,750]]){
                centerView(camera,frame,w,h);
                const bounds=new Box3();
                for(let i=0;i<frame.points.length;i+=3)
                    bounds.expandByPoint(point.fromArray(frame.points,i).add(frame.center).project(camera));
                const top=(1-bounds.max.y)*h/2, bottom=(1+bounds.min.y)*h/2;
                assert.ok(Math.abs(top-bottom)<.01,name+' Ränder in px '+top+' / '+bottom);
                assert.ok(Math.abs(bounds.max.x+bounds.min.x)*w/2<.01);
                if(top<0 && bottom<0) cropped=true;
            }
        }
        assert.ok(cropped,name);
    }
});

test('Outside Leg Hang – Short Bob und Choker verschieben den Bildausschnitt nicht',async ()=>{
    const rig=await loadRig(), jewelry=createJewelry(rig), hair=createHair(rig);
    const pose=fullPoses['Outside Leg Hang'];
    rig.apply(pose,'gigi');
    hair.style('bob',pose.frame);
    jewelry('statement',false);
    const bare=measurePose(rig.character);
    jewelry('statement',true);
    const dressed=measurePose(rig.character);
    assert.ok(dressed.points.length>bare.points.length);
    assert.ok(dressed.center.distanceTo(bare.center)<1e-6);
    const camera=new PerspectiveCamera(28,1,.04,35);
    for(const distance of [4.9,2.4]){
        camera.position.setFromSphericalCoords(distance,1.3,3.55).add(dressed.center);
        camera.lookAt(dressed.center);
        camera.updateMatrixWorld();
        centerView(camera,dressed,1198,1323);
        // Measure the actual figure independently of the necklace.
        const bounds=new Box3(), p=new Vector3();
        for(let i=0;i<bare.points.length;i+=3)
            bounds.expandByPoint(p.fromArray(bare.points,i).add(bare.center).project(camera));
        assert.ok(Math.abs(bounds.max.y+bounds.min.y)*1323/2<.01);
    }
});
