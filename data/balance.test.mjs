import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Line3, Vector3 } from '../vendor/three/three.module.js';
import { createHeels } from '../assets/models/heels.js';
import { triangleGaps } from './geometry.mjs';
import { preparePoleCheck } from './pole-contacts.mjs';
import { loadRig, pole } from './rig.mjs';
import { fullPoses, poseForFootwear } from './poses.js';

const rig = await loadRig();
const heels = createHeels(rig);
const point = name => rig.position('DEF-'+name);
const direction = (from,to) => point(to).sub(point(from));
const degrees = (a,b) => a.angleTo(b)*180/Math.PI;
const bend = (a,b,c) => degrees(direction(a,b),direction(b,c));

function measure(key) {
    if (key === 'soleGap') {
        const sole = heels.pair[0].parts[0];
        return 1000*Math.min(...triangleGaps(sole,rig.vertices(sole),pole));
    }
    if (key === 'split') return degrees(direction('thighL','footL'),direction('thighR','footR'));
    if (key.startsWith('knee') || key.startsWith('elbow')) {
        const chain = key.startsWith('knee') ? ['thigh','shin','foot'] : ['upper_arm','forearm','hand'];
        return bend(...chain.map(name => name+key.at(-1)));
    }
    const coords = key.split(' - ').map(token => {
        const [name,axis] = token.split('.');
        return point(name)[axis]*1000;
    });
    return coords.reduce((a,b) => a-b);
}

for (const name of ['Cupid','Ayesha']) {
    const revision=name==='Cupid'?'r2':'r1';
    const path = new URL('./work/'+name.toLowerCase()+'/'+revision+'/rigify-a/',import.meta.url);
    const { targets, poleContacts } = JSON.parse(readFileSync(new URL('targets.json',path),'utf8'));
    const candidate = JSON.parse(readFileSync(new URL('candidate.json',path),'utf8'));
    const pose = fullPoses[name];
    test(name+' · geprüfter Frame und vollständige Kontaktflächen', () => {
        assert.deepEqual(pose,candidate.pose);
        assert.equal(poleContacts.length,name==='Cupid'?3:6);
        for (const shoes of [false,true]) {
            heels.release();
            const fitted=poseForFootwear(pose,shoes?'classic':'bare');
            rig.apply(fitted,'wine');
            heels.update(fitted,shoes,'#16121b');
            const patches = poleContacts.filter(p => !shoes || p.id!=='L-forefoot');
            const result = preparePoleCheck(rig,patches)();
            assert.ok(result.depthCheckPassed,JSON.stringify(result));
            for (const {key,interval:[lo,hi]} of targets) {
                if (!shoes && key==='soleGap') continue;
                const actual = measure(key);
                assert.ok(actual>=lo && actual<=hi,key+' = '+actual);
            }
            if (name==='Cupid') {
                // Opposite faces of the same knee hook, not two contacts on one side.
                for (const [region,sign] of [['kneeBack',1],['calf',-1]]) {
                    const {mesh,triangle} = result.contacts.find(p => p.region===region);
                    const body = rig.torso.find(m => m.name===mesh);
                    // A long triangle can span both sides. Test the actual
                    // closest point of its XZ projection to the cylinder axis.
                    const vertices = [0,1,2].map(j => {
                        const id = body.geometry.index.getX(3*triangle+j);
                        return body.getVertexPosition(id,new Vector3()).applyMatrix4(body.matrixWorld).setY(0);
                    });
                    const near = vertices.map((p,j) => new Line3(p,vertices[(j+1)%3])
                        .closestPointToPoint(new Vector3(),true,new Vector3()));
                    near.sort((a,b) => a.lengthSq()-b.lengthSq());
                    assert.ok(near[0].z*sign>0,region);
                }
            }
        }
        heels.release();
    });
}
