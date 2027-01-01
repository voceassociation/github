// Explicit owner invocation only; no automatic dispatch or environment flag
// can replace the independent policy, dual signatures and signed owner OK.
import {executeProtectedProduction} from './argos-protected-pipeline.mjs';
if(process.argv.length!==3||process.argv[2]!=='--execute-owner-approved-release'){
 console.error('ARGOS HOLD: no execution requested');process.exitCode=1;
}else{
 const r=await executeProtectedProduction();
 // IDs and digest are private operational evidence, not CI output.
 console.log(JSON.stringify(r));if(!r.ok)process.exitCode=1;
}
