import { TransformControls } from 'three/addons/controls/TransformControls.js';
import { boneConfig } from '../bone_config.js';

export class GizmoManager {
    constructor(camera, rendererDom, orbitControls, scene, engine) {
        this.rotateGizmos = {};
        this.camera = camera;
        this.rendererDom = rendererDom;
        this.orbitControls = orbitControls;
        this.scene = scene;
        this.engine = engine;

        // Gesamtmodell-Gizmos
        this.translateGizmo = new TransformControls(camera, rendererDom);
        this.translateGizmo.setMode('translate');
        this.translateGizmo.size = 0.7;
        scene.add(this.translateGizmo);
        this.translateGizmo.addEventListener('dragging-changed', e => orbitControls.enabled = !e.value);

        this.rotateModelGizmo = new TransformControls(camera, rendererDom);
        this.rotateModelGizmo.setMode('rotate');
        this.rotateModelGizmo.setSpace('local');
        this.rotateModelGizmo.size = 0.8;
        scene.add(this.rotateModelGizmo);
        this.rotateModelGizmo.addEventListener('dragging-changed', e => orbitControls.enabled = !e.value);
    }

    createBoneGizmos() {
        Object.keys(boneConfig).forEach(boneName => {
            const conf = boneConfig[boneName];
            const bone = this.engine.allBones[boneName];
            if(conf && conf.selectableInUI && bone && boneName !== 'spine') {
                const gizmo = new TransformControls(this.camera, this.rendererDom);
                gizmo.setMode('rotate'); gizmo.setSpace('local'); gizmo.size = 0.4; 
                
                const hidden = conf.hideRings || [];
                gizmo.showX = (Math.abs(conf.limits.x[0] - conf.limits.x[1]) > 0.001) && !hidden.includes('x');
                gizmo.showY = (Math.abs(conf.limits.y[0] - conf.limits.y[1]) > 0.001) && !hidden.includes('y');
                gizmo.showZ = (Math.abs(conf.limits.z[0] - conf.limits.z[1]) > 0.001) && !hidden.includes('z');

                gizmo.addEventListener('dragging-changed', e => this.orbitControls.enabled = !e.value);
                gizmo.addEventListener('change', () => { 
                    this.engine.enforceLimits(bone, boneName); 
                    this.engine.updateAllCorrectiveBones(); 
                });

                gizmo.enabled = false; gizmo.visible = false;
                this.scene.add(gizmo);
                this.rotateGizmos[boneName] = gizmo;
            }
        });
    }

    syncMode(mode, heelsActive, characterGroup, rotationGroup) {
        const groups = {
            'body': ['spine003', 'spine006'], 
            'arms': ['upper_armL', 'upper_armR', 'forearmL', 'forearmR', 'handL', 'handR'],
            'legs': ['thighL', 'thighR', 'shinL', 'shinR', 'footL', 'footR', 'toeL', 'toeR']
        };
        const activeBones = groups[mode] || [];
        
        Object.keys(this.rotateGizmos).forEach(boneName => {
            const gizmo = this.rotateGizmos[boneName];
            if ((boneName === 'toeL' || boneName === 'toeR') && heelsActive) {
                gizmo.detach(); gizmo.enabled = false; gizmo.visible = false; return;
            }
            if (activeBones.includes(boneName)) {
                gizmo.attach(this.engine.allBones[boneName]); gizmo.enabled = true; gizmo.visible = true;
            } else {
                gizmo.detach(); gizmo.enabled = false; gizmo.visible = false;
            }
        });

        if (mode === 'body') {
            this.translateGizmo.attach(characterGroup); this.translateGizmo.enabled = true; this.translateGizmo.visible = true;
            this.rotateModelGizmo.attach(rotationGroup); this.rotateModelGizmo.enabled = true; this.rotateModelGizmo.visible = true;
        } else {
            this.translateGizmo.detach(); this.translateGizmo.enabled = false; this.translateGizmo.visible = false;
            this.rotateModelGizmo.detach(); this.rotateModelGizmo.enabled = false; this.rotateModelGizmo.visible = false;
        }
    }
}