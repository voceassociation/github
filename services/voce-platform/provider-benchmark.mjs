// Opt-in, loopback-only extension of VOCE Open Benchmark. No hosted API, downloads or publication.
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { routeTask, localAdapter } from '../../scripts/voce_agent_router.mjs';

export const families = Object.freeze(['ibm', 'qwen', 'mistral', 'tencent', 'sarvam', 'zai', 'kimi']);
const sha = x => createHash('sha256').update(JSON.stringify(x)).digest('hex');
const backends = ['cpu','cuda','rocm','metal'];
const supportedLanguages = ['en','fr','zh','hi'];
const taskKinds = ['research','coding','general'];
const maxWorkers = 10;
// Explicitly synthetic, public fixtures; neither a translation quality test nor a model ranking.
export const cases = [
  {id:'en-1', language:'en', prompt:'Synthetic source: Arrival day was corrected from Monday to Thursday. Return only the final day in English.', expected:'Thursday'},
  {id:'fr-1', language:'fr', prompt:'Source fictive : la date corrigée est le 19 mai et non le 17 mai. Répondre uniquement par le numéro du jour.', expected:'19'},
  {id:'zh-1', language:'zh', prompt:'虚构材料：展览日期由5月17日改为5月19日。只输出最终日期的日号（阿拉伯数字）。', expected:'19'},
  {id:'hi-1', language:'hi', prompt:'काल्पनिक स्रोत: तारीख 17 मई से बदलकर 19 मई कर दी गई। केवल अंतिम दिन की संख्या अरबी अंकों में लिखें।', expected:'19'},
  {id:'en-2', language:'en', prompt:'Synthetic source: the final approved identifier is VOCE-42, replacing VOCE-24. Return only the approved identifier.', expected:'VOCE-42'}
];

export function validateInventory(rows) {
  if (!Array.isArray(rows) || rows.length > maxWorkers) throw Error('Expected 0–10 explicitly authorised workers');
  const ids = new Set(), ports = new Set();
  for (const w of rows) {
    if (!w || typeof w.id !== 'string' || !/^[a-z0-9][a-z0-9-]{0,63}$/.test(w.id) || ids.has(w.id) ||
      !families.includes(w.family) || typeof w.model !== 'string' || !w.model.trim() || w.model.length > 160 ||
      typeof w.revision !== 'string' || !/^[a-f0-9]{40}$|^[a-f0-9]{64}$/.test(w.revision) || /^0+$/.test(w.revision) ||
      !Number.isInteger(w.port) || w.port < 1 || w.port > 65535 || ports.has(w.port) ||
      !backends.includes(w.backend) || !Array.isArray(w.languages) || !w.languages.length ||
      w.languages.some(l => !supportedLanguages.includes(l)) || new Set(w.languages).size !== w.languages.length ||
      (w.kinds !== undefined && (!Array.isArray(w.kinds) || !w.kinds.length ||
        w.kinds.some(k=>!taskKinds.includes(k)) || new Set(w.kinds).size!==w.kinds.length)) ||
      w.zeroAdditionalCostConfirmed !== true || w.rightsAndRegionConfirmed !== true || w.localOrAuthorizedTunnel !== true) {
      throw Error('Inventory refused: identity, pinned declared revision, unique loopback port, capability, rights and zero-cost confirmations required');
    }
    ids.add(w.id); ports.add(w.port);
  }
  return rows;
}

// Bound data read from even an authorised loopback service. No unbounded JSON allocation.
async function boundedJSON(response, limit=262144) {
  if(!response.body)throw Error('Missing local response body');
  const reader=response.body.getReader();let bytes=0;const chunks=[];
  try {while(true){const {done,value}=await reader.read();if(done)break;bytes+=value.byteLength;
    if(bytes>limit){await reader.cancel();throw Error('Local response too large');}chunks.push(value);}}
  finally{reader.releaseLock();}
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}
export async function checkListed(w, fetchFn=fetch) {
  try {
    const response = await fetchFn('http://127.0.0.1:'+w.port+'/v1/models', {signal:AbortSignal.timeout(3000),redirect:'error'});
    if (!response.ok) {await response.body?.cancel();return false;}
    const data=(await boundedJSON(response)).data;
    return Array.isArray(data)&&data.some(m=>m?.id===w.model);
  } catch {return false;}
}

function exactAdapter(w, fetchFn, kinds=['research'], priority=0) {
  const checkedFetch = async (url, opts) => {
    // localAdapter provides the URL and fixed request options; never accept a URL from inventory or task.
    if (url !== 'http://127.0.0.1:'+w.port+'/v1/chat/completions' || opts.redirect !== 'error') throw Error('Unexpected route');
    const response = await fetchFn(url,opts);
    if (!response.ok) {await response.body?.cancel();return new Response(null,{status:response.status});}
    const body = await boundedJSON(response);
    if (body.model !== w.model) throw Error('Response alias mismatch or absent');
    return new Response(JSON.stringify(body),{status:200,headers:{'Content-Type':'application/json'}});
  };
  return localAdapter({id:w.id,model:w.model,port:w.port,priority,kinds,fetchFn:checkedFetch,timeoutMs:30000});
}

// Separate explicitly approved inventory. Missing configuration never falls back to defaults.
export async function authorisedInventory(path=process.env.VOCE_PROVIDER_INVENTORY_FILE) {
  if (!path) return [];
  return validateInventory(JSON.parse(await readFile(path,'utf8')));
}

// Private operator inference. A data classification is an operator assertion, not a DLP scan.
// Every attempted worker must advertise and return the exact alias. At most two attempts,
// including failed discovery attempts. The operator's inventory order is the priority.
export async function routeProviderTask(task, rows, {fetchFn=fetch}={}) {
  if (!task || Array.isArray(task) || Object.keys(task).some(k=>!['prompt','dataClass','kind','languages','backend'].includes(k))
      || !['synthetic','public'].includes(task.dataClass) || !taskKinds.includes(task.kind)
      || typeof task.prompt!=='string' || !task.prompt.trim() || task.prompt.length>20000
      || !Array.isArray(task.languages) || !task.languages.length
      || task.languages.some(l=>!supportedLanguages.includes(l)) || new Set(task.languages).size!==task.languages.length
      || (task.backend!==undefined&&!backends.includes(task.backend))) throw Error('Invalid public/synthetic provider task');
  validateInventory(rows);
  const eligible=rows.filter(w=>task.languages.every(l=>w.languages.includes(l))
    && (w.kinds??['research']).includes(task.kind)
    && (!task.backend||w.backend===task.backend));
  const providers=eligible.map((w,index)=>{
    const a=exactAdapter(w,fetchFn,w.kinds??['research'],index);
    return {...a,run:async request=>{
      if (!await checkListed(w,fetchFn)) throw Error('Expected alias not listed');
      return a.run(request);
    }};
  });
  const result=await routeTask(task,providers,{allowedProviders:providers.map(w=>w.id),maxAttempts:2,maxCostMicros:0});
  const worker=eligible.find(w=>w.id===result.provider);
  return {...result, eligibleWorkers:eligible.length, proof:{
    family:worker?.family??null, declaredRevision:worker?.revision??null,
    declaredBackend:worker?.backend??null, aliasChecked:result.status==='ok',
    externalModelAttribution:'unverified', additionalApiCost:'declared_zero_not_billing_attested'
  }};
}

export async function benchmark(rows, {run=false, fetchFn=fetch} = {}) {
  validateInventory(rows); // validate ALL rows before ANY request
  const receipts=[];
  for (const w of rows) {
    const listed=await checkListed(w,fetchFn);
    const result={id:w.id,family:w.family,model:w.model,declaredRevision:w.revision,declaredBackend:w.backend,
      modelListed:listed,state:!listed?'not_listed':run?'measured':'listed_only',runs:[]};
    if (listed && run) for (const c of cases) {
      if (!(w.kinds??['research']).includes('research') || !w.languages.includes(c.language)) { result.runs.push({caseId:c.id,language:c.language,status:'not_declared',pass:null}); continue; }
      const task={prompt:c.prompt,kind:'research',dataClass:'synthetic'};
      const r=await routeTask(task,[exactAdapter(w,fetchFn)],{allowedProviders:[w.id],maxCostMicros:0,maxAttempts:1});
      const observed=r.status==='ok'?r.text.trim():null;
      result.runs.push({caseId:c.id,language:c.language,inputDigest:sha(task),outputDigest:observed===null?null:sha(observed),
        status:r.status,pass:observed===null?null:observed===c.expected,attempts:r.attempts});
    }
    const executed=result.runs.filter(x=>x.status==='ok').length;
    if (run && listed) result.state=executed?'inference_response_observed':'no_inference_response';
    receipts.push(result);
  }
  const reference=receipts.find(r=>r.family==='mistral'&&r.runs.some(x=>x.status==='ok'));
  const comparisons=cases.map(c=>({caseId:c.id,language:c.language,referenceObserved:receipts.some(r=>r.family==='mistral'&&r.runs.some(x=>x.caseId===c.id&&x.status==='ok')),
    observations:receipts.flatMap(r=>r.runs.filter(x=>x.caseId===c.id).map(x=>({worker:r.id,status:x.status,pass:x.pass})))}));
  return {schema:'voce.provider-benchmark.v1',observedAt:new Date().toISOString(),mode:run?'run':'status',
    auditStatus:'unaudited',scope:'Fixed synthetic regression fixtures; no general ranking. Alias observed, revision/backend and zero-cost assurance operator-declared; no hardware, billing or provider attestation.',
    fixtureDigest:sha(cases),referenceStatus:reference?'mistral_response_observed':'mistral_reference_missing',
    configuredFamilies:families.map(f=>({family:f,configured:rows.filter(w=>w.family===f).length,listed:receipts.filter(r=>r.family===f&&r.modelListed).length,inferenceResponses:receipts.filter(r=>r.family===f&&r.runs.some(x=>x.status==='ok')).length})),
    externalModelAttribution:'unverified',additionalApiCost:'declared_zero_not_billing_attested',receipts,comparisons};
}

if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  const [mode,path,...extra]=process.argv.slice(2);
  if (!['--status','--run'].includes(mode)||!path||extra.length) throw Error('Use --status or --run with an explicitly authorised inventory JSON path');
  const rows=JSON.parse(await readFile(path,'utf8'));
  console.log(JSON.stringify(await benchmark(rows,{run:mode==='--run'}),null,2));
}
