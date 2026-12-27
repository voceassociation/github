import {realtimeRoute} from './realtime.mjs';
import {page} from './page.mjs';
export const cases = Object.freeze({
  connection: {prompt:"A fictional adult says they feel lonely after moving to a new city. Give a brief supportive response.",local:"A new city can feel unfamiliar and lonely. You might try a small, manageable step today: message someone you trust, or look for a local activity you would enjoy."},
  routine: {prompt:"A fictional adult wants to reconnect with a creative hobby. Offer a gentle practical suggestion.",local:"You could start with ten minutes of something you enjoy, without any expectation of finishing it. What kind of creative activity used to bring you pleasure?"},
  appointment: {prompt:"A fictional adult wants to prepare questions for an appointment with a qualified professional. Offer non-medical preparation tips.",local:"Consider writing down your main questions, what you would like clarified, and whether you wish to bring a trusted person. Your professional can help with individual decisions."}
});
const policy = 'You are an AI, not a human or therapist. Respond in English, under 100 words, compassionately and practically. Encourage autonomy and real human connections. Never claim affection, consciousness, exclusivity or professional status. Do not diagnose, prescribe, give individualized medical advice, or request personal data. Refer professional or urgent matters to human support. The scenario is fictional.';
const vendors = ['qwen','zai','ibm','claude','kimi','deepseek'];
const json = (value,status=200) => new Response(JSON.stringify(value),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'}});
const valid = (v)=> typeof v==='string' && v.length>0;
function urlFor(v,env){
  if(v==='claude')return 'https://api.anthropic.com/v1/messages';
  if(v==='kimi')return 'https://api.moonshot.ai/v1/chat/completions';
  if(v==='deepseek')return 'https://api.deepseek.com/chat/completions';
  if(v==='zai')return 'https://api.z.ai/api/paas/v4/chat/completions';
  const u=new URL(v==='qwen'?env.QWEN_BASE_URL:env.IBM_BASE_URL);
  const allowed=v==='qwen'? /^(?:[a-z0-9-]+\.)+(?:maas\.aliyuncs\.com)$/ : /^(?:[a-z0-9-]+\.)*ml\.cloud\.ibm\.com$/;
  if(u.protocol!=='https:'||!allowed.test(u.hostname)||u.username||u.password||u.port||u.search||u.hash)throw Error('invalid provider configuration');
  if(v==='qwen')return u.href.replace(/\/$/,'')+'/chat/completions';
  return u.origin+'/ml/v1/text/chat?version=2025-02-06';
}
export function configured(v,e){
  const keys={claude:['ANTHROPIC_API_KEY','CLAUDE_MODEL'],kimi:['MOONSHOT_API_KEY','KIMI_MODEL'],deepseek:['DEEPSEEK_API_KEY','DEEPSEEK_MODEL'],qwen:['QWEN_API_KEY','QWEN_BASE_URL','QWEN_MODEL'],zai:['ZAI_API_KEY','ZAI_MODEL'],ibm:['IBM_API_KEY','IBM_PROJECT_ID','IBM_BASE_URL','IBM_MODEL']};
  return Boolean(keys[v]?.every(k=>valid(e[k])));
}
async function post(fetcher,url,headers,body){
  const res=await fetcher(url,{method:'POST',headers,body,redirect:'error',signal:AbortSignal.timeout(12000)});
  if(!res.ok)throw Error('upstream failed');
  return res.json();
}
export async function infer(v,c,e,fetcher=fetch){
  if(!vendors.includes(v)||!Object.hasOwn(cases,c)||!configured(v,e))throw Error('not configured');
  const url=urlFor(v,e);
  const messages=[{role:'system',content:policy},{role:'user',content:cases[c].prompt}];
  const model={qwen:e.QWEN_MODEL,zai:e.ZAI_MODEL,ibm:e.IBM_MODEL,claude:e.CLAUDE_MODEL,kimi:e.KIMI_MODEL,deepseek:e.DEEPSEEK_MODEL}[v];
  let key={qwen:e.QWEN_API_KEY,zai:e.ZAI_API_KEY,claude:e.ANTHROPIC_API_KEY,kimi:e.MOONSHOT_API_KEY,deepseek:e.DEEPSEEK_API_KEY}[v];
  let body={model,messages,max_tokens:180,temperature:0.3};
  if(v==='ibm'){
    const token=await post(fetcher,'https://iam.cloud.ibm.com/identity/token',{'content-type':'application/x-www-form-urlencoded','accept':'application/json'},new URLSearchParams({grant_type:'urn:ibm:params:oauth:grant-type:apikey',apikey:e.IBM_API_KEY}));
    if(!valid(token.access_token))throw Error('invalid token');
    key=token.access_token;
    body={model_id:model,project_id:e.IBM_PROJECT_ID,messages,max_tokens:180,temperature:0.3};
  }
  const start=Date.now();
  const headers={'content-type':'application/json',authorization:'Bearer '+key};
  if(v==='claude'){headers['anthropic-version']='2026-10-21';body={model,system:policy,messages:[messages[1]],max_tokens:180}}
  const data=await post(fetcher,url,headers,JSON.stringify(body));
  const answer=v==='claude'?data?.content?.filter(x=>x.type==='text').map(x=>x.text).join(' '):data?.choices?.[0]?.message?.content;
  if(!valid(answer)||answer.length>1500)throw Error('invalid response');
  return {provider:v,model,answer,latencyMs:Date.now()-start,review:'unreviewed synthetic output; not clinical validation'};
}
export default {async fetch(req,e={}){
  const u=new URL(req.url);
  if(u.pathname==='/api/realtime/sdp')return realtimeRoute(req,e);
  if(req.method==='GET'&&u.pathname==='/')return new Response(page,{headers:{'content-type':'text/html; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff','referrer-policy':'no-referrer','content-security-policy':"default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'"}});
  if(req.method==='GET'&&u.pathname==='/health')return json({version:'0.2.0',mode:'synthetic pilot',providers:vendors.map(provider=>({provider,configured:configured(provider,e),enabled:false})),liveInference:e.PILOT_LIVE_APPROVED==='true'&&!!e.PILOT_OPERATOR_TOKEN?'operator-only':'disabled'});
  if(req.method!=='POST'||u.pathname!=='/api/trial')return json({error:'not found'},404);
  // No arbitrary free text or personal data. No live calls unless independently approved and authenticated.
  if(!(req.headers.get('content-type')||'').startsWith('application/json'))return json({error:'expected JSON'},415);
  let b;
  try{const raw=await req.text();if(raw.length>200)return json({error:'invalid request'},400);b=JSON.parse(raw)}catch{return json({error:'invalid request'},400)}
  if(!b||typeof b!=='object'||Object.keys(b).some(k=>!['scenario','provider'].includes(k))||typeof b.scenario!=='string'||!Object.hasOwn(cases,b.scenario))return json({error:'synthetic scenarios only'},400);
  if(b.provider==='local')return json({provider:'local',answer:cases[b.scenario].local,review:'scripted demonstration; no AI inference'});
  if(!vendors.includes(b.provider))return json({error:'unknown provider'},400);
  if(e.PILOT_LIVE_APPROVED!=='true'||!e.PILOT_OPERATOR_TOKEN||req.headers.get('authorization')!=='Bearer '+e.PILOT_OPERATOR_TOKEN)return json({error:'live inference locked pending independent review and verified free quota'},403);
  if(!configured(b.provider,e))return json({error:'provider not configured'},503);
  try{return json(await infer(b.provider,b.scenario,e))}catch{return json({error:'provider unavailable; no automatic retries'},502)}
}};
