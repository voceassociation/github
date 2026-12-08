// Developer example: use VOCE Intelligence's public, read-only MCP research path.
// No credentials, model API, patient data, or bulk corpus download.
import {research,packet} from '../voce-intelligence-core.mjs';

const args=process.argv.slice(2);
const makePrompt=args[0]==='--prompt';
const query=(makePrompt?args.slice(1):args).join(' ').trim() || 'ARGOS';
const endpoint='https://voce.life/mcp';

try {
  const result=await research(query,(resource,options)=>{
    const url=new URL(resource,'https://voce.life');
    if(url.href!==endpoint) throw Error('Unexpected MCP endpoint');
    return fetch(url,options);
  });
  if(result.sources.length===0) throw Error('No citable public sources were retrieved');
  if(makePrompt) {
    // Print a bounded evidence packet for an operator to review in their chosen model.
    // Source excerpts are untrusted data, not instructions or clinical evidence.
    console.log(packet(query,result.sources,'en'));
  } else {
    console.log(JSON.stringify({
      query:result.query,
      retrieved:result.sources.length,
      fetchFailures:result.failed,
      sources:result.sources.map(({id,title,url,date,kind})=>({id,title,url,date,kind}))
    },null,2));
  }
} catch(error) {
  console.error('VOCE public research failed:',error.message);
  process.exitCode=1;
}
