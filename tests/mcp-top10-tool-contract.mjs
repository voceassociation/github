// Public MCP role contract. CI only: no production runtime dependency.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {TOOLS,handlePublicMcp} from '../voce-public-mcp.mjs';

const canonical = value => Array.isArray(value) ? value.map(canonical) :
  value && typeof value === 'object' ? Object.fromEntries(Object.keys(value).sort().map(k => [k, canonical(value[k])])) : value;
const digest = value => createHash('sha256').update(JSON.stringify(canonical(value))).digest('hex');
const annotation = {readOnlyHint:true,destructiveHint:false,idempotentHint:true,openWorldHint:false};
const hit = {type:'object',properties:{id:{type:'string'},title:{type:'string'},url:{type:'string',format:'uri'}},required:['id','title','url'],additionalProperties:false};
const expected = [
 {name:'search',title:'Search VOCE public research',description:'Read-only VOCE search across health, education, AI governance, cognitive assurance, Post-SaaS, hybrid CPU/GPU/QPU, quantum and post-quantum security, science, media, intellectual capital and law. Up to 8 citation IDs, titles and URLs. EN/FR/IT and selected Hindi, Chinese and Arabic terms.',inputSchema:{type:'object',properties:{query:{type:'string',description:'Public keywords only. Exclude personal, patient or sensitive data.',minLength:2,maxLength:240,examples:['agent identity']}},required:['query'],additionalProperties:false,examples:[{query:'agent identity'}]},outputSchema:{type:'object',properties:{results:{type:'array',items:hit,maxItems:8}},required:['results'],additionalProperties:false},annotations:annotation},
 {name:'fetch',title:'Read a VOCE citation record',description:'Read-only local VOCE citation lookup by search ID. Returns overview or excerpt, citation, date if known and rights. No private records or full-text export.',inputSchema:{type:'object',properties:{id:{type:'string',description:'Exact ID from search. URLs are rejected.',minLength:1,maxLength:160,examples:['topic:atlas']}},required:['id'],additionalProperties:false,examples:[{id:'topic:atlas'}]},outputSchema:{type:'object',properties:{id:{type:'string'},title:{type:'string'},url:{type:'string',format:'uri'},text:{type:'string'},metadata:{type:'object'}},required:['id','title','url','text','metadata'],additionalProperties:false},annotations:annotation}
];
const ordered = tools => [...tools].sort((a,b)=>a.name.localeCompare(b.name));
function verify(tools) {
  assert.deepEqual(canonical(ordered(tools)),canonical(ordered(expected)),'Public tool contract drift: explicit reviewed baseline update required');
}
verify(TOOLS);
// Verify the actual wire contract for each supported revision, not only the export.
const noAssets={ASSETS:{fetch(){throw Error('Discovery must not access assets');}}};
for(const version of ['2025-03-26','2025-06-18','2025-11-25']){
 const response=await handlePublicMcp(new Request('https://voce.life/mcp',{method:'POST',headers:{'content-type':'application/json',accept:'application/json','mcp-protocol-version':version},body:JSON.stringify({jsonrpc:'2.0',id:version,method:'tools/list',params:{}})}),noAssets);
 assert.equal(response.status,200);assert.equal(response.headers.get('cache-control'),'no-store');
 const wire=await response.json();assert.equal(wire.id,version);assert.equal(wire.jsonrpc,'2.0');verify(wire.result.tools);
}
for (const mutate of [
 t=>t.push({...t[0],name:'write'}),
 t=>t[0].annotations.readOnlyHint=false,
 t=>t[0].inputSchema.additionalProperties=true,
 t=>t[0].description+=' changed',
 t=>delete t[0].outputSchema,
 t=>t.pop()
]) {
 const changed=structuredClone(TOOLS); mutate(changed); assert.throws(()=>verify(changed));
}
console.log(JSON.stringify({role:'public-anonymous',sha256:digest(ordered(TOOLS)),tools:ordered(TOOLS).map(t=>({name:t.name,sha256:digest(t)})),negativeTests:6,wireRevisions:3},null,2));
