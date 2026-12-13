import test from "node:test";
import assert from "node:assert/strict";
import {transition} from "./mission-lease.mjs";
const missionId="a".repeat(64), digest="b".repeat(64);
const cmd=(action,runId="1",epoch=1,extra={})=>({missionId,action,runId,epoch,...extra});
test("lease exclusion, durable checkpoint, expiry recovery and fencing",()=>{
 let a=transition(null,cmd("claim"),0);assert.equal(a.status,200);
 assert.equal(transition(a.state,cmd("claim","2"),1).status,409);
 a=transition(a.state,cmd("checkpoint","1",1,{digest}),2);assert.equal(a.state.checkpoint,digest);
 a=transition(JSON.parse(JSON.stringify(a.state)),cmd("claim","2"),300001);assert.equal(a.status,200);assert.equal(a.state.epoch,2);assert.equal(a.state.checkpoint,digest);
 assert.equal(transition(a.state,cmd("complete","1",1,{digest}),300002).status,409);
 assert.equal(transition(a.state,cmd("heartbeat","2",2,{missionId:"c".repeat(64)}),300002).status,409);
 a=transition(a.state,cmd("heartbeat","2",2),300002);assert.equal(a.state.expiresAt,600002);
 a=transition(a.state,cmd("complete","2",2,{digest}),300003);assert.equal(a.state.phase,"completed");
 assert.equal(transition(a.state,cmd("claim","3"),900000).status,409);
});
test("release permits recovery without losing checkpoint",()=>{
 let a=transition(null,cmd("claim"),0);
 a=transition(a.state,cmd("checkpoint","1",1,{digest}),1);
 a=transition(a.state,cmd("release"),2);
 a=transition(a.state,cmd("claim","2"),3);
 assert.equal(a.state.checkpoint,digest);assert.equal(a.state.epoch,2);
});
