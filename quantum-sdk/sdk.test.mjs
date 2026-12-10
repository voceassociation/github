// Copyright 2026 VOCE Association
// SPDX-License-Identifier: Apache-2.0
import test from 'node:test';
import assert from 'node:assert/strict';
import {evaluate} from './voce_quantum_eval.mjs';
import {routeQuantum} from './voce_quantum_gateway.mjs';
const edge={dataClass:'synthetic',vertices:2,edges:[[0,1]]};
test('single edge reaches exact maximum in ideal simulation',()=> {
 const r=evaluate(edge);
 assert.equal(r.classical.optimum,1);
 assert.equal(r.classical.randomBaselineExpectation,.5);
 assert.ok(r.quantum.bestExpectedCut>0.999999);
 assert.ok(r.quantum.probabilityOfOptimalCut>0.999999);
 assert.equal(r.compute.cloudCalls,0);
});
test('triangle classical bound',()=> {
 const r=evaluate({dataClass:'public',vertices:3,edges:[[0,1],[1,2],[0,2]]});
 assert.equal(r.classical.optimum,2);
 assert.ok(r.quantum.bestExpectedCut<=2.00000001);
 assert.ok(r.quantum.bestExpectedCut>=1.5);
});
test('portable QASM and explicit offline status',()=> {
 const r=routeQuantum('ibm-quantum',edge);
 assert.equal(r.executedProvider,'local-cpu');
 assert.equal(r.remoteSubmission,false);
 assert.equal(r.providerCalls,0);
 assert.match(r.portableCircuit.text,/OPENQASM 2\.0;/);
 assert.match(r.portableCircuit.text,/measure q\[1\] -> c\[1\];/);
});
test('fail closed on disallowed or invalid input',()=> {
 assert.throws(()=>evaluate({...edge,dataClass:'private'}));
 assert.throws(()=>evaluate({...edge,edges:[[0,2]]}));
 assert.throws(()=>evaluate({...edge,edges:[[0,1],[1,0]]}));
 assert.throws(()=>routeQuantum('unknown',edge));
});
