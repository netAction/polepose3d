import * as THREE from 'three';
import { boneConfig } from '../bone_config.js';

export class PoseEngine {
    constructor() {
        this.allBones = {};
        this.initialRotations = {};
        this.heelsActive = true;
    }

    enforceLimits(bone, configName) {
        const conf = boneConfig[configName];
        if (!conf || !conf.limits) return;
        ['x', 'y', 'z'].forEach(axis => {
            const lim = conf.limits[axis];
            if (lim) bone.rotation[axis] = THREE.MathUtils.clamp(bone.rotation[axis], Math.min(lim[0], lim[1]), Math.max(lim[0], lim[1]));
        });
    }

    calculateDelta(current, init) { return Math.atan2(Math.sin(current - init), Math.cos(current - init)); }

    updateAllCorrectiveBones() {
        if (this.heelsActive) {
            if (this.allBones['toeL']) this.allBones['toeL'].rotation.set(2.163, 0, -3.14);
            if (this.allBones['toeR']) this.allBones['toeR'].rotation.set(2.163, 0, -3.14);
        }

        Object.keys(boneConfig).forEach(boneName => {
            if(boneConfig[boneName] && !boneConfig[boneName].selectableInUI && this.allBones[boneName]) {
                const init = this.initialRotations[boneName];
                this.allBones[boneName].rotation.set(init.x, init.y, init.z);
            }
        });

        const accumulatedDeltas = {}; const drivenAxes = {}; 
        Object.keys(this.allBones).forEach(n => { accumulatedDeltas[n] = { x:0, y:0, z:0 }; drivenAxes[n] = { x:false, y:false, z:false }; });

        Object.keys(boneConfig).forEach(masterName => {
            const config = boneConfig[masterName];
            if (!config || !config.links || !config.selectableInUI) return;
            const masterBone = this.allBones[masterName]; const masterInit = this.initialRotations[masterName];
            if (!masterBone || !masterInit) return;

            const delta = {
                x: this.calculateDelta(masterBone.rotation.x, masterInit.x),
                y: this.calculateDelta(masterBone.rotation.y, masterInit.y),
                z: this.calculateDelta(masterBone.rotation.z, masterInit.z)
            };

            config.links.forEach(link => {
                if (link.type === 'glue') accumulatedDeltas[link.id].glueMaster = masterName;
                else if (accumulatedDeltas[link.id]) {
                     accumulatedDeltas[link.id][link.targetAxis] += (delta[link.sourceAxis] * link.weight);
                     drivenAxes[link.id][link.targetAxis] = true;
                }
            });
        });

        Object.keys(accumulatedDeltas).forEach(slaveName => {
            const deltas = accumulatedDeltas[slaveName]; const slaveBone = this.allBones[slaveName]; const slaveInit = this.initialRotations[slaveName];
            if (!slaveBone || !slaveInit) return;

            if (deltas.glueMaster) {
                const masterBone = this.allBones[deltas.glueMaster]; const masterInit = this.initialRotations[deltas.glueMaster];
                const mInitQuat = new THREE.Quaternion().setFromEuler(new THREE.Euler(masterInit.x, masterInit.y, masterInit.z, masterBone.rotation.order));
                const deltaQuat = masterBone.quaternion.clone().multiply(mInitQuat.invert());
                const sInitQuat = new THREE.Quaternion().setFromEuler(new THREE.Euler(slaveInit.x, slaveInit.y, slaveInit.z, slaveBone.rotation.order));
                slaveBone.quaternion.copy(deltaQuat.multiply(sInitQuat));
                this.enforceLimits(slaveBone, slaveName);
            } else {
                 if (drivenAxes[slaveName].x) slaveBone.rotation.x = slaveInit.x + deltas.x;
                 if (drivenAxes[slaveName].y) slaveBone.rotation.y = slaveInit.y + deltas.y;
                 if (drivenAxes[slaveName].z) slaveBone.rotation.z = slaveInit.z + deltas.z;
                 if (drivenAxes[slaveName].x || drivenAxes[slaveName].y || drivenAxes[slaveName].z) this.enforceLimits(slaveBone, slaveName);
            }
        });
    }
}