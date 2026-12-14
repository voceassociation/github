import {smoke} from './wasm-smoke.mjs';
export default {async fetch(request,env){
 if(new URL(request.url).pathname!=='/self-test'||request.method!=='POST') return new Response('Not found',{status:404});
 if(!env.PQC_TEST_TOKEN||request.headers.get('Authorization')!=='Bearer '+env.PQC_TEST_TOKEN) return new Response('Unauthorized',{status:401});
 try{return Response.json(await smoke(),{headers:{'Cache-Control':'no-store'}});}
 catch(error){console.error('PQC synthetic runtime failure:', error?.name, error?.message);return Response.json({status:'FAIL',scope:'synthetic only'},{status:503});}
}};