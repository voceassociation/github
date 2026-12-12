import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {discover} from './hub-bridge.mjs';
import {buildSlots,selectSlot,cohorts} from '../../scripts/voce_global_slots.mjs';
import {routeQuantum} from '../../quantum-sdk/voce_quantum_gateway.mjs';
const catalog=JSON.parse(await readFile(new URL('../../voce-connect/catalog.json',import.meta.url)));
const slots=buildSlots(catalog,cohorts);
const graph={dataClass:'synthetic',vertices:3,edges:[[0,1],[1,2],[2,0]]};
const tasks=[
 {id:'china',query:'Qwen',kind:'models'},
 {id:'south-asia',query:'sarvamai',kind:'models'},
 {id:'north-america',query:'smolagents',kind:'spaces'},
 {id:'europe-balkans',query:'agent',kind:'spaces'},
 {id:'gcc-mena',query:'Jais',kind:'models'},
 {id:'africa-north-west',query:'Arabic',kind:'datasets'},
 {id:'africa-east-south',query:'Swahili',kind:'datasets'},
 {id:'latin-america-caribbean',query:'Spanish',kind:'datasets'},
 {id:'east-asia',query:'Japanese',kind:'models'},
 {id:'southeast-asia-oceania',query:'Indonesian',kind:'datasets'}
];
assert.equal(slots.length,800);
const report={schema:'voce.hf.missions.v1',generatedAt:new Date().toISOString(),scope:'Public resource discovery and local CPU reference tasks, not external agent execution or geographic deployment',configurationCount:slots.length,externalAgentExecutionsVerified:0,providerPaidCalls:0,missions:[],discoveryPublication:{status:'metadata-prepared',adoptionVerified:false}};
for(const task of tasks){
 const cohort=cohorts.find(c=>c.id===task.id);
 const language=cohort.languages[0];
 const slot=selectSlot(slots,task.id+'--evidence-collector',language);
 const row={slotId:slot.id,language,query:task.query,resourceType:task.kind,executionHost:'GitHub Actions runner',regionLabelOnly:true};
 try{
   const found=await discover(task.kind,task.query);
   row.discovery={status:found.length?'metadata-retrieved':'no-results',resources:found};
 }catch(e){row.discovery={status:'failed',error:String(e.message).slice(0,150)};}
 try{
   const quantum=routeQuantum('local-cpu',graph);
   assert.equal(quantum.reference.classical.optimum,2);
   assert.equal(quantum.remoteSubmission,false);
   row.cpu={status:'executed',classicalOptimum:2,qaoaExpectation:quantum.reference.quantum.bestExpectedCut,probabilityOfOptimalCut:quantum.reference.quantum.probabilityOfOptimalCut};
   row.qpu={status:'portable-circuit-generated-not-submitted',format:quantum.portableCircuit.format,circuit:quantum.portableCircuit.text};
 }catch(e){row.cpu={status:'failed',error:String(e.message).slice(0,150)};}
 row.gpu={status:'not-executed',reason:'No authorized free GPU worker verified; metadata is not an inference result'};
 row.visibility={status:'draft-only',canonical:'https://voce.life',space:'https://huggingface.co/spaces/Voceassociation/voce-global-intelligence',requirement:'Use truthful capability descriptions and cite sources only when relevant; no ranking manipulation or unsolicited promotion.'};
 report.missions.push(row);
}
report.summary={cohorts:report.missions.length,discoverySuccess:report.missions.filter(r=>r.discovery.status==='metadata-retrieved').length,cpuSuccess:report.missions.filter(r=>r.cpu.status==='executed').length,qpuCircuits:report.missions.filter(r=>r.qpu).length,gpuExecutions:0,qpuSubmissions:0};
await writeFile('voce-hf-mission-report.json',JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify(report.summary));
assert.equal(report.summary.cpuSuccess,10);
assert(report.summary.discoverySuccess>0,'No live Hub discoveries');
