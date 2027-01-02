import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync, sign } from 'node:crypto';
import { createSandboxGateway, mandateBytes, PROTOCOLS } from './gateway.mjs';
function fixture() {
  let t=1_800_000_000_000;
  const {publicKey,privateKey}=generateKeyPairSync('ed25519');
  const g=createSandboxGateway({consentPublicKey:publicKey,clock:()=>t});
  const quote=(protocol='amp')=>g.quote({protocol,agentId:'synthetic-agent',service:'compute-demo'});
  const submit=(mandate,key='demo-key',signature=sign(null,mandateBytes(mandate),privateKey).toString('base64url'))=>
    g.simulate({mandate,signature,idempotencyKey:key});
  return {g,quote,submit,advance:()=>{t+=300001;},publicKey};
}
for (const protocol of PROTOCOLS) test(protocol+' offline routing never settles',()=>{
  const {g,quote,submit}=fixture(), q=quote(protocol), r=submit(q);
  assert.equal(r.protocol,protocol); assert.equal(r.status,'SIMULATED_ONLY');
  assert.equal(r.fundsMoved,false); assert.equal(r.entitlementGranted,false);
  assert.equal(r.providerConnected,false); assert.equal(r.production,'HOLD');
  assert.equal(g.capabilities().length,6);
});
test('exact idempotent retry',()=>{const {quote,submit}=fixture(),q=quote();assert.strictEqual(submit(q),submit(q));});
test('idempotency key collision',()=>{const {quote,submit}=fixture();submit(quote());assert.throws(()=>submit(quote('upi')),/IDEMPOTENCY_CONFLICT/);});
test('mandate replay with new key',()=>{const {quote,submit}=fixture(),q=quote();submit(q);assert.throws(()=>submit(q,'another'),/REPLAY/);});
test('expired mandate',()=>{const {quote,submit,advance}=fixture(),q=quote();advance();assert.throws(()=>submit(q),/EXPIRED_QUOTE/);});
test('invalid consent',()=>{const {quote,submit}=fixture();assert.throws(()=>submit(quote(),'key','A'.repeat(86)),/INVALID_CONSENT/);});
test('signed altered amount rejected',()=>{const {quote,submit}=fixture();assert.throws(()=>submit({...quote(),amountMinor:1}),/QUOTE_MISMATCH/);});
test('signed altered agent rejected',()=>{const {quote,submit}=fixture();assert.throws(()=>submit({...quote(),agentId:'other'}),/QUOTE_MISMATCH/);});
test('signed altered rail rejected',()=>{const {quote,submit}=fixture();assert.throws(()=>submit({...quote(),protocol:'upi'}),/QUOTE_MISMATCH/);});
test('unexpected field rejected',()=>{const {quote,submit}=fixture();assert.throws(()=>submit({...quote(),extra:true}),/INVALID_MANDATE/);});
test('unknown protocol rejected',()=>{const {quote}=fixture();assert.throws(()=>quote('unknown'),/UNKNOWN_PROTOCOL/);});
test('unknown service rejected',()=>{const {g}=fixture();assert.throws(()=>g.quote({protocol:'amp',agentId:'a',service:'unknown'}),/INVALID_QUOTE/);});
test('production mode unavailable',()=>{const {publicKey}=fixture();assert.throws(()=>createSandboxGateway({mode:'production',consentPublicKey:publicKey}),/PRODUCTION_HOLD/);});
test('missing key rejected',()=>assert.throws(()=>createSandboxGateway(),/INVALID_SANDBOX_CONSENT_KEY/));
test('invalid idempotency key rejected',()=>{const {quote,submit}=fixture();assert.throws(()=>submit(quote(),'bad key'),/INVALID_IDEMPOTENCY_KEY/);});

import {capabilities as paymentCapabilities,planCheckout,rankRoutes,advisoryStatus,executePayment} from './payment-orchestration.mjs';
const demoOrder=(route)=>({route,orderId:'synthetic-001',amountMinor:500,currency:'EUR',dataClass:'synthetic'});
for(const route of ['worldline','alipay','upi','apple-pay']) test('orchestration '+route+' does not settle',()=>{
  const p=planCheckout(demoOrder(route));assert.equal(p.fundsMoved,false);assert.equal(p.providerConnected,false);assert.equal(p.entitlementGranted,false);assert.equal(p.production,'HOLD');
});
test('Alipay+ maps to documented product',()=>assert.equal(planCheckout(demoOrder('alipay')).providerRequest.redirectPaymentMethodSpecificInput.paymentProductId,5405));
test('Worldline fixture has non-routable return URL',()=>assert.equal(new URL(planCheckout(demoOrder('worldline')).providerRequest.hostedCheckoutSpecificInput.returnUrl).hostname,'voce-payment.example.invalid'));
test('UPI refuses invented merchant payload',()=>assert.equal(planCheckout(demoOrder('upi')).providerRequest,null));
test('Apple Pay waits for account-specific setup',()=>assert.equal(planCheckout(demoOrder('apple-pay')).productId,302));
test('reject real data, PAN and malformed amounts',()=>{assert.throws(()=>planCheckout({...demoOrder('alipay'),dataClass:'real'}),/SYNTHETIC_ONLY/);assert.throws(()=>planCheckout({...demoOrder('worldline'),pan:'123'}),/INVALID_INPUT/);assert.throws(()=>planCheckout({...demoOrder('worldline'),amountMinor:1.5}),/INVALID_ORDER/);});
test('reject unknown route and prototype key',()=>assert.throws(()=>planCheckout(demoOrder('__proto__')),/UNKNOWN_ROUTE/));
test('synthetic route eligibility and deterministic ranking',()=>{const c=(route,eligible,feeMinor)=>({route,eligible,feeMinor,latencyMs:50,failureBps:1,dataClass:'synthetic'});assert.deepEqual(rankRoutes([c('upi',false,0),c('alipay',true,4),c('worldline',true,2)]).map(x=>x.route),['worldline','alipay']);assert.throws(()=>rankRoutes([c('upi',true,1),c('upi',true,2)]),/INVALID_TELEMETRY/);});
test('four advertised contract boundaries, no live SDK claims',()=>{assert.equal(paymentCapabilities().length,4);assert.ok(paymentCapabilities().every(x=>!x.connected));assert.equal(advisoryStatus().ibm.executed,false);assert.equal(advisoryStatus().externalCalls,0);assert.throws(executePayment,/PRODUCTION_HOLD/);});
