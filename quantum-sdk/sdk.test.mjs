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

// Copyright 2026 VOCE Association
// SPDX-License-Identifier: Apache-2.0
// Phase 2 regression tests — APPEND to quantum-sdk/sdk.test.mjs (do not replace existing tests).
// No runtime changes, no new dependencies, no network: Node builtins only;
// CLI cases spawn a local node subprocess (offline) against voce_quantum_gateway.mjs.
import {spawnSync} from 'node:child_process';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';

const gatewayCli = join(dirname(fileURLToPath(import.meta.url)), 'voce_quantum_gateway.mjs');
const countIn = (text, re) => (text.match(re) || []).length;
const runCli = (args) => spawnSync(process.execPath, [gatewayCli, ...args], {encoding: 'utf8', timeout: 10000});

test('local-cpu routing stays fully offline and self-describing', () => {
  const r = routeQuantum('local-cpu', edge);
  assert.equal(r.schema, 'voce.quantum.gateway.v1');
  assert.equal(r.requestedProvider, 'local-cpu');
  assert.equal(r.executedProvider, 'local-cpu');
  assert.equal(r.status, 'local-reference-completed');
  assert.equal(r.remoteActivation, null);
  assert.equal(r.remoteSubmission, false);
  assert.equal(r.providerCalls, 0);
  assert.equal(r.additionalProviderCost, 0);
  assert.match(r.scope, /no patient or genomic records/);
  assert.match(r.scope, /no clinical validation/);
});

test('remote provider names fail closed to offline local reference (no submission, no cost)', () => {
  const expectedSdk = {
    'ibm-quantum': 'qiskit / qiskit-ibm-runtime',
    'aws-braket': 'amazon-braket-sdk',
    'origin-quantum': 'pyqpanda3.qcloud'
  };
  for (const provider of Object.keys(expectedSdk)) {
    const r = routeQuantum(provider, edge);
    assert.equal(r.requestedProvider, provider);
    assert.equal(r.executedProvider, 'local-cpu');
    assert.equal(r.status, 'local-reference-completed-remote-not-connected');
    assert.equal(r.remoteSubmission, false);
    assert.equal(r.providerCalls, 0);
    assert.equal(r.additionalProviderCost, 0);
    assert.equal(r.remoteActivation.sdk, expectedSdk[provider]);
    assert.ok(r.remoteActivation.documentation.length > 0);
    assert.ok(r.remoteActivation.activation.length > 0);
    assert.equal(r.portableCircuit.format, 'OpenQASM 2.0');
    assert.match(r.portableCircuit.note, /not submitted/);
  }
});

test('portable QASM is complete and deterministic for a single edge', () => {
  const {text} = routeQuantum('local-cpu', edge).portableCircuit;
  const lines = text.split('\n');
  assert.equal(lines[0], 'OPENQASM 2.0;');
  assert.equal(lines[1], 'include "qelib1.inc";');
  assert.ok(lines.includes('qreg q[2];'));
  assert.ok(lines.includes('creg c[2];'));
  assert.equal(countIn(text, /^h q\[\d+\];$/gm), 2);
  assert.equal(countIn(text, /^cx q\[\d+\],q\[\d+\];$/gm), 2);
  assert.equal(countIn(text, /^rz\(-?[0-9.eE+-]+\) q\[\d+\];$/gm), 1);
  assert.equal(countIn(text, /^rx\(-?[0-9.eE+-]+\) q\[\d+\];$/gm), 2);
  assert.equal(countIn(text, /^measure q\[\d+\] -> c\[\d+\];$/gm), 2);
  assert.match(text, /^rz\(-?[0-9.eE+-]+\) q\[1\];$/m);
});

test('portable QASM scales with graph size (triangle, p=1)', () => {
  const {text} = routeQuantum('local-cpu', {dataClass:'public', vertices:3, edges:[[0,1],[1,2],[0,2]]}).portableCircuit;
  assert.equal(countIn(text, /^h q\[\d+\];$/gm), 3);
  assert.equal(countIn(text, /^cx q\[\d+\],q\[\d+\];$/gm), 6);
  assert.equal(countIn(text, /^rz\(-?[0-9.eE+-]+\) q\[\d+\];$/gm), 3);
  assert.equal(countIn(text, /^rx\(-?[0-9.eE+-]+\) q\[\d+\];$/gm), 3);
  assert.equal(countIn(text, /^measure q\[\d+\] -> c\[\d+\];$/gm), 3);
});

test('CLI positive control: local-cpu prints exactly one offline plan', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'voce-gw-'));
  const jobPath = join(dir, 'job.json');
  await writeFile(jobPath, JSON.stringify(edge));
  try {
    const res = runCli(['local-cpu', jobPath]);
    assert.equal(res.status, 0);
    assert.equal(res.stderr, '');
    const out = JSON.parse(res.stdout);
    assert.equal(out.schema, 'voce.quantum.gateway.v1');
    assert.equal(out.executedProvider, 'local-cpu');
    assert.equal(out.status, 'local-reference-completed');
    assert.equal(out.remoteSubmission, false);
    assert.equal(out.providerCalls, 0);
  } finally { await rm(dir, {recursive: true, force: true}); }
});

test('CLI fails closed: missing args, missing file, unknown provider, invalid JSON, oversized input', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'voce-gw-'));
  const jobPath = join(dir, 'job.json');
  const badPath = join(dir, 'bad.json');
  const bigPath = join(dir, 'big.json');
  await writeFile(jobPath, JSON.stringify(edge));
  await writeFile(badPath, '{"dataClass":"synthetic"');
  await writeFile(bigPath, JSON.stringify(edge).padEnd(8193, ' ')); // valid JSON, 8193 bytes > 8192 limit
  try {
    const noProvider = runCli([]);
    assert.equal(noProvider.status, 1);
    assert.equal(noProvider.stdout, '');
    assert.match(noProvider.stderr, /Usage:/);

    const noPath = runCli(['local-cpu']);
    assert.equal(noPath.status, 1);
    assert.equal(noPath.stdout, '');
    assert.match(noPath.stderr, /Usage:/);

    const missingFile = runCli(['local-cpu', join(dir, 'missing.json')]);
    assert.equal(missingFile.status, 1);
    assert.equal(missingFile.stdout, '');
    assert.match(missingFile.stderr, /ENOENT/);

    const unknown = runCli(['unknown', jobPath]);
    assert.equal(unknown.status, 1);
    assert.equal(unknown.stdout, '');
    assert.equal(unknown.stderr.trim(), 'Unknown provider');

    const invalid = runCli(['local-cpu', badPath]);
    assert.equal(invalid.status, 1);
    assert.equal(invalid.stdout, '');
    assert.ok(invalid.stderr.trim().length > 0);
    assert.doesNotMatch(invalid.stderr, /gateway\.v1/);

    const big = runCli(['local-cpu', bigPath]);
    assert.equal(big.status, 1);
    assert.equal(big.stdout, '');
    assert.match(big.stderr, /max 8192 bytes/);
  } finally { await rm(dir, {recursive: true, force: true}); }
});
