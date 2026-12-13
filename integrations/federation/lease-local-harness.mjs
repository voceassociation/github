// Local test entrypoint only. Never referenced by production Wrangler configuration.
import {getAgentByName} from "agents";
export {VoceAgent} from "./worker.mjs";
export default {async fetch(request,env){
 if(new URL(request.url).hostname!=="127.0.0.1")return new Response("Local only",{status:403});
 const stub=await getAgentByName(env.VOCE_AGENT,"china--evidence-collector");
 return stub.fetch(new Request("http://local/china--evidence-collector/lease",{method:request.method,...(request.method==="POST"?{body:await request.text()}: {})}));
}};
