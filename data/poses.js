// heelContact stores left/right ankle XYZ and lower leg Z rotations in degrees.
// Gallery poses are individual samples of the Rigify action, numbered as in Blender.
export const fullPoses = {
    'Back Hook Spin': { frame: 4, heelKneeExtension: 16 },
    'Hello Boys (Wrist Sit)': { frame: 5 },
    'Bird of Paradise': { frame: 3 },
    'Forearm Stand': { frame: 6 },
    'Pole Sit': { frame: 7 },
    'Peter Pan': { frame: 2 },
    'Jasmine': { frame: 8 },
    'Cupid': { frame: 15, heelFrame: 9 },
    'Ayesha': { frame: 10 },
    'Chair Spin': { frame: 13 },
    'Front Hook Spin': { frame: 14 },
    'Fireman Spin': { frame: 16, heelContact: [[0,-11,0,-.4],[0,11,0,.4]] },
    'Crucifix': { frame: 17, heelContact: [[0,0,0,0],[0,0,-3,-.55]] },
    'Inverted Crucifix': { frame: 18, heelContact: [[0,0,0,0],[0,0,3,.55]] },
    'Chopper': { frame: 11 },
    'Butterfly': { frame: 12 },
    'Extended Butterfly': { frame: 19, heelContact: [[-2,0,0,-.58],[0,0,0,0]] },
    'Inverted Pencil': { frame: 20 },
    'Martini': { frame: 21 },
    'Outside Leg Hang': { frame: 22 }
};

export function poseForFootwear(pose, style) {
    return pose.heelFrame && (style==='classic' || style==='overknee')
        ? {...pose, frame:pose.heelFrame} : pose;
}
