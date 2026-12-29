// Single change set for the three public Intelligence pages. No network or credentials.
import {readFileSync, writeFileSync, readdirSync, lstatSync} from 'node:fs';
import {join, extname} from 'node:path';
import {createHash} from 'node:crypto';
import {blake3} from './vendor/noble-hashes/src/blake3.ts';
import assert from 'node:assert/strict';

const [root, out] = process.argv.slice(2);
assert(root && out);
const sha = b => createHash('sha256').update(b).digest('hex');
const pages = new Set(['intelligence.html','fr/intelligence.html','it/intelligence.html']);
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
assert.equal(changes.length, pages.size);
const hashes = manifests.map(x => sha(JSON.stringify(x)));
assert.deepEqual(hashes, [
  '721af7033b1d2b8d7f511fd3a1eeb53e29b23c97645bb86da71784dd3112df60',
  '144b596a7e636c988f39cc08a9c5624aa08199a7add3afee166d44746334a3c7'
]);
const inventories = contents.map(x => sha(JSON.stringify(x)));
assert.deepEqual(inventories, [
  '823d9c300755ddae3674020ebc626edd1d76fc12441f11f9eea308355b275877',
  'dd5a9349d286a0a787b7833002823b8e882ad3dc62a2fa86f4e53f62a42bc2ac'
]);
const plan = {
  schema:'voce-intelligence-assets-v1', target:'github', environment:'voce-site-production',
  baselineCommit:'d7a5be47cb9424c27e443e773205d1ead2e52e3c',
  baselineDeployment:'b87d37b9-2d25-4251-9c5c-46353ad02ef1',
  baselineVersion:'3cba7972-6729-4899-b60d-f93171abb72a',
  inheritedModules:{
    'art-vault-shared-entry.js':'759800bac600454268120add3d4497d46ded37d4e5cc3c27d9cd215338665e11',
    '_headers':sha(readFileSync(join(root,'_headers')))
  },
  total:names.length, unchanged:names.length-changes.length, changes,
  manifestSHA256:hashes, inventorySHA256:inventories
};
writeFileSync(join(out,'baseline.json'),JSON.stringify(manifests[0]),{flag:'wx'});
writeFileSync(join(out,'candidate.json'),JSON.stringify(manifests[1]),{flag:'wx'});
writeFileSync(join(out,'plan.json'),JSON.stringify(plan),{flag:'wx'});
console.log(JSON.stringify(plan,null,2));
console.log('Plan SHA256',sha(JSON.stringify(plan)));
