import * as THREE from '../vendor/three/three.module.js';

// Maße in Metern, eine Kante zeigt in der Startansicht nach vorn.
export const stageHeight = 0.15;
const sides = 8;
const radius = 0.8;
const deckRadius = radius - 0.006;

export function createStage() {
    const stage = new THREE.Group();
    stage.name = 'Stage';
    const graphite = new THREE.MeshStandardMaterial({
        color: 0x34363b, roughness: 0.8, flatShading: true
    });
    const trim = new THREE.MeshStandardMaterial({
        color: 0x92979e, roughness: 0.42, metalness: 0.45, flatShading: true
    });
    const deck = new THREE.MeshStandardMaterial({
        color: 0x46494f, roughness: 0.85, flatShading: true
    });

    function layer(top, bottom, low, high, material) {
        const geometry = new THREE.CylinderGeometry(top, bottom, high - low, sides, 1, false, Math.PI / sides);
        const mesh = new THREE.Mesh(geometry, material);
        mesh.position.y = (low + high) / 2;
        stage.add(mesh);
    }

    layer(radius, radius - 0.012, 0, 0.012, graphite);
    layer(radius, radius, 0.012, stageHeight - 0.014, graphite);
    layer(radius, radius, stageHeight - 0.014, stageHeight - 0.006, trim);
    layer(deckRadius, radius, stageHeight - 0.006, stageHeight, deck);

    const mount = new THREE.Mesh(new THREE.RingGeometry(0.022, 0.065, 48), trim);
    mount.rotation.x = -Math.PI / 2;
    mount.position.y = stageHeight + 0.0005;
    stage.add(mount);
    return stage;
}
