import assert from "node:assert/strict";

// Pure planner: caller must supply authenticated, completed lease proofs.
// A receipt alone is not completion. No network or production writes here.
export function nextBatch(registry, completed) {
  const ids = registry.profileIds.flatMap(p => registry.cohorts.map(c => c.id+"--"+p));
  assert.equal(ids.length,800);
  assert.equal(new Set(ids).size,800);
  const known = new Set(ids);
  const done = new Set();
  for (const proof of completed) {
    assert(known.has(proof.slotId), "Unknown slot");
    if (proof.authenticated === true && proof.completedReadBack === true &&
        /^[a-f0-9]{64}$/.test(proof.checkpoint ?? "")) done.add(proof.slotId);
  }
  return {scope:"control-smoke-only",validated:done.size,remaining:800-done.size,
    slots:ids.filter(id=>!done.has(id)).slice(0,3)};
}
