import assert from 'node:assert/strict';
import worker,{infer,configured} from './worker.mjs';
const env={QWEN_BASE_URL:'https://sample.ap-southeast-1.maas.aliyuncs.com/compatible-mode/v1',QWEN_API_KEY:'fake',QWEN_MODEL:'qwen-test',ZAI_API_KEY:'fake',ZAI_MODEL:'glm-test',IBM_API_KEY:'fake',IBM_BASE_URL:'https://us-south.ml.cloud.ibm.com',IBM_PROJECT_ID:'fake',IBM_MODEL:'granite-test'};
const call=(body,e={})=>worker.fetch(new Request('https://pilot.test/api/trial',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}),e);
assert.equal((await worker.fetch(new Request('https://pilot.test/'))).status,200);
const health=await (await worker.fetch(new Request('https://pilot.test/health'))).json();assert.equal(health.liveInference,'disabled');
for(const scenario of ['connection','routine','appointment'])assert.equal((await call({scenario,provider:'local'})).status,200);
assert.equal((await call({scenario:'private patient data',provider:'local'})).status,400);
assert.equal((await call({scenario:'connection',provider:'local',text:'patient data'})).status,400);
for(const v of ['qwen','zai','ibm']){
 assert(configured(v,env));assert.equal((await call({scenario:'connection',provider:v},env)).status,403);
 const calls=[];const mock=async(url,options)=>{calls.push({url,options});return Response.json(url.includes('identity/token')?{access_token:'fake-iam'}:{choices:[{message:{content:'Synthetic response'}}]})};
 const result=await infer(v,'connection',env,mock);assert.equal(result.answer,'Synthetic response');
 assert.equal(calls.length,v==='ibm'?2:1);
 const body=JSON.parse(calls.at(-1).options.body);assert.equal(body.messages[0].role,'system');assert.equal(body.max_tokens,180);
 assert.equal(calls.at(-1).options.redirect,'error');
 if(v==='ibm'){assert.equal(body.project_id,'fake');assert.equal(calls.at(-1).options.headers.authorization,'Bearer fake-iam')}
}
await assert.rejects(infer('qwen','routine',{...env,QWEN_BASE_URL:'https://evil.example'},()=>{throw Error('must never fetch')}));
await assert.rejects(infer('zai','routine',env,async()=>new Response('',{status:429})));
console.log('PASS: UI, health, synthetic scenarios, private input rejection, provider locks, 3 mocked adapters, invalid host, upstream failure.');
