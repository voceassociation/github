import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {READINGS} from '../reader-context-data.js';
import {readerContextForPath, renderReaderContext, archiveReaderContext} from '../reader-context.js';
import worker from '../worker.js';

const corpus = JSON.parse(fs.readFileSync(new URL('../data/corpus.json', import.meta.url)));
const routes = JSON.parse(fs.readFileSync(new URL('../data/article-routes.json', import.meta.url)));

test('supporting language follows both restored page language and subsequent language changes', () => {
  const panels = ['fr','en','it'].map(lang => ({dataset:{readerLanguage:lang}, hidden:lang!=='en'}));
  const html = {lang:'fr'};let changed, clicked;
  const document = {documentElement:html,querySelectorAll:()=>panels,addEventListener:(name,callback)=>{clicked=callback;}};
  vm.runInNewContext(fs.readFileSync(new URL('../reader-context-ui.js',import.meta.url),'utf8'), {
    document,MutationObserver:class {constructor(callback){changed=callback;} observe(){}}
  });
  assert.deepEqual(panels.filter(x=>!x.hidden).map(x=>x.dataset.readerLanguage),['fr']);
  html.lang='it';changed();
  assert.deepEqual(panels.filter(x=>!x.hidden).map(x=>x.dataset.readerLanguage),['it']);
  clicked({target:{closest:()=>({dataset:{lang:'en'}})}});
  assert.deepEqual(panels.filter(x=>!x.hidden).map(x=>x.dataset.readerLanguage),['en']);
});

test('curated links refer to distinct original records with permanent routes and exact dates', () => {
  assert.equal(new Set(READINGS.map(r => r.id)).size, READINGS.length);
  for (const reading of READINGS) {
    const item = corpus.items.find(x => x.id === reading.id);
    const route = routes.items.find(x => x.id === reading.id);
    assert.ok(item && route && !route.redirect_to);
    assert.equal(reading.url, item.canonical_url);
    assert.equal(reading.url, 'https://voce.life' + route.path);
    assert.equal(reading.title, item.title);
    assert.equal(reading.date, item.date_published.slice(0, 10));
  }
});

test('explicit locales win; context excludes private, API, case and unknown routes', () => {
  for (const lang of ['fr','en','it']) {
    assert.equal(readerContextForPath('/'+lang+'/cours.html').lang, lang);
    const html = renderReaderContext(readerContextForPath('/'+lang+'/governance'));
    assert.equal((html.match(/data-reader-language="[a-z]+" lang="[a-z]+">/g) || []).length, 1);
    assert.ok(html.includes(`data-reader-language="${lang}" lang="${lang}">`));
  }
  for (const path of ['/art/vault','/api/legis/analyse','/fr/legis/aide','/applied/post-saas','/unknown','/archive/2026/11/05/unknown']) {
    assert.equal(readerContextForPath(path), null);
  }
});

test('related links are bounded, exclude the article itself and never inject source markup', () => {
  const original = corpus.items.find(x => x.id === READINGS[0].id);
  const html = archiveReaderContext(original);
  // One citation points to the article; no related-reading card points to itself.
  assert.ok(!html.includes(`class="link-row" href="${original.canonical_url}"`));
  assert.ok((html.match(/class="link-row"/g) || []).length <= 9);
  const hostile = archiveReaderContext({id:'hostile', title:'<img src=x onerror=alert(1)>', text:'generic', canonical_url:'https://voce.life/<script>',date_published:'2026-12-01'});
  assert.ok(!hostile.includes('<img') && !hostile.includes('<script>'));
  assert.ok(!hostile.includes('class="link-row"'));
  assert.ok(renderReaderContext({method:true}).includes('id="editorial-method"'));
});

test('Worker article output preserves the full original body, date and canonical with accurate attribution', async () => {
  const previous = globalThis.HTMLRewriter;
  globalThis.HTMLRewriter = class { on(){return this;} transform(response){return response;} };
  try {
    const original = corpus.items.find(x => x.id === 'linkedin:7520605361419067393');
    const route = routes.items.find(x => x.id === original.id);
    const response = await worker.fetch(new Request('https://voce.life'+route.path), {ASSETS:{fetch:async request => {
      const path = new URL(request.url).pathname;
      if (path === '/data/corpus.json') return Response.json({items:[original]});
      if (path === '/data/article-routes.json') return Response.json({items:[route]});
      throw Error('unexpected asset '+path);
    }}}, {});
    const html = await response.text();
    const ld = JSON.parse(html.match(/<script type="application\/ld\+json">([^]*?)<\/script>/)[1]);
    assert.equal(ld.articleBody, original.text);
    assert.equal(ld.headline, original.title);
    assert.equal(ld.datePublished, original.date_published);
    assert.equal(ld.url, original.canonical_url);
    assert.equal(ld.author['@type'], 'Organization');
    assert.equal(ld.author.url, 'https://voce.life/about#editorial-method');
    assert.ok(html.indexOf('data-reader-context') > html.indexOf('</article>'));
    assert.ok(html.includes('publication éditoriale, ses sources'));
    assert.ok(html.includes('property="article:author"') && html.includes('property="og:locale"'));
  } finally {globalThis.HTMLRewriter = previous;}
});

test('static context streams into successful HTML only, with no extra dataset read', async () => {
  const previous = globalThis.HTMLRewriter;
  const calls = [];
  globalThis.HTMLRewriter = class {
    on(selector, handler) {calls.push([selector, handler]);return this;}
    transform(response){return response;}
  };
  try {
    for (const status of [200,404]) {
      calls.length = 0;const seen = [];
      await worker.fetch(new Request('https://voce.life/it/governance'), {ASSETS:{fetch:async request=>{
        seen.push(new URL(request.url).pathname);
        return new Response('<main>original</main>',{status,headers:{'content-type':'text/html'}});
      }}},{});
      assert.deepEqual(seen,['/it/governance']);
      const appended = [];
      calls.find(([selector])=>selector==='main')[1].element({append:(html)=>appended.push(html)});
      assert.equal(appended.length,status===200?1:0);
      if(status===200) assert.ok(appended[0].includes('data-reader-language="it" lang="it">'));
    }
  } finally {globalThis.HTMLRewriter = previous;}
});
