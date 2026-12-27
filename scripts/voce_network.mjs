import {readFile} from "node:fs/promises";
import {fileURLToPath, pathToFileURL} from "node:url";
import {spawnSync} from "node:child_process";
import {localAdapter, routeTask} from "./voce_agent_router.mjs";

const backends = ["cpu","cuda","rocm","metal"];
const kinds = ["general","research","coding"];

function stringList(value) {
  return Array.isArray(value) && value.length > 0 && value.every(x => typeof x === "string" && x.trim());
}

export async function configuredWorkers(path = process.env.VOCE_WORKERS_FILE) {
  if (!path) {
    const defaults = [
      {id:"ministral",model:"Ministral-3-8B-Instruct-2512-Q4_K_M",port:Number(process.env.MINISTRAL_PORT || 8081),priority:0,kinds},
      {id:"qwen",model:"Qwen3-8B-Q4_K_M",port:Number(process.env.QWEN_PORT || 8082),priority:1,kinds}
    ];
    // Explicit opt-in only: existing local runtime, no cloud allocation or automatic download.
    if (process.env.VOCE_THINKINGCAP_ENABLE === "1") {
      const port = Number(process.env.VOCE_THINKINGCAP_PORT || 8083);
      if (!Number.isInteger(port) || port < 1 || port > 65535 || defaults.some(r=>r.port===port)) throw Error("Invalid ThinkingCap port");
      defaults.push({id:"thinkingcap",model:"bottlecapai/ThinkingCap-Qwen4-35B-A3B",port,priority:2,kinds:["general","research","coding"],backend:"cuda",languages:["en"]});
    }
    return defaults;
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
  if (mode === "check-media" && file) {
    const script = fileURLToPath(new URL("./voce_media.py", import.meta.url));
    const child = spawnSync(process.env.PYTHON || "python3", [script, file], {stdio:"inherit"});
    if (child.error) throw child.error;
    process.exitCode = child.status ?? 1;
  } else if ((mode === "segment" || mode === "check-copy") && file) {
    const script = mode === "segment" ? "./voce_segment.py" : "./voce_check_copy.py";
    const worker = fileURLToPath(new URL(script, import.meta.url));
    const child = spawnSync(process.env.PYTHON || "python3",[worker,file],{stdio:"inherit"});
    if (child.error) throw child.error;
    process.exitCode = child.status ?? 1;
  } else if (mode === "status") {
    const rows = await configuredWorkers();
    console.log(JSON.stringify(await Promise.all(rows.map(inspectWorker)),null,2));
  } else if (mode === "run" && file) {
    const task = JSON.parse(await readFile(file,"utf8"));
    const selected = selectWorkers(await configuredWorkers(),task);
    const result = await routeTask(task,selected.map(makeAdapter),{allowedProviders:selected.map(r=>r.id)});
    console.log(JSON.stringify(result,null,2));
    if (result.status !== "ok") process.exitCode = 1;
  } else throw Error("Use status, run TASK.json segment DOCUMENT.json check-copy DOCUMENT.json or check-media JOB.json");
}
