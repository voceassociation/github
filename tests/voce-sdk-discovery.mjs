import {test} from 'node:test';
import assert from 'node:assert/strict';
import {assess,audit} from '../scripts/voce-sdk-discovery.mjs';
test('npm distinguishes latest from exact candidate',()=>{
 assert.equal(assess('npm',200,{name:'voce-quantum-sdk',version:'0.1.0'}).state,'published');
 assert.equal(assess('npmCandidate',200,{name:'voce-quantum-sdk',version:'0.1.0'}).state,'invalid-response');
 assert.equal(assess('npmCandidate',404).state,'not-found');
 assert.equal(assess('npm',200,{name:'other',version:'0.1.0'}).state,'invalid-response');
});
test('PyPI checks wheel, sdist, identity and yanked status',()=>{
 const f=type=>({filename:type,packagetype:type,yanked:false,digests:{sha256:'a'.repeat(64)}});
 const p={info:{name:'voce-quantum',version:'0.2.0',yanked:false,description:'not yet a published PyPI release'},urls:[f('bdist_wheel'),f('sdist')]};
 assert.equal(assess('pypi',200,p).state,'published');
 assert.equal(assess('pypi',200,p).staleDescription,true);
 assert.equal(assess('pypi',200,{...p,urls:[f('sdist')]}).state,'incomplete');
 assert.equal(assess('pypi',200,{...p,info:{...p.info,yanked:true}}).state,'incomplete');
});
test('HF public runtime declaration is separate from inference',()=>{
 const f={id:'Voceassociation/voce-global-intelligence',private:false,visibility:'public',gated:false,disabled:false,runtime:{stage:'RUNNING'}};
 assert.equal(assess('hf',200,f).state,'public-space');
 assert.equal(assess('hf',200,{...f,gated:'manual'}).state,'not-public');
 assert.equal(assess('hf',503).state,'unavailable');
});
test('API failures and oversized bodies are not mistaken for absent releases',async()=>{
 const r=await audit(async url=>{if(url.includes('huggingface'))throw Error('offline');if(url.includes('pypi'))return new Response('x'.repeat(1048577));return new Response(null,{status:404});});
 assert.equal(r.sources.hf.state,'unavailable');
 assert.equal(r.sources.pypi.state,'unavailable');
 assert.equal(r.sources.npm.state,'not-found');
});
