import { Agent, getAgentByName } from "agents";
import registry from "../../data/voce-global-agent-network.json";
import {githubIdentity} from "./github-oidc.mjs";
import {transition} from "./mission-lease.mjs";
import {retryPlan,recordAttempt} from "./rotation-retry-policy.mjs";
import {reserveBatch,authorizedBatch} from "./rotation-reservation.mjs";
const ids=new Set(registry.cohorts.flatMap(c=>registry.profileIds.map(p=>c.id+"--"+p)));
export class VoceAgent extends Agent {
  initialState={count:0,last:null};
  async onRequest(request) {
    if(new URL(request.url).pathname==="/rotation-checkpoint"){
      const current=this.state.rotation??{revision:0,proofs:[]};
      if(request.method==="GET")return Response.json(current);
      if(request.method!=="POST")return new Response("Method not allowed",{status:405});
      const command=await request.json();
      const latest=this.state.rotation??{revision:0,proofs:[]};
      if(command.revision!==latest.revision)return new Response("Stale revision",{status:409});
      try{
        if(command.action==="reserve"){
          const next=reserveBatch(registry,latest,command.runId,Date.now());
          this.setState({...this.state,rotation:next});
          return Response.json(next);
        }
        if(command.action!=="reconcile")return new Response("Invalid action",{status:400});
        if(!latest.reservation)return new Response("Reservation required",{status:409});
        {
          const slots=authorizedBatch(latest,command.runId,Date.now());
          if(command.outcomes.some(o=>!slots.includes(o.slotId)))return new Response("Outside reservation",{status:409});
        }
        const next=command.outcomes.length ? recordAttempt(registry,latest,command.outcomes,command.revision) : latest;
        this.setState({...this.state,rotation:next});
        return Response.json(next);
      }catch{return new Response("Invalid checkpoint",{status:400});}
    }
    const leaseRoute=new URL(request.url).pathname.endsWith("/lease");
    if(leaseRoute){
      if(request.method==="GET"){const id=new URL(request.url).searchParams.get("missionId");if(id&&!/^[a-f0-9]{64}$/.test(id))return new Response("Invalid mission",{status:400});return Response.json(id?(this.state.leases?.[id]??null):(this.state.lease??null));}
      if(request.method!=="POST")return new Response("Method not allowed",{status:405});
      const raw=await request.text();if(raw.length>4096)return new Response("Too large",{status:413});
      let command;try{command=JSON.parse(raw)}catch{return new Response("Invalid command",{status:400})}
      if(!command||typeof command!=="object"||Array.isArray(command))return new Response("Invalid command",{status:400});
      // No await between reading state, deciding and persisting the transition.
      if(typeof command.missionId!=="string"||!/^[a-f0-9]{64}$/.test(command.missionId))return new Response("Invalid mission",{status:400});
      const leases=this.state.leases??{};
      const previous=leases[command.missionId]??(this.state.lease?.missionId===command.missionId?this.state.lease:null);
      if(!previous&&Object.keys(leases).length>=128)return new Response("Mission history capacity reached",{status:429});
      if(command.action==="claim"&&Object.values(leases).some(x=>x.missionId!==command.missionId&&x.phase==="leased"&&x.expiresAt>Date.now()))return new Response("Slot already leased",{status:409});
      const result=transition(previous,command,Date.now());
      if(result.status===200)this.setState({...this.state,lease:result.state,leases:{...leases,[command.missionId]:result.state}});
      return Response.json(result.state??null,{status:result.status});
    }
    if(request.method==="GET"){const {lease,leases,...receipt}=this.state;return Response.json(receipt);}
    if(request.method!=="POST")return new Response("Method not allowed",{status:405});
    if(Number(request.headers.get("content-length")||0)>4096)return new Response("Too large",{status:413});
    const raw=await request.text();
    if(raw.length>4096)return new Response("Too large",{status:413});
    let r;try{r=JSON.parse(raw)}catch{return new Response("Invalid receipt",{status:400})}
    const path=new URL(request.url).pathname.slice(1);
    if(r.slotId!==path||r.status!=="tools-executed"||r.processor!=="local-cpu"||r.remoteSubmission!==false||r.optimum!==2||!Number.isInteger(r.models)||r.models<1)return new Response("Invalid receipt",{status:400});
    const hash=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(raw)))).map(b=>b.toString(16).padStart(2,"0")).join("");
    if(r.runId){
      if(typeof r.runId!=="string"||!/^\d{1,20}$/.test(r.runId))return new Response("Invalid run",{status:400});
      const previous=this.state.runId;
      if(previous&&BigInt(r.runId)<BigInt(previous))return new Response("Old run",{status:409});
      if(previous===r.runId){const {lease,leases,...receipt}=this.state;return this.state.last===hash?Response.json(receipt):new Response("Conflicting receipt",{status:409});}
    }
    if(this.state.last===hash){const {lease,leases,...receipt}=this.state;return Response.json(receipt);}
    this.setState({...this.state,count:this.state.count+1,last:hash,...(r.runId?{runId:r.runId}:{})});
    const {lease,leases,...receipt}=this.state;return Response.json(receipt);
  }
}
export default {async fetch(request,env){
  const header=request.headers.get("Authorization");
  const local=!!env.VOCE_FEDERATION_TOKEN&&header==="Bearer "+env.VOCE_FEDERATION_TOKEN;
  const identity=local?null:await githubIdentity(header);
  if(!local&&!identity)return new Response("Unauthorized",{status:401});
  if(!["GET","POST"].includes(request.method))return new Response("Method not allowed",{status:405});
  const path=new URL(request.url).pathname.slice(1);
  if(path==="health"&&request.method==="GET")return Response.json({configured:ids.size,mode:"receipt-storage-and-mission-leases",auth:identity?"github-oidc":"operator-token"});
  if(path==="rotation-checkpoint"||path==="rotation-reservation"){
    if(!identity)return new Response("OIDC required",{status:403});
    const coordinator=await getAgentByName(env.VOCE_AGENT,"rotation-coordinator-v1");
    const checkpointUrl=new URL("/rotation-checkpoint",request.url);
    const read=()=>coordinator.fetch(new Request(checkpointUrl,{method:"GET"}));
    if(path==="rotation-reservation"){
      if(request.method!=="POST")return new Response("Method not allowed",{status:405});
      // Reservation endpoint remains disabled until the release gate is wired.
      if(env.VOCE_ROTATION_RESERVATIONS_ENABLED!=="1")return new Response("Reservations disabled",{status:403});
      const response=await read();if(!response.ok)return new Response("Coordinator unavailable",{status:503});
      const current=await response.json();
      return coordinator.fetch(new Request(checkpointUrl,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"reserve",revision:current.revision,runId:identity.runId})}));
    }
    if(request.method==="GET")return read();
    // Ignore client proof payload; reconstruct from authoritative slot state.
    const current=await (await read()).json();
    let slots;
    try{slots=authorizedBatch(current,identity.runId,Date.now());}catch{return new Response("Active reservation required",{status:409});}
    const outcomes=[];
    for(const slotId of slots){
      const stub=await getAgentByName(env.VOCE_AGENT,slotId);
      const slotUrl=new URL("/"+slotId,request.url);
      const receiptResponse=await stub.fetch(new Request(slotUrl));
      if(!receiptResponse.ok)return new Response("Slot read unavailable",{status:503});
      const receipt=await receiptResponse.json();
      if(receipt.runId!==identity.runId)continue;
      const bytes=await crypto.subtle.digest("SHA-256",new TextEncoder().encode("voce-smoke:"+receipt.runId+":"+slotId));
      const missionId=Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,"0")).join("");
      slotUrl.pathname+="/lease";slotUrl.searchParams.set("missionId",missionId);
      const leaseResponse=await stub.fetch(new Request(slotUrl));
      if(!leaseResponse.ok)return new Response("Lease read unavailable",{status:503});
      const state=await leaseResponse.json();
      if(state?.missionId!==missionId||state.runId!==receipt.runId)continue;
      if(state.phase==="completed"&&/^[a-f0-9]{64}$/.test(state.checkpoint??""))
        outcomes.push({slotId,status:"completed",proof:{slotId,authenticated:true,completedReadBack:true,checkpoint:state.checkpoint,missionId,runId:receipt.runId}});
      else if(state.phase==="failed"&&state.runId===identity.runId&&["execution-error","invalid-output","resource-limit"].includes(state.failedReason)&&!current.failedAttempts?.[slotId]?.includes(missionId))
        outcomes.push({slotId,status:"terminal-attempt-failed",attemptId:missionId});
    }
    return coordinator.fetch(new Request(request.url,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"reconcile",revision:current.revision,runId:identity.runId,outcomes})}));
  }
  const leaseRoute=path.endsWith("/lease");
  const slot=leaseRoute?path.slice(0,-6):path;
  if(!ids.has(slot))return new Response("Unknown slot",{status:404});
  if(leaseRoute&&!identity)return new Response("OIDC required for mission leases",{status:403});
  const stub=await getAgentByName(env.VOCE_AGENT,slot);
  if(request.method==="POST"){
    if(Number(request.headers.get("content-length")||0)>4096)return new Response("Too large",{status:413});
    const body=await request.text();if(body.length>4096)return new Response("Too large",{status:413});
    let receipt;try{receipt=JSON.parse(body)}catch{return new Response("Invalid receipt",{status:400})}
    if(!receipt||typeof receipt!=="object")return new Response("Invalid receipt",{status:400});
    if(identity&&receipt.runId!==identity.runId)return new Response("Run identity mismatch",{status:403});
    return stub.fetch(new Request(request.url,{method:"POST",headers:{"Content-Type":"application/json"},body}));
  }
  return stub.fetch(new Request(request.url,{method:"GET"}));
}};
