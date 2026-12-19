import {DurableObject,WorkerEntrypoint} from 'cloudflare:workers';
import {schema,decide} from './store.mjs';
export class ReleaseStore extends DurableObject{
 constructor(ctx,env){super(ctx,env);schema(ctx.storage.sql)}
 authorizeVerified(req){return decide(this.ctx.storage,req)}
}
export default class extends WorkerEntrypoint{
 fetch(){return new Response(null,{status:403})}
 authorizeVerified(req){return this.env.AUTHORITY.getByName('voce-argos-v1').authorizeVerified(req)}
}
