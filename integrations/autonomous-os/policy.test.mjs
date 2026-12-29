import test from 'node:test';
import assert from 'node:assert/strict';
import {route,runtimeStage,memoryEligible,businessEligible,evolutionEligible} from './policy.mjs';
test('router denies unknown quota and paid providers',()=>{assert.equal(route([{verified:true,remaining:1,incrementalCost:1,capabilities:['cpu']}],'cpu'),null);assert.equal(route([{id:'free',verified:true,remaining:1,incrementalCost:0,capabilities:['cpu']}],'cpu'),'free')});
test('runtime deduplicates and requires recovery',()=>{const r={profileId:'a',authenticated:true,completed:true,readBack:true,recoveryVerified:true};assert.deepEqual(runtimeStage([r,r,{...r,profileId:'b',recoveryVerified:false}]),{distinct:1,stage:0})});
test('memory denies private or unauthorized data',()=>assert.equal(memoryEligible({source:'x',digest:'y',authorized:true,publicSafe:false}),false));
test('business requires invoice authorization',()=>assert.equal(businessEligible({digest:'x',accepted:true}),false));
test('evolution requires independent review',()=>assert.equal(evolutionEligible({baselineDigest:'a',resultDigest:'b',reproduced:true}),false));
