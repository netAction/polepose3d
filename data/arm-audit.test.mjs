import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { auditArms } from './arm-audit.mjs';

test('Galerie – Schultergürtel, Oberarmkontur, Ellenbogenspitzen, Armdrehungen und Überschneidungen beidseits',async()=>{
    const known=JSON.parse(readFileSync(new URL('./arm-findings.json',import.meta.url)));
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
