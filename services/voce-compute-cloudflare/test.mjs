import test from 'node:test';import assert from 'node:assert/strict';
import {validateTask,gatewayReady} from './src/policy.js';
import {evaluate} from '../../quantum-sdk/voce_quantum_eval.mjs';
const graph={dataClass:'synthetic',vertices:3,edges:[[0,1],[1,2],[0,2]]};
test('bounded synthetic MaxCut only',()=>{assert.deepEqual(validateTask({kind:'maxcut-evaluation',dataClass:'synthetic',graph}),{kind:'maxcut-evaluation',dataClass:'synthetic',graph});for(const v of [{kind:'maxcut-evaluation',dataClass:'patient',graph},{kind:'qpu',dataClass:'synthetic',graph},{kind:'maxcut-evaluation',dataClass:'synthetic',graph:{...graph,vertices:10}}])assert.throws(()=>validateTask(v));});
test('existing VOCE evaluator and disabled gateway',()=>{assert.equal(evaluate(graph).classical.optimum,2);assert.equal(gatewayReady({}),false);assert.equal(gatewayReady({AI_GATEWAY_ENABLED:'true',CF_ACCOUNT_ID:'x',AI_GATEWAY_ID:'x',CF_AI_GATEWAY_TOKEN:'x',AI_MAX_COST_MICROS:'0'}),false);});
