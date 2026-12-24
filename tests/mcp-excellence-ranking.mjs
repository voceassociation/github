import assert from 'node:assert/strict';
import {handlePublicMcp} from '../voce-public-mcp.mjs';
const records=Array.from({length:15000},(_,i)=>({
 id:'archive:'+String(i).padStart(5,'0'),
 url:'https://voce.life/archive/2026/01/01/citation-'+(i%997),
 title:i%3===0?'Quantum research':'Public research',
 keywords:i%5===0?'quantum research':'research agent',
 kind:i%11===0?'topic-overview':'archive-citation',
 date:'2026-01-'+String(1+i%28).padStart(2,'0'),text:'Test record'
}));
const env={ASSETS:{fetch:async()=>Response.json({schema:1,records})}};
for(const query of ['research','quantum research','agent','quantum','absent']){
 const tokens=query.split(' '),ranked=[];
 for(const record of records){
  const matched=tokens.filter(t=>record.keywords.includes(t));
  if(matched.length<Math.min(2,Math.ceil(tokens.length/2)))continue;
  const score=matched.reduce((a,t)=>a+(t.length>=4?3:1),0)+5*tokens.filter(t=>record.title.toLowerCase().includes(t)).length+(record.kind==='topic-overview'?4:0);
  ranked.push({record,score});
 }
 ranked.sort((a,b)=>b.score-a.score||b.record.date.localeCompare(a.record.date)||a.record.id.localeCompare(b.record.id));
 const expected=[],urls=new Set();
 for(const {record:r} of ranked){if(urls.has(r.url))continue;urls.add(r.url);expected.push({id:r.id,title:r.title,url:r.url});if(expected.length===8)break;}
 const response=await handlePublicMcp(new Request('https://voce.life/mcp',{method:'POST',headers:{'content-type':'application/json',accept:'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method:'tools/call',params:{name:'search',arguments:{query}}})}),env);
 assert.equal(response.status,200);
 assert.deepEqual((await response.json()).result.structuredContent.results,expected,query);
}
console.log('Ranking equivalence passed: 15000 records, duplicate URLs, ties, empty results');
