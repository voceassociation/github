// Exact, public read-only routes. No access to provider secrets, private storage or model calls.
const paths = new Map([
 ['/api/v1/compute','/data/voce-compute-v1.json'],
 ['/api/v1/intelligence','/data/voce-intelligence-v1.json'],
 ['/api/v1/open-benchmark','/data/voce-open-benchmark-v1.json']
]);
export async function publicPlatform(request, assets) {
 const path=paths.get(new URL(request.url).pathname);
 if(!path)return null;
 const headers={'content-type':'application/json; charset=utf-8','cache-control':'public, max-age=60','x-content-type-options':'nosniff','access-control-allow-origin':'*'};
 if(!['GET','HEAD'].includes(request.method))return new Response(null,{status:405,headers:{...headers,allow:'GET, HEAD'}});
 const response=await assets.fetch(new Request(new URL(path,request.url),{method:'GET'}));
 if(!response.ok)return new Response(JSON.stringify({error:'catalogue unavailable'}),{status:503,headers:{...headers,'cache-control':'no-store'}});
 return new Response(request.method==='HEAD'?null:response.body,{status:200,headers});
}
