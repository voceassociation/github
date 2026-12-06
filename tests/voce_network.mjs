import assert from "node:assert/strict";
import {createServer} from "node:http";
import {once} from "node:events";
import {mkdtemp,writeFile,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {execFile} from "node:child_process";
import {promisify} from "node:util";
const exec = promisify(execFile);
const dir = await mkdtemp(join(tmpdir(),"voce-network-"));
const requests = [];
const server=createServer(async (req,res)=>{
  if(req.url==="/v1/models") return res.end(JSON.stringify({data:[{id:"worker-b"}]}));
  const parts=[];
  for await(const part of req) parts.push(part);
  const body=JSON.parse(Buffer.concat(parts));
  requests.push(body.model);
  if(body.model!=="worker-b") {res.writeHead(503).end();return;}
  const answer=[{question:1,fr:"Quatre.",en:"Four.",source:"s",quote:"Four"}];
  res.end(JSON.stringify({choices:[{message:{content:JSON.stringify(answer)}}]}));
});
server.listen(0,"127.0.0.1");
await once(server,"listening");
try {
  const env={...process.env,VOCE_WORKERS_FILE:join(dir,"workers.json")};
  const config=["a","b","c"].map((id,priority)=>({id,priority,model:"worker-"+id,port:server.address().port,
    kinds:["research"],backend:id==="c"?"cuda":"cpu",languages:id==="c"?["ja"]:["en","fr"]}));
  await writeFile(env.VOCE_WORKERS_FILE,JSON.stringify(config));
  const task=join(dir,"task.json");
  const run=async(script,...args)=>JSON.parse((await exec(process.execPath,["scripts/"+script,...args],{env})).stdout);
  assert.deepEqual((await run("voce_network.mjs","status")).map(x=>x.model_listed),[false,true,false]);
  await writeFile(task,JSON.stringify({dataClass:"synthetic",prompt:"Count.",kind:"research",languages:["fr"],backend:"cpu"}));
  assert.equal((await run("voce_network.mjs","run",task)).provider,"b");
  assert.deepEqual(requests.splice(0),["worker-a","worker-b"]);
  await writeFile(env.VOCE_WORKERS_FILE,JSON.stringify(config.slice(1)));
  assert.equal((await run("voce_network.mjs","run",task)).provider,"b");
  assert.deepEqual(requests.splice(0),["worker-b"]);
  await writeFile(task,JSON.stringify({dataClass:"synthetic",questions:["Count?"],documents:[{id:"s",text:"Four"}]}));
  assert.equal((await run("voce_synthesise.mjs",task)).status,"cited_draft");
  assert.deepEqual(requests.splice(0),["worker-b"]);
  await writeFile(task,JSON.stringify({dataClass:"synthetic",prompt:"Count",kind:"research",languages:["hi"],backend:"cuda"}));
  await assert.rejects(run("voce_network.mjs","run",task),e=>JSON.parse(e.stdout).status==="unavailable");
  assert.deepEqual(requests,[]);
  console.log("Local HTTP fixtures: discovery, task routing, fallback, worker replacement, bilingual synthesis, missing capability passed.");
} finally {
  server.closeAllConnections(); server.close();
  await rm(dir,{recursive:true,force:true});
}
