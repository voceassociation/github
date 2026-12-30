import assert from "node:assert/strict";
import {readFile, writeFile} from "node:fs/promises";
import {join} from "node:path";
import {pathToFileURL} from "node:url";

const repo = "https://github.com/voceassociation/github";
const digestPattern = /^[a-f0-9]{64}$/;
const runPattern = /^[1-9][0-9]*$/;
const load = async path => JSON.parse(await readFile(path, "utf8"));

// The deliverables already passed the authenticated client's digest and lease checks.
// Join them to the configured slots separately before Global Affairs can consume them.
export async function businessIndex(root, target=800) {
  const stages=[10,20,40,80,160,320,640,800];assert(stages.includes(target));
  const network = await load(join(root, "data/voce-global-agent-network.json"));
  const configured = new Set(network.cohorts.flatMap(({id}) =>
    network.profileIds.map(profile => id + "--" + profile)));
  assert.equal(configured.size, 800);
  const slots = new Set();
  const ids = new Set();
  const products = [];
  let previous = 0;
  let verificationRun;
  for (const stage of stages.filter(x=>x<=target)) {
    const directory = join(root, "federation-stages", String(stage));
    const [proof, deliverables] = await Promise.all([
      load(join(directory, "voce-federation-production-proof.json")),
      load(join(directory, "voce-federation-deliverables.json"))
    ]);
    assert.equal(proof.stage, stage);
    assert.equal(proof.previousStage, previous);
    assert.equal(proof.failures.length, 0);
    assert.match(proof.runId, runPattern);
    verificationRun = proof.runId;
    assert.equal(proof.completed,true);
    assert.equal(proof.verifiedPersistentReceipts,stage-previous);
    assert.equal(proof.missions.length, stage - previous);
    assert.equal(proof.leaseProofs.length, proof.missions.length);
    assert.equal(Object.keys(deliverables).length, proof.missions.length);
    const leases = new Map(proof.leaseProofs.map(row => [row.missionId, row]));
    for (const row of proof.missions) {
      assert(configured.has(row.slotId) && !slots.has(row.slotId), "Unexpected or duplicate slot");
      assert.match(row.missionId, digestPattern);
      assert(!ids.has(row.missionId), "Duplicate mission");
      const lease = leases.get(row.missionId);
      assert.equal(lease?.slotId, row.slotId);
      assert.equal(lease.completedReadBack, true);
      assert.match(row.resultDigest, digestPattern);
      assert.equal(lease.checkpoint, row.resultDigest);
      assert.equal(row.readBack, true);
      assert.match(row.runId, runPattern);
      const product = deliverables[row.missionId];
      assert(product && typeof product === "object", "Deliverable missing");
      const [cohort, profile] = row.slotId.split("--");
      assert.equal(product.cohort, cohort);
      assert.equal(product.profile, profile);
      assert.equal(typeof product.profileSource, "string");
      assert.equal(new URL(product.profileSource).protocol, "https:");
      slots.add(row.slotId);
      ids.add(row.missionId);
      products.push({
        slotId: row.slotId, missionId: row.missionId, category: product.businessCategory,
        source: product.profileSource, resultDigest: row.resultDigest,
        completionRun: repo + "/actions/runs/" + row.runId,
        evidenceArtifact: "voce-federation-deliverables.json",
        stage, disposition: row.disposition
      });
    }
    assert.equal(slots.size, stage);
    previous = stage;
  }
  return {
    schema: "voce.federation.business-index.v1",
    verificationRun: repo + "/actions/runs/" + verificationRun,
    recipient: "Global Affairs & Amplification",
    scope: "Regional qualification evidence for internal review",
    automaticSend: false, commercialRevenueVerified: null,
    independentEditorialApproval: null, products
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const index = await businessIndex(process.cwd(), Number(process.env.VOCE_TARGET || 10));
  await writeFile("voce-federation-business-index.json", JSON.stringify(index, null, 2) + "\n");
  console.log("Verified products indexed for Global Affairs review:", index.products.length);
}
