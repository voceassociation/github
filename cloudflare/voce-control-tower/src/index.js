export class MissionLedger {
  constructor(ctx) { this.ctx = ctx; }
  async fetch(req) {
    if (req.method !== "POST") return new Response("Method not allowed",{status:405});
    const m = await req.json();
    if (!/^[a-z0-9-]{1,160}$/.test(m.id)) return new Response("Invalid ID",{status:400});
    const result = await this.ctx.storage.transaction(async tx => {
      const old = await tx.get(m.id);
      if (old) return old;
      const row = {id:m.id,state:"received",resource:m.resource||"cpu",profile:m.profile||null,receivedAt:new Date().toISOString()};
      await tx.put(m.id,row);
      return row;
    });
    return Response.json(result);
  }
}
export default {
  async fetch() { return new Response("Private queue consumer",{status:404}); },
  async queue(batch,env) {
    for (const msg of batch.messages) {
      try {
        const m=msg.body;
        if (!m || typeof m.id!=="string") { msg.ack(); continue; }
        if (m.resource && !["cpu","gpu","qpu"].includes(m.resource)) { msg.ack(); continue; }
        const stub=env.LEDGER.get(env.LEDGER.idFromName(m.id));
        const r=await stub.fetch("https://ledger.internal/receive",{method:"POST",body:JSON.stringify({id:m.id,resource:m.resource||"cpu",profile:typeof m.profile==="string"?m.profile.slice(0,160):null})});
        if(r.ok) { const receipt=await r.json(); if(receipt.id!==m.id || receipt.state!=="received") { msg.retry(); continue; } console.log(JSON.stringify({event:"mission_persisted",id:receipt.id,receivedAt:receipt.receivedAt})); msg.ack(); } else if(r.status===400) msg.ack(); else msg.retry();
      } catch { msg.retry(); }
    }
  }
};
