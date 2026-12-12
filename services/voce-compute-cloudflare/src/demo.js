export const DEMO_ID = 'maxcut-trial-20261212-a1';

export function publicDemo(state) {
  if (state?.status !== 'complete' || !state.receipt?.result) return {status:'unavailable',message:'The verified sample is temporarily unavailable.'};
  const {result} = state.receipt;
  return {
    status:'complete', missionId:DEMO_ID, dataClass:'synthetic', engine:'Workers CPU',
    problem:result.problem, vertices:result.vertices, edges:result.edges,
    classical:result.classical, simulation:result.quantum,
    qpuUsed:false, modelUsed:false,
    limitation:'Small ideal simulator benchmark only. No quantum hardware, clinical utility or quantum advantage demonstrated.'
  };
}

export const demoPage = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>VOCE Compute · Verified demonstration</title><style>body{font:17px/1.55 system-ui,sans-serif;max-width:760px;margin:3rem auto;padding:0 1.25rem;color:#173d31;background:#efeae0}h1{font-size:2rem}section{background:white;border-radius:12px;padding:1.5rem;margin:1rem 0}dt{font-weight:700}dd{margin:0 0 .7rem}a{color:#054b36}</style><main><h1>VOCE Compute</h1><p>Verified demonstration of one bounded synthetic MaxCut mission. Results are shown before a client commits to a paid mission.</p><section id="result" aria-live="polite">Loading the live receipt…</section><section><h2>Commission a mission</h2><p>VOCE issues a scope and quote, then an invoice. Work starts after bank transfer is confirmed by VOCE. This demonstration does not initiate a client mission or take payment.</p><p>Contact VOCE through <a href="https://voce.life/">voce.life</a> with the research objective, acceptable data class and desired deliverable. No patient or confidential data should be submitted through this demonstration.</p></section></main><script>fetch('/demo.json',{cache:'no-store'}).then(r=>r.json()).then(d=>{const box=document.getElementById('result');box.replaceChildren();const h=document.createElement('h2');h.textContent=d.status==='complete'?'Completed sample mission':'Sample unavailable';box.append(h);if(d.status!=='complete'){const p=document.createElement('p');p.textContent=d.message;box.append(p);return}const dl=document.createElement('dl');for(const [label,value] of [['Mission',d.missionId],['Engine',d.engine],['Problem',d.problem],['Classical optimum',d.classical.optimum],['QAOA simulation expected cut',d.simulation.bestExpectedCut],['Probability of optimal cut',d.simulation.probabilityOfOptimalCut],['Scope',d.limitation]]){const dt=document.createElement('dt');dt.textContent=label;const dd=document.createElement('dd');dd.textContent=String(value);dl.append(dt,dd)}box.append(dl)}).catch(()=>{document.getElementById('result').textContent='Sample temporarily unavailable.'})</script></html>`;
