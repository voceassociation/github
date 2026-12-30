// Public SEO release candidate, exact 11 reviewed blobs. No network or credentials.
import {readFileSync, writeFileSync, readdirSync, lstatSync} from 'node:fs';
import {join, extname} from 'node:path';
import {createHash} from 'node:crypto';
import {blake3} from './vendor/noble-hashes/src/blake3.ts';
import assert from 'node:assert/strict';

const [root, out] = process.argv.slice(2);
assert(root && out);
const sha = b => createHash('sha256').update(b).digest('hex');
const pinned = {
  "robots.txt": "91aeb863958f0f4f8e8a0df80db40382330df92d",
  "llms.txt": "879908ec4b434e4121ff26493180bd8008c2040f",
  "sitemap.xml": "fc438831bbdcfadf3ae237bf0e8ec03a109304cd",
  "global.html": "b97d964ac74237f410c7040d2a7f2cec0a4ce64f",
  "fr/global.html": "2d2da11dad55fd3f7af0b7ab53ccbc35549dfb49",
  "it/global.html": "9c9e6be5767e240db7d8233145a7ee223942fd6f",
  "health-agent.html": "e9026673b2457a75ff5c22f029e296ac1031ab72",
  "fr/health-agent.html": "68c4624630f355783b1a0707a9650652e623ffaa",
  "it/health-agent.html": "26292f7be928560eca6d4e1a65ce9df72a7d0c67",
  "research/introspective-technoference.html": "7060a1d776bda196888a1fed86a0f7a6db439154",
  "research/parental-technoference-language-development.html": "b3a6a4f5fa289e19ced75568056272cee14b78b4"
};
const pages = new Set(Object.keys(pinned));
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
assert.equal(changes.length, pages.size);
const hashes = manifests.map(x => sha(JSON.stringify(x)));
assert.equal(hashes[0], '721af7033b1d2b8d7f511fd3a1eeb53e29b23c97645bb86da71784dd3112df60');
const inventories = contents.map(x => sha(JSON.stringify(x)));
assert.equal(inventories[0], '823d9c300755ddae3674020ebc626edd1d76fc12441f11f9eea308355b275877');
const plan = {
  schema:'voce-public-seo-assets-v1', target:'github', environment:'voce-site-production',
  baselineCommit:'d7a5be47cb9424c27e443e773205d1ead2e52e3c',
  baselineDeployment:'b87d37b9-2d25-4251-9c5c-46353ad02ef1',
  baselineVersion:'3cba7972-6729-4899-b60d-f93171abb72a',
  inheritedModules:{
    'art-vault-shared-entry.js':'759800bac600454268120add3d4497d46ded37d4e5cc3c27d9cd215338665e11',
    '_headers':sha(readFileSync(join(root,'_headers')))
  },
  sourceBlobs:pinned, total:names.length, unchanged:names.length-changes.length, changes,
  manifestSHA256:hashes, inventorySHA256:inventories
};
writeFileSync(join(out,'baseline.json'),JSON.stringify(manifests[0]),{flag:'wx'});
writeFileSync(join(out,'candidate.json'),JSON.stringify(manifests[1]),{flag:'wx'});
writeFileSync(join(out,'plan.json'),JSON.stringify(plan),{flag:'wx'});
console.log(JSON.stringify(plan,null,2));
console.log('Plan SHA256',sha(JSON.stringify(plan)));
