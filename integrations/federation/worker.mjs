import { Agent, getAgentByName } from "agents";
import registry from "../../data/voce-global-agent-network.json";
import {githubIdentity} from "./github-oidc.mjs";
import {transition} from "./mission-lease.mjs";
const ids=new Set(registry.cohorts.flatMap(c=>registry.profileIds.map(p=>c.id+"--"+p)));
export class VoceAgent extends Agent {
  initialState={count:0,last:null};
  async onRequest(request) {
    const leaseRoute=new URL(request.url).pathname.endsWith("/lease");
    if(leaseRoute){
      if(request.method==="GET")return Response.json(this.state.lease??null);
      if(request.method!=="POST")return new Response("Method not allowed",{status:405});
      const raw=await request.text();if(raw.length>4096)return new Response("Too large",{status:413});
      let command;try{command=JSON.parse(raw)}catch{return new Response("Invalid command",{status:400})}
      if(!command||typeof command!=="object"||Array.isArray(command))return new Response("Invalid command",{status:400});
      // No await between reading state, deciding and persisting the transition.
      const result=transition(this.state.lease,command,Date.now());
      if(result.status===200)this.setState({...this.state,lease:result.state});
      return Response.json(result.state??null,{status:result.status});
    }
    if(request.method==="GET"){const {lease,...receipt}=this.state;return Response.json(receipt);}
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
      if(previous===r.runId){const {lease,...receipt}=this.state;return this.state.last===hash?Response.json(receipt):new Response("Conflicting receipt",{status:409});}
    }
    if(this.state.last===hash){const {lease,...receipt}=this.state;return Response.json(receipt);}
    this.setState({...this.state,count:this.state.count+1,last:hash,...(r.runId?{runId:r.runId}:{})});
    const {lease,...receipt}=this.state;return Response.json(receipt);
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
