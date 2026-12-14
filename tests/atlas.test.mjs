// tests/atlas.test.mjs — Full 12-point ATLAS verification suite (zero dependencies, node --test).
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const PROJ = fileURLToPath(new URL('..', import.meta.url));
const SNAP = process.env.ATLAS_SNAPSHOT || (existsSync('/input/snapshot.json') ? '/input/snapshot.json' : join(PROJ, 'input', 'snapshot.json'));
const N22 = process.env.ATLAS_NODE22 || process.execPath;
const require = createRequire(import.meta.url);
const Engine = require(join(PROJ, 'dashboard', 'engine.js'));

const snap = JSON.parse(readFileSync(SNAP, 'utf8'));
const ledger = Engine.buildLedger(snap);
const board = Engine.toBoard(ledger);
const fp = Engine.boardFingerprint(board);

test('1. Universe accounting: every protocol in exactly 1 lane, 40/40 watchlist, 0 infra/siblings ranked', () => {
  const sumLanes = Object.values(ledger.laneCounts).reduce((a, b) => a + b, 0);
  assert.equal(sumLanes, snap.protocols.length);
  assert.equal(ledger.laneCounts.WATCH, snap.watchlist.length);
  const slugs = new Set(board.map((r) => r.slug));
  for (const w of snap.watchlist) assert.ok(slugs.has(w), `missing watchlist slug ${w}`);
  assert.ok(board.length >= 100 && board.length <= 4000);
  assert.ok(board.length - snap.watchlist.length >= 60, 'at least 60 non-watchlist rows');
  for (const r of ledger.ranked) {
    assert.notEqual(r.lane, 'INFRA');
    assert.notEqual(r.lane, 'SIBLING');
    assert.notEqual(r.lane, 'TOKEN');
    assert.equal(r.hasTok, false);
  }
  assert.ok(ledger.laneCounts.SIBLING >= 5, 'automatic tokenized-brand sibling detection active');
});

test('2. Board schema, monotonicity, farm_steps constraints & exact 0.00 cost/time parity', () => {
  let maxCashErr = 0;
  let maxMinErr = 0;
  for (let i = 0; i < board.length; i++) {
    const b = board[i];
    const r = ledger.ranked[i];
    assert.equal(b.rank, i + 1);
    assert.equal(b.slug, r.slug);
    assert.equal(b.implied_value_usd, r.implied);
    assert.ok(Number.isSafeInteger(b.implied_value_usd) && b.implied_value_usd > 0);
    if (i > 0) assert.ok(b.implied_value_usd <= board[i - 1].implied_value_usd, 'monotone implied');
    assert.ok(b.farm_steps.length >= 3 && b.farm_steps.length <= 12);
    for (const s of b.farm_steps) assert.ok(s.trim().length >= 20 && s.trim().length <= 600);
    maxCashErr = Math.max(maxCashErr, Math.abs(r.plan.totalCashUsd - (r.farm.tier.fees + r.farm.tier.carry)));
    maxMinErr = Math.max(maxMinErr, Math.abs(r.plan.totalMin - r.farm.tier.hours * 60));
  }
  assert.ok(maxCashErr < 1e-9, `cash parity err ${maxCashErr}`);
  assert.equal(maxMinErr, 0, `minute parity err ${maxMinErr}`);
  assert.ok(new Set(board.map((b) => b.implied_value_usd)).size > 50, 'values not constant');
});

test('3. LOO hat-matrix identity matches brute-force leave-one-out refits', () => {
  const rng = Engine.rng(42);
  const X = Array.from({ length: 30 }, () => [1, rng() * 3 - 1.5, rng() * 2 - 1, rng() > 0.6 ? 1 : 0]);
  const y = X.map((x) => 12 + 0.6 * x[1] - 0.3 * x[2] + 0.4 * x[3] + (rng() - 0.5) * 0.8);
  const pen = [0, 1, 1, 4];
  const fast = Engine.looResiduals(X, y, 3, pen);
  for (let i = 0; i < X.length; i++) {
    const Xi = X.filter((_, j) => j !== i);
    const yi = y.filter((_, j) => j !== i);
    const { beta } = Engine.fitRidge(Xi, yi, 3, pen);
    const brute = y[i] - Engine.predict(beta, X[i]);
    assert.ok(Math.abs(fast[i] - brute) < 1e-9, `LOO mismatch at ${i}`);
  }
});

test('4. Model validation: M0-M3 ladder, nested CV, Huber check, 2/2 placebos rejected, calibrated OOT 80%, Spearman rho', () => {
  const m = ledger.model;
  assert.equal(m.ladder.length, 4);
  assert.ok(m.m3.looGeom < m.ladder[0].looGeom, 'M3 beats M0 on LOO');
  assert.ok(m.m3.wfGeom < m.ladder[0].wfGeom, 'M3 beats M0 on WF k=1');
  assert.ok(m.m3.nested > 1 && m.m3.nested < 4);
  assert.equal(m.allPlacebosRejected, true, 'all placebos must be rejected');
  assert.equal(m.ootCalibrated, true, `OOT 80% coverage ${m.m3.oot80} inside [0.70, 0.90]`);
  assert.ok(m.huberCheck.wfMed > 1 && m.huberCheck.wfMed < 3);
  assert.ok(m.rhoTvl < 0.98, `Spearman rho=${m.rhoTvl} differentiates from TVL`);
  assert.ok(ledger.families.length >= 5, 'pre-token family consolidation active');
});

test('5. Wording, no-network, no-xmlns, and zero-hardcoded-protocol-names lint', () => {
  const dashDir = join(PROJ, 'dashboard');
  const forbiddenWording = /\b(has no token|will launch|guaranteed)\b/i;
  const forbiddenNet = /(https?:\/\/|\bxmlns\s*=)/i;
  const hardcodedNames = /\b(WBTC|Sentora|Steakhouse|Gauntlet|Veda|USDD|Drakewell|Manifest Trade|SyncSwap|Solv Strategies|Manta CeDeFi|BounceBit)\b/;
  for (const name of readdirSync(dashDir).sort()) {
    if (name.startsWith('.')) continue;
    const text = readFileSync(join(dashDir, name), 'utf8');
    assert.equal(forbiddenWording.test(text), false, `forbidden wording in ${name}`);
    assert.equal(forbiddenNet.test(text), false, `network URL or xmlns in ${name}`);
    assert.equal(hardcodedNames.test(text), false, `hardcoded protocol name in ${name}`);
  }
});

test('6. Capture-hash staleness: dashboard/* matches notes/capture-sha256.txt verbatim', () => {
  const expected = readFileSync(join(PROJ, 'notes', 'capture-sha256.txt'), 'utf8').trim();
  const dashDir = join(PROJ, 'dashboard');
  const actual = readdirSync(dashDir).filter((f) => !f.startsWith('.')).sort().map((f) => {
    const h = createHash('sha256').update(readFileSync(join(dashDir, f))).digest('hex');
    return `${h}  dashboard/${f}`;
  }).join('\n');
  assert.equal(actual, expected, 'dashboard/* changed after screenshots were captured — recapture!');
});

test('7. Determinism & gate budgets: Node 22 x2 + current Node byte-identical, < 60s, hasCut=false, <= 1.2 MiB', () => {
  const tmp = mkdtempSync(join(tmpdir(), 'atlas-det-'));
  try {
    const out1 = join(tmp, 'run1');
    const out2 = join(tmp, 'run2');
    const out3 = join(tmp, 'run3');
    const t0 = performance.now();
    execFileSync(N22, [join(PROJ, 'main.ts'), '--input', SNAP, '--output', out1], { stdio: 'pipe' });
    const ms1 = performance.now() - t0;
    execFileSync(N22, [join(PROJ, 'main.ts'), '--input', SNAP, '--output', out2], { stdio: 'pipe' });
    execFileSync(process.execPath, [join(PROJ, 'main.ts'), '--input', SNAP, '--output', out3], { stdio: 'pipe' });
    assert.ok(ms1 < 60_000, `main.ts took ${ms1}ms (> 60s)`);

    for (const file of ['board.json', 'data.js', 'dossier.json']) {
      const b1 = readFileSync(join(out1, file));
      const b2 = readFileSync(join(out2, file));
      const b3 = readFileSync(join(out3, file));
      assert.equal(Buffer.compare(b1, b2), 0, `Node 22 run 1 vs 2 mismatch on ${file}`);
      assert.equal(Buffer.compare(b1, b3), 0, `Node 22 vs Node ${process.version} mismatch on ${file}`);
    }

    const dBytes = statSync(join(out1, 'dossier.json')).size;
    assert.ok(dBytes <= 1_258_291, `dossier ${dBytes}B exceeds 1.2 MiB`);
    const dossier = JSON.parse(readFileSync(join(out1, 'dossier.json'), 'utf8'));
    assert.equal(/\[Cut at \d+ bytes:|lines not shown\.\]/.test(dossier.text), false, 'dossier source was cut!');
    assert.equal(dossier.images.length, 3);
    for (const img of dossier.images) {
      const len = Buffer.from(img.base64, 'base64').length;
      assert.ok(len <= 358_400, `${img.name} (${len}B) exceeds 350 KB target`);
    }
    const boardJson = JSON.parse(readFileSync(join(out1, 'board.json'), 'utf8'));
    assert.equal(Engine.boardFingerprint(boardJson.rows), fp);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test('v3 screening reconciles raw token fields, all exclusions and the 190 ranks', () => {
  const ranked = new Set(board.map(r => r.slug));
  const removed = new Map(ledger.notRanked.map(r => [r.slug, r]));
  const seen = new Set();
  let tokens = 0, setAside = 0;
  for (const p of snap.protocols) {
    assert.ok(!seen.has(p.slug));
    seen.add(p.slug);
    const token = p.symbol !== null || p.gecko_id !== null || p.mcap_usd > 0;
    const omitted = removed.get(p.slug);
    assert.equal(ranked.has(p.slug), !omitted, p.slug);
    if (token) {
      tokens++;
      assert.equal(omitted?.lane, 'TOKEN', p.slug);
    } else if (omitted) {
      setAside++;
      assert.ok(['INFRA', 'SIBLING'].includes(omitted.lane));
      assert.ok(omitted.whyNotRanked && !omitted.onWatchlist);
    }
  }
  assert.deepEqual([seen.size, tokens, setAside, ranked.size], [758, 416, 152, 190]);
  assert.equal(seen.size - tokens - setAside, board.length);
});

test('v3 TVL positions use only records without token data, before screening', () => {
  const noToken = snap.protocols.filter(p =>
    p.gecko_id === null && p.symbol === null && !(p.mcap_usd > 0));
  const first = noToken.sort((a,b) => b.tvl_usd - a.tvl_usd).slice(0,20);
  const retained = first.flatMap((p,i) => {
    const record = board.find(r => r.slug === p.slug);
    return record ? [[i+1,record.rank]] : [];
  });
  assert.deepEqual(retained, [[14,1],[15,2],[20,3]]);
  assert.equal(first.length-retained.length, ledger.naiveTop20Excluded);
  assert.deepEqual(first.slice(0,6).map(p => p.category),
    ['CEX','CEX','CEX','Bridge','Liquid Staking','Bridge']);
});

test('v3 screens by evidence even if a record is renamed or reordered', () => {
  const original = snap.protocols.find(x => x.category === 'Bridge' &&
    !x.gecko_id && !x.symbol && !x.mcap_usd && !snap.watchlist.includes(x.slug));
  assert.ok(original);
  const sample = { ...original, name:'Example Neutral', slug:'example-neutral' };
  const replaced = { ...snap, protocols:[sample,...snap.protocols.slice().reverse()] };
  const lane = () => Engine.classify(replaced).find(p => p.slug === sample.slug);
  assert.equal(lane().lane, 'INFRA');
  sample.category = 'Lending';
  assert.equal(lane().lane, sample.tvl_usd >= snap.floor_usd ? 'OFFLIST' : 'EARLY');
  sample.gecko_id = 'example-neutral';
  assert.equal(lane().lane, 'TOKEN');
  sample.gecko_id = null;
  sample.mcap_usd = 123;
  assert.equal(lane().lane, 'TOKEN');
});

test('v3.4 regression snapshot covers values, intervals, warnings and complete farm plans', () => {
  const legacy = board.map(({wide_usd, no_sector_usd, ...row})=>row);
  assert.equal(Engine.boardFingerprint(legacy), '4d04ccd0');
  const digest = createHash('sha256').update(JSON.stringify(legacy)).digest('hex');
  assert.equal(fp, '6dfd0e04');
  assert.equal(createHash('sha256').update(JSON.stringify(board)).digest('hex'),
    'd95d75cc8bbd0a23fd257edbbffb242b1985e77fe413596da3d9c8e3ea7560de');
  assert.equal(digest,'995d25a1973832a5af2c604741c2e8c3afd05756161b49fbc3680280121da249');
});
