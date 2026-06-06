export const boneConfig = {
    'spine': {
        name: 'Model',
        selectableInUI: true,
        limits: { x: [-3.14, 3.14], y: [-3.14, 3.14], z: [-3.14, 3.14] },
        links: []
    },

    'spine003': {
        name: 'Unterer Rücken', selectableInUI: true,
        limits: { x: [-4, 4], y: [-4, 4], z: [-4, 4] },
        links: [
            { id: 'spine001', sourceAxis: 'x', targetAxis: 'x', weight: 1.0 },
            { id: 'spine002', sourceAxis: 'x', targetAxis: 'x', weight: 1.0 },
            { id: 'pelvisL', sourceAxis: 'x', targetAxis: 'x', weight: 0.1 },
            { id: 'pelvisR', sourceAxis: 'x', targetAxis: 'x', weight: 0.1 }
        ]
    },
    'spine001': { name: 'Wirbel 1', selectableInUI: false },
    'spine002': { name: 'Wirbel 2', selectableInUI: false },

    'spine006': {
        name: 'Kopf',
        selectableInUI: true,
        limits: { x: [-0.51, 0.17], y: [-1.30, 1.30], z: [-0.90, 0.90] },
        links: [
            { id: 'spine004', sourceAxis: 'x', targetAxis: 'x', weight: 1.00 },
            { id: 'spine005', sourceAxis: 'x', targetAxis: 'x', weight: 1.00 }
        ]
    },
    'spine004': { name: 'Wirbel 4', selectableInUI: false },
    'spine005': { name: 'Wirbel 5', selectableInUI: false },

    // Beine
    'thighL': {
        name: 'Oberschenkel (L)',
        selectableInUI: true,
        limits: { x: [-4.00, 4.00], y: [-1.1, 0.3], z: [-1.77, 0.20] },
        links: [
            { id: 'pelvisL', sourceAxis: 'x', targetAxis: 'x', weight: 0.3 },
            { id: 'pelvisL', sourceAxis: 'z', targetAxis: 'y', weight: 0.1 },
        ]
    },
    'thighR': {
        name: 'Oberschenkel (R)',
        selectableInUI: true,
        limits: { x: [-4.00, 4.00], y: [-0.3, 1.1], z: [-0.20, 1.77] },
        links: [
            { id: 'pelvisR', sourceAxis: 'x', targetAxis: 'x', weight: 0.3 },
            { id: 'pelvisR', sourceAxis: 'z', targetAxis: 'z', weight: 0.1 },
        ]
    },
    'shinL': {
        name: 'Knie (L)',
        selectableInUI: true,
        limits: { x: [0.18, 2.43], y: [-0.01, -0.01], z: [-0.02, -0.02] },
        links: []
    },
    'shinR': {
        name: 'Knie (R)',
        selectableInUI: true,
        limits: { x: [0.18, 2.43], y: [0.01, 0.01], z: [0.02, 0.02] },
        links: []
    },

    'footL': {
        name: 'Fuß (L)',
        selectableInUI: true,
        limits: { x: [-4, 4], y: [-4.0, 4], z: [-4, 4] },
        links: []
    },
    'heel02L': { name: 'Ferse (L)', selectableInUI: false },
    'footR': {
        name: 'Fuß (R)',
        selectableInUI: true,
        limits: { x: [-4, 4], y: [-4.0, 4], z: [-4, 4] },
        links: []
    },
    'heel02R': { name: 'Ferse (R)', selectableInUI: false },

    'toeL': {
        name: 'Zehen (L)',
        selectableInUI: true,
        limits: { x: [2.16, 2.97], y: [0.00, 0.00], z: [-3.14, -3.14] },
        links: []
    },
    'toeR': {
        name: 'Zehen (R)',
        selectableInUI: true,
        limits: { x: [2.16, 2.97], y: [0.00, 0.00], z: [-3.14, -3.14] },
        links: []
    },

    // Arme
    'upper_armL': {
        name: 'Oberarm (L)',
        selectableInUI: true,
        limits: { x: [-4, 4], y: [-4, 4], z: [-4, 4] },
        links: [
            { id: 'shoulderL', sourceAxis: 'x', targetAxis: 'x', weight: 0.15 },
            { id: 'breastL', sourceAxis: 'x', targetAxis: 'z', weight: -0.1 },
            { id: 'shoulderL', sourceAxis: 'y', targetAxis: 'x', weight: 0.05 },
            { id: 'shoulderL', sourceAxis: 'z', targetAxis: 'z', weight: 0.30 },
            { id: 'breastL', sourceAxis: 'z', targetAxis: 'x', weight: -0.1 },
        ]
    },
    'shoulderL': { name: 'Schulterblatt (L)', selectableInUI: false },
    'breastL': { name: 'Brustkorb (L)', selectableInUI: false },
    'upper_armR': {
        name: 'Oberarm (R)', selectableInUI: true,
        limits: { x: [-4, 4], y: [-4.0, 4], z: [-4, 4] },
        links: [
            { id: 'shoulderR', sourceAxis: 'x', targetAxis: 'x', weight: 0.15 },
            { id: 'breastR', sourceAxis: 'x', targetAxis: 'z', weight: 0.1 },
            { id: 'shoulderR', sourceAxis: 'y', targetAxis: 'x', weight: 0.05 },
            { id: 'shoulderR', sourceAxis: 'z', targetAxis: 'z', weight: 0.30 },
            { id: 'breastR', sourceAxis: 'z', targetAxis: 'x', weight: 0.1 },
        ]
    },
    'shoulderR': { name: 'Schulterblatt (R)', selectableInUI: false },
    'breastR': { name: 'Brustkorb (R)', selectableInUI: false },

    'forearmL': {
        name: 'Ellenbogen (L)',
        selectableInUI: true,
        order: 'XZY',
        hideRings: ['y'],
        limits: { x: [0.02, 2.3], y: [-2.00, 2.00], z: [0.07, 0.07] },
        links: []
    },
    'forearmR': {
    name: 'Ellenbogen (R)',
    selectableInUI: true,
    order: 'XZY',
    hideRings: ['y'],
    limits: { x: [0.02, 2.3], y: [-2.00, 2.00], z: [0.07, 0.07] },
    links: []
    },

    // Hände
    'handL': {
        name: 'Hand (L)', selectableInUI: true,
        order: 'XZY',
        limits: { x: [-4, 4], y: [-4.0, 4], z: [-4, 4] },
        links: [
            { id: 'forearmL', sourceAxis: 'y', targetAxis: 'y', weight: 0.5 },
            { id: 'handL001', type: 'glue' }
        ]
    },
    'handL001': { name: 'Hand/Daumen (L)', selectableInUI: false },

    'handR': {
        name: 'Hand (R)', selectableInUI: true,
        order: 'XZY',
        limits: { x: [-4, 4], y: [-4.0, 4], z: [-4, 4] },
        links: [
            { id: 'forearmR', sourceAxis: 'y', targetAxis: 'y', weight: 0.5 },
            { id: 'handR001', type: 'glue' }
        ]
    },
    'handR001': { name: 'Hand/Daumen (R)', selectableInUI: false },

    'fingerL': {
        name: 'Daumengrundgelenk (L)',
        selectableInUI: true,
        order: 'XZY',
                limits: { x: [-4, 4], y: [-4.0, 4], z: [-4, 4] },

//        limits: { x: [-0.87, 0.24], y: [-0.53, -0.53], z: [-3.14, -0.48] },
        links: []
    },
    'fingerR': {
        name: 'Daumengrundgelenk (R)',
        selectableInUI: true,
        order: 'XZY',
        limits: { x: [-0.69, 0.28], y: [-0.53, -0.53], z: [-0.08, 1.02] },
        links: []
    },

    'fingerL001': {
        name: 'Daumen (L)',
        selectableInUI: true,
        limits: { x: [0.19, 0.19], y: [0.61, 0.61], z: [-0.45, 0.8] },
        links: [
            { id: 'fingerL002', sourceAxis: 'z', targetAxis: 'z', weight: 1.00 }
        ]
    },
    'fingerL002': { name: 'Daumen 2 (L)', selectableInUI: false },

    'fingerR001': {
        name: 'Daumen (R)',
        selectableInUI: true,
        limits: { x: [0.19, 0.19], y: [-0.61, -0.61], z: [-0.8, 0.45] },
        links: [
            { id: 'fingerR002', sourceAxis: 'z', targetAxis: 'z', weight: 1.00 }
        ]
    },
    'fingerR002': { name: 'Daumen 2 (R)', selectableInUI: false },

    'fingerL003': {
        name: 'Finger (L)',
        selectableInUI: true,
        limits: { x: [-1.6, 0.2], y: [0.03, 0.03], z: [0.00, 0.00] },
        links: [
            { id: 'fingerL004', sourceAxis: 'x', targetAxis: 'x', weight: 1.00 },
            { id: 'fingerL005', sourceAxis: 'x', targetAxis: 'x', weight: 1.00 }
        ]
    },
    'fingerL004': { name: 'Finger 4 (L)', selectableInUI: false },
    'fingerL005': { name: 'FInger 5 (L)', selectableInUI: false },
    'fingerR003': {
        name: 'Finger (R)',
        selectableInUI: true,
        limits: { x: [-1.6, 0.2], y: [-0.03, -0.03], z: [0.00, 0.00] },
        links: [
            { id: 'fingerR004', sourceAxis: 'x', targetAxis: 'x', weight: 1.00 },
            { id: 'fingerR005', sourceAxis: 'x', targetAxis: 'x', weight: 1.00 }
        ]
    },
    'fingerR004': { name: 'Finger 4 (R)', selectableInUI: false },
    'fingerR005': { name: 'FInger 5 (R)', selectableInUI: false },

    // Universell
    'pelvisL': { name: 'Beckenmuskel (L)', selectableInUI: false },
    'pelvisR': { name: 'Beckenmuskel (R)', selectableInUI: false },
};