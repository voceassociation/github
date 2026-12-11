export function validateTask(body) {
  if (!body || body.dataClass !== 'synthetic' || body.kind !== 'maxcut-evaluation' || !body.graph ||
      Object.keys(body).some(k=>!['dataClass','kind','graph'].includes(k)) ||
      body.graph.dataClass !== 'synthetic' || !Number.isInteger(body.graph.vertices) ||
      body.graph.vertices < 2 || body.graph.vertices > 8 || !Array.isArray(body.graph.edges) ||
      body.graph.edges.length < 1 || body.graph.edges.length > 28)
    throw new Error('Only bounded synthetic MaxCut trials');
  return {dataClass:'synthetic',kind:'maxcut-evaluation',graph:body.graph};
}
export function gatewayReady(env) {
  return Boolean(env.AI_GATEWAY_ENABLED === 'true' && env.CF_ACCOUNT_ID && env.AI_GATEWAY_ID && env.CF_AI_GATEWAY_TOKEN && Number.isSafeInteger(Number(env.AI_MAX_COST_MICROS)) && Number(env.AI_MAX_COST_MICROS)>0);
}
