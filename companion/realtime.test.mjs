import test from 'node:test';
import assert from 'node:assert/strict';
import {realtimeRoute} from './realtime.mjs';
import worker from './worker.mjs';
const offer='v=0\r\nm=audio 9 UDP/TLS/RTP/SAVPF 111\r\n';
const e={REALTIME_APPROVED:'true',REALTIME_ZERO_COST_VERIFIED:'true',PILOT_OPERATOR_TOKEN:'operator',QWEN_REALTIME_WORKSPACE_ID:'ws-example',QWEN_API_KEY:'fake'};
const request=(body=offer,token='operator',type='application/sdp')=>new Request('https://example.test/api/realtime/sdp',{method:'POST',headers:{authorization:'Bearer '+token,'content-type':type},body});
const no=()=>{throw Error('unexpected network call')};
test('route locked by default',async()=>assert.equal((await worker.fetch(request(),{})).status,403));
test('no independent approval',async()=>assert.equal((await realtimeRoute(request(),{...e,REALTIME_APPROVED:'false'},no)).status,403));
test('no verified free cap',async()=>assert.equal((await realtimeRoute(request(),{...e,REALTIME_ZERO_COST_VERIFIED:'false'},no)).status,403));
test('wrong operator',async()=>assert.equal((await realtimeRoute(request(offer,'bad'),e,no)).status,403));
test('reject host injection',async()=>assert.equal((await realtimeRoute(request(),{...e,QWEN_REALTIME_WORKSPACE_ID:'evil.com/path'},no)).status,503));
test('wrong media type',async()=>assert.equal((await realtimeRoute(request(offer,'operator','application/json'),e,no)).status,415));
test('reject oversized offer',async()=>assert.equal((await realtimeRoute(request(offer+'x'.repeat(65536)),e,no)).status,400));
test('reject malformed offer',async()=>assert.equal((await realtimeRoute(request('invalid'),e,no)).status,400));
test('Qwen contract mocked; server-side credentials',async()=>{
 const r=await realtimeRoute(request(),e,async(url,options)=>{
  assert.equal(url,'https://ws-example.ap-southeast-1.maas.aliyuncs.com/api/v1/webrtc/realtime?model=qwen3.8-omni-flash-realtime');
  assert.equal(options.headers.authorization,'Bearer fake');assert.equal(options.body,offer);assert.equal(options.redirect,'error');
  return new Response(offer,{headers:{'content-type':'application/sdp'}});
 });assert.equal(r.status,200);assert.equal(await r.text(),offer);assert.equal(r.headers.get('cache-control'),'no-store');
});
test('sanitize provider failure, no retry',async()=>{let n=0;const r=await realtimeRoute(request(),e,async()=>{n++;return new Response('private upstream error',{status:429})});assert.equal(r.status,502);assert.equal(n,1);assert.equal((await r.json()).error,'provider unavailable')});
test('reject invalid upstream SDP',async()=>assert.equal((await realtimeRoute(request(),e,async()=>new Response('invalid',{headers:{'content-type':'application/sdp'}}))).status,502));
