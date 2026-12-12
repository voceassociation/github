import { Agent, getAgentByName } from "agents";
import registry from "../../data/voce-global-agent-network.json";
import {githubIdentity} from "./github-oidc.mjs";
const ids=new Set(registry.cohorts.flatMap(c=>registry.profileIds.map(p=>c.id+"--"+p)));
export class VoceAgent extends Agent {
  initialState={count:0,last:null};
  async onRequest(request) {
    if(request.method==="GET")return Response.json(this.state);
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
      if(previous===r.runId)return this.state.last===hash?Response.json(this.state):new Response("Conflicting receipt",{status:409});
    }
    if(this.state.last===hash)return Response.json(this.state);
    this.setState({count:this.state.count+1,last:hash,...(r.runId?{runId:r.runId}:{})});
    return Response.json(this.state);
  }
}
export default {async fetch(request,env){
  const header=request.headers.get("Authorization");
  const local=!!env.VOCE_FEDERATION_TOKEN&&header==="Bearer "+env.VOCE_FEDERATION_TOKEN;
  const identity=local?null:await githubIdentity(header);
  if(!local&&!identity)return new Response("Unauthorized",{status:401});
  if(!["GET","POST"].includes(request.method))return new Response("Method not allowed",{status:405});
  const path=new URL(request.url).pathname.slice(1);
  if(path==="health"&&request.method==="GET")return Response.json({configured:ids.size,mode:"receipt-storage-only",auth:identity?"github-oidc":"operator-token"});
  if(!ids.has(path))return new Response("Unknown slot",{status:404});
  const stub=await getAgentByName(env.VOCE_AGENT,path);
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
