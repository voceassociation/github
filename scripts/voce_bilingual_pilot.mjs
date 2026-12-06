import { randomBytes, randomInt, randomUUID, createHash } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { routeTask, localAdapter } from "./voce_agent_router.mjs";

// Fixed selection rule, one inference per arm, no fallback or access to the scoring key.
const models = [
  { id: "ministral", model: "Ministral-3-8B-Instruct-2512-Q4_K_M", port: Number(process.env.MINISTRAL_PORT || 8081) },
  { id: "qwen", model: "Qwen3-8B-Q4_K_M", port: Number(process.env.QWEN_PORT || 8082) }
];
const providers = models.map(m => localAdapter({ ...m, fetchFn: fetch, timeoutMs: 120000 }));
const tasks = [
  { lang: "fr", notes: ["Brouillon du 2 mars : le budget demandé est de {old} euros.", "Décision signée du 5 mars : plafond approuvé de {n} euros. La date du versement reste ouverte."], question: "State the authorised spending ceiling and whether the payment date is confirmed.", source: 1 },
  { lang: "en", notes: ["Final delivery record: {n} devices accepted. Replacement delivery is pending.", "Supplier forecast: {old} devices expected. Forecast issued before acceptance."], question: "Report how many units were accepted and the status of replacements.", source: 0 },
  { lang: "fr", notes: ["Procès-verbal de clôture : {n} ateliers ont eu lieu. La fréquentation n’a pas été mesurée.", "Le programme provisoire annonçait {old} ateliers."], question: "Give the number of workshops actually held and what is known about attendance.", source: 0 },
  { lang: "en", notes: ["The invitation advertised {old} seats. It did not count attendees.", "The signed roll lists {n} attendees. Remote participation was not recorded."], question: "Give the attendance on the signed roll and the limit on remote attendance data.", source: 1 }
];
function shuffle(items) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}
const out = process.argv[2];
if (!out) throw Error("Pass a new directory for the pilot evidence.");
for (const { port, model } of models) {
  const response = await fetch("http://127.0.0.1:" + port + "/v1/models", {signal: AbortSignal.timeout(5000), redirect:"error"});
  if (!response.ok || !(await response.json()).data?.some(m => m.id === model)) throw Error("Model unavailable: " + model);
}
await mkdir(out);
const save = (name, data) => writeFile(join(out, name), JSON.stringify(data,null,2) + "\n", {flag:"wx"});
const rubric = [], runs = [], reviews = [];
const cases = tasks.map((task, i) => {
  const number = randomInt(20, 90), old = number + randomInt(2, 15);
  const passages = shuffle(task.notes.map((note, index) => ({
    ref: randomBytes(4).toString("hex"), index, text: note.replace("{n}", number).replace("{old}", old)
  })));
  const documents = passages.map(p => "[" + p.ref + "] " + p.text).join("\n");
  const prompt = documents + "\n" + task.question + '\nReturn JSON only: {"fr":"one French sentence","en":"one English sentence"}. In each sentence cite the decisive passage by its exact bracketed ID. Include only the final figure. State uncertainty explicitly.';
  rubric.push({case:i, decisive_source:passages.find(p=>p.index===task.source).ref, final_number:number, superseded_number:old, question:task.question, documents});
  return {case:i, lang:task.lang, prompt};
});
await save("rubric.json",rubric);
for (const task of shuffle(cases)) {
  for (const system of shuffle(["ministral","qwen","voce"])) {
    const selected = system === "voce" ? (task.lang === "fr" ? "ministral" : "qwen") : system;
    const start = performance.now();
    const result = await routeTask({prompt:task.prompt,kind:"research",dataClass:"synthetic"}, providers,
                                   {allowedProviders:[selected], maxAttempts:1, maxCostMicros:0});
    const elapsed = Math.round(performance.now()-start);
    const raw = result.text ?? "";
    let answer;
    try { answer = JSON.parse(raw.trim().replace(/^\x60\x60\x60(?:json)?\s*/i,"").replace(/\s*\x60\x60\x60$/,"")); } catch {}
    const evidence = rubric[task.case];
    const fields = [answer?.fr,answer?.en];
    const expectedMarker = "["+evidence.decisive_source+"]";
    const numeric = new RegExp("\\b"+evidence.final_number+"\\b");
    const superseded = new RegExp("\\b"+evidence.superseded_number+"\\b");
    const mechanicalPass = fields.every(s => {
      if (typeof s !== "string" || !s.includes(expectedMarker)) return false;
      const prose = s.replace(/\[[^\]]*\]/g,"");
      return numeric.test(prose) && !superseded.test(prose);
    });
    const blind_id = randomUUID();
    reviews.push({blind_id,case:task.case,raw});
    runs.push({blind_id,case:task.case,system,model:selected,status:result.status,elapsed_ms:elapsed,
               prompt_sha256:createHash("sha256").update(task.prompt).digest("hex"),mechanical_pass:mechanicalPass});
    console.log(JSON.stringify({case:task.case,system,status:result.status,mechanical_pass:mechanicalPass,elapsed_ms:elapsed}));
  }
}
await save("review-blind.json",shuffle(reviews));
await save("run-key.json",runs);
for (const system of ["ministral","qwen","voce"]) {
  const rows=runs.filter(r=>r.system===system);
  console.log("PILOT "+JSON.stringify({system,planned:tasks.length,completed:rows.filter(r=>r.status==="ok").length,
    mechanical_pass:rows.filter(r=>r.mechanical_pass).length,elapsed_ms:rows.reduce((s,r)=>s+r.elapsed_ms,0)}));
}
if(runs.some(r=>r.status!=="ok")) process.exitCode=1;
