// Offline forecasting baseline; no provider calls or external dependencies.
// Values must be regularly sampled and ordered oldest first.
export function backtest(values, {horizon = 1, minTrain = 8, season = 1} = {}) {
  if (!Array.isArray(values) || !values.every(Number.isFinite)) throw new TypeError('Expected finite numeric values');
  if (![horizon, minTrain, season].every(Number.isSafeInteger) || horizon < 1 || minTrain < season || season < 1 || values.length < minTrain + horizon) throw new RangeError('Invalid backtest parameters');
  // Expanding windows: each forecast uses only observations available at origin.
  let absolute = 0, squared = 0, count = 0;
  for (let origin = minTrain; origin + horizon <= values.length; origin++) {
    for (let step = 0; step < horizon; step++) {
      const prediction = values[origin - season + (step % season)];
      const error = values[origin + step] - prediction;
      absolute += Math.abs(error); squared += error * error; count++;
    }
  }
  return {method: season === 1 ? 'last-value' : 'seasonal-naive', horizon, season, origins: values.length - minTrain - horizon + 1, observations: count, mae: absolute / count, rmse: Math.sqrt(squared / count)};
}
