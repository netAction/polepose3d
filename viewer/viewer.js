import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createCharacter, modelUrl } from '../assets/models/character.js?spinShoulders';
import { createStage, stageHeight } from '../assets/stage.js';
import { fullPoses } from '../data/poses.js?outsideHang';
import { setupLooks } from './looks.js?silver';
import { setupGallery } from './gallery.js';
import { reflectionStudio } from './finish.js';
import { createHeels } from '../assets/models/heels.js?outsideHang';
import { createHair } from '../assets/models/hair.js?hangPosture';
import { createJewelry } from '../assets/models/jewelry.js?lobeFit';
import { createPortrait } from './portrait.js?polish';
import { setupStudio } from './studio.js';
import { contactShading } from './contact-shading.js';

import { measurePose, centerView } from './framing.js?instances';

const canvas = document.querySelector('#view > canvas');
const gallery = document.querySelector('#gallery');
const status = document.querySelector('#status');

async function startViewer() {
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    const scene = new THREE.Scene();
    const envMap = reflectionStudio();
    const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(.022, .022, 4, 64),
        new THREE.MeshStandardMaterial({ color: 0xf3f6ff, roughness: .105, metalness: .99, envMap })
    );
    pole.position.y = stageHeight + 2;
    const lights=setupStudio(scene, renderer, createStage(), pole);

    // A long lens keeps near and far limbs in proportion.
    const camera=new THREE.PerspectiveCamera(28,1,.04,35);
    const draw=contactShading(renderer,scene,camera);
    const rig = createCharacter(await new GLTFLoader().loadAsync(modelUrl.href),envMap);
    scene.add(rig.character);
    rig.apply({frame:1},'sport');
    const controls = new OrbitControls(camera, canvas);
    controls.minDistance=.95;
    controls.maxDistance=7.8;
    function render() {
        if (!gallery.hidden || !frame || !canvas.clientWidth || !canvas.clientHeight) return;
        centerView(camera,frame,canvas.clientWidth,canvas.clientHeight,undefined,controls.target);
        draw(lights.orient(camera,controls.target));
    }
    const look=document.querySelector('#wardrobe form');
    const syncLight=()=>lights.select(look.elements.light.value);
    const syncEnvironment=()=>lights.environment(look.elements.world.value,look.elements.backdrop.value);
    const openingPitch=()=>({loft:.115,golden:.025,neon:.06})[look.elements.world.value] ?? Math.atan2(.99,4.8);
    function updateWorld() {
        syncEnvironment();
        const pitch=openingPitch();
        if(pitch!==tilt) {
            tilt=pitch;
            framePose(hasMoved());
        } else render();
    }
    look.addEventListener('input',event=>{
        if (['world','backdrop'].includes(event.target.name)) updateWorld();
    });
    look.addEventListener('reset',()=>requestAnimationFrame(updateWorld));
    look.elements.light.forEach(input=>input.addEventListener('change',()=>{
        syncLight();
        render();
    }));

    let tilt=openingPitch();
    let frame;
    function hasMoved() {
        return camera.position.distanceTo(controls.position0)>.001 ||
            controls.target.distanceTo(controls.target0)>.001;
    }
    function framePose(preserveView) {
        const offset=camera.position.clone().sub(controls.target);
        const pan=controls.target.clone().sub(controls.target0);
        controls.target.copy(frame.center);
        camera.position.set(0,Math.sin(tilt),Math.cos(tilt)).multiplyScalar(frame.distance).add(controls.target);
        controls.update();
        controls.saveState();
        if (preserveView) {
            controls.target.add(pan);
            camera.position.copy(controls.target).add(offset);
            controls.update();
        }
        resize();
    }
    controls.addEventListener('change', render);
    canvas.addEventListener('dblclick', () => controls.reset());

    const heels = createHeels(rig, envMap);
    const hairstyles = createHair(rig);
    const jewelry = createJewelry(rig, envMap);
    const portrait = createPortrait(rig);

    function resize() {
        const { clientWidth: w, clientHeight: h } = canvas;
        if (!gallery.hidden || !w || !h) return;
        renderer.setSize(w, h, false);
        render();
    }

    const requested = new URLSearchParams(location.search).get('pose');
    let active=Object.hasOwn(fullPoses,requested) ? requested : Object.keys(fullPoses)[0];
    let framedPose,framedLook;
    const {show,preview} = setupLooks(rig, {heels,hairstyles,portrait,jewelry}, () => {
        // Include newly created garments and accessories after each change.
        rig.character.traverse(node=>{
            if(node.isMesh) node.receiveShadow=node.castShadow=true;
        });
        renderer.shadowMap.needsUpdate = true;
        syncLight();
        syncEnvironment();
        const shape=['hairstyle','footwear','cut','earrings'].map(name=>look.elements[name].value)
            .concat(look.elements.choker.checked).join('/');
        const changedPose=framedPose!==active;
        const changedLook=framedLook!==shape;
        if (changedPose || changedLook) {
            frame=measurePose(rig.character);
            framedLook=shape;
            framedPose=active;
            framePose(!changedPose && hasMoved());
        } else render();
    });
    show(fullPoses[active]);
    setupGallery(gallery,look,Object.keys(fullPoses),active,{
        pause(open) {
            controls.enabled=!open;
            if (!open) resize();
        },
        choose(name) {
            active=name;
            show(fullPoses[active]);
        },
        thumbnail(name,output) {
            preview(fullPoses[name]);
            const bounds=measurePose(rig.character);
            const eye=new THREE.PerspectiveCamera(28,1,.04,35);
            eye.position.set(0,Math.sin(tilt),Math.cos(tilt)).multiplyScalar(bounds.distance).add(bounds.center);
            eye.lookAt(bounds.center);
            centerView(eye,bounds,output.width,output.height,.9);
            lights.orient(eye,bounds.center);
            renderer.shadowMap.needsUpdate=true;
            renderer.setRenderTarget(output);
            try {
                renderer.render(scene,eye);
            } finally {
                renderer.setRenderTarget(null);
            }
        },
        renderer
    });
    new ResizeObserver(resize).observe(canvas);
    status.hidden = true;
}

startViewer().catch(error => {
    console.error(error);
    status.textContent = 'Could not load the 3D view.';
});
