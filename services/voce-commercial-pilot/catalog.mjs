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

/* Metered API commercial preview. Synthetic receipts only, no debit, checkout or entitlement. */
export const meteredOffers = Object.freeze([
  {id:'mcp-request',unit:'successful-request',microEUR:50000},
  {id:'payment-intelligence',unit:'completed-analysis',microEUR:20000},
  {id:'predictive-analysis',unit:'completed-analysis',microEUR:250000},
  {id:'argos-evidence',unit:'verified-receipt',microEUR:100000},
  {id:'sdk-cpu-job',unit:'completed-scoped-job',microEUR:1000000},
  {id:'compliance-check',unit:'completed-technical-check',microEUR:100000},
  {id:'model-gateway',unit:'successful-request',microEUR:null},
  {id:'media-generation',unit:'completed-generation',microEUR:null}
].map(Object.freeze));
const receiptKeys = ['eventId','offerId','units','outcome'];
const allowedOutcomes = new Set(['success','failed','cancelled']);
export function estimateMeteredUsage(events) {
  if (!Array.isArray(events) || events.length > 10000) throw new RangeError('events');
  const seen = new Map(), totals = new Map();
  let duplicates=0, excluded=0, unpricedUnits=0, estimatedMicroEUR=0;
  for (const event of events) {
    if (!event || typeof event !== 'object' || Array.isArray(event) ||
        Object.keys(event).length !== receiptKeys.length ||
        !receiptKeys.every(k=>Object.hasOwn(event,k))) throw new TypeError('synthetic receipt schema');
    const {eventId,offerId,units,outcome}=event;
    if (typeof eventId !== 'string' || !/^sim_[A-Za-z0-9_-]{1,96}$/.test(eventId)) throw new RangeError('synthetic eventId');
    const offer=meteredOffers.find(x=>x.id===offerId);
    if (!offer) throw new RangeError('offerId');
    boundedInt(units,1,100000,'units');
    if (!allowedOutcomes.has(outcome)) throw new RangeError('outcome');
    const signature=JSON.stringify([offerId,units,outcome]);
    if (seen.has(eventId)) {
      if (seen.get(eventId)!==signature) throw new Error('conflicting eventId');
      duplicates++; continue;
    }
    seen.set(eventId,signature);
    if(outcome!=='success') {excluded++; continue;}
    const total=totals.get(offerId)??{offerId,units:0,estimatedMicroEUR:offer.microEUR===null?null:0};
    total.units+=units;
    if (offer.microEUR===null) unpricedUnits+=units;
    else {
      const amount=units*offer.microEUR;
      if (!Number.isSafeInteger(amount)||!Number.isSafeInteger(estimatedMicroEUR+amount)) throw new RangeError('amount');
      total.estimatedMicroEUR+=amount;estimatedMicroEUR+=amount;
    }
    totals.set(offerId,total);
  }
  return Object.freeze({currency:'EUR',estimatedMicroEUR,unpricedUnits,duplicates,excluded,
    uniqueEvents:seen.size,lines:Object.freeze([...totals.values()].map(Object.freeze)),
    status:'SYNTHETIC_NON_BINDING_ESTIMATE',complete:unpricedUnits===0,
    paymentEnabled:false,entitlementEnabled:false,production:'HOLD'});
}
