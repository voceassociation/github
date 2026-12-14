import assert from "node:assert/strict";
import {createHash} from "node:crypto";
const hash=s=>createHash("sha256").update(s).digest("hex");
// request must be the existing verified OIDC client; no writes.
export async function readRotationProofs(request, ids) {
  assert(ids.length<=12,"Bounded scan");
  assert.equal(new Set(ids).size,ids.length);
  const completed=[], unresolved=[];
  for(const slotId of ids){
    assert.match(slotId,/^[a-z0-9-]+--[a-z0-9-]+$/);
    const r=await request("/"+slotId);
    assert.equal(r.status,200);
    const receipt=await r.json();
    if(!receipt.runId){unresolved.push(slotId);continue;}
    assert.match(String(receipt.runId),/^\d+$/);
    const missionId=hash("voce-smoke:"+receipt.runId+":"+slotId);
    const lease=await request("/"+slotId+"/lease?missionId="+missionId);
    assert.equal(lease.status,200);
    const state=await lease.json();
    if(state?.phase==="completed" && /^[a-f0-9]{64}$/.test(state.checkpoint??"")){
      completed.push({slotId,authenticated:true,completedReadBack:true,checkpoint:state.checkpoint,missionId,runId:receipt.runId});
    }else unresolved.push(slotId);
  }
  return {completed,unresolved,scope:"bounded-control-smoke-only"};
}
