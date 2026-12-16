import { applyPoseShape } from '../../assets/models/pose-shapes.js?v=5';
import { createStage, stageHeight } from '../../assets/stage.js';
import * as THREE from 'three';
import { setupLooks } from './looks.js?v=3';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { fullPoses } from '../../data/poses.js';
import { boneConfig } from '../../editor/bone_config.js';

const canvas = document.querySelector('canvas');
const select = document.querySelector('#pose');
const status = document.querySelector('#status');

async function startViewer() {
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x1a1a1a);
    scene.add(new THREE.HemisphereLight(0xffffff, 0x666666, 1.6));
    const light = new THREE.DirectionalLight(0xffffff, 2);
    light.position.set(2, 4, 3);
    scene.add(light);

    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 30);
    const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.022, 0.022, 4, 32),
        new THREE.MeshStandardMaterial({ color: 0xbfc4ca, roughness: 0.35 })
    );
    pole.position.y = stageHeight + 2;
    scene.add(pole);

    // Drehung um die Pole unabhängig von der gespeicherten Körperhaltung.
    const orbit = new THREE.Group();
    const character = new THREE.Group();
    const posePivot = new THREE.Group();
    posePivot.position.y = 1;
    posePivot.rotation.order = 'YXZ';
    scene.add(orbit);
    orbit.add(createStage(), character);
    character.add(posePivot);

    const modelUrl = new URL('../../assets/models/Female_Character.glb', import.meta.url);
    const { scene: model } = await new GLTFLoader().loadAsync(modelUrl.href);
    model.position.y = -1;
    posePivot.add(model);

    const bones = [];
    const shoes = [];
    model.traverse(node => {
        if (node.isBone) {
            const order = boneConfig[node.name]?.order;
            if (order) node.rotation.reorder(order);
            bones.push({ node, rest: node.rotation.clone() });
        }
        if (node.isMesh && /shoes|heel|boot/i.test(node.name)) shoes.push(node);
    });

    function render() {
        renderer.render(scene, camera);
    }

    function applyPose() {
        const { globalPosition, globalRotation, bones: rotations, meta } = fullPoses[select.value];
        character.position.set(globalPosition.x, globalPosition.y, globalPosition.z);
        posePivot.rotation.set(globalRotation.x, globalRotation.y, globalRotation.z);
        for (const { node, rest } of bones) {
            const { x, y, z } = Object.hasOwn(rotations, node.name) ? rotations[node.name] : rest;
            node.rotation.set(x, y, z);
        }
        applyPoseShape(model, meta?.shape);
        const heels = meta?.heelsActive ?? true;
        for (const shoe of shoes) shoe.visible = heels;
        showHeelStatus(heels);
        render();
    }

    function resize() {
        const { clientWidth: width, clientHeight: height } = canvas;
        if (!width || !height) return;
        camera.aspect = width / height;
        camera.position.set(0, 1.35, 3.6 / Math.min(camera.aspect / .85, 1));
        camera.lookAt(0, 1.1, 0);
        camera.updateProjectionMatrix();
        renderer.setSize(width, height, false);
    }

    for (const name of Object.keys(fullPoses)) select.add(new Option(name, name));
    // Die Projektion folgt während der Animation der freien Fläche.
    // Pole und Figur behalten ihre gemeinsamen Weltkoordinaten.
    const showHeelStatus = await setupLooks(model, render);
    resize();
    select.addEventListener('change', applyPose);
    applyPose();
    new ResizeObserver(() => {
        resize();
        render();
    }).observe(canvas);

    let pointerId = null;
    let previousX = 0;
    canvas.addEventListener('pointerdown', event => {
        if (pointerId !== null || event.button !== 0) return;
        canvas.setPointerCapture(event.pointerId);
        pointerId = event.pointerId;
        previousX = event.clientX;
    });
    canvas.addEventListener('pointermove', event => {
        if (event.pointerId !== pointerId) return;
        orbit.rotation.y += (event.clientX - previousX) / canvas.clientWidth * 2 * Math.PI;
        previousX = event.clientX;
        render();
    });
    canvas.addEventListener('lostpointercapture', event => {
        if (event.pointerId === pointerId) pointerId = null;
    });

    select.disabled = false;
    status.hidden = true;
}

startViewer().catch(error => {
    console.error(error);
    status.textContent = 'Die 3D-Ansicht konnte nicht geladen werden.';
});
