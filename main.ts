// ATLAS Token Radar entrypoint (Node 22, standard library only, zero network).
// Runs the exact same dashboard/engine.js that runs in the browser, checks board integrity and package budgets,
// writes board.json, data.js, dashboard/, screenshots/, and canonical dossier.json.
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import './dashboard/engine.js';
import { buildDossier } from './vendor/makefun-board.ts';

const Engine = (globalThis as any).AtlasEngine;
const here = fileURLToPath(new URL('.', import.meta.url));
const TEXT_MAX_BYTES = 65_536;
const IMAGE_NAME = /^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/;

function arg(name: string, fallback: string): string {
  const at = process.argv.indexOf(`--${name}`);
  if (at >= 0 && at + 1 < process.argv.length) return process.argv[at + 1]!;
  const eq = process.argv.find((a) => a.startsWith(`--${name}=`));
  return eq === undefined ? fallback : eq.slice(name.length + 3);
}

function fail(msg: string): never {
  process.stderr.write(`atlas: ${msg}\n`);
  process.exit(1);
}

const inputArg = arg('input', '/input');
const inputFile = inputArg.endsWith('.json') ? inputArg : join(inputArg, 'snapshot.json');
if (!existsSync(inputFile)) fail(`snapshot not found at ${inputFile}`);
const out = arg('output', process.env.MAKEFUN_OUTPUT_DIR ?? '/output');

const snapshot = JSON.parse(readFileSync(inputFile, 'utf8'));
const ledger = Engine.buildLedger(snapshot);
const board = Engine.toBoard(ledger);
const fp = Engine.boardFingerprint(board);

// Validate the board before writing. The sealed gate runs at make.fun.
if (board.length < 100 || board.length > 4000) fail(`board has ${board.length} rows (gate: 100..4000)`);
const slugs = new Set(board.map((r: any) => r.slug));
const allowed = new Set(snapshot.protocols.map((p: any) => p.slug));
if (slugs.size !== board.length || [...slugs].some(s => !allowed.has(s))) fail('invalid or duplicate slug');
if (board[0].implied_value_usd === board.at(-1).implied_value_usd) fail('constant valuation');
const missWatch = (snapshot.watchlist as string[]).filter((s) => !slugs.has(s));
if (missWatch.length) fail(`missing ${missWatch.length} watchlist slugs: ${missWatch.slice(0, 5).join(', ')}`);
for (let i = 0; i < board.length; i++) {
  const r = board[i];
  const p = ledger.ranked[i];
  const t = p.farm.tier;
  if (p.hasTok || (p.infra && !(p.onWatchlist && p.warning && p.farm.label === 'SKIP'))) fail(`bad separation for ${r.slug}`);
  if (Engine.whatIf(ledger, p) !== r.implied_value_usd) fail(`simulation mismatch for ${r.slug}`);
  if (Math.abs(p.plan.totalCashUsd + t.timeCost - t.cost) > 1e-8 ||
      p.plan.totalMin !== t.hours * 60 || p.plan.totalTx !== t.tx) fail(`plan mismatch for ${r.slug}`);
  if (r.rank !== i + 1) fail(`rank mismatch at ${i}`);
  if (i > 0 && r.implied_value_usd > board[i - 1].implied_value_usd) fail(`non-monotone implied at rank ${r.rank}`);
  if (!Number.isSafeInteger(r.implied_value_usd) || r.implied_value_usd <= 0 || r.implied_value_usd > 1e14) fail(`invalid implied for ${r.slug}`);
  if (r.farm_steps.length < 3 || r.farm_steps.length > 12) fail(`invalid farm_steps count for ${r.slug}`);
  for (const st of r.farm_steps) if (st.trim().length < 20 || st.trim().length > 600) fail(`invalid farm_step length (${st.length}) for ${r.slug}`);
}

mkdirSync(out, { recursive: true });
writeFileSync(join(out, 'board.json'), `${JSON.stringify({ rows: board })}\n`);
writeFileSync(join(out, 'data.js'), `window.SNAPSHOT=${JSON.stringify(snapshot)};\nwindow.BOARD_FINGERPRINT=${JSON.stringify(fp)};\n`);

function copyPlain(from: string, to: string): string[] {
  if (!existsSync(from)) return [];
  mkdirSync(to, { recursive: true });
  const copied: string[] = [];
  for (const name of readdirSync(from).sort()) {
    if (name.startsWith('.')) continue;
    const p = join(from, name);
    if (!statSync(p).isFile()) continue;
    copyFileSync(p, join(to, name));
    copied.push(name);
  }
  return copied;
}

const dashFiles = copyPlain(join(here, 'dashboard'), join(out, 'dashboard'));
const dashSize = dashFiles.reduce((n, file) => n + statSync(join(out, 'dashboard', file)).size, 0);
if (dashSize >= 60_000) fail(`source budget exceeded: ${dashSize} bytes`);
if (statSync(join(out, 'board.json')).size > 8 * 1024 * 1024) fail('board over 8 MiB');
const shotFiles = copyPlain(join(here, 'screenshots'), join(out, 'screenshots'));
if (shotFiles.length < 3 || shotFiles.length > 4) {
  if (process.argv.includes('--allow-no-shots')) {
    process.stdout.write(`atlas: built board.json (${board.length} rows, fp=${fp}) & data.js (screenshots pending: ${shotFiles.length})\n`);
    process.exit(0);
  }
  fail(`screenshots/ holds ${shotFiles.length} images (gate requires 3 or 4)`);
}
for (const name of shotFiles) if (!IMAGE_NAME.test(name)) fail(`invalid screenshot name: ${name}`);
const dossier = buildDossier(out, { text_max_bytes: TEXT_MAX_BYTES, screenshots: { max: 4, max_bytes: 524_288 }, dashboard: { max_files: 400, max_bytes: 4_194_304 } });
const text = JSON.parse(new TextDecoder().decode(dossier)).text;
for (const name of dashFiles) {
  if (!text.includes(readFileSync(join(out, 'dashboard', name), 'utf8').trimEnd())) fail(`dossier cut ${name}`);
}
if (dossier.length > 600_000) fail(`dossier.json ${dossier.length}B exceeds the 600,000-byte project budget`);
writeFileSync(join(out, 'dossier.json'), dossier);
process.stdout.write(
  `atlas: ${ledger.totalProtocols} protocols -> ${board.length} ranked (${ledger.laneCounts.WATCH} watch, ${ledger.laneCounts.OFFLIST} off-list, ${ledger.laneCounts.EARLY} early) + ${ledger.laneCounts.TOKEN} token + ${ledger.laneCounts.INFRA} infra + ${ledger.laneCounts.SIBLING} sibling\n` +
  `atlas: Ridge LOO x${ledger.model.m3.looGeom.toFixed(2)} | nested x${ledger.model.m3.nested.toFixed(2)} | WF k=1 x${ledger.model.m3.wfGeom.toFixed(2)} | age-split 80% ${(ledger.model.m3.oot80 * 100).toFixed(1)}% | rho=${ledger.model.rhoTvl.toFixed(2)}\n` +
  `atlas: grades ROBUST=${ledger.gradeCounts.ROBUST} LEAN=${ledger.gradeCounts.LEAN} SPEC=${ledger.gradeCounts.SPEC} SKIP=${ledger.gradeCounts.SKIP} | fp=${fp} | dash=${dashFiles.length} | shots=${shotFiles.length} | dossier=${dossier.length}B\n`
);
