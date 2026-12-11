export function validateTask(body) {
  if (!body || body.dataClass !== 'synthetic' || body.kind !== 'cpu-baseline' || !Number.isInteger(body.n) || body.n < 1 || body.n > 1000) throw new Error('Only bounded synthetic CPU trials');
  return {dataClass:'synthetic',kind:'cpu-baseline',n:body.n};
}
export function baseline(n) { let sum=0; for(let i=1;i<=n;i++) sum+=i*i; return sum; }
export function gatewayReady(env) {
  return Boolean(env.AI_GATEWAY_ENABLED === 'true' && env.CF_ACCOUNT_ID && env.AI_GATEWAY_ID && env.CF_AI_GATEWAY_TOKEN && Number.isSafeInteger(Number(env.AI_MAX_COST_MICROS)) && Number(env.AI_MAX_COST_MICROS)>0);
}
