import test from 'node:test';import assert from 'node:assert/strict';
import {validateTask,gatewayReady} from './src/policy.js';
import {evaluate} from '../../quantum-sdk/voce_quantum_eval.mjs';
import {publicDemo,DEMO_ID,demoPage} from './src/demo.js';
import {validateRegionalTask,runRegionalTask} from './src/regional.js';
const graph={dataClass:'synthetic',vertices:3,edges:[[0,1],[1,2],[0,2]]};
test('bounded synthetic MaxCut only',()=>{assert.deepEqual(validateTask({kind:'maxcut-evaluation',dataClass:'synthetic',graph}),{kind:'maxcut-evaluation',dataClass:'synthetic',graph});for(const v of [{kind:'maxcut-evaluation',dataClass:'patient',graph},{kind:'qpu',dataClass:'synthetic',graph},{kind:'maxcut-evaluation',dataClass:'synthetic',graph:{...graph,vertices:10}}])assert.throws(()=>validateTask(v));});
test('existing VOCE evaluator and disabled gateway',()=>{assert.equal(evaluate(graph).classical.optimum,2);assert.equal(gatewayReady({}),false);assert.equal(gatewayReady({AI_GATEWAY_ENABLED:'true',CF_ACCOUNT_ID:'x',AI_GATEWAY_ID:'x',CF_AI_GATEWAY_TOKEN:'x',AI_MAX_COST_MICROS:'0'}),false);});
test('public demo exposes only bounded completed sample',()=>{const result=evaluate(graph);const demo=publicDemo({status:'complete',receipt:{task:{secret:'private'},result,operatorToken:'private'}});assert.equal(demo.missionId,DEMO_ID);assert.equal(demo.classical.optimum,2);assert.equal(JSON.stringify(demo).includes('private'),false);assert.equal(publicDemo({status:'queued'}).status,'unavailable');assert.match(demoPage,/bank transfer is confirmed/);});
test('regional slots execute bounded synthetic missions independently',()=>{
 const task={kind:'synthetic-copy-check',dataClass:'synthetic',slotId:'europe-balkans--brand-guardian',language:'fr',text:'Publication 17 décembre.',approved:'19 décembre',superseded:'17 décembre'};
 assert.deepEqual(runRegionalTask(validateRegionalTask(task)).supersededPositions,[{start:12,end:23}]);
 assert.equal(runRegionalTask(validateRegionalTask({...task,text:'Publication 19 décembre.'})).decision,'pass');
 assert.deepEqual(runRegionalTask(validateRegionalTask({...task,text:'😀 17 décembre'})).supersededPositions,[{start:2,end:13}]);
 for(const invalid of [{...task,slotId:'unknown'}, {...task,language:'ja'}, {...task,dataClass:'patient'}, {...task,text:'x'.repeat(501)}])assert.throws(()=>validateRegionalTask(invalid));
});
