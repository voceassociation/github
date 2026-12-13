import assert from "node:assert/strict";
const base="http://127.0.0.1:8791/lease",missionId="a".repeat(64),digest="b".repeat(64);
async function req(action,runId="1",epoch=1,extra={}){
 const response=await fetch(base,action?{method:"POST",body:JSON.stringify({action,missionId,runId,epoch,...extra})}:{});
 return {status:response.status,state:await response.json()};
}
for(let i=0;i<60;i++){try{if((await req()).status===200)break;}catch{}await new Promise(r=>setTimeout(r,1000));}
if(process.argv[2]==="seed"){
 assert.equal((await req()).state,null);
 assert.equal((await req("claim")).status,200);
 assert.equal((await req("claim","2")).status,409);
 assert.equal((await req("checkpoint","1",1,{digest})).state.checkpoint,digest);
 assert.equal((await req("heartbeat")).status,200);
 assert.equal((await req("release")).status,200);
 console.log("LEASE_SEED_PASS");
}else{
 const before=(await req()).state;
 assert.equal(before.phase,"pending");assert.equal(before.checkpoint,digest);
 const a=await req("claim","2");assert.equal(a.status,200);assert.equal(a.state.epoch,2);assert.equal(a.state.checkpoint,digest);
 assert.equal((await req("complete","1",1,{digest})).status,409);
 assert.equal((await req("complete","2",2,{digest})).state.phase,"completed");
 assert.equal((await req("claim","3")).status,409);
 console.log("LEASE_RESTART_RECOVERY_PASS");
}
