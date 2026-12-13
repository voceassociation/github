// Pure policy primitives; authentication and durable storage belong to the existing federation.
export function route(providers, capability) {
  return providers.filter(p => p.verified === true && p.remaining > 0 && p.incrementalCost === 0 && p.capabilities.includes(capability)).sort((a,b)=>a.latencyMs-b.latencyMs)[0]?.id ?? null;
}
export function runtimeStage(receipts) {
  const n = new Set(receipts.filter(r=>r.authenticated===true && r.completed===true && r.readBack===true && r.recoveryVerified===true).map(r=>r.profileId).filter(Boolean)).size;
  return {distinct:n,stage:[800,80,10].find(x=>n>=x)??0};
}
export function memoryEligible(record) {
  return Boolean(record.source && record.digest && record.authorized===true && record.publicSafe===true);
}
export function businessEligible(deliverable) {
  return Boolean(deliverable.digest && deliverable.accepted===true && deliverable.invoiceAuthorized===true);
}
export function evolutionEligible(benchmark) {
  return Boolean(benchmark.baselineDigest && benchmark.resultDigest && benchmark.reproduced===true && benchmark.argosReviewed===true);
}
