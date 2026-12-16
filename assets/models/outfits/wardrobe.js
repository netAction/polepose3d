import { GLTFLoader } from '../../../vendor/three/addons/loaders/GLTFLoader.js';

// Das Kleidungsstück wird auf dieselben Bones wie die Haut gebunden.
// Der Rest des importierten GLB (insbesondere sein Skelett) bleibt außerhalb der Szene.
export function attachPiece(model, suit) {
    const body = model.getObjectByName('Body');
    if (!body?.isSkinnedMesh || !suit?.isSkinnedMesh) {
        throw new Error('Unvollständiges Outfit oder Charaktermodell');
    }
    const source = suit.geometry.attributes._bodyindex;
    if (!source || source.count !== suit.geometry.attributes.position.count) {
        throw new Error('Die Zuordnung des Kleidungsstücks zum Körper fehlt.');
    }
    const skeleton = body.skeleton;
    if (suit.skeleton.bones.length !== skeleton.bones.length ||
        suit.skeleton.bones.some((bone, i) => bone.name !== skeleton.bones[i].name ||
            !suit.skeleton.boneInverses[i].equals(skeleton.boneInverses[i]))) {
        throw new Error('Die Bindepose des Kleidungsstücks stimmt nicht mit der Figur überein.');
    }

    suit.bind(skeleton, body.bindMatrix);
    suit.position.copy(body.position);
    suit.quaternion.copy(body.quaternion);
    suit.scale.copy(body.scale);
    suit.frustumCulled = false;
    suit.material.alphaToCoverage = true;
    if (suit.material.map) suit.material.map.anisotropy = 4;
    suit.visible = false;
    body.parent.add(suit);
    return suit;
}

export async function loadPiece(model, name) {
    const url = new URL('./' + name + '.glb?v=5', import.meta.url);
    const { scene } = await new GLTFLoader().loadAsync(url.href);
    return attachPiece(model, scene.getObjectByName(name));
}

function switchOutfit(model, suit) {
    const original = ['Top', 'Bottom'].map(name => model.getObjectByName(name));
    return value => {
        suit.visible = value === 'wine';
        for (const mesh of original) mesh.visible = !suit.visible;
    };
}

export function attachOutfit(model, suit) {
    return switchOutfit(model, attachPiece(model, suit));
}

export async function loadOutfit(model) {
    return switchOutfit(model, await loadPiece(model, 'MetallicWine'));
}

export async function setupWardrobe(model, select, render = () => {}) {
    try {
        const change = await loadOutfit(model);
        const choose = value => {
            select.value = value === 'wine' ? 'wine' : 'original';
            change(select.value);
        };
        select.addEventListener('change', () => {
            choose(select.value);
            render();
        });
        select.disabled = false;
        choose(select.value);
        return choose;
    } catch (error) {
        console.error(error);
        select.value = 'original';
        select.disabled = true;
        select.title = 'Bodysuit konnte nicht geladen werden.';
        return () => {};
    }
}
