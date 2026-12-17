// Pure policy; no network, storage or production activation.
export function telemetryPolicy({spentCents, measuredAt, now = Date.now()} = {}) {
 if (!Number.isSafeInteger(spentCents) || spentCents < 0 || !Number.isFinite(measuredAt) || !Number.isFinite(now) || measuredAt > now || now-measuredAt > 3600000) return {sample:0, alert:"STALE"};
 if (spentCents >= 1000) return {sample:0, alert:"STOP"};
 if (spentCents >= 800) return {sample:0.001, alert:"CRITICAL"};
 return {sample:0.01, alert:spentCents >= 500 ? "WARNING" : "OK"};
}
export function safeEvent(kind, status) {
 if (!["mcp","health","scheduled"].includes(kind) || !["ok","error","timeout"].includes(status)) return null;
 return {kind,status};
}
