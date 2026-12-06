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
