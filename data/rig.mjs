import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { Vector3 } from '../vendor/three/three.module.js';
import { createCharacter, modelUrl } from '../assets/models/character.js';

export const pole = { radius: .022, bottom: .15, top: 4.15, sides: 64 };

export async function loadRig(source = modelUrl) {
    const hooks = registerHooks({
        resolve(name, context, next) {
            return next(name === 'three' ? new URL('../vendor/three/three.module.js', import.meta.url).href : name, context);
        }
    });
    const { GLTFLoader } = await import('../vendor/three/addons/loaders/GLTFLoader.js').finally(() => hooks.deregister());
    const rig = createCharacter(await new GLTFLoader().parseAsync(Uint8Array.from(readFileSync(source)).buffer, ''));
    rig.position = name => rig.bones[name].getWorldPosition(new Vector3());
    rig.vertices = mesh => Array.from({length: mesh.geometry.attributes.position.count}, (_,i) =>
        mesh.getVertexPosition(i,new Vector3()).applyMatrix4(mesh.matrixWorld));
    rig.reset = () => rig.apply({frame:1}, 'sport');
    rig.reset();
    return rig;
}
