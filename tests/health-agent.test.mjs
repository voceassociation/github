import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import {runHealthAgents} from '../health-agent-models.mjs';
const html=await readFile(new URL('../health-agent.html',import.meta.url),'utf8');
const js=await readFile(new URL('../health-agent-ui.mjs',import.meta.url),'utf8');
const nodes=new Map();
function element(){return {children:[],textContent:'',value:'',disabled:false,replaceChildren(){this.children=[]},append(...v){this.children.push(...v)},addEventListener(k,fn){this[k]=fn}}}
const get=id=>{if(!nodes.has(id))nodes.set(id,element());return nodes.get(id)};
const mock={document:{getElementById:get,createElement:element},URL,URLSearchParams,AbortController,setTimeout,clearTimeout,fetch:async url=>({ok:true,json:async()=>String(url).includes('corpus.json')?{items:[{title:'Glioma study',canonical_url:'https://voce.life/archive/2026/11/01/glioma',text:'glioma'},{title:'Unsafe',canonical_url:'https://example.com/archive/x',text:'glioma'}]}:{resultList:{result:[{id:'123',source:'MED',title:'Example trial',pubYear:'2026',pubType:'clinical trial'},{id:'123',source:'MED',title:'Duplicate'}]}}})};
vm.runInNewContext(js,mock);
get('topic').value='neuro';get('mode').value='all';
await get('research').submit({preventDefault(){}});
assert.equal(get('voce').children.length,1);
assert.equal(get('literature').children.length,1);
assert.match(get('trace').textContent,/Both source sets/);
assert.equal(get('go').disabled,false);
const records=[{title:'Review of glioma',type:'review'}];let calls=0;
const cloudAI={run:async()=>{calls++;return {response:'["S1"]'}}};
let r=await runHealthAgents({topic:'neuro',records,cloudAI});assert.equal(calls,0);assert.equal(r.results.every(x=>x.status==='disabled'),true);
r=await runHealthAgents({topic:'neuro',records,cloudAI,freePlanConfirmed:true,localDeepSeek:async()=>({response:'["S1"]'})});assert.equal(calls,2);assert.deepEqual(r.agreement,['S1']);assert.equal(r.results.length,3);
r=await runHealthAgents({topic:'neuro',records,localDeepSeek:async()=>({response:'["invented"]'})});assert.equal(r.results[1].status,'invalid-output');assert.deepEqual(r.agreement,[]);
console.log('PASS: corpus filtering, deduplication, retrieval UI, free-plan gate, model adapters, invalid citations.');
if(process.env.VOCE_HEALTH_LIVE==='1'){
 const query=new URL('https://www.ebi.ac.uk/europepmc/webservices/rest/search');query.search=new URLSearchParams({query:'glioma',format:'json',pageSize:'2',resultType:'core'});
 const [a,b]=await Promise.all([fetch('https://voce.life/data/corpus.json',{signal:AbortSignal.timeout(30000)}),fetch(query,{signal:AbortSignal.timeout(30000)})]);
 assert.equal(a.ok,true);assert.equal(b.ok,true);
 const [c,p]=await Promise.all([a.json(),b.json()]);
 assert.ok(Array.isArray(c.items)&&c.items.length>0);assert.ok(Array.isArray(p.resultList?.result)&&p.resultList.result.length>0);
 console.log('PASS: live VOCE corpus and Europe PMC public API respond.');
}
