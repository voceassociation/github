import test from 'node:test';import assert from 'node:assert/strict';
import {validateTask,baseline,gatewayReady} from './src/policy.js';
test('bounded synthetic task only',()=>{assert.deepEqual(validateTask({kind:'cpu-baseline',dataClass:'synthetic',n:10}),{kind:'cpu-baseline',dataClass:'synthetic',n:10});for(const v of [{kind:'cpu-baseline',dataClass:'patient',n:10},{kind:'qpu',dataClass:'synthetic',n:10},{kind:'cpu-baseline',dataClass:'synthetic',n:1001}])assert.throws(()=>validateTask(v));});
test('deterministic baseline and disabled gateway',()=>{assert.equal(baseline(3),14);assert.equal(gatewayReady({}),false);assert.equal(gatewayReady({AI_GATEWAY_ENABLED:'true',CF_ACCOUNT_ID:'x',AI_GATEWAY_ID:'x',CF_AI_GATEWAY_TOKEN:'x',AI_MAX_COST_MICROS:'0'}),false);});
