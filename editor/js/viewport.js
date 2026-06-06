import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

export function createViewport(canvas) {
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x1a1a1a);
    scene.fog = new THREE.FogExp2(0x1a1a1a, 0.10);

    const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 100);
    const defaultCamPos = new THREE.Vector3(0, 1.3, 3.5);
    const defaultCamTarget = new THREE.Vector3(0, 1.1, 0);
    camera.position.copy(defaultCamPos);

    const renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(window.devicePixelRatio);

    const orbitControls = new OrbitControls(camera, renderer.domElement);
    orbitControls.target.copy(defaultCamTarget);
    orbitControls.update();

    // Licht
    scene.add(new THREE.AmbientLight(0xffffff, 0.3));
    const headlight = new THREE.DirectionalLight(0xffffff, 1.5);
    headlight.position.set(0, 0, 1);
    camera.add(headlight);
    scene.add(camera);

    // Studio & Boden
    const stageHeight = 0.15;
    scene.add(new THREE.Mesh(
        new THREE.CylinderGeometry(1.2, 1.3, stageHeight, 32),
        new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.8 })
    )).position.y = stageHeight / 2;

    const grid = new THREE.GridHelper(2.4, 24, 0x00ffcc, 0x333333);
    grid.position.y = stageHeight + 0.001;
    grid.material.opacity = 0.4; grid.material.transparent = true;
    scene.add(grid);

    const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.022, 0.022, 4, 32),
        new THREE.MeshStandardMaterial({ color: 0xcccccc, roughness: 0.2, metalness: 0.8 })
    );
    pole.position.y = stageHeight + 2.0;
    scene.add(pole);

    // Gruppen
    const characterGroup = new THREE.Group();
    characterGroup.position.set(0, 0.15, 0);
    scene.add(characterGroup);

    const rotationGroup = new THREE.Group();
    rotationGroup.position.set(0, 1.0, 0);
    rotationGroup.rotation.reorder('YXZ');
    characterGroup.add(rotationGroup);

    return { scene, camera, renderer, orbitControls, characterGroup, rotationGroup, defaultCamPos, defaultCamTarget };
}