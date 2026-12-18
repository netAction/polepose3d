import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createCharacter, modelUrl } from '../../assets/models/character.js?v=wardrobe8';
import { createStage, stageHeight } from '../../assets/stage.js';
import { fullPoses as stablePoses, fullPosesR2, fullPosesR3, fullPosesR4 } from '../../data/poses.js?v=frontWrist1';
const review = new URLSearchParams(location.search).get('review');
const fullPoses = review === 'r4' ? fullPosesR4 : review === 'r3' ? fullPosesR3 : review === 'r2' ? fullPosesR2 : stablePoses;
if (['r2','r3','r4'].includes(review)) document.title = review.toUpperCase()+'-Prüfstand | Pole Pose 3D';
import { setupLooks } from './looks.js?v=pony1';
import { reflectionStudio } from './finish.js';
import { createHeels } from '../../assets/models/heels.js?v=gallery-r3b';
import { createBun } from '../../assets/models/bun.js?v=pony2';
import { createPortrait } from './portrait.js?v=skin2';
import { setupStudio } from './studio.js?v=room2';
import { contactShading } from './contact-shading.js?v=room2';

const canvas = document.querySelector('canvas');
const select = document.querySelector('#pose');
const status = document.querySelector('#status');

async function startViewer() {
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    const scene = new THREE.Scene();
    const envMap = reflectionStudio();
    const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(.022, .022, 4, 64),
        new THREE.MeshStandardMaterial({ color: 0xf3f6ff, roughness: .105, metalness: .99, envMap })
    );
    pole.position.y = stageHeight + 2;
    const lights=setupStudio(scene, renderer, createStage(), pole);

    // A long lens keeps near and far limbs in proportion.
    const camera=new THREE.PerspectiveCamera(28,1,.04,35);
    const draw=contactShading(renderer,scene,camera);
    const rig = createCharacter(await new GLTFLoader().loadAsync(modelUrl.href+'?v=frontWrist1'),envMap);
    scene.add(rig.character);
    rig.apply({frame:1},'sport');
    const controls = new OrbitControls(camera, canvas);
    controls.minDistance=.95;
    controls.maxDistance=7.8;
    const render=()=>draw(lights.orient(camera,controls.target));
    const look=document.querySelector('#wardrobe form');
    const syncLight=()=>lights.select(look.elements.light.value);
    const syncEnvironment=()=>lights.environment(look.elements.world.value,look.elements.backdrop.value);
    function updateWorld() {
        syncEnvironment();
        const pitch=({golden:.025,neon:.06})[look.elements.world.value] ?? Math.atan2(.99,4.8);
        if(pitch!==tilt) {
            // Keep a manually chosen viewpoint while updating the double-click view.
            const moved=camera.position.distanceTo(controls.position0)>.001 ||
                controls.target.distanceTo(controls.target0)>.001;
            const eye=camera.position.clone(), focus=controls.target.clone();
            tilt=pitch;
            framePose();
            if(moved) {
                camera.position.copy(eye);
                controls.target.copy(focus);
                controls.update();
            }
            resize();
        } else render();
    }
    look.addEventListener('input',event=>{
        if (['world','backdrop'].includes(event.target.name)) updateWorld();
    });
    look.addEventListener('reset',()=>requestAnimationFrame(updateWorld));
    look.elements.light.forEach(input=>input.addEventListener('change',()=>{
        syncLight();
        render();
    }));

    // Measure visible, posed vertices once per pose, including shoes and hair.
    // The box is aligned with the starting camera, independent of the pole.
    let tilt=Math.atan2(.99,4.8);
    const distance=4.9;
    const extent=new THREE.Vector3();
    function framePose() {
        const bounds=new THREE.Box3();
        const point=new THREE.Vector3();
        const view=new THREE.Matrix4().makeRotationX(tilt);
        const matrix=new THREE.Matrix4();
        rig.character.updateMatrixWorld(true);
        rig.character.traverseVisible(mesh=>{
            if (!mesh.isMesh) return;
            matrix.multiplyMatrices(view,mesh.matrixWorld);
            for (let i=0;i<mesh.geometry.attributes.position.count;i++) {
                mesh.getVertexPosition(i,point);
                bounds.expandByPoint(point.applyMatrix4(matrix));
            }
        });
        bounds.getSize(extent);
        bounds.getCenter(controls.target).applyMatrix4(view.invert());
        camera.position.set(0,0,distance).applyMatrix4(view).add(controls.target);
        controls.update();
        controls.saveState();
    }
    controls.addEventListener('change', render);
    canvas.addEventListener('dblclick', () => controls.reset());

    const heels = createHeels(rig, envMap);
    const bun = createBun(rig);
    const portrait = createPortrait(rig);

    function resize() {
        const { clientWidth: w, clientHeight: h } = canvas;
        if (!w || !h) return;
        camera.aspect=w/h;
        // Reserve room for the floating controls and the nearer limbs.
        const usableHeight=Math.min(.81,Math.max(.55,1-146/h));
        const half=.5*Math.max(extent.y/usableHeight,extent.x/(.84*camera.aspect))
            *distance/(distance-extent.z*.5);
        camera.fov=THREE.MathUtils.radToDeg(2*Math.atan(half/4.9));
        camera.updateProjectionMatrix();
        renderer.setSize(w, h, false);
        render();
    }

    for (const name of Object.keys(fullPoses)) select.add(new Option(name, name));
    const requested = new URLSearchParams(location.search).get('pose');
    if (Object.hasOwn(fullPoses, requested)) select.value = requested;
    let framedPose,framedHair;
    const show = setupLooks(rig, {heels,bun,portrait}, () => {
        // Include newly created garments and accessories after each change.
        rig.character.traverse(node=>{
            if(node.isMesh) node.receiveShadow=node.castShadow=true;
        });
        renderer.shadowMap.needsUpdate = true;
        syncLight();
        syncEnvironment();
        const changedHair=framedHair!==look.elements.hairstyle.value;
        framedHair=look.elements.hairstyle.value;
        if (framedPose !== select.value || (changedHair &&
            camera.position.distanceTo(controls.position0)<.001 &&
            controls.target.distanceTo(controls.target0)<.001)) {
            framedPose=select.value;
            framePose();
            resize();
        } else render();
    });
    select.addEventListener('change', () => show(fullPoses[select.value]));
    show(fullPoses[select.value]);
    new ResizeObserver(resize).observe(canvas);
    select.disabled = false;
    status.hidden = true;
}

startViewer().catch(error => {
    console.error(error);
    status.textContent = 'Die 3D-Ansicht konnte nicht geladen werden.';
});
