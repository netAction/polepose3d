// Node 24. Gleiche Module, Rotationsreihenfolgen und Korrekturen wie im Editor.
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { Group, Vector3 } from '../vendor/three/three.module.js';
import { applyPoseShape } from '../assets/models/pose-shapes.js';
import { boneConfig } from '../editor/bone_config.js';

const hooks = registerHooks({
    resolve(name, context, next) {
        return next(name === 'three' ? new URL('../vendor/three/three.module.js', import.meta.url).href : name, context);
    }
});
const { GLTFLoader } = await import('../vendor/three/addons/loaders/GLTFLoader.js');
const { PoseEngine } = await import('../editor/js/state.js');
hooks.deregister();

export const pole = { radius: 0.022, bottom: 0.15, top: 4.15, sides: 32 };
export const resetPosition = [0, 0.15, 0];
export const pivotY = 1;
export const xyz = ({ x, y, z }) => [x, y, z];

export async function loadRig() {
    const bytes = readFileSync(new URL('../assets/models/Female_Character.glb', import.meta.url));
    const { scene } = await new GLTFLoader().parseAsync(
        bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), ''
    );
    const engine = new PoseEngine();
    const root = new Group(), pivot = new Group();
    root.add(pivot);
    pivot.add(scene);
    pivot.position.y = pivotY;
    pivot.rotation.order = 'YXZ';
    scene.position.y = -pivotY;
    const bones = engine.allBones;
    const meshes = [];
    scene.traverse(node => {
        if (node.isSkinnedMesh) meshes.push(node);
        if (!node.isBone) return;
        const order = boneConfig[node.name]?.order;
        if (order) node.rotation.reorder(order);
        bones[node.name] = node;
        const { x, y, z } = node.rotation;
        engine.initialRotations[node.name] = { x, y, z };
    });

    // Absolute Werte. "editor" entspricht dem Zustand unmittelbar vor updateAllCorrectiveBones.
    // Grenzen aktiver Achsen beim Erzeugen einhalten, hier keine stillen Korrekturen.
    let activeShape;
    function apply(pose, mode) {
        if (!['editor', 'viewer'].includes(mode)) throw new Error('Modus editor oder viewer angeben');
        const { bones: values, globalPosition, globalRotation, meta } = pose;
        for (const key of Object.keys(values)) {
            if (!Object.hasOwn(bones, key)) throw new Error('Unbekannter Knochen ' + key);
        }
        function triple(v) {
            if (!xyz(v).every(Number.isFinite)) throw new Error('Ungültiger XYZ-Wert');
            return xyz(v);
        }
        root.position.set(...triple(globalPosition));
        pivot.rotation.set(...triple(globalRotation));
        engine.heelsActive = meta?.heelsActive ?? true;
        for (const mesh of meshes) {
            if (/shoes|heel|boot/i.test(mesh.name)) mesh.visible = engine.heelsActive;
        }
        for (const [name, bone] of Object.entries(bones)) {
            bone.rotation.set(...triple(Object.hasOwn(values, name) ? values[name] : engine.initialRotations[name]));
        }
        if (mode === 'editor') engine.updateAllCorrectiveBones();
        activeShape = meta?.shape;
        applyPoseShape(scene, activeShape);
        root.updateMatrixWorld(true);
    }

    function snapshot() {
        const vector = ({ x, y, z }) => ({ x, y, z });
        return {
            meta: { heelsActive: engine.heelsActive, ...(activeShape ? { shape: activeShape } : {}) },
            globalPosition: vector(root.position),
            globalRotation: vector(pivot.rotation),
            bones: Object.fromEntries(Object.entries(bones).map(([key, bone]) => [key, vector(bone.rotation)]))
        };
    }

    function vertices(mesh) {
        return Array.from({ length: mesh.geometry.attributes.position.count }, (_, i) =>
            mesh.getVertexPosition(i, new Vector3()).applyMatrix4(mesh.matrixWorld));
    }
    const position = name => bones[name].getWorldPosition(new Vector3());
    const reset = (heelsActive = true) => apply({
        meta: { heelsActive }, bones: {},
        globalPosition: new Vector3(...resetPosition), globalRotation: new Vector3()
    }, 'editor');
    reset();
    return { bones, meshes, rest: engine.initialRotations, reset, apply, snapshot, position, vertices };
}
