// Copyright 2026 VOCE Association
// SPDX-License-Identifier: Apache-2.0
// Bounded, zero-cost quantum-computing evaluation for public or synthetic graphs.
// This is an ideal state-vector simulation on the local CPU, never a hardware run.
import {pathToFileURL} from 'node:url';
import {open} from 'node:fs/promises';
import {constants} from 'node:fs';

const MAX_JOB_BYTES = 8192;

// Open first, inspect that exact descriptor, reject special files and bound
// reads even if a regular file grows after stat. No remote input or network.
export async function readGraphFile(path) {
  const handle = await open(path, constants.O_RDONLY | (constants.O_NONBLOCK ?? 0));
  try {
    const info = await handle.stat();
    if (!info.isFile()) throw Error('Task must be a regular file');
    if (info.size > MAX_JOB_BYTES) throw Error('Task file exceeds max 8192 bytes');
    const buffer = Buffer.alloc(MAX_JOB_BYTES + 1);
    let total = 0;
    while (total < buffer.length) {
      const {bytesRead} = await handle.read(buffer, total, buffer.length - total, null);
      if (bytesRead === 0) break;
      total += bytesRead;
    }
    if (total > MAX_JOB_BYTES) throw Error('Task file exceeds max 8192 bytes');
    return JSON.parse(buffer.subarray(0, total).toString('utf8'));
  } finally {
    await handle.close();
  }
}

function validated(job) {
  if (!job || typeof job !== 'object' || Array.isArray(job) ||
      !['dataClass','vertices','edges'].every(k => Object.hasOwn(job,k)) ||
      !['public', 'synthetic'].includes(job.dataClass) ||
      Object.keys(job).some(k => !['dataClass','vertices','edges'].includes(k)) ||
      !Number.isInteger(job.vertices) || job.vertices < 2 || job.vertices > 8 ||
      !Array.isArray(job.edges) || job.edges.length < 1 || job.edges.length > 28)
    throw Error('Expected public or synthetic graph with 2-8 vertices and 1-28 edges');
  const edges = [], seen = new Set();
  for (const pair of job.edges) {
    if (!Array.isArray(pair) || pair.length !== 2 ||
        ![pair[0],pair[1]].every(v => Number.isInteger(v) && v >= 0 && v < job.vertices) ||
        pair[0] === pair[1]) throw Error('Invalid edge');
    const edge = [...pair].sort((a, b) => a - b);
    const key = edge.join(':');
    if (seen.has(key)) throw Error('Duplicate edge');
    seen.add(key); edges.push(edge);
  }
  return {vertices: job.vertices, edges: edges.sort((a, b) => a[0]-b[0] || a[1]-b[1])};
}

export function evaluate(job) {
  const {vertices, edges} = validated(job);
  const size = 1 << vertices;
  const cuts = Array.from({length: size}, (_, x) => edges.reduce(
    (sum, [a,b]) => sum + (((x >> a) ^ (x >> b)) & 1), 0));
  const optimum = Math.max(...cuts);
  const baseline = cuts.reduce((sum, value) => sum + value, 0) / size;
  const step = Math.PI / 16;
  let best = {expectation: -Infinity};
  const started = performance.now();
  // QAOA p=1: |+>^n, e^(-i gamma C), then e^(-i beta sum X).
  for (let gi=0; gi<32; gi++) for (let bi=0; bi<16; bi++) {
    const gamma = gi * step, beta = bi * step;
    const re = new Float64Array(size), im = new Float64Array(size);
    for (let x=0; x<size; x++) {
      const phase = -gamma * cuts[x];
      re[x] = Math.cos(phase) / Math.sqrt(size);
      im[x] = Math.sin(phase) / Math.sqrt(size);
    }
    const c = Math.cos(beta), s = Math.sin(beta);
    for (let q=0; q<vertices; q++) for (let x=0; x<size; x++) {
      if (x & (1<<q)) continue;
      const y = x | (1<<q), ar=re[x], ai=im[x], br=re[y], bv=im[y];
      re[x]=c*ar+s*bv; im[x]=c*ai-s*br;
      re[y]=c*br+s*ai; im[y]=c*bv-s*ar;
    }
    const probabilities = cuts.map((_, x) => re[x]**2 + im[x]**2);
    const expectation = probabilities.reduce((sum,p,x) => sum+p*cuts[x],0);
    if (expectation > best.expectation) best = {
      expectation, gamma, beta,
      probabilityOfOptimalCut: probabilities.reduce((sum,p,x)=>sum+(cuts[x]===optimum?p:0),0)
    };
  }
  return {
    schema: 'voce.quantum.evaluation.v1', status: 'local-simulation-completed',
    dataClass: job.dataClass, problem: 'unweighted-maxcut', vertices, edges,
    classical: {method:'exhaustive-search', optimum, randomBaselineExpectation:baseline},
    quantum: {method:'ideal-state-vector-qaoa-p1-grid', gridEvaluations:512,
      bestExpectedCut: Number(best.expectation.toFixed(8)),
      probabilityOfOptimalCut: Number(best.probabilityOfOptimalCut.toFixed(8)),
      gamma:Number(best.gamma.toFixed(8)), beta:Number(best.beta.toFixed(8))},
    compute: {processor:'local-cpu', cloudCalls:0, additionalProviderCost:0,
      elapsedMs:Math.round(performance.now()-started)},
    conclusion:'Small ideal simulator benchmark only. No quantum hardware, clinical utility or quantum advantage demonstrated.'
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    if (process.argv.length !== 3) throw Error('Usage: node voce_quantum_eval.mjs TASK.json');
    console.log(JSON.stringify(evaluate(await readGraphFile(process.argv[2])), null, 2));
  } catch (error) {
    console.error(String(error.message)); process.exitCode=1;
  }
}

