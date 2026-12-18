import { test } from 'node:test';
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { fullPoses, fullPosesR2 } from './poses.js';

test('R2 ist ein getrennter Prüfstand mit sechs neuen Rigify-Samples',()=>{
    const changed=Object.keys(fullPoses).filter(k=>fullPoses[k].frame!==fullPosesR2[k].frame);
    assert.deepEqual(changed,['Chair Spin','Front Hook Spin','Fireman Spin','Crucifix','Inverted Crucifix','Butterfly']);
    assert.deepEqual(changed.map(k=>fullPosesR2[k].frame),[22,23,24,25,26,28]);
});
test('R2: numerische Grundhaltungen ohne Schuhkorrektur, keine Freigabeprüfung',()=>{
    execFileSync(process.execPath,[fileURLToPath(new URL('./review-r2.mjs',import.meta.url)),'--assert-core'],{stdio:'pipe'});
});

