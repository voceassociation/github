// Operator-triggered Jais 3 trial for the existing GCC/MENA VOCE slot.
// The model server must already be running on loopback; this module never downloads a model.
import {spawnSync} from "node:child_process";
import {fileURLToPath, pathToFileURL} from "node:url";

export const MODEL="inception42/Jais-3-0.9B";
export const SLOT="gcc-mena--language-translator";
export function command(args){
 const [action,port,taskFile,dataClass]=args;
 if(action!=="run"||!Number.isInteger(Number(port))||Number(port)<1||Number(port)>65535||!taskFile||!["public","synthetic"].includes(dataClass))throw Error("Use run PORT TASK_FILE public|synthetic");
 return [fileURLToPath(new URL("./voce_global_slots.mjs",import.meta.url)),"run",SLOT,"ar",String(Number(port)),MODEL,taskFile,dataClass];
}
function selfTest(){
 const expected=["run",SLOT,"ar","8000",MODEL,"fixture.txt","synthetic"];
 if(JSON.stringify(command(["run","8000","fixture.txt","synthetic"]).slice(1))!==JSON.stringify(expected))throw Error("Routing invariant failed");
 for(const args of [["run","0","fixture.txt","public"],["run","8000","fixture.txt","private"],["run","8000","","public"],["plan","8000","fixture.txt","public"]]){
  let rejected=false;try{command(args)}catch{rejected=true}if(!rejected)throw Error("Negative test failed");
 }
 console.log(JSON.stringify({status:"passed",model:MODEL,slot:SLOT,tests:5,scope:"command routing only; model inference unverified"}));
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const args=process.argv.slice(2);
 if(args[0]==="self-test")selfTest();
 else{
  const child=spawnSync(process.execPath,command(args),{stdio:"inherit",timeout:200000});
  if(child.error||child.status!==0)process.exitCode=1;
 }
}
