// Commercial proposal only. No network, billing, payment or service execution.
export const catalog = Object.freeze([
  {id:'companion',unit:'subscriber-month',priceCents:1500,capability:'prototype-required'},
  {id:'intelligence',unit:'1000-requests',priceCents:5000,capability:'cost-benchmark-required'},
  {id:'compute',unit:'scoped-cpu-mission',priceCents:9900,capability:'operator-pilot-only'},
  {id:'predictive',unit:'institution-month',priceCents:50000,capability:'clinical-validation-required'},
  {id:'academy',unit:'paid-training-seat',priceCents:4900,capability:'faculty-approval-required'},
  {id:'network',unit:'verified-referral',priceCents:null,capability:'partner-contract-required'}
].map(Object.freeze));
export const auditMandates = Object.freeze({
  Qwen:'API cost, routing and synthetic-load benchmarks',
  'Z.ai':'adversarial abuse, authorization and fail-closed controls',
  Kimi:'regional localization, channel economics and competitor differentiation',
  IBM:'enterprise procurement, data governance and compute evidence',
  Mistral:'EU privacy, portability and multilingual quality',
  Claude:'independent code, unit economics and release-gate review'
});
function boundedInt(n, min, max, field) {
  if (!Number.isSafeInteger(n) || n < min || n > max) throw new RangeError(field);
  return n;
}
export function quote({productId, quantity, variableCostCents, feesCents=0, country, priceCents}) {
  const product = catalog.find(p=>p.id===productId);
  if (!product) throw new RangeError('productId');
  if (typeof country !== 'string' || !/^[A-Z]{2}$/.test(country)) throw new RangeError('country');
  boundedInt(quantity,1,100000,'quantity');
  const unitPrice=priceCents ?? product.priceCents;
  boundedInt(unitPrice,1,100000000,'unitPrice');
  const grossCents=unitPrice*quantity;
  if (!Number.isSafeInteger(grossCents)) throw new RangeError('grossCents');
  // Costs must be explicitly supplied; zero is an assumption, never proof.
  boundedInt(variableCostCents,0,Number.MAX_SAFE_INTEGER,'variableCostCents');
  boundedInt(feesCents,0,Number.MAX_SAFE_INTEGER,'feesCents');
  const costsCents=variableCostCents+feesCents;
  if (!Number.isSafeInteger(costsCents)) throw new RangeError('costsCents');
  const contributionCents=grossCents-costsCents;
  const marginBps=Math.floor(contributionCents/grossCents*10000);
  return Object.freeze({productId,quantity,country,currency:'EUR',unitPrice,grossCents,costsCents,
    contributionCents,marginBps,marginTargetBps:6000,marginTargetMet:marginBps>=6000,
    tax:'not-calculated',costEvidence:'unverified-inputs',capability:product.capability,
    status:'NON_BINDING_ESTIMATE',paymentEnabled:false,entitlementEnabled:false,production:'HOLD'});
}
export function releaseStatus() {
  return Object.freeze({mode:'HOLD',paidCallsAllowed:false,additionalSpendLimitCents:0,
    paymentEnabled:false,entitlementEnabled:false,providerReviews:Object.fromEntries(
      Object.keys(auditMandates).map(name=>[name,'NOT_EXECUTED'])),
    required:['verified-service-capacity','entity-and-tax-approval','cost-evidence','independent-ARGOS-approval',
      'merchant-contract-and-settlement-test','credential-rotation','privacy-and-security-review']});
}
