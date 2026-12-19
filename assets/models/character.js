import * as THREE from '../../vendor/three/three.module.js';
import { dressForm } from './tailor.js?v=fit2';
import { polewear, cuts } from './polewear.js?v=hip3';
import { wineSuit } from './wine.js?v=heartbreak4';

export const modelUrl = new URL('./RealisticFemale.glb', import.meta.url);

export function createCharacter({scene, animations}, envMap=null) {
    // Blender exports the shape-key action separately from the skeletal clip.
    const [rigAction,...shapes]=animations;
    const clip=rigAction && new THREE.AnimationClip('Gallery',rigAction.duration,
        [...rigAction.tracks,...shapes.flatMap(a=>a.tracks.filter(t=>t.name.endsWith('.morphTargetInfluences')))]);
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
    let frame, wine, form, selected;
    const wardrobe=new Map();
    function fittingForm() {
        return form ??= dressForm(torso);
    }
    // Fit after the shoe adjustments, including changes to the shin.
    function fitClothes(heels=false) {
        if (selected) selected.update(frame+':'+heels);
    }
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
        const dressed = cut !== 'sport';
        for (const [mesh, material] of original) mesh.material = dressed ? skin : material;
        if (cut === 'wine') {
            if (!wine) {
                wine = wineSuit(torso);
                character.add(wine.suit);
            }
            wine.update(frame);
        }
        if (wine) wine.suit.visible = cut==='wine';
        if (Object.hasOwn(cuts,cut) && !wardrobe.has(cut)) {
            const outfit=polewear(fittingForm(),cut,envMap);
            character.add(outfit.suit);
            wardrobe.set(cut,outfit);
        }
        selected=wardrobe.get(cut);
        for (const outfit of wardrobe.values()) outfit.suit.visible=selected===outfit;
        fitClothes();
        character.updateWorldMatrix(true, true);
    }
    return { character, bones, meshes, torso, skin, sport, apply, times, fittingForm, fitClothes,
        get outfit() { return selected; }, get suit() { return wine?.suit; } };
}
