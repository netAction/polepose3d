import * as THREE from '../../vendor/three/three.module.js';
import { wineSuit } from './wine.js';

export const modelUrl = new URL('./RealisticFemale.glb', import.meta.url);

export function createCharacter({scene, animations: [clip]}) {
    const bones = {}, meshes = [], torso = [], original = new Map();
    scene.traverse(node => {
        if (node.isBone) bones[node.name] = node;
        if (!node.isSkinnedMesh) return;
        meshes.push(node);
        node.frustumCulled = false;
        if (node.name.startsWith('GEO-body_female_realistic_')) {
            torso.push(node);
            original.set(node, node.material);
        }
    });
    if (torso.length !== 3 || !clip || !bones['DEF-spine'])
        throw new Error('Unvollständiges Rigify-Modell');
    const skin = torso.find(m => m.material.name === 'Stein').material;
    const sport = torso.map(m => m.material).filter(m => m !== skin);
    const mixer = new THREE.AnimationMixer(scene);
    const action = mixer.clipAction(clip).setLoop(THREE.LoopOnce, 1);
    action.clampWhenFinished = true;
    action.play().paused = true;
    const times = clip.tracks[0].times;
    const character = new THREE.Group();
    character.add(scene);
    let frame, wine;
    function apply(pose, cut='wine') {
        if (!Number.isInteger(pose.frame) || pose.frame < 1 || pose.frame > times.length)
            throw new RangeError('Unbekannter Rigify-Frame');
        if (frame !== pose.frame) {
            frame = pose.frame;
            action.time = times[frame-1];
            mixer.update(0);
        }
        // Outfit geometry is local to the character, independent of camera orbit.
        character.matrixWorld.identity();
        scene.updateMatrixWorld(true);
        const dressed = cut === 'wine';
        for (const [mesh, material] of original) mesh.material = dressed ? skin : material;
        if (dressed) {
            if (!wine) {
                wine = wineSuit(torso);
                character.add(wine.suit);
            }
            wine.update(frame);
        }
        if (wine) wine.suit.visible = dressed;
        character.updateWorldMatrix(true, true);
    }
    return { character, bones, meshes, torso, skin, sport, apply, times, get suit() { return wine?.suit; } };
}
