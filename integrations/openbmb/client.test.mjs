import {test} from "node:test";
import assert from "node:assert/strict";
import {client} from "./client.mjs";
test("authenticated schema, submission and receipt",async()=>{
 const calls=[];
 const responses=[JSON.stringify({named_endpoints:{"/generate":{}}}),JSON.stringify({event_id:"abc"}),"event: complete\ndata: [\"test-output\"]\n\n"];
 const c=client("voxcpm","synthetic-test-token",async(url,options)=>{calls.push({url,options});return new Response(responses.shift())});
 assert.deepEqual(await c.infer("generate",{text:"test"}),{provider:"voxcpm",event_id:"abc",output:["test-output"]});
 assert.equal(calls.length,3);
 assert.ok(calls.every(x=>x.options.headers["X-HF-Authorization"]==="Bearer synthetic-test-token"&&x.options.redirect==="error"));
 assert.throws(()=>client("unknown","x"));
 assert.throws(()=>client("minicpm",""));
});
test("reject unadvertised endpoint",async()=>{
 const c=client("minicpm","test",async()=>new Response(JSON.stringify({named_endpoints:{}})));
 await assert.rejects(c.infer("generate",{}),/not advertised/);
});
