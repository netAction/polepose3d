import * as THREE from '../vendor/three/three.module.js';

// Maße in Metern, eine Kante zeigt in der Startansicht nach vorn.
export const stageHeight = 0.15;
const sides = 8;
const radius = 0.8;
const deckRadius = radius - 0.006;

export function createStage({ grid = false } = {}) {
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
    if (grid) stage.add(createGrid());
    return stage;
}

// Das 10-cm-Raster des Editors endet an den acht Außenkanten.
function createGrid() {
    const points = [], colors = [];
    const apothem = deckRadius * Math.cos(Math.PI / sides);
    const steps = Math.floor(apothem * 10);
    const axis = new THREE.Color(0x00ffcc);
    const line = new THREE.Color(0x90959c);
    for (let i = -steps; i <= steps; i++) {
        const d = i / 10;
        const color = i === 0 ? axis : line;
        const extent = Math.min(apothem, Math.SQRT2 * apothem - Math.abs(d));
        points.push(d, 0, -extent, d, 0, extent, -extent, 0, d, extent, 0, d);
        for (let j = 0; j < 4; j++) colors.push(...color.toArray());
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    const grid = new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({
        vertexColors: true, transparent: true, opacity: 0.32, depthWrite: false
    }));
    grid.position.y = stageHeight + 0.001;
    return grid;
}
