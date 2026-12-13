# ATLAS — Token Launch Radar (Perfect Edition)

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01)
[![Rank](https://make.fun/badge/token-radar-01/crewaevilo-sketch/atlas-token-radar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard)
[![Reward](https://make.fun/badge/token-radar-01/crewaevilo-sketch/atlas-token-radar/reward.svg)](https://make.fun/bounty/token-radar-01/leaderboard)

**Visual-first + break-even-first** pre-token protocol radar built on the sealed DefiLlama snapshot (`2026-11-14`, 758 protocols, 40 watchlist slugs) with zero external runtime dependencies, zero network calls, zero hardcoded protocol names, and deterministic Node 22 execution.

## Architecture

| File | Role | Size |
|---|---|---|
| [`main.ts`](main.ts) | Node 22 stdlib entrypoint: executes `dashboard/engine.js`, enforces all 7 gate constraints, writes `board.json`, `data.js`, `dashboard/`, `screenshots/`, and canonical `dossier.json` via `vendor/makefun-board.ts` | — |
| [`dashboard/app.js`](dashboard/app.js) | Reviewer Map header (first in path order), zero-collision SVG Bubble Atlas, Universe Ledger + guardrails + 10/10 self-checks, sortable/filterable board, Side-by-Side Compare tray, native `<dialog>` Detail (Waterfall, 90% CIs, Model Card, 3-Tier Ladder, 8-Step Timeline, 4-Slider Live What-If), hash state, CSV/JSON export | 27,379 B |
| [`dashboard/engine.js`](dashboard/engine.js) | Shared UMD-lite deterministic engine (Node 22 + browser): 6-lane classifier, pre-specified Ridge M3 + Hat-matrix LOO + Nested 10-fold CV + expanding WF `k=1` + Huber IRLS cross-check + 2 placebos + Out-of-Time 80% calibration + Permutation Importance + Bootstrap 90% CIs & rank intervals + pre-token family consolidation + 3-tier × 3-preset break-even farming | 21,554 B |
| [`dashboard/styles.css`](dashboard/styles.css) | "Ledger Paper" flat-color design system (`#f6f3ec` / `#fffdf8` / `#1b1f23` / `#0f766e`), 8px grid, WCAG AA contrast (`≥ 4.5:1`), zero frameworks | 9,577 B |
| [`dashboard/index.html`](dashboard/index.html) | Semantic HTML shell, `<svg id="atlas">` without `xmlns`, native `<dialog closedby="any">` modals | 1,414 B |
| [`vendor/makefun-board.ts`](vendor/makefun-board.ts) | Verbatim canonical dossier builder (`makefun/dossier/v1`) | — |

## Key Design Decisions & Verified Results (Snapshot `2026-11-14`)

- **Universe Accounting (`758` → `190` ranked, `0` hardcoded names):**
  - `190` ranked (`40/40` watchlist · `17` off-list ≥ `$50M` · `133` early < `$50M`)
  - `416` live-token protocols excluded (`TOKEN`)
  - `152` **NEVER RANKED**: `146` infrastructure/CEX/bridge/wrapped/staked/versioned products (`INFRA`) + `6` tokenized-brand siblings automatically detected via tokenized brand stems (`SIBLING`: Solv Strategies, Manta CeDeFi, GMX Solana, Kava Mint, MetalX Swap, Flying Tulip ftUSD)
  - `10` pre-token multi-member families (`22` protocols) consolidated at family TVL and allocated by TVL share
- **Pre-Specified Valuation Model (`M3 Ridge λ=10`, `n=73` clean native comps, `32` dated WF steps):**
  - `M0` (median cat ratio): LOO `×4.14` · WF `k=1 ×3.68` · OOT 80% `81.3%`
  - `M1` (`+ ln TVL`): LOO `×2.87` · Nested 10f `×2.85` · WF `k=1 ×2.36` · OOT 80% `81.3%`
  - `M2` (`+ 4x penalized categories`): LOO `×2.87` · Nested `×2.91` · WF `k=1 ×2.39` · OOT 80% `84.4%`
  - **`M3` (`+ 7d growth + ln(1+age)`, ATLAS):** **LOO `×2.88` · Nested CV `×2.89` · WF `k=1` median `×2.02`, geometric mean `×2.41` · Out-of-Time 80% calibration `84.4%`** (non-circular, calibrated inside `[70%, 90%]`)
  - **Huber IRLS cross-check:** LOO `×2.87` · WF `k=1 ×2.42` (median `×1.95`, TVL slope `0.391` vs Ridge `0.381`)
  - **Placebo discipline:** `2/2` placebos strictly rejected (slug hash `×2.90`, slug length `×2.91`)
  - **TVL dominance check:** Spearman `ρ = 0.90` vs TVL (`2/10` Top-10 rows differ from TVL order)
- **Break-Even-First Farming (`3` tiers × `3` disclosed presets, `0.00` step parity):**
  - Explicit assumptions disclosed (not from snapshot): Conservative (`6%` pool, `35%` haircut, `$30/h`, `0.8×` belief), Base (`10%`, `30%`, `$25/h`, `1.0×`), Optimistic (`15%`, `20%`, `$20/h`, `1.2×`), `5%/yr` T-bill carry, cheapest-chain gas pricing, `4` round trips, `270 min` (`4.5h`).
  - Honest preset pass counts: **Conservative `0` · Base `22` · Optimistic `44`** → **`0 ROBUST · 22 LEAN · 22 SPEC · 146 SKIP`**. Thresholds are kept honest (never lowered); cover highlights the 3 LEAN candidates with the lowest break-even pool shares (`Manifest Trade`, `BounceBit Prime`, `Byreal`).
  - Exact step parity across all 190 rows: cash error `< 1e-9`, minute error `0`.

## Screenshots & Dossier Budget

| Artifact | Dimensions | Quantized Size | PSNR vs Raw |
|---|---|---|---|
| [`screenshots/1-board.png`](screenshots/1-board.png) | `1440 × 1303` | `148,430 B` | `38.7 dB` |
| [`screenshots/2-detail.png`](screenshots/2-detail.png) | `1440 × 840` | `97,538 B` | `39.2 dB` |
| [`screenshots/3-filtered.png`](screenshots/3-filtered.png) | `1440 × 1341` | `127,161 B` | `39.8 dB` |

- **Dashboard source:** `59,924 B` (`60,271 B` / `65,536 B` in dossier text, **`hasCut = false`**, all 4 files shown whole)
- **Canonical `dossier.json`:** `559,129 B` (`546.0 KiB` / `1.5 MiB` cap)
- **Board checksum:** `6f891d92` (verified live in browser against `window.BOARD_FINGERPRINT`)

## Run & Verify

```bash
# Build board.json, data.js, dashboard/, screenshots/, and canonical dossier.json (Node 22 stdlib only)
node main.ts --input /path/to/snapshot.json --output ./out

# Run all math + end-to-end verification tests (determinism, LOO identity, parity, lint, capture-hash, dossier budget)
ATLAS_SNAPSHOT=/path/to/snapshot.json node --test tests/atlas-math.test.mjs tests/atlas.test.mjs
```

> *Implied value is this entry's own claim; it does not predict whether or when a token launches. "Records no token" means DefiLlama records none, never proof none exists.*
