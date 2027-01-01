(()=>{"use strict";
const run=document.getElementById("run"),measure=document.getElementById("metric"),source=document.getElementById("run-source"),ref=document.getElementById("reference-id"),caption=document.getElementById("caption"),base=caption.textContent.split(" · ")[0],methods=[...document.querySelectorAll("tr[data-method]")],services=["voce-web","voce-public-mcp"],loc=document.body.dataset.locale||"en";
const format=new Intl.NumberFormat(loc,{minimumFractionDigits:2,maximumFractionDigits:2});
function value(x,k,m){const q=k==="last-value"?x.baseline:k==="adaptive"?x.policy:x.model_scores[k];return q&&Number.isFinite(q[m])?q[m]:null}
fetch("evidence.json",{credentials:"omit",cache:"no-store"}).then(r=>{if(!r.ok)throw Error("evidence unavailable");return r.json()}).then(d=>{
if(d.schema!=="voce.predictive-pulse-benchmark.v1"||!Array.isArray(d.runs))throw Error("invalid evidence");
function render(){const x=d.runs.find(a=>a.id===run.value);const m=measure.value;if(!x||!["mae","rmse"].includes(m))return;
for(const tr of methods){const k=tr.dataset.method;services.forEach((s,i)=>{const v=value(x.report.results[s],k,m);tr.cells[i+1].textContent=v===null?"—":format.format(v)})}
const u=new URL(x.source);if(u.origin==="https://github.com"&&u.pathname.startsWith("/voceassociation/github/actions/runs/"))source.href=u.href;
ref.textContent="#"+x.id;caption.textContent=base+" · "+measure.options[measure.selectedIndex].textContent;
}
run.disabled=false;measure.disabled=false;run.addEventListener("change",render);measure.addEventListener("change",render);render();
}).catch(()=>{/* The HTML already contains verified main-run numbers; keep the fallback and controls disabled. */});
})();
