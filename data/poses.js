// Gallery poses are individual samples of the Rigify action, numbered as in Blender.
export const fullPoses = {
    'Back Hook Spin': { frame: 8, heelKneeExtension: 16 },
    'Hello Boys (Wrist Sit)': { frame: 9 },
    'Bird of Paradise': { frame: 7 },
    'Forearm Stand': { frame: 10 },
    'Pole Sit': { frame: 11 },
    'Peter Pan': { frame: 5 },
    'Jasmine': { frame: 12 },
    'Cupid': { frame: 35, heelFrame: 13 },
    'Ayesha': { frame: 14 },
    'Chair Spin': { frame: 29 },
    'Front Hook Spin': { frame: 34 },
    'Fireman Spin': { frame: 36, heelContact: [[0,-11,0,-.4],[0,11,0,.4]] },
    'Crucifix': { frame: 37, heelContact: [[0,0,0,0],[0,0,-3,-.55]] },
    'Inverted Crucifix': { frame: 38, heelContact: [[0,0,0,0],[0,0,3,.55]] },
    'Chopper': { frame: 20 },
    'Butterfly': { frame: 21 },
    'Extended Butterfly': { frame: 39, heelContact: [[-2,0,0,-.58],[0,0,0,0]] }
};

// R2 is explicitly a review set. Unresolved geometry must not silently
// replace the default gallery. Use ?review=r2 in the viewer.
export const fullPosesR2 = {
    ...fullPoses,
    'Chair Spin': { frame: 22 },
    'Front Hook Spin': { frame: 23 },
    'Fireman Spin': { frame: 24, heelCalfSpread: [1.6, -1.7] },
    'Crucifix': { frame: 25, heelCalfSpread: [1.8, -2.5] },
    'Inverted Crucifix': { frame: 26, heelCalfSpread: [-1.8, 2.5] },
    'Butterfly': { frame: 28 }
};

// L/R ankle XYZ and lower leg Z in degrees. Inversion rotates around X.
const clamp = [[11.94,-8.75,-5.34,1.004],[-17.77,9.45,-24.65,.498]];
export const fullPosesR3 = {
    ...fullPosesR2,
    'Chair Spin': { frame: 29 },
    'Front Hook Spin': { frame: 30 },
    'Fireman Spin': { frame: 31, heelContact: [[11.03,-11.26,-8.08,.605],[-3.62,16.23,-3.09,-.36]] },
    'Crucifix': { frame: 25, heelContact: clamp },
    'Inverted Crucifix': { frame: 27, heelFrame: 32 },
    'Butterfly': { frame: 33, heelContact: [[0,0,-7,0],[0,0,0,0]] }
};

// All gallery selections share the photo-based Chopper at frame 20.
export const fullPosesR4 = fullPosesR3;

export function poseForFootwear(pose, style) {
    return pose.heelFrame && (style==='classic' || style==='overknee')
        ? {...pose, frame:pose.heelFrame} : pose;
}
