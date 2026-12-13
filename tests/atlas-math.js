/* atlas-math.js — reference math for the ATLAS token radar (classic script: works as <script> and via vm/require).
   Pure, deterministic, no dependencies. Tested by atlas-math.test.mjs. */
(function (root) {
  'use strict';
  const M = {};

  // Seeded PRNG (mulberry32) — never use Math.random in anything that reaches board.json.
  M.rng = (seed) => () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  function invert(A) { // Gauss-Jordan with partial pivoting
    const n = A.length;
    const T = A.map((r, i) => [...r, ...Array.from({ length: n }, (_, j) => (i === j ? 1 : 0))]);
    for (let c = 0; c < n; c++) {
      let p = c;
      for (let r = c + 1; r < n; r++) if (Math.abs(T[r][c]) > Math.abs(T[p][c])) p = r;
      [T[c], T[p]] = [T[p], T[c]];
      const d = T[c][c];
      for (let j = 0; j < 2 * n; j++) T[c][j] /= d;
      for (let r = 0; r < n; r++) {
        if (r === c) continue;
        const f = T[r][c];
        if (f) for (let j = 0; j < 2 * n; j++) T[r][j] -= f * T[c][j];
      }
    }
    return T.map((r) => r.slice(n));
  }

  // Ridge regression with per-column penalty weights (0 = unpenalised intercept).
  M.fitRidge = (X, y, lambda, penalty) => {
    const p = X[0].length;
    const A = Array.from({ length: p }, () => new Array(p).fill(0));
    const b = new Array(p).fill(0);
    for (let i = 0; i < X.length; i++)
      for (let j = 0; j < p; j++) {
        b[j] += X[i][j] * y[i];
        for (let k = 0; k < p; k++) A[j][k] += X[i][j] * X[i][k];
      }
    for (let j = 0; j < p; j++) A[j][j] += lambda * penalty[j];
    const inv = invert(A);
    return { beta: inv.map((row) => row.reduce((s, v, k) => s + v * b[k], 0)), inv };
  };
  M.predict = (beta, x) => x.reduce((s, v, j) => s + v * beta[j], 0);

  // Exact leave-one-out residuals for ridge (hat-matrix identity, no refitting).
  M.looResiduals = (X, y, lambda, penalty) => {
    const { beta, inv } = M.fitRidge(X, y, lambda, penalty);
    return X.map((x, i) => {
      const h = x.reduce((s, v, j) => s + v * inv[j].reduce((t, w, k) => t + w * x[k], 0), 0);
      return (y[i] - M.predict(beta, x)) / (1 - h);
    });
  };

  // Expanding-window walk-forward, refit at every step (k = 1). `order` = row indices sorted by time.
  M.walkForward = (X, y, order, start, lambda, penalty) => {
    const res = [];
    for (let t = start; t < order.length; t++) {
      const tr = order.slice(0, t);
      const { beta } = M.fitRidge(tr.map((i) => X[i]), tr.map((i) => y[i]), lambda, penalty);
      res.push(y[order[t]] - M.predict(beta, X[order[t]]));
    }
    return res;
  };
  M.missFactor = (r) => Math.exp(r.reduce((s, e) => s + Math.abs(e), 0) / r.length); // geometric-mean miss, "x2.8"
  M.quantile = (a, p) => {
    const s = [...a].sort((u, v) => u - v);
    return s[Math.min(s.length - 1, Math.floor(p * s.length))];
  };

  // Bootstrap rank intervals: how stable is each row's rank when the comps are resampled?
  M.bootstrapRanks = (X, y, Xnew, lambda, penalty, B, seed) => {
    const rand = M.rng(seed), n = X.length, ranks = Xnew.map(() => []);
    for (let b = 0; b < B; b++) {
      const idx = Array.from({ length: n }, () => Math.floor(rand() * n));
      const { beta } = M.fitRidge(idx.map((i) => X[i]), idx.map((i) => y[i]), lambda, penalty);
      const pred = Xnew.map((x) => M.predict(beta, x));
      pred.map((_, i) => i).sort((a, c) => pred[c] - pred[a] || a - c).forEach((i, r) => ranks[i].push(r + 1));
    }
    return ranks.map((a) => ({ p10: M.quantile(a, 0.1), p50: M.quantile(a, 0.5), p90: M.quantile(a, 0.9) }));
  };

  // Residual quantiles within bins of a covariate (e.g. TVL terciles) — the basis of prediction intervals.
  M.binnedQuantiles = (values, resid, bins = 3, ps = [0.1, 0.9]) => {
    const order = values.map((_, i) => i).sort((a, b) => values[a] - values[b] || a - b);
    const edges = Array.from({ length: bins - 1 }, (_, k) => values[order[Math.floor(((k + 1) * order.length) / bins)]]);
    const binOf = (v) => { const k = edges.findIndex((e) => v < e); return k < 0 ? bins - 1 : k; };
    const groups = Array.from({ length: bins }, () => []);
    values.forEach((v, i) => groups[binOf(v)].push(resid[i]));
    return { binOf, q: groups.map((g) => ps.map((p) => M.quantile(g, p))) };
  };
  // Share of residuals inside their bin's [lo, hi]. Feed it OUT-OF-TIME residuals (walk-forward):
  // on the residuals that defined the quantiles the result is ~nominal by construction (circular).
  M.coverage = (values, resid, bq) =>
    resid.reduce((s, r, i) => { const [lo, hi] = bq.q[bq.binOf(values[i])]; return s + (r >= lo && r <= hi ? 1 : 0); }, 0) / resid.length;

  M.rankOf = (a) => {
    const r = new Array(a.length);
    a.map((_, i) => i).sort((i, j) => a[i] - a[j] || i - j).forEach((i, k) => (r[i] = k + 1));
    return r;
  };
  M.spearman = (a, b) => { // ties broken by index; good enough for a "does the model just re-sort TVL?" check
    const ra = M.rankOf(a), rb = M.rankOf(b), n = a.length;
    return 1 - (6 * ra.reduce((s, v, i) => s + (v - rb[i]) ** 2, 0)) / (n * (n * n - 1));
  };

  M.selectLambda = (X, y, penalty, grid) => {
    let best = null;
    for (const lambda of grid) {
      const miss = M.missFactor(M.looResiduals(X, y, lambda, penalty));
      if (!best || miss < best.miss) best = { lambda, miss };
    }
    return best;
  };
  // Honest CV: lambda is re-selected INSIDE each training fold, then scored on the held-out fold.
  M.nestedMiss = (X, y, penalty, grid, K, seed) => {
    const rand = M.rng(seed), n = X.length, idx = Array.from({ length: n }, (_, i) => i), res = [];
    for (let i = n - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [idx[i], idx[j]] = [idx[j], idx[i]]; }
    for (let k = 0; k < K; k++) {
      const tr = idx.filter((_, p) => p % K !== k), te = idx.filter((_, p) => p % K === k);
      const Xt = tr.map((i) => X[i]), yt = tr.map((i) => y[i]);
      const { beta } = M.fitRidge(Xt, yt, M.selectLambda(Xt, yt, penalty, grid).lambda, penalty);
      te.forEach((i) => res.push(y[i] - M.predict(beta, X[i])));
    }
    return M.missFactor(res);
  };

  // ---- Farm: break-even-first, graded by how many assumption presets it survives ----
  M.COMMON = { rf: 0.05, weeks: 12, slipK: 5, feeBps: 5, txUsd: 0.5, minutes: 150, weeklyCheckMin: 10 };
  M.PRESETS = { // every number here is an ASSUMPTION (not from the snapshot): show them in the UI
    conservative: { poolPct: 0.06, tgeHaircut: 0.35, hurdle: 30, beliefK: 0.8 },
    base:         { poolPct: 0.10, tgeHaircut: 0.30, hurdle: 25, beliefK: 1.0 },
    optimistic:   { poolPct: 0.15, tgeHaircut: 0.20, hurdle: 20, beliefK: 1.2 },
  };
  // p = { tvl, worth, belief, lever }  (lever = activity multiplier of the playbook class, e.g. 3 trading / 1 passive)
  M.farmTier = (p, C, preset) => {
    const A = { ...M.COMMON, ...preset };
    const belief = Math.min(0.9, p.belief * A.beliefK);
    const share = Math.min(1, (p.lever * C) / (p.tvl + C));      // your share of the pool (TVL-time proxy)
    const slip = Math.min(0.03, (A.slipK * C) / p.tvl);          // one-way price impact
    const trades = 4;                                            // round trips in the standard plan
    const fees = trades * 2 * C * (A.feeBps / 1e4) + trades * 2 * C * slip + 12 * A.txUsd;
    const carry = (C * A.rf * A.weeks) / 52;                     // T-bill opportunity cost
    const hours = (A.minutes + A.weeklyCheckMin * A.weeks) / 60;
    const cost = fees + carry + hours * A.hurdle;                // time is priced at the hurdle
    const unit = p.worth * share * belief * (1 - A.tgeHaircut);  // $ per 1.00 of pool fraction
    const net = (pool, k = 1) => pool * unit * k - cost;
    return { C, cost, hours, share, breakEvenPool: cost / unit, base: net(A.poolPct), bear: net(A.poolPct, 0.4), bull: net(A.poolPct, 2) };
  };
  // A tier "passes" a preset when its base-case payoff is >= (1 + margin) x cost.
  M.grade = (p, tiers = [2000, 10000, 40000], margin = 0.5) => {
    let best = null;
    for (const C of tiers) {
      const passes = Object.keys(M.PRESETS).filter((k) => {
        const t = M.farmTier(p, C, M.PRESETS[k]);
        return t.base >= margin * t.cost;
      });
      if (!best || passes.length > best.passes.length) best = { C, passes };
    }
    const label = ['SKIP', 'SPEC', 'LEAN', 'ROBUST'][best.passes.length];
    return { label, ...best, tier: M.farmTier(p, best.C, M.PRESETS.base) };
  };

  if (typeof module === 'object' && module.exports) module.exports = M; else root.AtlasMath = M;
})(typeof window !== 'undefined' ? window : globalThis);
