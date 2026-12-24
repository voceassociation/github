// Builds provenance only; no release authorization, keys, or cloud effects.
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
const REPO='voceassociation/github';
export const PINNED_HEAD='f8312cdded0a5a4fdfc684983cd8d3e126a2e834';
const hex=x=>typeof x==='string'&&/^[a-f0-9]{40}$/.test(x);
export function validateMerge({pr,expectedBase,expectedMerge,checkout,mainTip,parents,ref,event,repo}){
  const require=x=>{if(!x)throw Error('ARGOS merge provenance denied')};
  require(event==='workflow_dispatch'&&ref==='refs/heads/main'&&repo===REPO);
  require([expectedBase,expectedMerge,checkout,mainTip].every(hex));
  require(expectedMerge===checkout&&expectedMerge===mainTip&&expectedBase!==expectedMerge);
  require(pr?.number===171&&pr.merged===true&&pr.state==='closed'&&pr.merge_commit_sha===expectedMerge);
  require(pr.base?.ref==='main'&&pr.base?.repo?.full_name===REPO&&pr.head?.repo?.full_name===REPO);
  require(pr.head.sha===PINNED_HEAD&&expectedBase!==PINNED_HEAD&&expectedMerge!==PINNED_HEAD);
  require(Array.isArray(parents)&&parents.length===2&&parents[0]===expectedBase&&parents[1]===PINNED_HEAD);
  return {HEAD_SHA:PINNED_HEAD,BASE_SHA:expectedBase,SOURCE_SHA:expectedMerge,MERGE_SHA:expectedMerge};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const git=(...args)=>execFileSync('git',args,{encoding:'utf8'}).trim();
  const result=validateMerge({pr:JSON.parse(readFileSync(process.argv[2],'utf8')),
    expectedBase:process.env.EXPECTED_BASE,expectedMerge:process.env.EXPECTED_MERGE,
    checkout:git('rev-parse','HEAD'),mainTip:git('rev-parse','refs/remotes/origin/main'),
    parents:git('show','-s','--format=%P','HEAD').split(' '),
    ref:process.env.GITHUB_REF,event:process.env.GITHUB_EVENT_NAME,repo:process.env.GITHUB_REPOSITORY});
  for(const [k,v] of Object.entries(result)) console.log(k+'='+v);
}
