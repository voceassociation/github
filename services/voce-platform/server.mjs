import {createServer} from 'node:http';
import {timingSafeEqual,createHash,scryptSync,scrypt,randomBytes,randomUUID} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {evaluate} from '../../quantum-sdk/voce_quantum_eval.mjs';
import {configuredWorkers,selectWorkers,makeAdapter} from '../../scripts/voce_network.mjs';
import {routeTask} from '../../scripts/voce_agent_router.mjs';
import {authorisedInventory, benchmark, routeProviderTask} from './provider-benchmark.mjs';
const sha=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');

const MAX=24000;
export function makeServer({token,workers=configuredWorkers,adapter=makeAdapter, providerInventory=authorisedInventory}={}){
 if(typeof token!=='string'||token.length<32)throw Error('Set a strong VOCE_API_TOKEN (32+ characters)');
 const salt=randomBytes(32);
 const expected=scryptSync('Bearer '+token,salt,32);
 const matches=value=>new Promise((resolve,reject)=>scrypt(value,salt,32,(error,key)=>error?reject(error):resolve(timingSafeEqual(key,expected))));
 let authInFlight=0;
 let busy=false;
 // Global bounded authentication budget; loopback operator service only.
 let authCredits=20, authUpdated=performance.now();
 const allowAuth=()=>{const now=performance.now();authCredits=Math.min(20,authCredits+(now-authUpdated)*0.005);authUpdated=now;if(authCredits<1)return false;authCredits-=1;return true;};
 return createServer(async(req,res)=>{
 const send=(status,body)=>{res.writeHead(status,{'content-type':'application/json','cache-control':'no-store','x-content-type-options':'nosniff'});res.end(JSON.stringify(body))};
 if(req.headers.origin||typeof req.headers.authorization!=='string'||req.headers.authorization.length!==token.length+7)return send(403,{error:'forbidden'});
 if(authInFlight>=2||!allowAuth())return send(429,{error:'authentication rate limited'});
 authInFlight++;
 try{if(!await matches(req.headers.authorization))return send(403,{error:'forbidden'});}catch{return send(503,{error:'authentication unavailable'});}finally{authInFlight--;}
 if(req.method!=='POST'||!['/v1/compute','/v1/inference','/v1/provider-status','/v1/provider-inference'].includes(req.url))return send(404,{error:'not found'});
 if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']||''))return send(415,{error:'JSON required'});
 if(busy)return send(429,{error:'one execution at a time'});
 busy=true;const started=Date.now();const receipt={id:randomUUID(),startedAt:new Date(started).toISOString(),additionalProviderBudgetMicros:0};
 try{
 let n=0;const chunks=[];for await(const chunk of req){n+=chunk.length;if(n>MAX){send(413,{error:'request too large'});return}chunks.push(chunk)}
 const body=JSON.parse(Buffer.concat(chunks).toString('utf8'));
 if(!body||Array.isArray(body)||typeof body!=='object')throw Error('invalid input');
 receipt.inputSha256=sha(body);
 let result;
 if(req.url==='/v1/compute'){
   result=evaluate(body);
 }else if(req.url==='/v1/provider-status'){
   if(Object.keys(body).length!==1||body.dataClass!=='synthetic')throw Error('invalid status request');
   result={status:'ok',...await benchmark(await providerInventory(),{run:false})};
 }else if(req.url==='/v1/provider-inference'){
   result=await routeProviderTask(body,await providerInventory());
 }else{
   if(Object.keys(body).some(k=>!['prompt','dataClass','kind','languages','backend'].includes(k)))throw Error('invalid inference fields');
   const selected=selectWorkers(await workers(),body);
   result=await routeTask(body,selected.map(adapter),{allowedProviders:selected.map(w=>w.id),maxCostMicros:0,maxAttempts:2});
 }
 receipt.elapsedMs=Date.now()-started;receipt.outputSha256=sha(result);receipt.status=result.status;receipt.costScope='No new provider API charge; machine/hosting costs excluded.';
 send(result.status==='unavailable'?503:result.status==='metering_error'?502:200,{result,receipt});
 }catch{send(400,{error:'invalid or unsupported task',receipt})}finally{busy=false}
 });
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const port=Number(process.env.VOCE_API_PORT||8788);
 if(!Number.isInteger(port)||port<1024||port>65535)throw Error('invalid port');
 const server=makeServer({token:process.env.VOCE_API_TOKEN});
 server.requestTimeout=150000;server.headersTimeout=10000;
 server.listen(port,'127.0.0.1',()=>console.log('VOCE operator API on loopback port '+port));
}
