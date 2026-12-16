import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createCharacter, modelUrl } from '../../assets/models/character.js';
import { createStage, stageHeight } from '../../assets/stage.js';
import { fullPoses } from '../../data/poses.js?v=rigify1';
import { setupLooks } from './looks.js?v=rigify1';
import { setupStudio } from './studio.js';

const canvas = document.querySelector('canvas');
const select = document.querySelector('#pose');
const status = document.querySelector('#status');

async function startViewer() {
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    const scene = new THREE.Scene();
    const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(.022, .022, 4, 64),
        new THREE.MeshStandardMaterial({ color: 0x889ba7, roughness: .3, metalness: .42 })
    );
    pole.position.y = stageHeight + 2;
    setupStudio(scene, renderer, createStage(), pole);

    // Keep stage, pole and garment in the same fixed coordinate space.
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, .01, 20);
    const controls = new OrbitControls(camera, canvas);
    controls.enablePan = false;
    controls.minZoom = .7;
    controls.maxZoom = 7;
    controls.target.set(0, 1.02, 0);
    camera.position.set(0, 3.42, 8.6);
    controls.update();
    controls.saveState();
    const render = () => renderer.render(scene, camera);
    controls.addEventListener('change', render);
    canvas.addEventListener('dblclick', () => controls.reset());

    function resize() {
        const { clientWidth: w, clientHeight: h } = canvas;
        if (!w || !h) return;
        const half = 1.32 * Math.max(1, h/w);
        Object.assign(camera, {left:-half*w/h, right:half*w/h, top:half, bottom:-half});
        camera.updateProjectionMatrix();
        renderer.setSize(w, h, false);
        render();
    }

    const rig = createCharacter(await new GLTFLoader().loadAsync(modelUrl.href));
    scene.add(rig.character);
    for (const name of Object.keys(fullPoses)) select.add(new Option(name, name));
    const requested = new URLSearchParams(location.search).get('pose');
    if (Object.hasOwn(fullPoses, requested)) select.value = requested;
    for (const mesh of rig.meshes) mesh.castShadow = true;
    const show = setupLooks(rig, () => {
        // The separate bodysuit is created lazily on first use.
        if (rig.suit) rig.suit.castShadow = true;
        renderer.shadowMap.needsUpdate = true;
        render();
    });
    select.addEventListener('change', () => show(fullPoses[select.value]));
    show(fullPoses[select.value]);
    resize();
    new ResizeObserver(resize).observe(canvas);
    select.disabled = false;
    status.hidden = true;
}

startViewer().catch(error => {
    console.error(error);
    status.textContent = 'Die 3D-Ansicht konnte nicht geladen werden.';
});
