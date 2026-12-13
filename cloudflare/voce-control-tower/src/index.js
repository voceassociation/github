export class MissionLedger {
  constructor(ctx, env) { this.ctx = ctx; this.env = env; }
  async fetch(req) {
    if (req.method !== "POST") return new Response("Method not allowed",{status:405});
    const m = await req.json();
    if (!/^[a-z0-9-]{1,160}$/.test(m.id)) return new Response("Invalid ID",{status:400});
    if (new URL(req.url).pathname === "/receipt") {
      const row = await this.ctx.storage.get(m.id);
      return Response.json(row || {id:m.id,state:"not_found"});
    }
    const result = await this.ctx.storage.transaction(async tx => {
      const old = await tx.get(m.id);
      if (old) return old;
      const row = {id:m.id,state:"received",resource:m.resource||"cpu",profile:m.profile||null,receivedAt:new Date().toISOString()};
      await tx.put(m.id,row);
      return row;
    });
    // Only explicitly opted-in, non-sensitive smoke missions use Workers AI.
    if (m.smoke === true && m.resource === "cpu" && result.state === "received") {
      const claimed = await this.ctx.storage.transaction(async tx => {
        const row = await tx.get(m.id);
        if (row.state !== "received") return false;
        await tx.put(m.id, {...row,state:"running"});
        return true;
      });
      if (claimed) {
        try {
          const model = "@cf/meta/llama-3.1-8b-instruct-fast";
          const started = Date.now();
          const output = await this.env.AI.run(model,{messages:[{role:"user",content:"Reply with the word VOCE."}],max_tokens:16});
          const answer = typeof output?.response === "string" ? output.response.trim() : "";
          const receipt = {...result,state:answer === "VOCE" ? "completed" : "failed",model,output,durationMs:Date.now()-started,completedAt:new Date().toISOString()};
          await this.ctx.storage.put(m.id,receipt);
          return Response.json(receipt);
        } catch (e) {
          const receipt = {...result,state:"failed",model:"@cf/meta/llama-3.1-8b-instruct-fast",failure:"inference_error",errorName:String(e?.name||"Error").slice(0,80),errorCode:String(e?.code||e?.status||"unknown").slice(0,80),errorMessage:String(e?.message||"unknown").replace(/Bearer\s+\S+/gi,"[redacted]").slice(0,300),completedAt:new Date().toISOString()};
          await this.ctx.storage.put(m.id,receipt);
          return Response.json(receipt);
        }
      }
      return Response.json(await this.ctx.storage.get(m.id));
    }
    return Response.json(result);
  }
}
export default {
  async fetch() { return new Response("Private queue consumer",{status:404}); },
  async queue(batch,env) {
    for (const msg of batch.messages) {
      try {
        let m=msg.body;
        if(typeof m === 'string') { try { m=JSON.parse(m); } catch { console.log(JSON.stringify({event:'invalid_json'})); msg.ack(); continue; } }
        if (!m || typeof m.id!=="string") { msg.ack(); continue; }
        if (m.resource && !["cpu","gpu","qpu"].includes(m.resource)) { msg.ack(); continue; }
        const stub=env.LEDGER.get(env.LEDGER.idFromName(m.id));
        if (m.action === "receipt") {
          const lookup = await stub.fetch("https://ledger.internal/receipt",{method:"POST",body:JSON.stringify({id:m.id})});
          if (!lookup.ok) { msg.retry(); continue; }
          const receipt = await lookup.json();
          console.log("VOCE_RECEIPT "+JSON.stringify(receipt));
          msg.ack(); continue;
        }
        const r=await stub.fetch("https://ledger.internal/receive",{method:"POST",body:JSON.stringify({id:m.id,resource:m.resource||"cpu",profile:typeof m.profile==="string"?m.profile.slice(0,160):null,smoke:m.smoke===true})});
        if(r.ok) { const receipt=await r.json(); if(receipt.id!==m.id || !["received","completed","failed","running"].includes(receipt.state)) { msg.retry(); continue; } console.log(JSON.stringify({event:"mission_persisted",id:receipt.id,state:receipt.state,model:receipt.model,output:m.smoke===true?receipt.output:undefined,receivedAt:receipt.receivedAt})); msg.ack(); } else if(r.status===400) msg.ack(); else msg.retry();
      } catch { msg.retry(); }
    }
  }
};
