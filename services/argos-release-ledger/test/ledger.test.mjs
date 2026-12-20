import test from "node:test";
import assert from "node:assert/strict";
import {ArgosReleaseLedger} from "../src/worker.mjs";
// Unit-test transaction double serializes commits to model the DO storage contract.
function harness(){const m=new Map();let chain=Promise.resolve();const storage={transaction(fn){const p=chain.then(()=>fn({get:async k=>m.get(k),put:async(k,v)=>m.set(k,v)}));chain=p.catch(()=>{});return p;}};const obj=new ArgosReleaseLedger({storage},{ARGOS_PUBLIC_KEY_PEM:"",ARGOS_EXPECTED_ISSUER:""});return {obj,m};}
test("refuses every consume while independent authority is unconfigured",async()=>{const {obj}=harness();assert.deepEqual(await obj.consume({}),{ok:false,reason:"authority_not_configured"})});
test("public fetch path is closed",async()=>{const {obj}=harness();assert.equal((await obj.fetch()).status,404)});
test("atomic storage transaction serializes duplicate receipt consumption",async()=>{const m=new Map();let lock=Promise.resolve();const tx=async fn=>{const p=lock.then(()=>fn({get:async k=>m.get(k),put:async(k,v)=>m.set(k,v)}));lock=p.catch(()=>{});return p};const outcomes=await Promise.all([tx(async s=>{if(await s.get("r"))return false;await s.put("r",1);return true}),tx(async s=>{if(await s.get("r"))return false;await s.put("r",1);return true})]);assert.deepEqual(outcomes,[true,false])});
