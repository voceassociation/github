// Pure per-slot lease state machine; caller serializes transitions in durable storage.
export function transition(previous, command, now) {
  const {missionId,runId,action,epoch}=command;
  if(typeof missionId!=="string"||! /^[a-f0-9]{64}$/.test(missionId)||typeof runId!=="string"||! /^\d{1,20}$/.test(runId))return {status:400};
  const state=previous??{epoch:0,phase:"pending",checkpoint:null};
  if(state.missionId && state.missionId!==missionId)return {status:409,state};
  if(state.phase==="completed"||state.phase==="failed")return {status:409,state};
  if(action==="claim"){
    if(state.phase==="leased"&&state.expiresAt>now)return {status:409,state};
    return {status:200,state:{...state,missionId,runId,epoch:state.epoch+1,phase:"leased",expiresAt:now+300000}};
  }
  if(state.phase!=="leased"||state.expiresAt<=now||state.runId!==runId||state.epoch!==epoch)return {status:409,state};
  if(action==="heartbeat")return {status:200,state:{...state,expiresAt:now+300000}};
  if(action==="checkpoint"||action==="complete"){
    if(typeof command.digest!=="string"||! /^[a-f0-9]{64}$/.test(command.digest))return {status:400};
    return {status:200,state:{...state,checkpoint:command.digest,phase:action==="complete"?"completed":"leased"}};
  }
  if(action==="fail"){
    if(!["execution-error","invalid-output","resource-limit"].includes(command.reason))return {status:400};
    return {status:200,state:{...state,phase:"failed",failedReason:command.reason,failedAt:now,expiresAt:0}};
  }
  if(action==="release")return {status:200,state:{...state,phase:"pending",expiresAt:0}};
  return {status:400};
}
