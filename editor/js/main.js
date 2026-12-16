import * as THREE from 'three';
import { setupWardrobe } from '../../assets/models/outfits/wardrobe.js?v=3';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { boneConfig } from '../bone_config.js';
import { handPoses } from '../hand_poses.js';
import { createViewport } from './viewport.js?v=stage2';
import { PoseEngine } from './state.js';
import { GizmoManager } from './gizmos.js';

const { scene, camera, renderer, orbitControls, characterGroup, rotationGroup, defaultCamPos, defaultCamTarget } = createViewport(document.getElementById('main-canvas'));
const engine = new PoseEngine();
const gizmos = new GizmoManager(camera, renderer.domElement, orbitControls, scene, engine);

const outfit = document.querySelector('#outfit');
let leftStub, rightStub;
let heelsMeshes = [];
let currentMode = 'body';

function createPoleStub() {
    const mesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.023, 0.023, 0.4, 16),
        new THREE.MeshBasicMaterial({ color: 0xff00ff, depthTest: true, transparent: true, opacity: 0.7 })
    );
    mesh.rotation.set(1.2, 0, 1.2); mesh.position.set(0, 0.06, -0.03); mesh.visible = false;
    return mesh;
}

new GLTFLoader().load('../assets/models/Female_Character.glb', (gltf) => {
    const modelScene = gltf.scene;
    modelScene.position.set(0, -1.0, 0); 
    rotationGroup.add(modelScene);

    modelScene.traverse(node => {
        if (node.isMesh) {
            const lower = node.name.toLowerCase();
            if (lower.includes('shoes') || lower.includes('heel') || lower.includes('boot')) heelsMeshes.push(node);
        }
        if (node.isBone) {
            engine.allBones[node.name] = node;
            if (boneConfig[node.name] && boneConfig[node.name].order) node.rotation.reorder(boneConfig[node.name].order);
            engine.initialRotations[node.name] = { x: node.rotation.x, y: node.rotation.y, z: node.rotation.z };

            if (node.name === 'handL') { leftStub = createPoleStub(); node.add(leftStub); }
            if (node.name === 'handR') { rightStub = createPoleStub(); node.add(rightStub); }
        }
    });

    setupWardrobe(modelScene, outfit);
    gizmos.createBoneGizmos();
    gizmos.syncMode(currentMode, engine.heelsActive, characterGroup, rotationGroup);
});

// Animationsschleife
function animate() {
    requestAnimationFrame(animate);
    if (engine.heelsActive) {
        if (engine.allBones['toeL']) engine.allBones['toeL'].rotation.set(2.163, 0, -3.14);
        if (engine.allBones['toeR']) engine.allBones['toeR'].rotation.set(2.163, 0, -3.14);
    }
    renderer.render(scene, camera);
}
animate();

window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight; camera.updateProjectionMatrix(); renderer.setSize(window.innerWidth, window.innerHeight);
});

// UI Event Listener (von Alpine)
window.addEventListener('mode-changed', e => { currentMode = e.detail; gizmos.syncMode(currentMode, engine.heelsActive, characterGroup, rotationGroup); });
window.addEventListener('heels-changed', e => { engine.heelsActive = e.detail; heelsMeshes.forEach(m => m.visible = engine.heelsActive); gizmos.syncMode(currentMode, engine.heelsActive, characterGroup, rotationGroup); });

// Buttons
document.getElementById('btn-reset-cam').onclick = () => { orbitControls.reset(); camera.position.copy(defaultCamPos); orbitControls.target.copy(defaultCamTarget); orbitControls.update(); };
document.getElementById('btn-save-cam').onclick = () => { defaultCamPos.copy(camera.position); defaultCamTarget.copy(orbitControls.target); alert("Ansicht gesichert!"); };
document.getElementById('btn-reset-pose').onclick = () => {
    Object.keys(engine.allBones).forEach(n => engine.allBones[n].rotation.set(engine.initialRotations[n].x, engine.initialRotations[n].y, engine.initialRotations[n].z));
    characterGroup.position.set(0, 0.15, 0); rotationGroup.rotation.set(0, 0, 0);
    engine.updateAllCorrectiveBones();
};

const applyHandPose = (poseName, side) => {
    if(!handPoses[poseName]) return;
    const data = handPoses[poseName];
    Object.keys(data).forEach(boneL => {
        const target = boneL.replace('L', side); 
        if (engine.allBones[target]) {
            let y = data[boneL].y, z = data[boneL].z;
            if (side === 'R') { y = -y; z = -z; }
            engine.allBones[target].rotation.set(data[boneL].x, y, z);
        }
    });
    if(side === 'L' && leftStub) leftStub.visible = (poseName === 'Griff an der Pole');
    if(side === 'R' && rightStub) rightStub.visible = (poseName === 'Griff an der Pole');
    engine.updateAllCorrectiveBones();
};

document.getElementById('btn-hl-griff').onclick = () => applyHandPose('Griff an der Pole', 'L');
document.getElementById('btn-hl-flach').onclick = () => applyHandPose('Ausgestreckte Hand', 'L');
document.getElementById('btn-hl-entspannt').onclick = () => applyHandPose('Entspannte Hand', 'L');
document.getElementById('btn-hr-griff').onclick = () => applyHandPose('Griff an der Pole', 'R');
document.getElementById('btn-hr-flach').onclick = () => applyHandPose('Ausgestreckte Hand', 'R');
document.getElementById('btn-hr-entspannt').onclick = () => applyHandPose('Entspannte Hand', 'R');

document.getElementById('btn-export').onclick = () => {
    const poseExport = {
        meta: { heelsActive: engine.heelsActive, outfit: outfit.value, exportTime: new Date().toISOString() },
        globalPosition: { x: parseFloat(characterGroup.position.x.toFixed(3)), y: parseFloat(characterGroup.position.y.toFixed(3)), z: parseFloat(characterGroup.position.z.toFixed(3)) },
        globalRotation: { x: parseFloat(rotationGroup.rotation.x.toFixed(3)), y: parseFloat(rotationGroup.rotation.y.toFixed(3)), z: parseFloat(rotationGroup.rotation.z.toFixed(3)) },
        bones: {}
    };
    Object.keys(boneConfig).forEach(b => { if (engine.allBones[b]) poseExport.bones[b] = { x: parseFloat(engine.allBones[b].rotation.x.toFixed(3)), y: parseFloat(engine.allBones[b].rotation.y.toFixed(3)), z: parseFloat(engine.allBones[b].rotation.z.toFixed(3)) }; });
    const str = JSON.stringify(poseExport, null, 4).replace(/{\s+"x": ([-\d.]+),\s+"y": ([-\d.]+),\s+"z": ([-\d.]+)\s+}/g, '{ "x": $1, "y": $2, "z": $3 }');
    navigator.clipboard.writeText(str).then(() => alert("✅ Kompakte Pose kopiert!"));
};