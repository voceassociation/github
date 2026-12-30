import test from "node:test";
import assert from "node:assert/strict";
import { allowedClaims, githubIdentity, audience } from "./github-oidc.mjs";
const now=1800000000;
const valid={iss:"https://token.actions.githubusercontent.com",aud:audience,repository:"voceassociation/github",repository_id:"1360975062",repository_owner_id:"325709044",ref:"refs/heads/main",workflow_ref:"voceassociation/github/.github/workflows/voce-federation-live.yml@refs/heads/main",event_name:"workflow_dispatch",iat:now-10,exp:now+300,run_id:"12345"};
test("approved workflow claims",()=>assert.equal(allowedClaims(valid,now),true));
test("reject unauthorized or expired claims",()=>{
 for(const patch of [{ref:"refs/heads/other"},{aud:"other"},{repository:"other/repo"},{repository_id:"0"},{repository_owner_id:"0"},{workflow_ref:"other"},{event_name:"pull_request"},{exp:now},{iat:now+31},{run_id:12345},{run_id:"invalid"}]){
 assert.equal(allowedClaims({...valid,...patch},now),false,JSON.stringify(patch));
 }
});
test("malformed bearer fails closed without network",async()=>{
 for(const header of [null,"","Bearer invalid","Bearer a.b.c","Basic abc"])assert.equal(await githubIdentity(header),null);
});
