import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {buildSlots,selectSlot,cohorts} from '../../scripts/voce_global_slots.mjs';
import {discover} from './hub-bridge.mjs';
import {routeQuantum} from '../../quantum-sdk/voce_quantum_gateway.mjs';
const catalog=JSON.parse(await readFile(new URL('../../voce-connect/catalog.json',import.meta.url),'utf8'));
const slots=buildSlots(catalog,cohorts);
const duties=['technical-documentation','research-discovery','institutional-visibility','reputation-evidence','cooperation-draft'];
function bind(id,language,duty,dataClass){
  const slot=selectSlot(slots,id,language);
  assert(duties.includes(duty),'Unknown duty');
  assert(['public','synthetic'].includes(dataClass),'Private data prohibited');
  return {slotId:slot.id,profile:slot.profile,language,duty,dataClass,tools:['hf-public-discover','voce-public-mcp','cpu-reference','openqasm-plan'],gpu:'requires-authorized-worker',qpu:'requires-authorized-hardware',publication:'human-approved-only',externalActions:false};
}
const bindings=slots.map(s=>bind(s.id,s.languages[0],'research-discovery','public'));
assert.equal(bindings.length,800);
assert.equal(new Set(bindings.map(s=>s.slotId)).size,800);
assert(bindings.every(x=>x.tools.length===4&&!x.externalActions));
for(const f of [()=>bind('invalid','en','research-discovery','public'),()=>bind(slots[0].id,slots[0].languages[0],'political-persuasion','public'),()=>bind(slots[0].id,slots[0].languages[0],'research-discovery','private')])assert.throws(f);
const selection=[
 {id:'china--evidence-collector',language:'zh',duty:'research-discovery',kind:'models',query:'Qwen'},
 {id:'south-asia--documentation-engineer',language:'en',duty:'technical-documentation',kind:'models',query:'sarvamai'},
 {id:'north-america--content-quality-editor',language:'en',duty:'institutional-visibility',kind:'spaces',query:'smolagents'}
];
const missions=[];
for(const task of selection){
 const b=bind(task.id,task.language,task.duty,'public');
 try{
   const resources=await discover(task.kind,task.query);
   assert(resources.length>0,'No metadata results');
   const q=routeQuantum('local-cpu',{dataClass:'synthetic',vertices:3,edges:[[0,1],[1,2],[2,0]]});
   assert.equal(q.reference.classical.optimum,2);
   missions.push({...b,status:'tools-executed',resources:resources.map(r=>({id:r.id,url:r.url,license:r.license})),cpu:{optimum:2,processor:'local-cpu'},qpu:{status:'circuit-generated',format:q.portableCircuit.format},gpu:{status:'not-executed'},factSheet:'VOCE Association provides a public read-only MCP at https://voce.life/mcp; a local CPU reference SDK generates portable OpenQASM. No physical quantum hardware or GPU inference demonstrated. Hugging Face Hub metadata discovery is tested. The 800 are configurations, not external active agents.'});
 }catch(e){missions.push({...b,status:'failed',error:String(e.message).slice(0,150)});}
}
const report={schema:'voce.hf.agent-bindings.v1',date:new Date().toISOString(),configured:bindings.length,bindings,missions,toolExecutions:missions.filter(m=>m.status==='tools-executed').length,externalAgentsVerified:0,policy:'Public and synthetic only. Transparent institutional communication, opt-in cooperation, factual documentation and draft review; no mass outreach, covert endorsements, political targeting or search/assistant manipulation.'};
await writeFile('voce-hf-agent-bindings.json',JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({configured:report.configured,toolMissions:report.toolExecutions,externalAgentsVerified:0}));
assert.equal(report.toolExecutions,3);
