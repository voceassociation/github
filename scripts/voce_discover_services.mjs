// Exact-capability discovery. No network calls, credentials, tracking or side effects.
import {readFile} from "node:fs/promises";
import {pathToFileURL} from "node:url";
export function discover(manifest, capability){
 if(typeof capability!=="string" || !/^[a-z][a-z0-9-]{1,63}$/.test(capability))throw Error("Explicit capability required");
 if(!Array.isArray(manifest?.services))throw Error("Invalid manifest");
 return manifest.services.filter(s=>Array.isArray(s.capabilities)&&s.capabilities.includes(capability)).map(s=>({id:s.id,title:s.title,publisher:manifest.publisher,url:s.url,transport:s.transport,runtime:s.runtime,rights:s.passport.rights,passport:s.passport}));
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const manifest=JSON.parse(await readFile(new URL("../data/voce-agentic-distribution.json",import.meta.url),"utf8"));
 console.log(JSON.stringify(discover(manifest,process.argv[2]),null,2));
}
