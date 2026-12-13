import {execFileSync} from "node:child_process";
import {client} from "./client.mjs";
const token=process.env.HF_TOKEN;
if(!token) throw Error("HF_TOKEN unavailable");
if(process.env.VOCE_FREE_INFERENCE_CONFIRMED!=="true") throw Error("Free quota and usage authorization must be confirmed");
const cases=[
 ["voxcpm","generate",{text_input:"VOCE research test.",control_instruction:"",reference_wav_path_input:null,use_prompt_text:false,prompt_text_input:"",cfg_value_input:2,do_normalize:false,denoise:false}],
 ["minicpm","predict",{message:"Reply with the number obtained by adding 2 and 3.",history:null,files:null,thinking_mode:false,max_new_tokens:32,temperature:0.7,top_p:0.8,top_k:100,max_frames:1,generation_mode:"Sampling"}]
];
let failures=0;
for(const [provider,endpoint,params] of cases){
 try{
 const quota=JSON.parse(execFileSync("hf",["spaces","zero-gpu","quota","--format","json"],{encoding:"utf8",timeout:20000,stdio:["ignore","pipe","pipe"]}));
 if(!Number.isFinite(quota.remaining)||quota.remaining<120||quota.overquota_used!==0) throw Error("Quota guard refused inference");
 if(process.env.VOCE_PAID_OVERFLOW_DISABLED!=="true") throw Error("Provider paid overflow not confirmed disabled");
 const start=Date.now();
 const result=await client(provider,token).infer(endpoint,params);
 if(result.output==null||JSON.stringify(result.output).length<3) throw Error("Empty output");
 console.log(JSON.stringify({provider,endpoint,event_id:result.event_id,elapsed_ms:Date.now()-start,output:result.output,scope:provider==="minicpm"?"text-only":"audio-generation",status:"response-received"}));
 }catch(e){failures++;console.error(provider,e.name,e.message);}
}
if(failures) process.exitCode=1;
