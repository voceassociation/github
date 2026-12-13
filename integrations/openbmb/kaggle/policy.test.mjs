import test from "node:test";
import assert from "node:assert/strict";
import {authorizeKaggle} from "./policy.mjs";
const good={purpose:"internal-research",synthetic:true,termsConfirmed:true,paidFallback:false,thirdPartyBenefit:false,production:false,timeoutSeconds:1800};
test("eligible bounded research",()=>assert.equal(authorizeKaggle(good).provider,"kaggle"));
for(const [key,value] of Object.entries({purpose:"commercial",synthetic:false,termsConfirmed:false,paidFallback:true,thirdPartyBenefit:true,production:true,timeoutSeconds:1801})){
 test("deny "+key,()=>assert.throws(()=>authorizeKaggle({...good,[key]:value})));
}
test("deny missing authorization",()=>assert.throws(()=>authorizeKaggle({})));
