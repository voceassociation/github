// Owner-controlled preflight only. No upload, version creation, activation or rollback.
// Run the reviewed exact source locally, never with production credentials in candidate CI.
import {createHash} from 'node:crypto';
const PIN='2ad18e2b4a3483a696884e95f6d9a79818d0dd1d58b5ecd9ee9c1233aa30f7f5';
const account=process.env.ARGOS_PUBLISHER_ACCOUNT;
const token=process.env.ARGOS_PUBLISHER_TOKEN;
const args=process.argv.slice(2);
const assets=args.length===1&&args[0]==='--asset-session';
const hex=x=>typeof x==='string'&&/^[a-f0-9]{32}$/.test(x);
if(!hex(account)||createHash('sha256').update(account).digest('hex')!==PIN||
 typeof token!=='string'||token.length===0||!(args.length===0||assets)){
 console.error('HOLD: missing or invalid protected configuration');process.exit(1);
}
const root='https://api.cloudflare.com/client/v4/accounts/'+account+'/workers/scripts/';
async function probe(worker,endpoint,method='GET',body){
 try{
  const response=await fetch(root+worker+'/'+endpoint,{method,headers:{authorization:'Bearer '+token,'content-type':'application/json'},...(body?{body:JSON.stringify(body)}:{}),redirect:'error',signal:AbortSignal.timeout(10000)});
  // Never print response bodies, upload JWTs, or credential values.
  if(!response.ok){await response.body?.cancel();return {http:response.status,accepted:false}}
  const data=await response.json();return {http:response.status,accepted:data.success===true&&Array.isArray(data.errors)&&data.errors.length===0,
   ...(endpoint==='assets-upload-session'?{sessionReturned:typeof data.result?.jwt==='string'&&data.result.jwt.length>0}:{})};
 }catch{return {http:null,accepted:false}}
}
const target=await probe('github','deployments');
const other={};
for(const name of ['voce-agent-federation','voce-compute-trial'])other[name]=await probe(name,'deployments');
const denied=Object.values(other).every(x=>x.http===403&&!x.accepted);
let assetSession=null;
// Even the empty-manifest session is optional and must be separately intended.
// It never uploads assets or activates a Worker; its ephemeral JWT is discarded.
if(assets&&target.accepted&&denied)assetSession=await probe('github','assets-upload-session','POST',{manifest:{}});
const report={schema:'argos-publisher-scope-preflight-v1',accountPin:PIN,checkedAt:new Date().toISOString(),target,other,assetSession,
 scopeEvidence:target.accepted&&denied,assetSessionEvidence:assetSession?.accepted===true&&assetSession?.sessionReturned===true,
 activationAuthorized:false,exclusivePublisherProven:false};
console.log(JSON.stringify(report,null,2));
if(!target.accepted||!denied||(assets&&!report.assetSessionEvidence))process.exitCode=1;
