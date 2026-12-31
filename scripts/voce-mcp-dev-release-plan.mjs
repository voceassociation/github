// Public MCP and developer portal release candidate, four exact reviewed blobs. No network or credentials.
import {readFileSync, writeFileSync, readdirSync, lstatSync} from 'node:fs';
import {join, extname} from 'node:path';
import {createHash} from 'node:crypto';
import {blake3} from './vendor/noble-hashes/src/blake3.ts';
import assert from 'node:assert/strict';

const [root, out] = process.argv.slice(2);
assert(root && out);
const sha = b => createHash('sha256').update(b).digest('hex');
const pinned = {
  "index.html": "a2e2505dc6026600efa8238a3b99d8eae574fa43",
  "developers.html": "f9b49830ecdf43efe47cfb13760be08aa00ae164",
  "fr/developers.html": "00ad92d831d056da8d5f9e05481142955912dfc0",
  "it/developers.html": "1f2a8644dbf8b2953d57fb9327733b63b446956a"
};
const pages = new Set(Object.keys(pinned));
const additions = new Set(['developers.html','fr/developers.html','it/developers.html']);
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
assert(names.includes('index.html'));
for (const name of additions) assert(!names.includes(name), 'Unexpected baseline addition: '+name);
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
// The three developer routes did not exist in the deployed baseline.
for (const name of [...additions].sort()) {
  assert(lstatSync(name).isFile() && !lstatSync(name).isSymbolicLink());
  const page = readFileSync(name);
  assert.equal(gitBlobSha(page), pinned[name], 'Reviewed blob changed: '+name);
  const html = page.toString('utf8');
  const canonical = 'https://voce.life/'+name.replace(/\.html$/,'');
  assert(html.includes('rel="canonical" href="'+canonical+'"'));
  for (const [lang,path] of [['en','developers'],['fr','fr/developers'],['it','it/developers']]) {
    assert(html.includes('rel="alternate" hreflang="'+lang+'" href="https://voce.life/'+path+'"'));
  }
  assert(html.includes('https://voce.life/mcp') && html.includes('voce-quantum'));
  const fresh = item(name,page);
  manifests[1]['/'+name] = fresh;
  contents[1].push([name,sha(page)]);
  changes.push({path:'/'+name,before:null,after:fresh,sha256:sha(page)});
}
const home = readFileSync('index.html','utf8');
assert.equal((home.match(/id="mcp-performance"/g)||[]).length,1);
assert(home.includes('href="/developers" data-home-route="developers"'));
assert(home.includes('https://mcpservers.org/servers/voce-life-mcp-connect'));
assert.equal(changes.length, pages.size);
assert.equal(Object.keys(manifests[1]).length,2876);
assert.equal(contents[1].length,2876);
assert.equal(changes.filter(x=>x.before===null).length,3);
assert.equal(changes.filter(x=>x.before!==null).length,1);
for (const name of names) if (!pages.has(name)) assert.deepEqual(manifests[1]['/'+name],manifests[0]['/'+name]);

const hashes = manifests.map(x => sha(JSON.stringify(x)));
assert.equal(hashes[0], '721af7033b1d2b8d7f511fd3a1eeb53e29b23c97645bb86da71784dd3112df60');
const inventories = contents.map(x => sha(JSON.stringify(x)));
assert.equal(inventories[0], '823d9c300755ddae3674020ebc626edd1d76fc12441f11f9eea308355b275877');
const plan = {
  schema:'voce-public-mcp-dev-assets-v1', target:'github', environment:'voce-site-production',
  baselineCommit:'d7a5be47cb9424c27e443e773205d1ead2e52e3c',
  baselineDeployment:'b87d37b9-2d25-4251-9c5c-46353ad02ef1',
  baselineVersion:'3cba7972-6729-4899-b60d-f93171abb72a',
  inheritedModules:{
    'art-vault-shared-entry.js':'759800bac600454268120add3d4497d46ded37d4e5cc3c27d9cd215338665e11',
    '_headers':sha(readFileSync(join(root,'_headers')))
  },
  sourceBlobs:pinned, baselineTotal:names.length, total:names.length+additions.size, unchanged:names.length-1, changes,
  manifestSHA256:hashes, inventorySHA256:inventories
};
writeFileSync(join(out,'baseline.json'),JSON.stringify(manifests[0]),{flag:'wx'});
writeFileSync(join(out,'candidate.json'),JSON.stringify(manifests[1]),{flag:'wx'});
writeFileSync(join(out,'plan.json'),JSON.stringify(plan),{flag:'wx'});
console.log(JSON.stringify(plan,null,2));
console.log('Plan SHA256',sha(JSON.stringify(plan)));
