// Reproduce the exact cross-PR integration trial without touching a branch or publishing.
// Full checkout (the three pinned commits must be available locally):
//   node tests/mcp-top10-cross-pr.mjs
// Or use --fixtures /path/to/snapshot-root (base/, cache/, research/).
// Fixture mode checks the same Git blob hashes; it cannot inspect #205's Git tree.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm, writeFile, copyFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';

const pins = Object.freeze({
  base: 'b0322fb48decad2f8f6ace68b8bb351391c31ebc',
  cache: '70475d5e1d73c925e0ab7f064147b3c16727ec91', // #202
  research: '07d7bc9683f6a82b87335f4fef0ff383d7fbfa71', // #204 runtime, no test-only commits
  release: '23e65335f33250659881c7cda683e1a20d4a6637', // #205, frozen #171 publisher only
});
const mcp='voce-public-mcp.mjs', vocab='voce-search-vocabulary.mjs', index='data/mcp-public-index.json';
const gateway='tests/mcp-gateway.mjs', cacheBench='tests/mcp-public-cache-benchmark.mjs', researchBench='tests/mcp-top10-comparison.mjs';
const blobs = {
  base: {[mcp]:'9e7578593d89dcac20191b6cf3cf42593eb6bfaa',[vocab]:'a774925120bdc31bd8e8b60ff46573cd6c6814a4',[index]:'f3d52cb64143a6dbabe913cdac8bbfc1ee3a2d62'},
  cache: {[mcp]:'36198136abd08640e28ad8ce2173d18d13e32411',[gateway]:'5372012f7c53176fbfe5aff50df0107e8f22219f',[cacheBench]:'cc356ff1a2f63079c71b230c1eccf3cbb4bda648'},
  research: {[mcp]:'997bc82965764532d29013521a5170ae20d53a19',[vocab]:'5ad4ed2912b390775551397976c0bdffc1af8cc3',[researchBench]:'30436e8237611e2183179f7337e1eccbe510c184'},
};
const args=process.argv.slice(2);
assert(args.length===0 || (args.length===2 && args[0]==='--fixtures'), 'Expected --fixtures PATH or no arguments');
const fixtures=args.length?resolve(args[1]):null;
const git=(args)=>execFileSync('git',args,{maxBuffer:16*1024*1024});
const blob=(bytes)=>createHash('sha1').update(`blob ${bytes.length}\0`).update(bytes).digest('hex');
const work=await mkdtemp(join(tmpdir(),'voce-mcp-cross-pr-'));
const at=(lane,path)=>join(work,lane,path);
const save=async(path,bytes)=>{await mkdir(dirname(path),{recursive:true});await writeFile(path,bytes);};
const run=(test,...args)=>execFileSync(process.execPath,[at('combined',test),...args],{stdio:'inherit'});
try {
  for (const [lane,files] of Object.entries(blobs)) for (const [path,expected] of Object.entries(files)) {
    const bytes=fixtures?await readFile(join(fixtures,lane,path)):git(['show',`${pins[lane]}:${path}`]);
    assert.equal(blob(bytes),expected,`${lane}/${path}: exact Git blob mismatch`);
    await save(at(lane,path),bytes);
  }
  const corpus=await readFile(at('base',index));
  assert.equal(createHash('sha256').update(corpus).digest('hex'),'e748d964642c97fc8fa1edae4d738915cbd65a63ada0c9818d689e03ecd6c4b4');
  assert.equal(JSON.parse(corpus).records.length,1981);
  await copyFile(at('base',vocab),at('cache',vocab));
  // A conflict is fatal; no automatic conflict resolution or ref update is attempted.
  const merged=git(['merge-file','-p',at('cache',mcp),at('base',mcp),at('research',mcp)]);
  await save(at('combined',mcp),merged);
  for (const [lane,path] of [['research',vocab],['cache',gateway],['cache',cacheBench],['research',researchBench],['base',index]]) {
    await save(at('combined',path),await readFile(at(lane,path)));
  }
  let releasePathCheck='not checked in fixture mode';
  if (!fixtures) {
    const list=ref=>git(['diff','--name-only',pins.base,ref]).toString().trim().split('\n').filter(Boolean);
    // For #202, compare to its own frozen parent, because #198 advanced main separately.
    const cacheFiles=git(['diff','--name-only','4cf975f6bcf902f0aebc4b019fbe1b52f2a8abab',pins.cache]).toString().trim().split('\n');
    const functional=new Set([...cacheFiles,...list(pins.research)]);
    const overlapping=list(pins.release).filter(p=>functional.has(p));
    assert.deepEqual(overlapping,[],'#205 publisher changes overlap runtime paths');
    releasePathCheck='disjoint from runtime paths; no release or signature validated';
  }
  console.log(JSON.stringify({pins,blobsVerified:true,records:1981,mergedBlob:blob(merged),releasePathCheck,scope:'local source parity only; no live network, ranking, credential validation or release'},null,2));
  run(gateway);
  // Combined vs #202: isolates the marginal value of #204 on the actual corpus.
  run(researchBench,at('cache',mcp),at('base',index));
  // Combined vs frozen runtime: all 21 cache signatures, cold, holdout, mixed and discovery.
  run(cacheBench,at('base',mcp));
} finally {
  await rm(work,{recursive:true,force:true});
}
