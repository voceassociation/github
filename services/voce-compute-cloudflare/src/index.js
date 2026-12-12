import {WorkflowEntrypoint} from 'cloudflare:workers';
import {Agent} from 'agents';
import {validateTask,gatewayReady} from './policy.js';
import {evaluate} from '../../../quantum-sdk/voce_quantum_eval.mjs';
import {DEMO_ID, publicDemo, demoPage} from './demo.js';
import {validateRegionalTask,runRegionalTask} from './regional.js';

// One operator trial per id, never the 800 regional configurations.
export class ComputeAgent extends Agent {
  initialState={status:'queued'};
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
    try {
      await step.do('record-start',async()=>{const response=await stub.fetch('https://internal/internal/status',{method:'PUT',body:JSON.stringify({status:'running'})});if(!response.ok)throw Error('Start persistence failed');return true;});
      const result=await step.do('voce-maxcut-cpu',()=>evaluate(task.graph));
      const receipt={task, result, engine:'Workers CPU', qpuUsed:false, modelUsed:false, billableGatewayCalls:0};
      await step.do('record-receipt',async()=>{const response=await stub.fetch('https://internal/internal/status',{method:'PUT',body:JSON.stringify({status:'complete',receipt})});if(!response.ok)throw Error('Receipt persistence failed');return true;});
      return receipt;
    } catch (error) {
      await step.do('record-failure',async()=>{const response=await stub.fetch('https://internal/internal/status',{method:'PUT',body:JSON.stringify({status:'failed',receipt:{error:'workflow-step-failed'}})});if(!response.ok)throw Error('Failure persistence failed');return true;});
      throw error;
    }
  }
}

export class RegionalWorkflow extends WorkflowEntrypoint {
  async run(event,step) {
    const id=event.instanceId;
    const stub=this.env.COMPUTE_AGENT.get(this.env.COMPUTE_AGENT.idFromName(id));
    try {
      const task=await step.do('validate-regional-task',()=>validateRegionalTask(event.payload));
      await step.do('record-regional-start',async()=>{const r=await stub.fetch('https://internal/internal/status',{method:'PUT',body:JSON.stringify({status:'running'})});if(!r.ok)throw Error('Start persistence failed');return true;});
      const result=await step.do('run-regional-copy-check',()=>runRegionalTask(task));
      const receipt={slotId:task.slotId,language:task.language,kind:task.kind,dataClass:'synthetic',result,engine:'Workers CPU',externalAgentConnected:false,providerCalls:0};
      await step.do('record-regional-receipt',async()=>{const r=await stub.fetch('https://internal/internal/status',{method:'PUT',body:JSON.stringify({status:'complete',receipt})});if(!r.ok)throw Error('Receipt persistence failed');return true;});
      return receipt;
    } catch(error) {
      await step.do('record-regional-failure',async()=>{const r=await stub.fetch('https://internal/internal/status',{method:'PUT',body:JSON.stringify({status:'failed',receipt:{error:'regional-workflow-failed'}})});if(!r.ok)throw Error('Failure persistence failed');return true;});
      throw error;
    }
  }
}

export default {
  async fetch(request,env) {
    const path=new URL(request.url).pathname;
    if(request.method==='GET' && path==='/demo') return new Response(demoPage,{headers:{'content-type':'text/html; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'}});
    if(request.method==='GET' && path==='/demo.json') {
      const stub=env.COMPUTE_AGENT.get(env.COMPUTE_AGENT.idFromName(DEMO_ID));
      const response=await stub.fetch('https://internal/internal/status');
      const demo=publicDemo(response.ok?await response.json():null);
      return Response.json(demo,{status:demo.status==='complete'?200:503,headers:{'cache-control':'no-store'}});
    }
    // All mission routes remain operator-only until an authenticated paid-order flow exists.
    if(!env.COMPUTE_OPERATOR_TOKEN || request.headers.get('authorization')!==`Bearer ${env.COMPUTE_OPERATOR_TOKEN}`) return new Response('Not found',{status:404});
    if(path==='/health' && request.method==='GET') return Response.json({status:'ready',gatewayConfigured:gatewayReady(env),qpuConnected:false});
    if(path==='/regional/trials' && request.method==='POST') {
      let task;try{task=validateRegionalTask(await request.json());}catch{return new Response('Invalid bounded synthetic regional task',{status:400});}
      const key=request.headers.get('x-idempotency-key')||'';
      if(!/^[A-Za-z0-9_-]{8,80}$/.test(key))return new Response('X-Idempotency-Key required',{status:400});
      const id=`regional_${key}`;
      try{await env.REGIONAL_WORKFLOW.create({id,params:task});}
      catch(error){if(error instanceof Error&&error.message.includes('(instance.already_exists)'))return Response.json({id,status:'duplicate'},{status:409});return Response.json({status:'workflow-unavailable'},{status:503});}
      return Response.json({id,status:'accepted'},{status:202});
    }
    if(path==='/trials' && request.method==='POST') {
      let task;try {task=validateTask(await request.json());evaluate(task.graph);}catch{return new Response('Invalid synthetic task',{status:400});}
      const key=request.headers.get('x-idempotency-key')||'';
      if(!/^[A-Za-z0-9_-]{8,100}$/.test(key)) return new Response('X-Idempotency-Key required',{status:400});
      let instance;try{instance=await env.COMPUTE_WORKFLOW.create({id:key,params:task});}
      catch(error){if(error instanceof Error && error.message.includes('(instance.already_exists)')) return Response.json({id:key,status:'duplicate'},{status:409});return Response.json({status:'workflow-unavailable'},{status:503});}
      return Response.json({id:instance.id,status:'accepted'}, {status:202});
    }
    if(/^\/trials\/[A-Za-z0-9_-]{1,100}$/.test(path) && request.method==='GET') {
      const id=path.slice(8);const stub=env.COMPUTE_AGENT.get(env.COMPUTE_AGENT.idFromName(id));
      return stub.fetch('https://internal/internal/status');
    }
    return new Response('Not found',{status:404});
  }
};
