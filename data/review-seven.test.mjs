import { test } from 'node:test';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

test('R1-Prüfstand (historisch): Kontaktflächen, Winkelintervalle und Tiefengrenzen',()=>{
    execFileSync(process.execPath,[fileURLToPath(new URL('./review-seven.mjs',import.meta.url))],{stdio:'pipe'});
});
