// Offline payment orchestration reference. No network, payment credentials or settlement.
const routes = Object.freeze({
  worldline: {acquirer:'worldline', method:'hosted-checkout', product:null, contract:'merchant account'},
  alipay: {acquirer:'worldline', method:'alipay-plus', product:5405, contract:'Alipay+ enabled or authorized TSP'},
  'apple-pay': {acquirer:'worldline', method:'apple-pay', product:302, contract:'Apple Pay enabled and merchant validation'},
  upi: {acquirer:'contracted-nipl-psp', method:'upi', product:null, contract:'NIPL/PSP country and channel approval'}
});
const id = /^[A-Za-z0-9_-]{1,80}$/;
const validInt=(v,max)=>Number.isSafeInteger(v)&&v>=0&&v<=max;
const check=(v,message)=>{if(!v)throw new Error(message);};
const has=(obj,key)=>Object.hasOwn(obj,key);
const exact=(obj,keys)=>obj&&typeof obj==='object'&&!Array.isArray(obj)&&Object.keys(obj).length===keys.length&&keys.every(k=>has(obj,k));
export function capabilities(){
  return Object.entries(routes).map(([id,r])=>({id,...r,mode:'offline-contract',connected:false,settlement:false}));
}
export function planCheckout(input){
  check(exact(input,['route','orderId','amountMinor','currency','dataClass']),'INVALID_INPUT');
  const {route,orderId,amountMinor,currency,dataClass}=input;
  check(dataClass==='synthetic','SYNTHETIC_ONLY');
  check(typeof route==='string'&&has(routes,route),'UNKNOWN_ROUTE');
  check(typeof orderId==='string'&&id.test(orderId)&&validInt(amountMinor,100000000)&&amountMinor>0&&currency==='EUR','INVALID_ORDER');
  const base={route,orderId,amountMinor,currency,status:'SIMULATED_ONLY',providerConnected:false,fundsMoved:false,entitlementGranted:false,production:'HOLD'};
  // UPI requires a real contracted PSP mapping; do not fabricate one.
  if(route==='upi')return {...base,providerRequest:null,reason:'CONTRACTED_PSP_MAPPING_REQUIRED'};
  // This is a non-sendable fixture using the reserved .invalid domain. No credentials.
  const providerRequest={order:{amountOfMoney:{amount:amountMinor,currencyCode:currency}},hostedCheckoutSpecificInput:{locale:'en_GB',returnUrl:'https://voce-payment.example.invalid/return'}};
  if(route==='alipay')providerRequest.redirectPaymentMethodSpecificInput={paymentProductId:5405};
  // Apple Pay requires the account-specific hosted checkout configuration; identify product only, not a token flow.
  if(route==='apple-pay')return {...base,providerRequest:null,productId:302,reason:'APPLE_PAY_HOSTED_CONFIGURATION_REQUIRED'};
  return {...base,operation:'CreateHostedCheckout',providerRequest};
}
// Compare synthetic route telemetry. No fallback after an unknown or pending payment.
export function rankRoutes(candidates){
  check(Array.isArray(candidates)&&candidates.length>0&&candidates.length<=4,'INVALID_CANDIDATES');
  const seen=new Set(), eligible=[];
  for(const c of candidates){
    check(exact(c,['route','eligible','feeMinor','latencyMs','failureBps','dataClass'])&&c.dataClass==='synthetic','INVALID_TELEMETRY');
    check(typeof c.route==='string'&&has(routes,c.route)&&!seen.has(c.route)&&typeof c.eligible==='boolean'&&validInt(c.feeMinor,100000)&&validInt(c.latencyMs,60000)&&validInt(c.failureBps,10000),'INVALID_TELEMETRY');
    seen.add(c.route);
    // Demonstration policy, configurable only after held-out evaluation; no claim of optimal real routing.
    if(c.eligible)eligible.push({route:c.route,score:c.feeMinor*100+c.latencyMs+c.failureBps*10});
  }
  return eligible.sort((a,b)=>a.score-b.score||a.route.localeCompare(b.route));
}
export function advisoryStatus(){
  return {mode:'offline-only',externalCalls:0,
    modelscope:{mode:'local-reviewed-model-required',executed:false},
    tsinghua:{mode:'pinned-timer-local-adapter-required',executed:false},
    ibm:{mode:'qiskit-local-experiment-required',executed:false},
    production:'HOLD'};
}
export function executePayment(){throw new Error('PRODUCTION_HOLD');}
