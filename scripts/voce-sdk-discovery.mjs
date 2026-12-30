// SPDX-License-Identifier: Apache-2.0
// Public API evidence only: no credentials, writes, inference, or new schedule.
import { pathToFileURL } from 'node:url';
const endpoints = {
  npm: 'https://registry.npmjs.org/voce-quantum-sdk/latest',
  npmCandidate: 'https://registry.npmjs.org/voce-quantum-sdk/0.1.1',
  pypi: 'https://pypi.org/pypi/voce-quantum/0.2.0/json',
  hf: 'https://huggingface.co/api/spaces/Voceassociation/voce-global-intelligence'
};
const present = v => typeof v === 'string' && v.trim() !== '';
export function assess(id, status, data) {
  if (status === 404) return {state:'not-found'};
  if (status !== 200) return {state:'unavailable',httpStatus:status};
  if (!data || typeof data !== 'object' || Array.isArray(data)) return {state:'invalid-response'};
  if (id === 'npm' || id === 'npmCandidate') {
    if (data.name !== 'voce-quantum-sdk' || typeof data.version !== 'string' || !/^\d+\.\d+\.\d+(?:[-+.][a-z0-9.-]+)?$/i.test(data.version) || (id === 'npmCandidate' && data.version !== '0.1.1')) return {state:'invalid-response'};
    return {state:'published',version:data.version,license:data.license??null,integrityPresent:present(data.dist?.integrity),registrySignaturesPresent: Array.isArray(data.dist?.signatures)&&data.dist.signatures.length>0,keywordsPresent:Array.isArray(data.keywords)&&data.keywords.length>0,bugsPresent:present(data.bugs?.url)};
  }
  if (id === 'pypi') {
    const i=data.info;
    if (i?.name!=='voce-quantum'||i.version!=='0.2.0'||!Array.isArray(data.urls)) return {state:'invalid-response'};
    const artifacts=data.urls.filter(f=>f?.yanked===false&&present(f.filename)&&typeof f.digests?.sha256==='string'&&/^[a-f0-9]{64}$/i.test(f.digests.sha256)).map(f=>({filename:f.filename,sha256:f.digests.sha256,type:f.packagetype}));
    return {state:i.yanked===false&&artifacts.some(f=>f.type==='bdist_wheel')&&artifacts.some(f=>f.type==='sdist')?'published':'incomplete',version:i.version,license:i.license_expression??null,artifacts,projectUrlsPresent:!!i.project_urls&&Object.values(i.project_urls).some(present),keywordsPresent:present(i.keywords),classifiersPresent:Array.isArray(i.classifiers)&&i.classifiers.length>0,staleDescription:typeof i.description==='string'&&/not yet a published PyPI release/i.test(i.description)};
  }
  if (id === 'hf') {
    if (typeof data.id!=='string'||data.id.toLowerCase()!=='voceassociation/voce-global-intelligence') return {state:'invalid-response'};
    return {state:data.private===false&&data.visibility==='public'&&data.gated===false&&data.disabled===false?'public-space':'not-public',sdk:data.sdk??null,runtimeStage:data.runtime?.stage??null,revision:data.sha??null};
  }
  return {state:'unknown-source'};
}
async function readJson(response) {
  const reader=response.body.getReader();let size=0;const chunks=[];
  try { while (true) {const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>1048576){await reader.cancel();throw new Error('body limit');}chunks.push(value);} } finally {reader.releaseLock();}
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}
export async function audit(fetcher=fetch) {
  const observedAt=new Date().toISOString();
  const rows=await Promise.all(Object.entries(endpoints).map(async ([id,url])=>{
    try {const response=await fetcher(url,{method:'GET',redirect:'error',signal:AbortSignal.timeout(10000),headers:{accept:'application/json'}});
      if(response.status!==200){await response.body?.cancel();return [id,{url,...assess(id,response.status)}];}
      return [id,{url,...assess(id,response.status,await readJson(response))}];
    } catch {return [id,{url,state:'unavailable'}];}
  }));
  return {schemaVersion:1,observedAt,sources:Object.fromEntries(rows),scope:'Registry metadata and Space declaration only; not installation, provenance verification, inference, SEO rank or adoption.'};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href) console.log(JSON.stringify(await audit(),null,2));
