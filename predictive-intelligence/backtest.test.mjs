import {test} from 'node:test';
import assert from 'node:assert/strict';
import {backtest} from './backtest.mjs';
test('constant series has zero error for multi-step horizons', () => {
  assert.deepEqual(backtest(Array(12).fill(5), {horizon: 2, minTrain: 8}), {method:'last-value', horizon:2, season:1, origins:3, observations:6, mae:0, rmse:0});
});
test('seasonal naive repeats the last complete cycle', () => {
  const result = backtest([1,2,3,1,2,3,1,2,3,1,2,3], {horizon:3, minTrain:6, season:3});
  assert.equal(result.mae, 0); assert.equal(result.observations, 12);
});
test('only past data can affect earlier backtest windows', () => {
  const a = backtest([1,2,3,4,5], {minTrain:2});
  assert.equal(a.mae, 1); assert.equal(a.origins, 3);
});
test('invalid inputs fail closed', () => {
  for (const values of [[1,NaN,3], [1,2], '123']) assert.throws(() => backtest(values));
  assert.throws(() => backtest([1,2,3,4], {minTrain:2, season:3}));
  assert.throws(() => backtest([1,2,3,4], {minTrain:2, horizon:0}));
});
