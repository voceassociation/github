import {readFile} from "node:fs/promises";
import {pathToFileURL} from "node:url";
import {localAdapter, routeTask} from "./voce_agent_router.mjs";

const backends = ["cpu","cuda","rocm","metal"];
const kinds = ["general","research","coding"];

function stringList(value) {
  return Array.isArray(value) && value.length > 0 && value.every(x => typeof x === "string" && x.trim());
}

export async function configuredWorkers(path = process.env.VOCE_WORKERS_FILE) {
  if (!path) {
    return [
      {id:"ministral",model:"Ministral-3-8B-Instruct-2512-Q4_K_M",port:Number(process.env.MINISTRAL_PORT || 8081),priority:0,kinds},
      {id:"qwen",model:"Qwen3-8B-Q4_K_M",port:Number(process.env.QWEN_PORT || 8082),priority:1,kinds}
    ];
  }
  const rows = JSON.parse(await readFile(path,"utf8"));
  if (!Array.isArray(rows)) throw Error("Expected a JSON array of local workers");
  const ids = new Set();
  for (const row of rows) {
    if (!row || !stringList([row.id,row.model]) || ids.has(row.id)
        || !Number.isInteger(row.port) || row.port < 1 || row.port > 65535
        || !Number.isSafeInteger(row.priority) || row.priority < 0
        || !stringList(row.kinds) || row.kinds.some(k=>!kinds.includes(k))
        || !stringList(row.languages) || !backends.includes(row.backend)) throw Error("Invalid local worker configuration");
    ids.add(row.id);
  }
  return rows;
}

export function selectWorkers(rows, {languages = [], backend} = {}) {
  if (!Array.isArray(languages) || languages.some(l=>typeof l !== "string" || !l.trim())
      || (backend !== undefined && !backends.includes(backend))) throw Error("Invalid language or backend filter");
  return rows.filter(row => (!backend || row.backend === backend)
    && (!languages.length || languages.every(l => row.languages?.includes(l))));
}

export function makeAdapter(row) {
  return localAdapter({...row,fetchFn:fetch,timeoutMs:120000});
}

async function inspectWorker(row) {
  const {id,port,model,backend} = row;
  let available = false;
  try {
    const response = await fetch("http://127.0.0.1:"+port+"/v1/models", {
      signal:AbortSignal.timeout(3000),redirect:"error"
    });
    if (response.ok) available = (await response.json()).data?.some(m=>m.id===model) === true;
  } catch { /* An offline worker is reported as unavailable. */ }
  return {id,model,port,declared_backend:backend??null,model_listed:available};
}

if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  const [mode,file] = process.argv.slice(2);
  const rows = await configuredWorkers();
  if (mode === "status") {
    console.log(JSON.stringify(await Promise.all(rows.map(inspectWorker)),null,2));
  } else if (mode === "run" && file) {
    const task = JSON.parse(await readFile(file,"utf8"));
    const selected = selectWorkers(rows,task);
    const result = await routeTask(task,selected.map(makeAdapter),{allowedProviders:selected.map(r=>r.id)});
    console.log(JSON.stringify(result,null,2));
    if (result.status !== "ok") process.exitCode = 1;
  } else throw Error("Use status or run TASK.json");
}
