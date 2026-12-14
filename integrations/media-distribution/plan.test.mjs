import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {plan} from './plan.mjs';
test('verified queue yields distinct bounded drafts and resumes',()=>{
 const {posts}=JSON.parse(readFileSync(new URL('../../data/syndication/linkedin-verified-queue.json',import.meta.url)));
 const a=plan(posts); assert.equal(a.length,3);
 const b=plan(posts,a.map(x=>x.key)); assert.equal(b.length,3);
 assert.equal(new Set([...a,...b].map(x=>x.key)).size,6);
 assert.ok([...a,...b].every(x=>!x.publicationVerified&&!x.providerAuthorized));
 assert.deepEqual(plan([{...posts[0],text:'tampered'}]),[]);
});
