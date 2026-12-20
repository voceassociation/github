// Advisory latency forecast only. One independent instance per sampling stream.
// No network, provider credentials, external calls or deployment decisions.
const CALIBRATION = 40;
const BURN_IN = 10;
const WINDOWS = Object.freeze([5, 9]);
function median(values) {
  const sorted = [...values].sort((a,b) => a-b);
  return sorted[Math.floor(sorted.length/2)];
}
export function createRobustLatencyPredictor() {
  let count = 0, ema = null, selected = null;
  const recent = [];
  const losses = [0, 0];
  function forecast() {
    if (selected === null) return null;
    return Object.freeze({
      method: 'median' + selected,
      latencyMs: median(recent.slice(-selected)),
      baselineEmaMs: ema,
      observations: count,
      scope: 'advisory-latency-only'
    });
  }
  function observe(latencyMs) {
    if (typeof latencyMs !== 'number' || !Number.isFinite(latencyMs) || latencyMs < 0 || latencyMs > 60000)
      throw new RangeError('Expected finite measured latency in milliseconds (0..60000)');
    const before = forecast();
    if (count >= BURN_IN && count < CALIBRATION) {
      for (let i=0;i<WINDOWS.length;i++)
        losses[i] += Math.abs(latencyMs - median(recent.slice(-WINDOWS[i])));
    }
    ema = ema === null ? latencyMs : 0.3 * latencyMs + 0.7 * ema;
    recent.push(latencyMs);
    if (recent.length > 9) recent.shift();
    count++;
    if (count === CALIBRATION) selected = losses[0] <= losses[1] ? 5 : 9;
    return before;
  }
  return Object.freeze({observe, forecast});
}
