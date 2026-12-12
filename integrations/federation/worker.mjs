import { Agent, getAgentByName } from "agents";
import registry from "../../data/voce-global-agent-network.json";
const ids=new Set(registry.cohorts.flatMap(c=>registry.profileIds.map(p=>c.id+"--"+p)));
export class VoceAgent extends Agent {
  initialState={count:0,last:null};
  async onRequest(request) {
    if(request.method==="GET")return Response.json(this.state);
    if(request.method!=="POST")return new Response("Method not allowed",{status:405});
    const raw=await request.text();
    if(raw.length>4096)return new Response("Too large",{status:413});
    let r;try{r=JSON.parse(raw)}catch{return new Response("Invalid receipt",{status:400})}
    const path=new URL(request.url).pathname.slice(1);
    if(r.slotId!==path||r.status!=="tools-executed"||r.processor!=="local-cpu"||r.remoteSubmission!==false||r.optimum!==2||!Number.isInteger(r.models)||r.models<1)return new Response("Invalid receipt",{status:400});
    const hash=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(raw)))).map(b=>b.toString(16).padStart(2,"0")).join("");
    if(this.state.last===hash)return Response.json(this.state);
    this.setState({count:this.state.count+1,last:hash});
    return Response.json(this.state);
  }
}
export default {async fetch(request,env){
  if(!env.VOCE_FEDERATION_TOKEN||request.headers.get("Authorization")!=="Bearer "+env.VOCE_FEDERATION_TOKEN)return new Response("Unauthorized",{status:401});
  const path=new URL(request.url).pathname.slice(1);
  if(path==="health")return Response.json({configured:ids.size,mode:"receipt-storage-only"});
  if(!ids.has(path))return new Response("Unknown slot",{status:404});
  const stub=await getAgentByName(env.VOCE_AGENT,path);
  return stub.fetch(request);
}};
