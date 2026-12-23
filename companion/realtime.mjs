/* Qwen Omni WebRTC signalling only. Fail closed; not an activated service. */
const MAX=65536;
const headers={'cache-control':'no-store','x-content-type-options':'nosniff'};
const fail=(error,status)=>new Response(JSON.stringify({error}),{status,headers:{...headers,'content-type':'application/json'}});
async function limited(body){
  if(!body)throw Error('empty');
  const reader=body.getReader(); let size=0; const decoder=new TextDecoder('utf-8',{fatal:true}); let out='';
  try{while(true){const {done,value}=await reader.read();if(done)return out+decoder.decode();size+=value.byteLength;if(size>MAX){await reader.cancel();throw Error('large')}out+=decoder.decode(value,{stream:true})}}finally{reader.releaseLock()}
}
const sdp=(s)=>s.startsWith('v=0')&&/^m=(audio|application) /m.test(s)&&!s.includes('\0');
export async function realtimeRoute(req,e={},fetcher=fetch){
  if(req.method!=='POST')return fail('method not allowed',405);
  // Operational interlock: flags do NOT implement a provider spend cap.
  // Do not enable until a verified upstream hard cap and an independent release exist.
  if(e.REALTIME_APPROVED!=='true'||e.REALTIME_ZERO_COST_VERIFIED!=='true'||!e.PILOT_OPERATOR_TOKEN||
     req.headers.get('authorization')!=='Bearer '+e.PILOT_OPERATOR_TOKEN)return fail('realtime locked',403);
  if(!/^[a-z0-9-]{1,64}$/.test(e.QWEN_REALTIME_WORKSPACE_ID||'')||!e.QWEN_API_KEY)return fail('not configured',503);
  if(req.headers.get('content-type')?.split(';')[0]!=='application/sdp')return fail('expected SDP',415);
  if(Number(req.headers.get('content-length'))>MAX)return fail('offer too large',413);
  let offer;try{offer=await limited(req.body)}catch{return fail('invalid or oversized offer',400)}
  if(!sdp(offer))return fail('invalid offer',400);
  const url='https://'+e.QWEN_REALTIME_WORKSPACE_ID+'.ap-southeast-1.maas.aliyuncs.com/api/v1/webrtc/realtime?model=qwen3.8-omni-flash-realtime';
  try{
    const r=await fetcher(url,{method:'POST',headers:{authorization:'Bearer '+e.QWEN_API_KEY,'content-type':'application/sdp'},body:offer,redirect:'error',signal:AbortSignal.timeout(12000)});
    if(!r.ok||r.headers.get('content-type')?.split(';')[0]!=='application/sdp')return fail('provider unavailable',502);
    const answer=await limited(r.body);if(!sdp(answer))return fail('invalid provider response',502);
    return new Response(answer,{headers:{...headers,'content-type':'application/sdp'}});
  }catch{return fail('provider unavailable',502)}
}
