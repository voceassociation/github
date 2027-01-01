import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {mkdtemp, mkdir, rm, writeFile} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import test from "node:test";
import {businessIndex} from "./business-index.mjs";

test("review index requires 800 distinct and attributable product/lease pairs", async t => {
  const root = await mkdtemp(join(tmpdir(), "voce-index-"));
  t.after(() => rm(root, {recursive: true, force: true}));
  const cohorts = Array.from({length: 10}, (_, i) => ({id: "region-" + i}));
  const profileIds = Array.from({length: 80}, (_, i) => "role-" + i);
  const slots = cohorts.flatMap(({id}) => profileIds.map(profile => [id, profile]));
  const write = (path, value) => writeFile(join(root, path), JSON.stringify(value));
  await mkdir(join(root, "data"));
  await write("data/voce-global-agent-network.json", {cohorts, profileIds});
  let previousStage = 0;
  let lastFile, lastProof;
  for (const stage of [10,20,40,80,160,320,640,800]) {
    const directory = "federation-stages/" + stage;
    await mkdir(join(root, directory), {recursive: true});
    const missions = [], leaseProofs = [], deliverables = {};
    for (const [cohort, profile] of slots.slice(previousStage, stage)) {
      const slotId = cohort + "--" + profile;
      const missionId = createHash("sha256").update(slotId).digest("hex");
      const resultDigest = createHash("sha256").update("result:" + slotId).digest("hex");
      missions.push({slotId, missionId, resultDigest, runId: "1", readBack: true, disposition: "executed"});
      leaseProofs.push({slotId, missionId, checkpoint: resultDigest, completedReadBack: true});
      deliverables[missionId] = {cohort, profile, profileSource: "https://example.org/catalog", businessCategory: "provider-qualification"};
    }
    lastFile = directory + "/voce-federation-production-proof.json";
    lastProof = {stage, previousStage, runId: "1", missions, leaseProofs, failures: [], completed:true, verifiedPersistentReceipts:missions.length};
    await write(lastFile, lastProof);
    await write(directory + "/voce-federation-deliverables.json", deliverables);
    previousStage = stage;
  }
  const index = await businessIndex(root);
  assert.equal(index.products.length, 800);
  assert.equal(index.automaticSend, false);
  lastProof.leaseProofs[0].checkpoint = "0".repeat(64);
  await write(lastFile, lastProof);
  await assert.rejects(() => businessIndex(root));
});
