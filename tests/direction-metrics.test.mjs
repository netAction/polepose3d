import { test } from 'node:test';
import assert from 'node:assert/strict';
import { thighElevationDegrees, headPoleAngleDegrees, kneeOutwardMm, footConvergence, kneeLineHeadwardMm } from '../tools/direction-metrics.mjs';
const o=[0,0,0];
test('Gerichteter Oberschenkel: aufwärts, abwärts und waagerecht sind verschieden',()=>{
    assert.equal(thighElevationDegrees(o,[1,1,0]),45);
    assert.equal(thighElevationDegrees(o,[1,-1,0]),-45);
    assert.equal(thighElevationDegrees(o,[1,0,0]),0);
    assert.throws(()=>thighElevationDegrees(o,o));
});
test('Blick weg und Knie außen benutzen gerichtete anatomische Achsen',()=>{
    assert.equal(headPoleAngleDegrees([1,1,0],[1,0,0]),180);
    assert.equal(headPoleAngleDegrees([1,1,0],[-1,0,0]),0);
    assert.equal(kneeOutwardMm(o,[-.1,0,0],[-1,0,0]),100);
    assert.equal(kneeOutwardMm(o,[.1,0,0],[-1,0,0]),-100);
});
test('Die Füße müssen beide zueinander zeigen, nicht nur parallel liegen',()=>{
    assert.deepEqual(footConvergence(o,[1,0,0],[1,0,0],[-1,0,0]),{left:1,right:1});
    assert.deepEqual(footConvergence(o,[1,0,0],[1,0,0],[1,0,0]),{left:1,right:-1});
});
test('Knielinie auf Kopfseite: beide Endpunkte statt nur Mittelpunkt',()=>{
    assert.deepEqual(kneeLineHeadwardMm(o,[0,-1,0],[1,-.2,0],[-1,-.4,0],[0,0,1]),{left:200,right:400,midpoint:300,min:200});
    assert.equal(kneeLineHeadwardMm(o,[0,-1,0],[1,.1,0],[-1,-.4,0],[0,0,1]).min,-100);
});
