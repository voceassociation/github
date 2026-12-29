// Official contracts: https://huggingface.co/spaces/openbmb/VoxCPM-Demo/agents.md
// https://huggingface.co/spaces/openbmb/MiniCPM-V-4.6-Demo/agents.md
const hosts = Object.freeze({voxcpm:"openbmb-voxcpm-demo.hf.space",minicpm:"openbmb-minicpm-v-4-6-demo.hf.space"});
export function client(provider, token, transport=fetch) {
  if (!Object.hasOwn(hosts,provider)) throw Error("Unknown provider");
  if (!token) throw Error("HF_TOKEN required");
  const base="https://"+hosts[provider]+"/gradio_api/";
  async function request(path, body) {
    const response=await transport(base+path,{method:body===undefined?"GET":"POST",headers:{"X-HF-Authorization":"Bearer "+token,...(body===undefined?{}:{"Content-Type":"application/json"})},...(body===undefined?{}:{body:JSON.stringify(body)}),redirect:"error",signal:AbortSignal.timeout(90000)});
    if (!response.ok) throw Error("Provider HTTP "+response.status);
    return response;
  }
  return {
    async schema(){return (await request("info")).json()},
    async infer(endpoint, params){
      if (!/^[a-zA-Z0-9_-]+$/.test(endpoint)) throw Error("Invalid endpoint");
      const schema=await this.schema();
      if (!Object.hasOwn(schema.named_endpoints??{},"/"+endpoint)) throw Error("Endpoint not advertised");
      const receipt=await (await request("call/v2/"+endpoint,params)).json();
      if (!/^[a-zA-Z0-9_-]+$/.test(receipt.event_id??"")) throw Error("Invalid receipt");
      const events=await (await request("call/"+endpoint+"/"+receipt.event_id)).text();
      const completed=events.split(/\r?\n\r?\n/).find(x=>/^event: complete\r?$/m.test(x));
      if (!completed) throw Error("No completed inference");
      const data=completed.split(/\r?\n/).filter(x=>x.startsWith("data:")).map(x=>x.slice(5).trim()).join("\n");
      return {provider,event_id:receipt.event_id,output:JSON.parse(data)};
    }
  };
}
