import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createCharacter, modelUrl } from '../../assets/models/character.js?v=wardrobe8';
import { createStage, stageHeight } from '../../assets/stage.js';
import { fullPoses as stablePoses, fullPosesR2, fullPosesR3, fullPosesR4 } from '../../data/poses.js?v=gallery-r4b';
const review = new URLSearchParams(location.search).get('review');
const fullPoses = review === 'r4' ? fullPosesR4 : review === 'r3' ? fullPosesR3 : review === 'r2' ? fullPosesR2 : stablePoses;
if (['r2','r3','r4'].includes(review)) document.title = review.toUpperCase()+'-Prüfstand | Pole Pose 3D';
import { setupLooks } from './looks.js?v=wardrobe6';
import { reflectionStudio } from './finish.js';
import { createHeels } from '../../assets/models/heels.js?v=gallery-r3b';
import { createBun } from '../../assets/models/bun.js';
import { createPortrait } from './portrait.js?v=skin2';
import { setupStudio } from './studio.js?v=light2';
import { contactShading } from './contact-shading.js';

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
    const rig = createCharacter(await new GLTFLoader().loadAsync(modelUrl.href+'?v=gallery-r4b'),envMap);
    scene.add(rig.character);
    rig.apply({frame:1},'sport');
    const controls = new OrbitControls(camera, canvas);
    controls.minDistance=.95;
    controls.maxDistance=7.8;
    controls.target.set(0,1.14,0);
    camera.position.set(0,2.13,4.8);
    const render=()=>draw(lights.orient(camera,controls.target));
    const lighting=document.querySelector('#lighting');
    lighting.addEventListener('change',()=>{
        lights.select(lighting.elements.light.value);
        render();
    });
    lights.select(lighting.elements.light.value);
    controls.update();
    controls.saveState();
    controls.addEventListener('change', render);
    canvas.addEventListener('dblclick', () => controls.reset());

    const heels = createHeels(rig, envMap);
    const bun = createBun(rig);
    const portrait = createPortrait(rig);

    function resize() {
        const { clientWidth: w, clientHeight: h } = canvas;
        if (!w || !h) return;
        camera.aspect=w/h;
        const half=1.26*Math.max(1,h/w);
        camera.fov=THREE.MathUtils.radToDeg(2*Math.atan(half/4.9));
        camera.updateProjectionMatrix();
        renderer.setSize(w, h, false);
        render();
    }

    for (const name of Object.keys(fullPoses)) select.add(new Option(name, name));
    const requested = new URLSearchParams(location.search).get('pose');
    if (Object.hasOwn(fullPoses, requested)) select.value = requested;
    const show = setupLooks(rig, {heels,bun,portrait}, () => {
        // Include newly created garments and accessories after each change.
        rig.character.traverse(node=>{
            if(node.isMesh) node.receiveShadow=node.castShadow=true;
        });
        renderer.shadowMap.needsUpdate = true;
        render();
    });
    select.addEventListener('change', () => show(fullPoses[select.value]));
    show(fullPoses[select.value]);
    resize();
    new ResizeObserver(resize).observe(canvas);
    select.disabled = false;
    status.hidden = true;
}

startViewer().catch(error => {
    console.error(error);
    status.textContent = 'Die 3D-Ansicht konnte nicht geladen werden.';
});
