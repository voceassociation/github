// Opt-in benchmark for existing local workers. No downloads or remote jobs.
// Run: node services/voce-platform/benchmark.mjs
import {configuredWorkers,makeAdapter} from '../../scripts/voce_network.mjs';
import {routeTask} from '../../scripts/voce_agent_router.mjs';
import {evaluate} from '../../quantum-sdk/voce_quantum_eval.mjs';
const cases=[{prompt:'In the synthetic sentence "The meeting is on Tuesday", return only the day.',expected:'Tuesday'},{prompt:'Return only the decimal integer equal to 7 plus 9.',expected:'16'},{prompt:'Return only the exact identifier VOCE-42.',expected:'VOCE-42'}];
const graph={dataClass:'synthetic',vertices:3,edges:[[0,1],[1,2],[0,2]]};
const modelResults=[];
for(const w of await configuredWorkers()){
 const results=[];
 for(const c of cases){
 const r=await routeTask({prompt:c.prompt,kind:'general',dataClass:'synthetic'},[makeAdapter(w)],{allowedProviders:[w.id],maxCostMicros:0,maxAttempts:1});
 results.push({expected:c.expected,observed:r.text??null,pass:r.status==='ok'&&r.text.trim()===c.expected,status:r.status,attempts:r.attempts});
 }
 modelResults.push({id:w.id,model:w.model,declaredBackend:w.backend??null,passed:results.filter(x=>x.pass).length,total:cases.length,results});
}
console.log(JSON.stringify({schema:'voce.benchmark.local.v1',auditStatus:'unaudited',scope:'Three public regression cases; not a general model ranking. Operator-declared backend, not hardware attestation.',cases,cpu:evaluate(graph),modelResults},null,2));
