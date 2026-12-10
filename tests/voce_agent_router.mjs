import {routeTask} from '../scripts/voce_agent_router.mjs';
async function runChecks(routeTask) {
  let n=0;const check=(x,msg)=>{if(!x)throw Error(msg);n++;};
  const task={prompt:"Compare public research sources",kind:"research",dataClass:"public"};
  const make=(id,priority,capMicros,run)=>({id,model:id+"-test",priority,capMicros,run,kinds:["research"],enabled:true});
  const bad=make("bad",1,0,async()=>{throw Error("simulated outage")});
  const good=make("good",2,0,async()=>({text:"synthetic response",costMicros:0}));
  const paid=make("paid",0,100,async()=>{throw Error("must never run")});
  const r=await routeTask(task,[paid,good,bad],{allowedProviders:["paid","good","bad"]});
  check(r.status==="ok"&&r.provider==="good","failover");check(r.attempts.length===2&&r.attempts[0].status==="failed","trace");check(r.reservedMicros===0,"zero budget");
  check((await routeTask(task,[good],{})).status==="unavailable","default deny");
  check((await routeTask(task,[paid],{allowedProviders:["paid"]})).attempts.length===0,"paid excluded");
  let rejected=false;try{await routeTask({...task,dataClass:"private"},[good],{allowedProviders:["good"]})}catch(e){rejected=true;}check(rejected,"private rejected");
  const meter=make("meter",1,0,async()=>({text:"x",costMicros:1}));
  check((await routeTask(task,[meter,good],{allowedProviders:["meter","good"]})).status==="metering_error","metering stop");
  const costlyFailure=make("costly",1,50,async()=>{throw Error("timeout")});
  const costlySuccess=make("next",2,50,async()=>({text:"x",costMicros:10}));
  check((await routeTask(task,[costlyFailure,costlySuccess],{allowedProviders:["costly","next"],maxCostMicros:50})).attempts.length===1,"reserve failure cap");
  check((await routeTask(task,[bad,good],{allowedProviders:["bad","good"],maxAttempts:1})).status==="unavailable","attempt limit");
  check((await routeTask({...task,kind:"coding"},[good],{allowedProviders:["good"]})).status==="unavailable","capability filter");
  return n;
}
console.log('PASS '+await runChecks(routeTask)+' synthetic routing checks');

import {loadRoles,dispatchRole,probeRole,validateBindings} from "../scripts/voce_global_network.mjs";
import {createServer} from "node:http";
import assert from "node:assert/strict";
const roles=await loadRoles();
assert.ok(roles.length>=80);
assert.equal(new Set(roles.map(r=>r.id)).size,roles.length);
const server=createServer(async(req,res)=>{
  try{
    if(req.method!=="POST"||req.url!=="/v1/chat/completions"){res.writeHead(404).end();return;}
    let raw="";for await(const chunk of req)raw+=chunk;
    const prompt=JSON.parse(raw).messages[0].content;
    const token=prompt.match(/other text: ([a-zA-Z0-9-]+)$/)?.[1];
    res.writeHead(200,{"Content-Type":"application/json"}).end(JSON.stringify({choices:[{message:{content:token??"fixture output"}}]}));
  }catch{res.writeHead(400).end();}
});
await new Promise((resolve,reject)=>{server.once("error",reject);server.listen(0,"127.0.0.1",resolve);});
try{
  const workers=[{id:"fixture",model:"fixture-only",port:server.address().port,priority:1,kinds:["general","research","coding"],languages:["en"],backend:"cpu"}];
  const bindings=Object.fromEntries(roles.map(r=>[r.id,{owner:"test-fixture",version:"1",kind:"general",providers:["fixture"],languages:["en"]}]));
  for(const role of roles){
    const result=await probeRole({roles,bindings,workers,roleId:role.id},"test-"+role.id);
    assert.equal(result.status,"transport_verified",role.id);
  }
  const cfg={roles,bindings,workers,roleId:roles[0].id};
  assert.equal((await probeRole({...cfg,bindings:{}})).status,"unbound");
  assert.throws(()=>validateBindings(roles,{...bindings,"V-999":bindings[roles[0].id]},workers),/Invalid role binding/);
  assert.throws(()=>validateBindings(roles,{[roles[0].id]:{...bindings[roles[0].id],providers:["unknown"]}},workers),/Invalid role binding/);
  await assert.rejects(dispatchRole({...cfg,task:{kind:"general",dataClass:"private",prompt:"do not send"}}),/Invalid public/);
  await assert.rejects(dispatchRole({...cfg,task:{kind:"coding",dataClass:"synthetic",prompt:"wrong kind"}}),/conflicts/);
  console.log("PASS "+roles.length+" global role synthetic loopback round-trips; no external agent deployment proven");
}finally{await new Promise(resolve=>server.close(resolve));}
