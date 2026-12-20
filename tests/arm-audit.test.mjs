import test from 'node:test';
import assert from 'node:assert/strict';
import { auditArms } from '../tools/arm-audit.mjs';

test('Galerie – Schultergürtel, Oberarmkontur, Ellenbogenspitzen, Armdrehungen und Überschneidungen beidseits',async()=>{
    // Maximum intersecting triangle pairs per region. Other arms require zero.
    const known={
        'Bird of Paradise L':{armPairs:4,shoulderPairs:30},
        'Bird of Paradise R':{shoulderPairs:21},
        'Peter Pan L':{armPairs:26,shoulderPairs:31},
        'Cupid R':{shoulderPairs:13},
        'Cupid Heels R':{shoulderPairs:13},
        'Chopper L':{armPairs:55,shoulderPairs:51},
        'Chopper R':{armPairs:64,shoulderPairs:36}
    };
    const current=await auditArms();
    const regressions=[];
    for (const [arm,metrics] of Object.entries(current)) {
        for (const [key,value] of Object.entries(metrics)) {
            // Only documented surface contacts may remain. No rotation exemptions.
            if (!key.endsWith('Pairs') || value>(known[arm]?.[key]??0))
                regressions.push({arm,key,value});
        }
    }
    assert.deepEqual(regressions,[]);
    for (const s of ['L','R']) assert.equal(current['Butterfly '+s],undefined);
});
