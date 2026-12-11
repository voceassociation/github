import {WorkflowEntrypoint} from 'cloudflare:workers';
import {Agent} from 'agents';
import {validateTask,baseline,gatewayReady} from './policy.js';

// One operator trial per id, never the 800 regional configurations.
export class ComputeAgent extends Agent {
  initialState={status:'idle'};
  async onRequest(request) {
    const path=new URL(request.url).pathname;
    if(path==='/internal/status' && request.method==='GET') return Response.json(this.state);
    if(path==='/internal/status' && request.method==='PUT') {
      const value=await request.json();
      if(!['running','complete','failed'].includes(value.status)) return new Response('Invalid status',{status:400});
      this.setState({status:value.status,receipt:value.receipt??null});
      return Response.json({ok:true});
    }
    return new Response('Not found',{status:404});
  }
}

export class ComputeWorkflow extends WorkflowEntrypoint {
  async run(event,step) {
    const task=await step.do('validate-synthetic-task',()=>validateTask(event.payload));
    const id=event.instanceId;
    const stub=this.env.COMPUTE_AGENT.get(this.env.COMPUTE_AGENT.idFromName(id));
    await step.do('record-start',async()=>{const response=await stub.fetch('https://internal/internal/status',{method:'PUT',body:JSON.stringify({status:'running'})});if(!response.ok)throw Error('Start persistence failed');return true;});
    const result=await step.do('cpu-baseline',()=>({value:baseline(task.n),algorithm:'sum-of-squares',n:task.n}));
    const receipt={task, result, engine:'Workers CPU', qpuUsed:false, modelUsed:false, billableGatewayCalls:0};
    await step.do('record-receipt',async()=>{const response=await stub.fetch('https://internal/internal/status',{method:'PUT',body:JSON.stringify({status:'complete',receipt})});if(!response.ok)throw Error('Receipt persistence failed');return true;});
    return receipt;
  }
}

export default {
  async fetch(request,env) {
    // Entire Worker remains operator-only until a secret is configured.
    if(!env.COMPUTE_OPERATOR_TOKEN || request.headers.get('authorization')!==`Bearer ${env.COMPUTE_OPERATOR_TOKEN}`) return new Response('Not found',{status:404});
    const path=new URL(request.url).pathname;
    if(path==='/health' && request.method==='GET') return Response.json({status:'ready',gatewayConfigured:gatewayReady(env),qpuConnected:false});
    if(path==='/trials' && request.method==='POST') {
      let task;try {task=validateTask(await request.json());}catch{return new Response('Invalid synthetic task',{status:400});}
      const instance=await env.COMPUTE_WORKFLOW.create({params:task});
      return Response.json({id:instance.id,status:'accepted'}, {status:202});
    }
    if(/^\/trials\/[A-Za-z0-9_-]{1,100}$/.test(path) && request.method==='GET') {
      const id=path.slice(8);const stub=env.COMPUTE_AGENT.get(env.COMPUTE_AGENT.idFromName(id));
      return stub.fetch('https://internal/internal/status');
    }
    return new Response('Not found',{status:404});
  }
};
