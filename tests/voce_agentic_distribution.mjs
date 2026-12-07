import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {createHash} from "node:crypto";
import {discover} from "../scripts/voce_discover_services.mjs";
const manifest=JSON.parse(await readFile(new URL("../data/voce-agentic-distribution.json",import.meta.url),"utf8"));
assert.equal(manifest.services.length,3);
assert.equal(discover(manifest,"research-citations")[0].id,"public-research");
assert.equal(discover(manifest,"developer-integration").length,2);
assert.deepEqual(discover(manifest,"unrelated-request"),[]);
assert.deepEqual(discover(manifest,"clinical-diagnosis"),[]);
assert.throws(()=>discover(manifest,""));
assert.throws(()=>discover(manifest,"https://example.org"));
for(const s of manifest.services){
 const bytes=await readFile(new URL("../"+s.passport.sourcePath,import.meta.url));
 const digest=createHash("sha1").update("blob "+bytes.length+"\0").update(bytes).digest("hex");
 assert.equal(digest,s.passport.gitBlobSha);
 assert.equal(s.passport.digitalSignature,false);
 assert.equal(new URL(s.url).origin,"https://voce.life");
}
assert.equal(manifest.target.activeDeploymentsVerified,false);
console.log("PASS: three provenance hashes, relevant discovery, unrelated and clinical exclusions; offline checks only.");
