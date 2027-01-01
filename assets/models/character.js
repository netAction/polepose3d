import * as THREE from '../../vendor/three/three.module.js';
import { dressForm } from './tailor.js';
import { polewear, cuts } from './polewear.js?gigiFold';
import { wineSuit } from './wine.js?wineGusset';

export const modelUrl = new URL('./RealisticFemale.glb?spinShoulders', import.meta.url);

// The corrective shape is sculpted in posed space. Its bind-space normals
// can point inwards after skinning. Rebuild them once before GPU upload.
function correctiveNormals(meshes,name) {
    const minY=/^Arm contour 1[34]$/.test(name) ? .30 : .76;
    const lowerBody=name==='Flexion binding';
    const V=THREE.Vector3, shared=new Map(), updates=[];
    for (const mesh of meshes) {
        const k=mesh.morphTargetDictionary?.[name];
        if (k===undefined || mesh.morphTargetInfluences[k]<.99) continue;
        const {attributes:{position,normal},index,morphAttributes}=mesh.geometry;
        const delta=morphAttributes.normal[k], n=new V();
        const vertices=[];
        for (let i=0;i<position.count;i++) {
            const y=position.getY(i);
            if (lowerBody ? y<.20 || y>1.24 : y<minY || y>1.46) continue;
            const key=new V().fromBufferAttribute(position,i).toArray().join('/');
            if (!shared.has(key)) shared.set(key,{p:mesh.getVertexPosition(i,new V()),sum:new V()});
            const vertex=vertices[i]=shared.get(key);
            // The whole hip bends with the skeleton, including vertices with no
            // shape delta. Use the posed surface across material seams as well.
            const smooth=THREE.MathUtils.smoothstep;
            const hip=lowerBody ? smooth(y,.62,.73)*(1-smooth(y,.98,1.08))*
                (1-smooth(Math.abs(position.getX(i)),.18,.23)) : 0;
            const blend=n.fromBufferAttribute(delta,i).lengthSq()>0 ? 1 : hip;
            if (hip) vertex.hip=hip;
            if (blend) updates.push({mesh,i,vertex,normal,delta,blend});
        }
        for (let i=0;i<index.count;i+=3) {
            const a=vertices[index.getX(i)], b=vertices[index.getX(i+1)], c=vertices[index.getX(i+2)];
            if (!a || !b || !c) continue;
            THREE.Triangle.getNormal(a.p,b.p,c.p,n);
            a.sum.add(n); b.sum.add(n); c.sum.add(n);
        }
    }
    for (const {mesh,i,vertex,normal,delta,blend} of updates) {
        if (!vertex.sum.lengthSq()) continue;
        const zero=mesh.applyBoneTransform(i,new V());
        const axis=(x,y,z)=>mesh.applyBoneTransform(i,new V(x,y,z)).sub(zero);
        const inverse=new THREE.Matrix4().makeBasis(axis(1,0,0),axis(0,1,0),axis(0,0,1)).invert();
        const n=vertex.sum.clone().transformDirection(inverse).sub(new V().fromBufferAttribute(normal,i));
        // Simultaneous morphs add their normal deltas, even on unshifted
        // vertices. Account for the arm target already evaluated on this pose.
        if (vertex.hip) {
            const arm=mesh.morphTargetDictionary['Arm contour 21'];
            if (arm!==undefined) n.sub(new V().fromBufferAttribute(mesh.geometry.morphAttributes.normal[arm],i));
        }
        n.multiplyScalar(blend);
        delta.setXYZ(i,n.x,n.y,n.z);
    }
}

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
        throw new Error('Incomplete Rigify model');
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
            // Restore shear lost when glTF decomposes the spine into TRS.
            const matrices=bones['DEF-spine'].parent.userData.spineMatrices?.[frame];
            for (let i=1;i<=4;i++) {
                const bone=bones['DEF-spine00'+i];
                bone.matrixAutoUpdate=!matrices;
                if (matrices) {
                    bone.matrix.fromArray(matrices,(i-1)*16);
                    bone.matrixWorldNeedsUpdate=true;
                }
            }
        }
        // Outfit geometry is local to the character, independent of camera orbit.
        character.matrixWorld.identity();
        scene.updateMatrixWorld(true);
        character.dispatchEvent({type:'posed',frame});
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
    // Prepare each corrective before the first GPU upload.
    const contours=[[4,'Raised arm contour'],[12,'Butterfly shoulder']];
    for (const name of Object.keys(torso[0].morphTargetDictionary??{})) {
        const match=/^Arm contour (\d+)$/.exec(name);
        if (match) contours.push([Number(match[1]),name]);
    }
    contours.push([21,'Flexion binding']);
    for (const [frame,name] of contours) {
        if (times.length<frame || !torso.some(m=>m.morphTargetDictionary?.[name]!==undefined)) continue;
        apply({frame},'sport');
        correctiveNormals(torso,name);
    }
    apply({frame:1},'sport');
    return { character, bones, meshes, torso, skin, sport, apply, times, fittingForm, fitClothes,
        get outfit() { return selected; }, get suit() { return wine?.suit; } };
}
