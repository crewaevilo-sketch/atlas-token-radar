// Smoke test for atlas-math.js — run: node --test atlas-math.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const ctx = {}; vm.createContext(ctx);
vm.runInContext(readFileSync(new URL('./atlas-math.js', import.meta.url), 'utf8'), ctx);
const M = ctx.AtlasMath;

const rand = M.rng(42);
const gauss = () => Math.sqrt(-2 * Math.log(rand() + 1e-12)) * Math.cos(2 * Math.PI * rand());
const truth = [17, 0.47, 0.3, 0.2, 0.4, -0.2, 0.1, 0.0], pen = [0, 1, 1, 1, 4, 4, 4, 4], lambda = 3, n = 300;
const X = [], y = [];
for (let i = 0; i < n; i++) {
  const c = Math.floor(rand() * 5);
  const row = [1, gauss(), gauss() * 0.5, gauss() * 0.6, ...[1, 2, 3, 4].map((k) => +(c === k))];
  X.push(row); y.push(row.reduce((s, v, j) => s + v * truth[j], 0) + gauss() * 0.9);
}

test('LOO identity equals brute-force leave-one-out', () => {
  const fast = M.looResiduals(X, y, lambda, pen);
  for (let i = 0; i < 25; i++) {
    const { beta } = M.fitRidge(X.filter((_, k) => k !== i), y.filter((_, k) => k !== i), lambda, pen);
    assert.ok(Math.abs(y[i] - M.predict(beta, X[i]) - fast[i]) < 1e-9);
  }
});

test('walk-forward and miss factor are finite and sensible', () => {
  const wf = M.walkForward(X, y, X.map((_, i) => i), 60, lambda, pen);
  const f = M.missFactor(wf);
  assert.equal(wf.length, n - 60);
  assert.ok(Number.isFinite(f) && f > 1 && f < 5);
});

test('bootstrap ranks are deterministic for a fixed seed', () => {
  const Xn = Array.from({ length: 8 }, () => [1, gauss(), gauss() * 0.5, gauss() * 0.6, 0, 0, 0, 0]);
  const a = M.bootstrapRanks(X, y, Xn, lambda, pen, 60, 7), b = M.bootstrapRanks(X, y, Xn, lambda, pen, 60, 7);
  assert.deepEqual(a, b);
  a.forEach((r) => assert.ok(r.p10 <= r.p50 && r.p50 <= r.p90));
});

test('farm: break-even falls as implied value rises; grade is monotone in worth', () => {
  const base = { tvl: 50e6, worth: 10e6, belief: 0.5, lever: 3 };
  const lo = M.farmTier(base, 10000, M.PRESETS.base), hi = M.farmTier({ ...base, worth: 40e6 }, 10000, M.PRESETS.base);
  assert.ok(hi.breakEvenPool < lo.breakEvenPool);
  const rank = { SKIP: 0, SPEC: 1, LEAN: 2, ROBUST: 3 };
  assert.ok(rank[M.grade({ ...base, worth: 40e6 }).label] >= rank[M.grade(base).label]);
});

test('spearman: identical = 1, reversed = -1', () => {
  const a = [3, 1, 4, 1.5, 9, 2.6];
  assert.ok(Math.abs(M.spearman(a, a) - 1) < 1e-12);
  assert.ok(Math.abs(M.spearman(a, a.map((v) => -v)) + 1) < 1e-12);
});

test('out-of-time coverage exposes miscalibration that in-sample coverage hides', () => {
  const r2 = M.rng(9), g2 = () => Math.sqrt(-2 * Math.log(r2() + 1e-12)) * Math.cos(2 * Math.PI * r2());
  const m = 400, Xd = [], yd = [], tv = [];
  for (let i = 0; i < m; i++) {
    const row = [1, g2(), g2() * 0.5, g2() * 0.6, 0, 0, 0, 0];
    const noise = (i < m / 2 ? 0.5 : 1.6) * g2();            // later data is noisier
    Xd.push(row); yd.push(row.reduce((s, v, j) => s + v * truth[j], 0) + noise); tv.push(row[1]);
  }
  const loo = M.looResiduals(Xd, yd, lambda, pen);
  const bq = M.binnedQuantiles(tv, loo);
  const circular = M.coverage(tv, loo, bq);                  // ~80% by construction
  const order = Xd.map((_, i) => i), start = 200;
  const wf = M.walkForward(Xd, yd, order, start, lambda, pen);
  const oot = M.coverage(order.slice(start).map((i) => tv[i]), wf, bq);
  assert.ok(Math.abs(circular - 0.8) < 0.06, `circular=${circular}`);
  assert.ok(oot < circular - 0.08, `circular=${circular} oot=${oot}`);
});

test('nested CV is finite and close to (not wildly below) plain LOO', () => {
  const grid = [0.1, 0.3, 1, 3, 10, 30];
  const plain = M.selectLambda(X, y, pen, grid).miss, nested = M.nestedMiss(X, y, pen, grid, 10, 3);
  assert.ok(Number.isFinite(nested) && nested > plain * 0.9 && nested < plain * 1.4, `plain=${plain} nested=${nested}`);
});
