import { createHash, randomUUID, verify } from 'node:crypto';

export const PROTOCOLS = Object.freeze(['amp', 'apop', 'upi', 'ap2', 'acp', 'x402']);
const demoCatalog = Object.freeze({
  'compute-demo': 100, 'predictive-demo': 200, 'api-demo': 50
});
const ID = /^[A-Za-z0-9_-]{1,80}$/;
const MAX_TTL = 300_000;
const MAX_RECORDS = 1000;
const fail = (code) => { throw new Error(code); };
const digest = (value) => createHash('sha256').update(value).digest('hex');
const keys = ['version','quoteId','agentId','protocol','service','amountMinor','currency','expiresAt','nonce'];
const isID = (v) => typeof v === 'string' && ID.test(v);
export function mandateBytes(m) {
  if (!m || typeof m !== 'object' || Object.keys(m).length !== keys.length ||
      !keys.every(k => Object.hasOwn(m,k))) fail('INVALID_MANDATE');
  if (m.version !== 1 || ![m.quoteId,m.agentId,m.nonce].every(isID) ||
      !PROTOCOLS.includes(m.protocol) || (typeof m.service !== 'string' || !Object.hasOwn(demoCatalog,m.service)) ||
      !Number.isSafeInteger(m.amountMinor) || m.amountMinor <= 0 ||
      m.currency !== 'EUR' || !Number.isSafeInteger(m.expiresAt)) fail('INVALID_MANDATE');
  return Buffer.from(JSON.stringify(keys.map(k => m[k])), 'utf8');
}

// Offline reference model: no network, provider SDK, credentials, money or entitlement.
export function createSandboxGateway({ consentPublicKey, mode = 'sandbox', clock = Date.now } = {}) {
  if (mode !== 'sandbox') fail('PRODUCTION_HOLD');
  if (consentPublicKey?.type !== 'public' || consentPublicKey.asymmetricKeyType !== 'ed25519')
    fail('INVALID_SANDBOX_CONSENT_KEY');
  const quotes = new Map(), receipts = new Map(), nonces = new Set();
  const now = () => { const t = clock(); if (!Number.isSafeInteger(t) || t < 0) fail('INVALID_CLOCK'); return t; };
  function quote({ protocol, agentId, service } = {}) {
    if (!PROTOCOLS.includes(protocol)) fail('UNKNOWN_PROTOCOL');
    if (!isID(agentId) || (typeof service !== 'string' || !Object.hasOwn(demoCatalog,service))) fail('INVALID_QUOTE');
    if (quotes.size >= MAX_RECORDS) fail('SANDBOX_CAPACITY');
    const q = Object.freeze({version:1, quoteId:randomUUID(), agentId, protocol, service,
      amountMinor:demoCatalog[service], currency:'EUR', expiresAt:now()+MAX_TTL, nonce:randomUUID()});
    quotes.set(q.quoteId,q);
    return q;
  }
  function simulate({ mandate, signature, idempotencyKey } = {}) {
    if (!isID(idempotencyKey)) fail('INVALID_IDEMPOTENCY_KEY');
    const bytes = mandateBytes(mandate);
    if (typeof signature !== 'string' || !/^[A-Za-z0-9_-]{86}$/.test(signature) ||
        !verify(null, bytes, consentPublicKey, Buffer.from(signature,'base64url'))) fail('INVALID_CONSENT');
    const q = quotes.get(mandate.quoteId);
    if (!q || !mandateBytes(q).equals(bytes)) fail('QUOTE_MISMATCH');
    const requestHash = digest(bytes);
    const previous = receipts.get(idempotencyKey);
    if (previous) {
      if (previous.requestHash !== requestHash) fail('IDEMPOTENCY_CONFLICT');
      return previous;
    }
    if (now() >= mandate.expiresAt) fail('EXPIRED_QUOTE');
    if (nonces.has(mandate.nonce)) fail('REPLAY');
    if (receipts.size >= MAX_RECORDS) fail('SANDBOX_CAPACITY');
    const receipt = Object.freeze({ receiptId:randomUUID(), requestHash,
      protocol:mandate.protocol, quoteId:mandate.quoteId, amountMinor:mandate.amountMinor,
      currency:mandate.currency, status:'SIMULATED_ONLY', fundsMoved:false,
      entitlementGranted:false, providerConnected:false, production:'HOLD', timestamp:now() });
    nonces.add(mandate.nonce);
    receipts.set(idempotencyKey,receipt);
    return receipt;
  }
  return Object.freeze({ quote, simulate, capabilities: () => PROTOCOLS.map(protocol =>
    Object.freeze({protocol, mode:'offline-simulation', providerConnected:false, production:'HOLD'})) });
}
