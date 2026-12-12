import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const receipts=JSON.parse(await readFile('../..'+'/voce-federation-receipts.json','utf8'));
const token=process.env.VOCE_FEDERATION_TOKEN;
const base='http://127.0.0.1:8789/';
const auth={Authorization:'Bearer '+token};
const get=async id=>{const r=await fetch(base+id,{headers:auth});assert.equal(r.status,200);return r.json()};
for(let i=0;i<60;i++){try{if((await get('health')).configured===800)break}catch{}await new Promise(r=>setTimeout(r,1000));}
assert.equal((await get('health')).configured,800);
assert.equal((await fetch(base+'health')).status,401);
assert.equal((await fetch(base+'unknown',{headers:auth})).status,404);
for(const r of receipts){
 if(process.argv[2]!=='check-only'){
   for(let i=0;i<2;i++){
      const p=await fetch(base+r.slotId,{method:'POST',headers:{...auth,'Content-Type':'application/json'},body:JSON.stringify(r)});
      assert.equal(p.status,200);assert.equal((await p.json()).count,1);
   }
 }
 const s=await get(r.slotId);assert.equal(s.count,1);assert.match(s.last,/^[a-f0-9]{64}$/);
}
console.log(JSON.stringify({configured:800,isolatedReceiptStates:receipts.length,restartCheck:process.argv[2]==='check-only',environment:'local-wrangler',cloudDeployed:false}));
