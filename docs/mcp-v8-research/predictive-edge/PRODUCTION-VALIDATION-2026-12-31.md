# V8 production validation and IBM Granite runtime — 31 Dec 2026

V8 dedicated Worker deployed at 100%; existing asset bundle and route retained; main Worker unchanged, no additional paid service. Preview URL setting remained disabled. Local Workerd test uses full verified public corpus and 404 shard/projection fixture; actual deployed search and archive fetch smoke tests passed. Regional target remains unverified, because Globalping rejects POST. Asia/GCC require verified POST-capable independent probes and 608 contiguous minute-scale observations per key before real IBM model assessment. The IBM weights are genuine and inference is real, but the test input is synthetic. The adaptive policy did not improve on persistence in this fixture. No production predictive routing or SLA claim.

## Evidence JSON

```json
{
  "date": "2026-12-31",
  "workerd": "1.20261229.1",
  "workerd_result": "workerd/server/server/run.rs:1389: debug: [ TEST ] harness\n{\"records\":1981,\"search\":228,\"pairs\":2214,\"validFetch\":1981}\nworkerd/server/server/run.rs:1396: debug: [ PASS ] harness (5.222797726s)\n",
  "deployment": {
    "worker": "voce-mcp-public",
    "id": "8ae824b3-03cc-48c5-9b0c-186331a0cf61",
    "version": "cc0a8815-a054-4de9-abea-4492155c56f3",
    "rollback": "ad369fa7-fd6f-42c5-99c6-0919e7fa5521",
    "main_unchanged": "b87d37b9-2d25-4251-9c5c-46353ad02ef1",
    "live_pairs": 7,
    "live_json_sha256": "a625dba15b716f35b228612779170407691be575ae828f821c03e771eebaf42a"
  },
  "network": {
    "method": "GET /mcp returns HTTP 405 by design; network-only signal, not equivalent MCP POST. Independent probes not necessarily same networks. One per country per round; no causal claim or SLA.",
    "before_id": "2hzxmxKOVvHkShhXF00021muZ",
    "after_id": "2d70xvGgla3ZLmu7K00021muc",
    "before": [
      {
        "country": "SG",
        "city": "Singapore",
        "status": 405,
        "timings": {
          "total": 334,
          "dns": 276,
          "tcp": 2,
          "tls": 11,
          "firstByte": 45,
          "download": 0
        }
      },
      {
        "country": "IN",
        "city": "Mumbai",
        "status": 405,
        "timings": {
          "total": 158,
          "dns": 47,
          "tcp": 1,
          "tls": 11,
          "firstByte": 98,
          "download": 1
        }
      },
      {
        "country": "KR",
        "city": "Chuncheon",
        "status": 405,
        "timings": {
          "total": 291,
          "dns": 198,
          "tcp": 3,
          "tls": 13,
          "firstByte": 77,
          "download": 0
        }
      },
      {
        "country": "AE",
        "city": "Dubai",
        "status": 405,
        "timings": {
          "total": 532,
          "dns": 113,
          "tcp": 106,
          "tls": 127,
          "firstByte": 185,
          "download": 1
        }
      },
      {
        "country": "SA",
        "city": "Jeddah",
        "status": 405,
        "timings": {
          "total": 560,
          "dns": 367,
          "tcp": 48,
          "tls": 55,
          "firstByte": 90,
          "download": 0
        }
      },
      {
        "country": "OM",
        "city": "Muscat",
        "status": 405,
        "timings": {
          "total": 617,
          "dns": 282,
          "tcp": 2,
          "tls": 10,
          "firstByte": 322,
          "download": 1
        }
      }
    ],
    "after": [
      {
        "country": "SG",
        "city": "Singapore",
        "status": 405,
        "timings": {
          "total": 62,
          "dns": 7,
          "tcp": 1,
          "tls": 9,
          "firstByte": 45,
          "download": 0
        }
      },
      {
        "country": "IN",
        "city": "Mumbai",
        "status": 405,
        "timings": {
          "total": 529,
          "dns": 481,
          "tcp": 2,
          "tls": 11,
          "firstByte": 35,
          "download": 0
        }
      },
      {
        "country": "KR",
        "city": "Chuncheon",
        "status": 405,
        "timings": {
          "total": 97,
          "dns": 47,
          "tcp": 3,
          "tls": 9,
          "firstByte": 38,
          "download": 0
        }
      },
      {
        "country": "AE",
        "city": "Dubai",
        "status": 405,
        "timings": {
          "total": 544,
          "dns": 487,
          "tcp": 11,
          "tls": 18,
          "firstByte": 28,
          "download": 0
        }
      },
      {
        "country": "SA",
        "city": "Riyadh",
        "status": 405,
        "timings": {
          "total": 463,
          "dns": 233,
          "tcp": 60,
          "tls": 69,
          "firstByte": 101,
          "download": 0
        }
      },
      {
        "country": "OM",
        "city": "Muscat",
        "status": 405,
        "timings": {
          "total": 551,
          "dns": 485,
          "tcp": 3,
          "tls": 10,
          "firstByte": 53,
          "download": 0
        }
      }
    ]
  },
  "ibm": {
    "upstream": "ibm-granite/granite-timeseries-ttm-r2",
    "revision": "d6a79570cac0f33d526601cd3a0fc7c80a8f9a2f",
    "manifest": {
      "config.json": "5e2367547c103e92cb8ebc63cbd5ad4d7bf83facad5a2a2ec261fa770ed659d5",
      "model.safetensors": "a706726a7eb01bbcb42994b7dcb3c06ea9557898dbae8d480eb04fe8ccb89710"
    },
    "result": {
      "heldout": 32,
      "mae_ms": 4.616025225795161,
      "baseline_mae_ms": {
        "last": 4.5858585228931235,
        "median8": 6.577916705941532,
        "ema8": 5.4167553881080375,
        "ibm-ttm": 4.528232048853033
      },
      "upper_coverage": 0.875,
      "threshold_ms": 65.0,
      "tp": 13,
      "fp": 2,
      "fn": 1,
      "selected": {
        "last": 0,
        "median8": 2,
        "ema8": 0,
        "ibm-ttm": 30
      },
      "action": "recommendation only",
      "next": {
        "model": "ibm-ttm",
        "point_ms": 55.66367316246033,
        "upper_ms": 62.020741006419115,
        "risk": false,
        "dominant_stage": "tls"
      },
      "test_data": "synthetic fixture only",
      "calls": 97,
      "median_inference_ms": 6.5004960000010215,
      "parameters": 805280,
      "versions": {
        "torch": "2.7.1+cpu",
        "transformers": "4.52.4",
        "granite-tsfm": "0.2.27",
        "safetensors": "0.8.0"
      }
    },
    "additional_pins": {
      "datasets": "3.6.0",
      "huggingface-hub": "0.36.2",
      "tokenizers": "0.21.4",
      "fsspec": "2025.3.0"
    },
    "pip_check": "No broken requirements found."
  },
  "boternity": {
    "recheck_requested_utc": "2026-12-31T18:23:00Z",
    "previous_recheck": "17:27 UTC Healthy 100/100 prior to V8",
    "status": "pending publication/new check",
    "published_rank": 184,
    "published_score": 100
  }
}
```

## harness.mjs

```js
import raw from 'public-index.json';
const {records}=JSON.parse(raw);
export default {async test(_ctrl,env){
 const qs=new Set(['agent identity','oncology','智能体身份','에이전트 신원','एजेंट पहचान','التعليم','cognition','not-a-valid-match-7602']);
 for(const x of records.filter((_,i)=>i%9===0))qs.add(x.title.slice(0,100));
 const calls=[...records.map(x=>({name:'fetch',arguments:{id:x.id}})),...Array.from(qs,q=>({name:'search',arguments:{query:q}}))].map(params=>({method:'tools/call',params}));
 calls.push({method:'initialize',params:{protocolVersion:'2025-06-18'}},{method:'tools/list'},{method:'ping'},{method:'unknown'},{method:'tools/call',params:{name:'nope',arguments:{}}});
 async function call(binding,c,id){const r=await binding.fetch(new Request('https://voce.life/mcp',{method:'POST',headers:{'content-type':'application/json',accept:'application/json'},body:JSON.stringify({jsonrpc:'2.0',id,...c})}));return [r.status,[...r.headers],await r.text()]}
 let valid=0;
 for(const [i,c] of calls.entries()){const x=await call(env.V7,c,i),y=await call(env.V8,c,i);if(JSON.stringify(x)!==JSON.stringify(y))throw Error('Mismatch '+JSON.stringify(c));if(c.params?.name==='fetch'&&!JSON.parse(y[2]).result?.isError)valid++}
 console.log(JSON.stringify({records:records.length,search:qs.size,pairs:calls.length,validFetch:valid}));
}};

```

## assets.mjs

```js
import raw from 'public-index.json';
export default {fetch(req){return new URL(req.url).pathname==='/data/mcp-public-index.json'?new Response(raw,{headers:{'content-type':'application/json'}}):new Response(null,{status:404})}};

```

## test.capnp

```
using Workerd = import "node_modules/workerd/workerd.capnp";
const config :Workerd.Config = (services=[(name="assets",worker=(compatibilityDate="2026-09-29",modules=[(name="assets.mjs",esModule=embed "assets.mjs"),(name="public-index.json",text=embed "../predictive-edge/public-index.json")],bindings=[])),(name="v7",worker=(compatibilityDate="2026-09-29",modules=[(name="public-only-entry.mjs",esModule=embed "../live-v7/public-only-entry.mjs"),(name="hot-fetch.generated.mjs",esModule=embed "../live-v7/hot-fetch.generated.mjs"),(name="hot-search.generated.mjs",esModule=embed "../live-v7/hot-search.generated.mjs"),(name="voce-public-mcp.mjs",esModule=embed "../live-v7/voce-public-mcp.mjs"),(name="voce-search-vocabulary.mjs",esModule=embed "../live-v7/voce-search-vocabulary.mjs")],bindings=[(name="ASSETS",service=(name="assets"))])),(name="v8",worker=(compatibilityDate="2026-09-29",modules=[(name="public-only-entry.mjs",esModule=embed "../candidate-v8/public-only-entry.mjs"),(name="hot-fetch.generated.mjs",esModule=embed "../candidate-v8/hot-fetch.generated.mjs"),(name="hot-search.generated.mjs",esModule=embed "../candidate-v8/hot-search.generated.mjs"),(name="public-tool-runtime.mjs",esModule=embed "../candidate-v8/public-tool-runtime.mjs"),(name="voce-public-mcp.mjs",esModule=embed "../candidate-v8/voce-public-mcp.mjs"),(name="voce-search-vocabulary.mjs",esModule=embed "../candidate-v8/voce-search-vocabulary.mjs")],bindings=[(name="ASSETS",service=(name="assets"))])),(name="harness",worker=(compatibilityDate="2026-09-29",modules=[(name="harness.mjs",esModule=embed "harness.mjs"),(name="public-index.json",text=embed "../predictive-edge/public-index.json")],bindings=[(name="V7",service=(name="v7")),(name="V8",service=(name="v8"))]))]);

```

## live-test.py

```python
import subprocess,json,sys
from pathlib import Path
calls=[{'method':'initialize','params':{'protocolVersion':'2025-06-18','clientInfo':{'name':'VOCE verification','version':'1'},'capabilities':{}}},{'method':'tools/list'},{'method':'ping'},{'method':'tools/call','params':{'name':'search','arguments':{'query':'agent identity'}}},{'method':'tools/call','params':{'name':'search','arguments':{'query':'neuroplasticity cortical memory'}}},{'method':'tools/call','params':{'name':'fetch','arguments':{'id':'topic:atlas'}}}]
index=json.loads(Path('predictive-edge/public-index.json').read_text())
calls.append({'method':'tools/call','params':{'name':'fetch','arguments':{'id':next(r['id'] for r in index['records'] if r['kind']=='archive-citation')}}})
out=[]
for i,c in enumerate(calls):
 body=json.dumps({'jsonrpc':'2.0','id':i,**c}); r=subprocess.run(['curl','-fsS','--max-time','15','-H','Content-Type: application/json','-H','Accept: application/json, text/event-stream','--data-binary',body,'https://voce.life/mcp'],capture_output=True,text=True,check=True)
 d=json.loads(r.stdout); assert d['id']==i and 'result' in d and not d['result'].get('isError'),d
 out.append(d)
Path('runtime-check/'+sys.argv[1]+'.json').write_text(json.dumps(out,ensure_ascii=False,sort_keys=True))
print(f'{len(out)} live MCP calls successful')

```

## ibm-smoke.py

```python
import sys,time,json,statistics,random,importlib.metadata as meta
sys.path.insert(0,'predictive-edge')
from edge_forecast import IBM,evaluate
m=IBM('runtime-check/ttm','runtime-check/ttm/manifest.json')
print('loaded real IBM weights',flush=True)
r=random.Random(20); rows=[[2,8,20+(18 if i%60>=45 else 0)+r.random()*5,16+r.random()*9] for i in range(608)]
timings=[]
def record(x):
 t=time.perf_counter(); y=m(x);timings.append((time.perf_counter()-t)*1000);return y
out=evaluate(rows,record);out.update({'test_data':'synthetic fixture only','calls':len(timings),'median_inference_ms':statistics.median(timings),'parameters':sum(p.numel() for p in m.model.parameters()),'versions':{x:meta.version(x) for x in ['torch','transformers','granite-tsfm','safetensors']}})
open('runtime-check/ibm-result.json','w').write(json.dumps(out,indent=2));print(json.dumps(out,indent=2))

```

