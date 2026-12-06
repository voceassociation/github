// VOCE prototype: explicit opt-in, public/synthetic tasks only. No production service.
// Cost caps are caller-supplied limits, not verified provider bills. Local costMicros=0 means no API charge; hardware/electricity excluded.
export async function routeTask(task, providers, policy={}) {
  if (!task || typeof task.prompt !== "string" || !task.prompt.trim() || task.prompt.length>20000) throw Error("Invalid task");
  if(task.dataClass!=="public" && task.dataClass!=="synthetic") throw Error("Public or synthetic data only");
  if(!["research","coding","general"].includes(task.kind)) throw Error("Unsupported task kind");
  const max=policy.maxCostMicros??0, maxAttempts=policy.maxAttempts??2;
  if(!Number.isSafeInteger(max)||max<0||!Number.isInteger(maxAttempts)||maxAttempts<1||maxAttempts>5) throw Error("Invalid budget or attempts");
  const ids=new Set(); for(const p of providers){if(!p.id||ids.has(p.id)||!Number.isSafeInteger(p.capMicros)||p.capMicros<0||typeof p.run!=="function"||!Array.isArray(p.kinds)||!Number.isFinite(p.priority)||typeof p.model!=="string")throw Error("Invalid provider registry");ids.add(p.id);}
  const allow=new Set(policy.allowedProviders??[]);
  const candidates=providers.filter(p=>allow.has(p.id)&&p.kinds.includes(task.kind)&&p.enabled===true).sort((a,b)=>a.priority-b.priority||a.capMicros-b.capMicros||a.id.localeCompare(b.id));
  let reserved=0;const attempts=[];
  for(const p of candidates){
    if(attempts.length>=maxAttempts)break;
    if(p.capMicros>max-reserved)continue;
    reserved+=p.capMicros;
    const start=Date.now();
    try{
      const result=await p.run({prompt:task.prompt,kind:task.kind,maxCostMicros:p.capMicros});
      if(!result||typeof result.text!=="string"||!result.text.trim())throw Error("Invalid response");
      if(!Number.isSafeInteger(result.costMicros)||result.costMicros<0||result.costMicros>p.capMicros){
        attempts.push({provider:p.id,model:p.model,status:"metering_error",elapsedMs:Date.now()-start,reservedMicros:p.capMicros});
        return {status:"metering_error",reservedMicros:reserved,attempts};
      }
      attempts.push({provider:p.id,model:p.model,status:"ok",elapsedMs:Date.now()-start,reservedMicros:p.capMicros,costMicros:result.costMicros});
      return {status:"ok",provider:p.id,model:p.model,text:result.text,reservedMicros:reserved,attempts};
    }catch(e){attempts.push({provider:p.id,model:p.model,status:"failed",elapsedMs:Date.now()-start,reservedMicros:p.capMicros});}
  }
  return {status:"unavailable",reservedMicros:reserved,attempts};
}
export function localAdapter({id,model,port=11434,priority=10,kinds=["general","research","coding"],fetchFn,timeoutMs=30000}){
  if(!Number.isInteger(port)||port<1||port>65535||!Number.isInteger(timeoutMs)||timeoutMs<1||timeoutMs>120000||typeof fetchFn!=="function")throw Error("Invalid local configuration");
  return {id,model,priority,kinds,enabled:true,capMicros:0,run:async({prompt})=>{
    const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),timeoutMs);
    try{
      const response=await fetchFn("http://127.0.0.1:"+port+"/v1/chat/completions",{method:"POST",headers:{"Content-Type":"application/json"},redirect:"error",signal:controller.signal,body:JSON.stringify({model,messages:[{role:"user",content:prompt}],max_tokens:512,temperature:0,stream:false})});
      if(!response.ok)throw Error("Local inference failed");
      const data=await response.json();
      return {text:data.choices?.[0]?.message?.content,costMicros:0};
    }finally{clearTimeout(timer);}
  }};
}
