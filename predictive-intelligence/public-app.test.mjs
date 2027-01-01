import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const evidence=JSON.parse(readFileSync(new URL('./public/evidence.json',import.meta.url),'utf8'));
const code=readFileSync(new URL('./public/app.js',import.meta.url),'utf8');
const keys=['last-value','time-moe-50m','timer-base-84m','median-3','median-8','ema-8','adaptive'];
function harness(ok=true){
 const control=(value)=>({value,disabled:true,addEventListener(_,fn){this.change=fn}});
 const run=control(evidence.runs[2].id),metric=Object.assign(control('mae'),{selectedIndex:0,options:[{textContent:'MAE'},{textContent:'RMSE'}]});
 const source={},ref={},caption={textContent:'Evidence · MAE'},rows=keys.map(k=>({dataset:{method:k},cells:[{},{},{}]}));
 const map={run,metric,'run-source':source,'reference-id':ref,caption};
 const document={getElementById:key=>map[key],querySelectorAll:()=>rows,body:{dataset:{locale:'en'}}};
 vm.runInNewContext(code,{document,URL,Intl,fetch:async(path,opts)=>{assert.equal(path,'evidence.json');assert.equal(opts.credentials,'omit');return {ok,json:async()=>evidence}}});
 return {run,metric,source,ref,caption,rows};
}
const tick=()=>new Promise(resolve=>setImmediate(resolve));
test('public explorer renders verified main run and switches to a candidate RMSE',async()=>{
 const x=harness();await tick();
 assert.equal(x.run.disabled,false);assert.equal(x.metric.disabled,false);
 assert.equal(x.rows[6].cells[1].textContent,'14.55');assert.equal(x.rows[6].cells[2].textContent,'8.82');
 x.run.value=evidence.runs[0].id;x.run.change();
 x.metric.value='rmse';x.metric.selectedIndex=1;x.metric.change();
 assert.equal(x.rows[6].cells[1].textContent,evidence.runs[0].report.results['voce-web'].policy.rmse.toFixed(2));
 assert.equal(x.source.href,evidence.runs[0].source);
 assert.equal(x.caption.textContent,'Evidence · RMSE');
});
test('failed data load preserves static fallback and leaves controls disabled',async()=>{
 const x=harness(false);await tick();assert.equal(x.run.disabled,true);assert.equal(x.metric.disabled,true);
});
