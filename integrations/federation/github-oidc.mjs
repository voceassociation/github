// Short-lived GitHub OIDC identity. Never log the bearer or its payload.
const issuer="https://token.actions.githubusercontent.com";
export const audience="https://voce-agent-federation.voceassociation.workers.dev";
const workflow="voceassociation/github/.github/workflows/voce-federation-live.yml@refs/heads/main";
let keys=null,expires=0,lastFetch=0;
function decode(s){
  if(!/^[A-Za-z0-9_-]+$/.test(s))throw Error("bad encoding");
  return Uint8Array.from(atob(s.replace(/-/g,"+").replace(/_/g,"/").padEnd(Math.ceil(s.length/4)*4,"=")),c=>c.charCodeAt(0));
}
const json=s=>JSON.parse(new TextDecoder().decode(decode(s)));
export function allowedClaims(c,now){
 return c.iss===issuer&&c.aud===audience&&c.repository==="voceassociation/github"&&String(c.repository_id)==="1360975062"&&String(c.repository_owner_id)==="325709044"&&c.ref==="refs/heads/main"&&c.workflow_ref===workflow&&["push","workflow_dispatch","schedule"].includes(c.event_name)&&Number.isSafeInteger(c.exp)&&Number.isSafeInteger(c.iat)&&c.exp>now&&c.iat<=now+30&&c.iat>=now-600&&c.exp-c.iat<=600&&(!c.nbf||c.nbf<=now+30)&&typeof c.run_id==="string"&&/^\d{1,20}$/.test(c.run_id);
}
export async function githubIdentity(header){
 try{
  if(typeof header!=="string"||header.length>12000||!header.startsWith("Bearer "))return null;
  const parts=header.slice(7).split(".");
  if(parts.length!==3)return null;
  const [h,p,s]=parts,meta=json(h),claims=json(p),now=Math.floor(Date.now()/1000);
  if(meta.alg!=="RS256"||typeof meta.kid!=="string"||meta.kid.length>128||!allowedClaims(claims,now))return null;
  if(!keys||expires<Date.now()||!keys.some(k=>k.kid===meta.kid)){
    if(Date.now()-lastFetch<30000)return null;
    lastFetch=Date.now();
    const res=await fetch(issuer+"/.well-known/jwks",{redirect:"manual",signal:AbortSignal.timeout(5000),headers:{Accept:"application/json"},cf:{cacheTtlByStatus:{"200-299":300,"300-599":0}}});
    if(!res.ok||res.status!==200)return null;
    const body=await res.json();
    if(!Array.isArray(body.keys)||body.keys.length>50)return null;
    keys=body.keys;expires=Date.now()+300000;
  }
  const key=keys.find(k=>k.kid===meta.kid&&k.kty==="RSA"&&(!k.use||k.use==="sig"));
  if(!key)return null;
  const publicKey=await crypto.subtle.importKey("jwk",key,{name:"RSASSA-PKCS1-v1_5",hash:"SHA-256"},false,["verify"]);
  if(!await crypto.subtle.verify("RSASSA-PKCS1-v1_5",publicKey,decode(s),new TextEncoder().encode(h+"."+p)))return null;
  return {runId:claims.run_id};
 }catch{return null;}
}
