import {performance} from 'node:perf_hooks';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
const before=process.argv[2]?(await import(pathToFileURL(resolve(process.argv[2])).href)).discover:null;
import next,{discover as after,activate,scenario} from './voce-growth-distribution.mjs';
const queries=['MCP integration','quantum SDK','forecasting time series','agent infrastructure','量子','智能体','prévision','agenti','Qwen DeepSeek retrieval','garbage banana'];
const langs=['en','fr','it'];
const n=100000;
const consume=(fn,n)=>{let sum=0;for(let i=0;i<n;i++)sum+=fn(queries[i%queries.length],langs[i%3]).length;return sum};
for (const fn of [before,after,activate].filter(Boolean)) consume(fn,3000);
for(const [name,fn] of [['baseline-discovery',before],['v2-discovery',after],['v2-capability',activate]].filter(([,fn])=>fn)){
 const rounds=[];let checksum; for(let r=0;r<3;r++){const t=performance.now();checksum=consume(fn,n);rounds.push((performance.now()-t)/1000);}
 const seconds=rounds.sort((a,b)=>a-b)[1];console.log(JSON.stringify({name,n,rounds_seconds:rounds.map(x=>+x.toFixed(3)),median_seconds:+seconds.toFixed(3),ops_per_second:Math.round(n/seconds),checksum}));
}
const page='https://voce-growth.voceassociation.workers.dev/capability/sdk/en';
const req=new Request(page);let bytes=0, t=performance.now();
for(let i=0;i<10000;i++){const r=next.fetch(req);if(r.status!==200)throw new Error('bad page');bytes+=(await r.text()).length}
console.log(JSON.stringify({name:'v2-local-cached-html',requests:10000,seconds:+((performance.now()-t)/1000).toFixed(3),bytes}));
for(const eligible of [1000,10000,100000,200000])console.log(JSON.stringify(scenario({eligible,discoveryRate:.25,followClickRate:.1})));
