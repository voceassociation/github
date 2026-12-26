import test from 'node:test';
import assert from 'node:assert/strict';
import {validateMerge} from './argos-merge-provenance.mjs';
const HEAD='f'.repeat(40),base='a'.repeat(40),merge='b'.repeat(40),repo='voceassociation/github';
const fixture=()=>({expectedHead:HEAD,expectedBase:base,expectedMerge:merge,checkout:merge,mainTip:merge,parents:[base,HEAD],ref:'refs/heads/main',event:'workflow_dispatch',repo,pr:{number:171,merged:true,state:'closed',merge_commit_sha:merge,base:{ref:'main',repo:{full_name:repo}},head:{sha:HEAD,repo:{full_name:repo}}}});
test('exact merged PR, both parents and main tip bind the source bytes',()=>assert.deepEqual(validateMerge(fixture()),{HEAD_SHA:HEAD,BASE_SHA:base,MERGE_SHA:merge,SOURCE_SHA:merge}));
for(const [name,alter] of Object.entries({
 'unmerged':f=>f.pr.merged=false,'wrong-pr':f=>f.pr.number=173,'nominal-merge':f=>f.pr.merge_commit_sha='c'.repeat(40),
 'changed-head':f=>f.pr.head.sha='c'.repeat(40),'changed-base':f=>f.parents[0]='c'.repeat(40),
 'squash-or-rebase':f=>f.parents=[base],'reversed-parents':f=>f.parents.reverse(),
 'advanced-main':f=>f.mainTip='c'.repeat(40),'wrong-checkout':f=>f.checkout=HEAD,
 'wrong-ref':f=>f.ref='refs/heads/other','pull-request-event':f=>f.event='pull_request',
 'wrong-repo':f=>f.pr.base.repo.full_name='other/repo','foreign-head':f=>f.pr.head.repo.full_name='other/repo',
 'different-expected-head':f=>f.expectedHead='c'.repeat(40),'missing-expected-head':f=>delete f.expectedHead,'zero-expected-head':f=>f.expectedHead='0'.repeat(40), 'missing-sha':f=>f.expectedMerge='','input-injection':f=>f.expectedBase=base+'\nSOURCE_SHA='+merge
})){test('reject '+name,()=>{const f=fixture();alter(f);assert.throws(()=>validateMerge(f),/provenance denied/)})}
