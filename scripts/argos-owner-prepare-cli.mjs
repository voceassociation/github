// Explicit, independently authorized ASSETS ONLY operation; no release.
import {executeOwnerAssetPrepare} from './argos-owner-production.mjs';
if(process.argv.length!==3||process.argv[2]!=='--execute-owner-approved-assets-only-prepare'){
 console.error('ARGOS HOLD: no prepare requested');process.exitCode=1;
}else{const r=await executeOwnerAssetPrepare();console.log(JSON.stringify(r));if(!r.ok)process.exitCode=1;}
