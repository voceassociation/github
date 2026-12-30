// Server-side only. Never expose provider credentials to browsers.
export const providers = Object.freeze({
  openrouter: {url:"https://openrouter.ai/api/v1/chat/completions",secret:"OPENROUTER_API_KEY"},
  mistral: {url:"https://api.mistral.ai/v1/chat/completions",secret:"MISTRAL_API_KEY"},
  together: {url:"https://api.together.xyz/v1/chat/completions",secret:"TOGETHER_API_KEY"},
  fireworks: {url:"https://api.fireworks.ai/inference/v1/chat/completions",secret:"FIREWORKS_API_KEY"},
  huggingface: {url:"https://router.huggingface.co/v1/chat/completions",secret:"HF_TOKEN"},
  qwen: {url:"https://dashscope-intl.aliyuncs.com/compatible-mode/v1/chat/completions",secret:"DASHSCOPE_API_KEY"},
  zai: {url:"https://api.z.ai/api/paas/v4/chat/completions",secret:"ZAI_API_KEY"},
  kimi: {url:"https://api.moonshot.ai/v1/chat/completions",secret:"MOONSHOT_API_KEY"},
  gemini: {url:"https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",secret:"GEMINI_API_KEY"}
});
export function configuredProviders(env) {
 return Object.entries(providers).map(([id,p])=>({id,configured:typeof env[p.secret]==="string"&&env[p.secret].length>0}));
}
export async function complete(env,{provider,model,messages,maxTokens=256},fetcher=fetch) {
 if(!Object.hasOwn(providers,provider)) throw new Error("Unsupported provider");
 const p=providers[provider];
 if(!env[p.secret]) throw new Error("Provider credentials missing");
 // Fail closed until a trusted server operator has explicitly enabled inference.
 if(env.VOCE_ENABLE_INFERENCE!=="true") throw new Error("Inference disabled");
 if(typeof model!=="string"||!model||!Array.isArray(messages)||!Number.isInteger(maxTokens)||maxTokens<1||maxTokens>1024) throw new Error("Invalid request");
 const allowed=(env.VOCE_ALLOWED_MODELS||"").split(",").map(x=>x.trim());
 if(!allowed.includes(provider+":"+model)) throw new Error("Model not approved");
 const r=await fetcher(p.url,{method:"POST",redirect:"error",headers:{"Authorization":"Bearer "+env[p.secret],"Content-Type":"application/json"},body:JSON.stringify({model,messages,max_tokens:maxTokens}),signal:AbortSignal.timeout(30000)});
 if(!r.ok) throw new Error("Provider HTTP "+r.status);
 return r.json();
}
// Claude via OpenRouter initially; direct Anthropic, AWS SigV4 and IBM Quantum require separate protocol adapters.
// No automatic paid fallback. Configuration does not prove connectivity.
// Before public deployment add authenticated tenant metering and hard budget enforcement.
