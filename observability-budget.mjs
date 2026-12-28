// Pure policy; no network, storage or production activation.
export function telemetryPolicy({spentCents, measuredAt, now = Date.now()} = {}) {
 if (!Number.isSafeInteger(spentCents) || spentCents < 0 || !Number.isFinite(measuredAt) || !Number.isFinite(now) || measuredAt > now || now-measuredAt > 36*3600000) return {sample:0, alert:"STALE"};
 if (spentCents >= 1000) return {sample:0, alert:"STOP"};
 if (spentCents >= 800) return {sample:0.001, alert:"CRITICAL"};
 return {sample:0.01, alert:spentCents >= 500 ? "WARNING" : "OK"};
}
export function safeEvent(kind, status) {
 if (!["mcp","health","scheduled"].includes(kind) || !["ok","error","timeout"].includes(status)) return null;
 return {kind,status};
}

// Convert estimated USD cents to EUR cents conservatively; reject stale FX and billing periods.
export function normalizeBilling({usdCents, eurPerUsd, taxMultiplier, measuredAt, fxAt, periodStart, periodEnd, now=Date.now()} = {}) {
 if (!Number.isSafeInteger(usdCents) || usdCents<0 || ![eurPerUsd,taxMultiplier,measuredAt,fxAt,periodStart,periodEnd,now].every(Number.isFinite) || eurPerUsd<=0 || taxMultiplier<1 || periodStart>measuredAt || measuredAt>now || now>=periodEnd || now-measuredAt>36*3600000 || fxAt>now || now-fxAt>86400000) return null;
 const spentCents=Math.ceil(usdCents*eurPerUsd*taxMultiplier);
 return Number.isSafeInteger(spentCents)?{spentCents,measuredAt,now}:null;
}
export function billingPolicy(snapshot) { return telemetryPolicy(normalizeBilling(snapshot ?? {}) ?? {}); }

// Dependency-injected adapter: no credentials or patient payloads enter telemetry.
export async function guardedTelemetry({readBilling, emit, kind, status, random=Math.random, now=Date.now()} = {}) {
 const event=safeEvent(kind,status);
 if (!event) return {emitted:false,alert:'INVALID_EVENT'};
 let policy;
 try { const snapshot=await readBilling(); policy=billingPolicy(snapshot ? {...snapshot,now} : undefined); }
 catch { return {emitted:false,alert:'STALE'}; }
 if (!policy.sample) return {emitted:false,alert:policy.alert};
 try { const draw=random(); if (!Number.isFinite(draw)||draw<0||draw>=1||draw>=policy.sample) return {emitted:false,alert:policy.alert}; await emit(event); return {emitted:true,alert:policy.alert}; }
 catch { return {emitted:false,alert:'EMIT_ERROR'}; }
}

// Daily FinOps estimate: elapsed complete days only; projection is advisory.
export function dailyForecast({spentCents, completedDays, daysInPeriod} = {}) {
 if (!Number.isSafeInteger(spentCents)||spentCents<0||!Number.isInteger(completedDays)||!Number.isInteger(daysInPeriod)||daysInPeriod<28||daysInPeriod>31||completedDays<1||completedDays>daysInPeriod) return null;
 const projectedCents=Math.ceil(spentCents*daysInPeriod/completedDays);
 return Number.isSafeInteger(projectedCents)?{spentCents,projectedCents,forecastAlert:projectedCents>=1000?'STOP_FORECAST':projectedCents>=800?'CRITICAL':projectedCents>=500?'WARNING':'OK'}:null;
}
