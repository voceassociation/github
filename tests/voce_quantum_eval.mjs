import assert from 'node:assert/strict';
import {readFile, writeFile, mkdtemp, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {evaluate} from '../scripts/voce_quantum_eval.mjs';
import {routeQuantum} from '../scripts/voce_quantum_gateway.mjs';
import {buildSlots, selectSlot, cohorts} from '../scripts/voce_global_slots.mjs';

const graph={dataClass:'synthetic',vertices:3,edges:[[0,1],[1,2],[0,2]]};
const out=evaluate(graph);
assert.equal(out.classical.optimum,2);
assert.equal(out.classical.randomBaselineExpectation,1.5);
assert.ok(out.quantum.bestExpectedCut>1.9 && out.quantum.bestExpectedCut<=2);
assert.equal(out.compute.cloudCalls,0);
for(const provider of ['local-cpu','ibm-quantum','aws-braket','origin-quantum']){
 const routed=routeQuantum(provider,graph);
 assert.equal(routed.executedProvider,'local-cpu');
 assert.equal(routed.remoteSubmission,false);
 assert.equal(routed.additionalProviderCost,0);
 assert.equal(routed.reference.classical.optimum,2);
 assert.match(routed.portableCircuit.text,/OPENQASM 2.0;/);
 assert.equal(routed.portableCircuit.text.match(/measure /g).length,3);
 assert.equal(routed.remoteActivation===null,provider==='local-cpu');
}
assert.throws(()=>routeQuantum('unknown',graph));
assert.throws(()=>routeQuantum('ibm-quantum',{...graph,patientId:'blocked'}));
assert.throws(()=>evaluate({...graph,patientId:'123'}));
assert.throws(()=>evaluate({...graph,edges:[[ ,1]]}));
const catalogue=JSON.parse(await readFile(new URL('../voce-connect/catalog.json',import.meta.url),'utf8'));
const slots=buildSlots(catalogue,cohorts);
assert.equal(slots.length,800);
for (const slot of slots) assert.equal(selectSlot(slots,slot.id,slot.languages[0]).id,slot.id);
const dir=await mkdtemp(join(tmpdir(),'voce-quantum-'));
try {
  const file=join(dir,'job.json');
  await writeFile(file,JSON.stringify(graph));
  const output=JSON.parse(execFileSync(process.execPath,[new URL('../scripts/voce_global_slots.mjs',import.meta.url).pathname,
    'quantum-evaluate','europe-balkans--statistician','en',file],{encoding:'utf8'}));
  assert.equal(output.slotId,'europe-balkans--statistician');
  assert.equal(output.slotState,'configured-not-running');
  assert.equal(output.quantum.bestExpectedCut,out.quantum.bestExpectedCut);
 const routed=JSON.parse(execFileSync(process.execPath,[new URL('../scripts/voce_global_slots.mjs',import.meta.url).pathname,
    'quantum-route','europe-balkans--statistician','en','ibm-quantum',file],{encoding:'utf8'}));
 assert.equal(routed.slotId,'europe-balkans--statistician');
 assert.equal(routed.executedProvider,'local-cpu');
 assert.equal(routed.remoteSubmission,false);
  assert.throws(()=>execFileSync(process.execPath,[new URL('../scripts/voce_global_slots.mjs',import.meta.url).pathname,
    'quantum-evaluate','invalid-slot','en',file],{stdio:'pipe'}));
} finally {await rm(dir,{recursive:true,force:true});}
console.log('Shared quantum evaluation: 800 configured slots, classical baseline, ideal QAOA and input gates passed.');
