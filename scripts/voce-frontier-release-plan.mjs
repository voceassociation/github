// Public Frontier release candidate: exact reviewed static blobs; no network or credentials.
import {readFileSync, writeFileSync, readdirSync, lstatSync} from 'node:fs';
import {join, extname} from 'node:path';
import {createHash} from 'node:crypto';
import {blake3} from './vendor/noble-hashes/src/blake3.ts';
import assert from 'node:assert/strict';

const [root, out] = process.argv.slice(2);
assert(root && out);
const sha = b => createHash('sha256').update(b).digest('hex');
const pinned = {
  "zh-hant/frontier-intelligence.html": "cbd99079d00a3d0fceb24b2e394b98863060c82e",
  "zh/frontier-intelligence.html": "cd5de76d2162b0ce406deae1f40a57513c52a840",
  "fr/frontier-intelligence.html": "2e00cb3100f96b861bf675b962c2cd0b27edb825",
  "it/frontier-intelligence.html": "2169db679f93e8d5fd30efbf25b2e5a9b3725750",
  "ja/frontier-intelligence.html": "5e069cfdfeae55adda6a812399b8cdf7cee25d39",
  "ko/frontier-intelligence.html": "3610d23a489b3c3441615753feed2d5c3f75c2fe",
  "frontier-intelligence.html": "7ca4fd682f163a728526eb7e062958c5a3a729a9",
  "ar/frontier-intelligence.html": "39aa6d5c813aac0ad2e9371769f211330e891803",
  "frontier-intelligence/predictive-medicine.html": "b9dd8f2efa3ab66b5b5518e6e265e3b609288161",
  "he/frontier-intelligence.html": "13802ff481ba4e80c592bf3236fe54c18d1083f3",
  "frontier-intelligence/robotics.html": "253ba255e12205b583ab13f920346abf7dc6699c",
  "frontier-intelligence/health.html": "0bb86c4ca78bd8edecdcc317a667d3a6d936c9dd",
  "frontier-intelligence/mobility.html": "24af7eb1b13af1225dce193e7715d40b91296bbc",
  "frontier-intelligence/industry.html": "f19a963984b1c149fe4323e7b23f0e22a06b00f7",
  "hi/frontier-intelligence.html": "41b385d64bdd25311eb4d31af226c494d7ad586d",
  "es/frontier-intelligence.html": "1abd1c305e67e4536d1bab1c1d024125a262adc8",
  "frontier-intelligence/travel-ota.html": "7c095b39529e1e9333fa06892091e79e3af3bfe3",
  "sitemap-frontier.xml": "a8ebff8049fc5a32dcb5a2e074e63f7f4d163fab",
  "frontier-intelligence/water.html": "1545d5dac9b244a7144f3bd2281965dd39bb51b1",
  "frontier-intelligence/exoskeletons.html": "d61af0dc62ce9b2255c5135ef722b28babe04e8a",
  "frontier-intelligence/energy.html": "8217cfe419e92438e2821ffb15da243d849b7e76",
  "frontier-intelligence/llms.txt": "d97ac26d1df54ed503f0e3bf20412ade0efaa2eb",
  "predictive-intelligence/index.html": "e393970673d48f26cde2ae4d1016c523f857ed1f"
};
const pages = new Set(Object.keys(pinned));
assert.equal(pages.size,23);
function gitBlobSha(bytes) { return createHash('sha1').update('blob ' + bytes.length + '\0').update(bytes).digest('hex'); }
const ignore = readFileSync(join(root,'.assetsignore'));
assert.equal(sha(ignore), '8abd06b9db5789c2079949f046392942927f136cd5ee78832891f736ca4ae07f');
assert.equal(sha(readFileSync(join(root,'_headers'))), 'a46b9b238b424f3c8d58384b74d9ce2b479db3939b5463a522e8ae8bc0066892');
// This pinned ignore file contains only literal basenames, no wildcard or negation.
const excluded = new Set(ignore.toString().trim().split('\n'));
for (const part of excluded) assert.match(part, /^[A-Za-z0-9._-]+$/);
const names = [];
function walk(prefix) {
  for (const entry of readdirSync(join(root,prefix), {withFileTypes:true})) {
    if (excluded.has(entry.name)) continue;
    const path = prefix + entry.name;
    if (path === '.assetsignore' || path === '_headers') continue;
    assert(!entry.isSymbolicLink());
    if (entry.isDirectory()) walk(path + '/');
    else {
      assert(entry.isFile() && !path.includes('\\'));
      names.push(path);
    }
  }
}
walk('');
names.sort();
assert.equal(names.length, 2873);
const manifests = [Object.create(null),Object.create(null)];
const contents = [[],[]];
const changes = [];
function item(path, bytes) {
  const value = bytes.toString('base64') + extname(path).slice(1);
  const hash = Buffer.from(blake3(Buffer.from(value))).toString('hex').slice(0,32);
  return {hash, size:bytes.length};
}
for (const name of names) {
  const raw = readFileSync(join(root,name));
  const old = item(name, raw);
  const path = '/' + name;
  manifests[0][path] = old;
  contents[0].push([name,sha(raw)]);
  if (pages.has(name)) {
    assert(lstatSync(name).isFile());
    const page = readFileSync(name);
    assert.equal(gitBlobSha(page), pinned[name], 'Reviewed blob changed: '+name);
    const fresh = item(name, page);
    assert.notEqual(old.hash, fresh.hash);
    manifests[1][path] = fresh;
    contents[1].push([name,sha(page)]);
    changes.push({path,before:old,after:fresh,sha256:sha(page)});
  } else {
    manifests[1][path] = old;
    contents[1].push(contents[0].at(-1));
  }
}
// New paths are appended only from the exact allowlist; never copy repository root.
for (const name of [...pages].sort()) {
  if (names.includes(name)) continue;
  assert(lstatSync(name).isFile());
  const page = readFileSync(name);
  assert.equal(gitBlobSha(page), pinned[name], 'Reviewed blob changed: '+name);
  const fresh = item(name, page);
  manifests[1]['/'+name]=fresh;
  contents[1].push([name,sha(page)]);
  changes.push({path:'/'+name,before:null,after:fresh,sha256:sha(page)});
}
assert.equal(changes.length, pages.size);
assert.equal(Object.keys(manifests[1]).length, names.length + changes.filter(x=>x.before===null).length);
for (const [path,old] of Object.entries(manifests[0])) {
  if (!pages.has(path.slice(1))) assert.deepEqual(manifests[1][path],old);
}
const hashes = manifests.map(x => sha(JSON.stringify(x)));
assert.equal(hashes[0], '721af7033b1d2b8d7f511fd3a1eeb53e29b23c97645bb86da71784dd3112df60');
const inventories = contents.map(x => sha(JSON.stringify(x)));
assert.equal(inventories[0], '823d9c300755ddae3674020ebc626edd1d76fc12441f11f9eea308355b275877');
const plan = {
  schema:'voce-public-frontier-assets-v1', target:'github', environment:'voce-site-production',
  baselineCommit:'d7a5be47cb9424c27e443e773205d1ead2e52e3c',
  baselineDeployment:'b87d37b9-2d25-4251-9c5c-46353ad02ef1',
  baselineVersion:'3cba7972-6729-4899-b60d-f93171abb72a',
  inheritedModules:{
    'art-vault-shared-entry.js':'759800bac600454268120add3d4497d46ded37d4e5cc3c27d9cd215338665e11',
    '_headers':sha(readFileSync(join(root,'_headers')))
  },
  sourceBlobs:pinned, total:Object.keys(manifests[1]).length, unchanged:names.length-changes.filter(x=>x.before!==null).length, changes,
  manifestSHA256:hashes, inventorySHA256:inventories
};
writeFileSync(join(out,'baseline.json'),JSON.stringify(manifests[0]),{flag:'wx'});
writeFileSync(join(out,'candidate.json'),JSON.stringify(manifests[1]),{flag:'wx'});
writeFileSync(join(out,'plan.json'),JSON.stringify(plan),{flag:'wx'});
console.log(JSON.stringify(plan,null,2));
console.log('Plan SHA256',sha(JSON.stringify(plan)));
