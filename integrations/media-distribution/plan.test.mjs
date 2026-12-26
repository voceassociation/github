import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {plan} from './plan.mjs';
test('verified queue yields distinct bounded drafts and resumes',()=>{
 const posts=Array.from({length:6},(_,i)=>{
  const text='Offline synthetic media fixture '+i;
  return {id:'fixture-'+i,url:'https://www.linkedin.com/feed/update/fixture-'+i+'/',text,text_sha256:createHash('sha256').update(text).digest('hex')};
 });
 const a=plan(posts); assert.equal(a.length,3);
 const b=plan(posts,a.map(x=>x.key)); assert.equal(b.length,3);
 assert.equal(new Set([...a,...b].map(x=>x.key)).size,6);
 assert.ok([...a,...b].every(x=>!x.publicationVerified&&!x.providerAuthorized));
 assert.deepEqual(plan([{...posts[0],text:'tampered'}]),[]);
 assert.deepEqual(plan([]),[]);
});
