import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createRobustLatencyPredictor} from './predictive-latency.mjs';
const median=a=>[...a].sort((x,y)=>x-y)[Math.floor(a.length/2)];
const fixture=Array.from({length:80},(_,i)=>i%13===0?95:20+i%7);
function reference(xs){
 const mae=w=>xs.slice(10,40).reduce((a,x,i)=>a+Math.abs(x-median(xs.slice(i+10-w,i+10))),0);
 const w=mae(5)<=mae(9)?5:9;
 let ema=xs[0],out=[];
 for(let i=1;i<xs.length;i++){
   if(i>=40)out.push({method:'median'+w,latencyMs:median(xs.slice(i-w,i)),baselineEmaMs:ema,observations:i,scope:'advisory-latency-only'});
   ema=.3*xs[i]+.7*ema;
 }
 return out;
}
const replay=xs=>{const p=createRobustLatencyPredictor();return xs.map(x=>p.observe(x));};
test('no advisory forecast before 40 observed measurements; deterministic tie',()=>{
 const p=createRobustLatencyPredictor();
 for(let i=0;i<40;i++){assert.equal(p.forecast(),null);assert.equal(p.observe(20),null);}
 assert.equal(p.forecast().method,'median5');assert.equal(p.forecast().latencyMs,20);
});
test('exact equivalence to batch prequential specification',()=>{
 assert.deepEqual(replay(fixture).slice(40),reference(fixture));
});
test('prefix invariance including calibration and every holdout cutoff',()=>{
 const expected=replay(fixture);
 for(let t=0;t<fixture.length;t++){
   const changed=fixture.map((v,i)=>i>=t?v+1000+i:v);
   assert.deepEqual(replay(changed).slice(0,t+1),expected.slice(0,t+1));
 }
});
test('freeze selected window and reject invalid inputs before state mutation',()=>{
 const p=createRobustLatencyPredictor();fixture.slice(0,40).forEach(x=>p.observe(x));
 const before=p.forecast();
 for(const bad of [NaN,Infinity,-1,60001,'20',null,undefined])assert.throws(()=>p.observe(bad),RangeError);
 assert.deepEqual(p.forecast(),before);
 fixture.slice(40).forEach(x=>p.observe(x));
 assert.equal(p.forecast().method,before.method);
});
test('independent stream state and advisory-only output',()=>{
 const a=createRobustLatencyPredictor(),b=createRobustLatencyPredictor();
 for(let i=0;i<40;i++){a.observe(10);b.observe(100);}
 assert.equal(a.forecast().latencyMs,10);assert.equal(b.forecast().latencyMs,100);
 assert.ok(Object.isFrozen(a.forecast()));assert.equal(a.forecast().scope,'advisory-latency-only');
});
test('bounded observation history retains latest window and robustly rejects a transient spike',()=>{
 const p=createRobustLatencyPredictor();for(let i=0;i<10000;i++)p.observe(20);
 const before=p.observe(10000);assert.equal(before.latencyMs,20);assert.equal(p.forecast().latencyMs,20);
 assert.equal(p.forecast().observations,10001);
});
test('reproduce the three independent prospective traces exactly',async()=>{
 const {readFile}=await import('node:fs/promises');
 const traces=JSON.parse(await readFile(new URL('./prospective-traces.json',import.meta.url),'utf8'));
 assert.equal(traces.length,3);
 for(const trace of traces){
   const predictions=replay(trace.samples);let errors=0,baseline=0,n=0;
   for(let i=40;i<trace.samples.length;i++){
     const f=predictions[i];assert.equal(f.method,trace.selected);
     errors+=Math.abs(f.latencyMs-trace.samples[i]);baseline+=Math.abs(f.baselineEmaMs-trace.samples[i]);n++;
   }
   assert.equal(n,40);assert.equal(errors/n,trace.holdout.selectedMAE);assert.equal(baseline/n,trace.holdout.emaMAE);
 }
});
