import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {prepare,inspect} from './supervision.mjs';
import {writeDraft,reviewDraft} from '../../scripts/voce_qwen_zai_review.mjs';
import {buildSlots,cohorts} from '../../scripts/voce_global_slots.mjs';

const catalog=JSON.parse(await readFile(new URL('../../voce-connect/catalog.json',import.meta.url),'utf8'));
const slots=buildSlots(catalog,cohorts);
const brief='Propose a measurable, draft-only review for an approved public VOCE technical page.';
const language='en', slot='china--evidence-collector';
// Every configured slot has a unique, role-bound mission within #158's input contract.
const digests=new Set(slots.map(s=>prepare(catalog,s.id,s.languages[0],brief,'synthetic').missionDigest));
assert.equal(digests.size,800);
const args=[catalog,slot,'zh',brief,'synthetic'];
const task=prepare(...args);
const routes=[['zai','ZAI']];
let last;
for (const [provider,prefix] of routes) {
  let calls=0;
  const fake=async (url, options)=>{
    const body=JSON.parse(options.body);
    if(++calls===1) {
      assert.equal(url,'http://127.0.0.1:8082/v1/chat/completions');
      assert.equal(body.messages[0].content,task.mission);
    } else {
      assert.deepEqual(JSON.parse(body.messages[1].content),{mission:task.mission,draft:'Synthetic draft'});
    }
    return {ok:true,json:async()=>({model:body.model,id:'fixture-'+calls,
      choices:[{finish_reason:'stop',message:{content:calls===1?'Synthetic draft':'Synthetic review'}}]})};
  };
  const draft=await writeDraft(task.mission,fake);
  const result=await reviewDraft(draft,{VOCE_REVIEW_PROVIDER:provider,ZAI_API_KEY:'fixture-key'},fake);
  assert.equal(calls,2);
  const receipt=inspect(...args,result);
  assert.equal(receipt.missionDigest,task.missionDigest);
  assert.equal(receipt.provider,provider);
  assert.equal(receipt.argosVerdict,null);
  assert.equal(receipt.incrementalCost,null);
  for(const flag of ['sourceAuthenticated','qualityVerified','inferenceVerified','missionCompleted','executionAuthorized','publicationVerified','paidFallback','externalActions']) assert.equal(receipt[flag],false);
  last=result;
}
assert.throws(()=>prepare(catalog,'unknown',language,brief,'public'));
assert.throws(()=>prepare(catalog,slot,'ja',brief,'public'));
assert.throws(()=>prepare(catalog,slot,'zh',brief,'private'));
assert.throws(()=>prepare(catalog,slot,'zh','x'.repeat(2400),'synthetic'));
assert.throws(()=>inspect(...args,{...last,mission:'Other mission'}));
assert.throws(()=>inspect(catalog,'china--brand-guardian','zh',brief,'synthetic',last));
assert.throws(()=>inspect(...args,{...last,provider:'unknown'}));
assert.throws(()=>inspect(...args,{...last,draft:{...last.draft,model:'different'}}));
assert.throws(()=>inspect(...args,{...last,review:{...last.review,content:''}}));
assert.throws(()=>inspect(...args,{...last,review:{...last.review,completedAt:'2000-01-01T00:00:00Z'}}));
assert.throws(()=>inspect(...args,{...last,review:{...last.review,model:'wrong'}}));
await assert.rejects(writeDraft(task.mission,async()=>({ok:false,status:429})));
for(const provider of ['kimi','minimax','hunyuan','siliconflow','ark','mimo']) await assert.rejects(reviewDraft({mission:last.mission,draft:last.draft},{VOCE_REVIEW_PROVIDER:provider,ZAI_API_KEY:'fixture-key'},()=>{throw Error('Unexpected network call');}),/Provider disabled/);
console.log(JSON.stringify({status:'passed',configuredSlots:800,providerContractFixtures:routes.length,negativeTests:12,liveProviderCalls:0,activeAgentsVerified:null,scope:'offline compatibility only'}));
