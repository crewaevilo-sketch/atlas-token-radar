# ATLAS v2.3 — Token launch radar

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01)
[![Rank](https://make.fun/badge/token-radar-01/crewaevilo-sketch/atlas-token-radar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard)
[![Reward](https://make.fun/badge/token-radar-01/crewaevilo-sketch/atlas-token-radar/reward.svg)](https://make.fun/bounty/token-radar-01/leaderboard)

ATLAS ranks protocols by conditional market value and tests whether a hypothetical reward would cover the cost of participation. The highest-valued protocol and the lowest break-even plan are different questions. The board keeps them separate.

[Open the board capture](screenshots/1-board.png) · [Inspect a protocol](screenshots/2-detail.png) · [Compare at equal capital](screenshots/3-filtered.png)

## Run offline

Use Node.js 22.18 or later with the frozen DefiLlama snapshot from the [make.fun Token Radar kit](https://make.fun/bounty/token-radar-01). No package installation or network connection is required at runtime.

```sh
export ATLAS_SNAPSHOT=/path/to/token-radar-01-kit/input/snapshot.json
node main.ts --input "$ATLAS_SNAPSHOT" --output ./out
node --test tests/*.test.mjs
```

Open `out/dashboard/index.html` directly. Select a row for the model, priced peers, capital tiers and eight costed actions. Change the six scenario inputs or compare up to three protocols at a common deposit. The plot, exclusion ledger and methods are available from the header. Export the filtered ranking as CSV or JSON.

For the local capture audit, set `ATLAS_BROWSER` to a Chromium-based browser executable and run `node scripts/capture.mjs` after building. It verifies the built source, drives real controls and writes original PNGs to `notes/raw-shots/`. The shipped screenshots are palette-optimized copies. Keep each image within 512 KiB and use the original dimensions. Rebuild the dossier and rerun tests after replacing any image.

## A quick audit

1. Select **See why** on the cover. Start with the 20 highest TVLs among protocols with no recorded token. Inspect the reason for each of the 17 exclusions and open one of the three retained records. On a phone, choose **Show evidence** first.
2. Select **All columns** for peer scores, chains and hourly net. Compare the first value rank with **Lowest break-even**. Each ordering answers a different question.
3. Search for Monarq. Removing one priced family at a time gives a much smaller spread than the 80% valuation band. The first checks model sensitivity to the sample. The second reflects observed prediction errors.
4. Change payout to 40% and then zero. Net changes while the implied market value stays fixed. Reset and change TVL to see both respond.

## Reading the evidence

- **Universe** — The 14 November 2026 snapshot contains 758 protocols. ATLAS covers all 40 watchlist entries, 17 additional records at or above $50M and 133 earlier records. It separates 416 token records and sets aside 146 infrastructure, exchange or product records and six possible brand siblings. The exclusion rules are heuristics. An absent record cannot establish that a token does not exist.
- **Exceptions** — Saturn is on the required watchlist despite its wrapper label. Mezo Earn shares a brand stem with a token record. Both stay visible with a review flag and a SKIP grade. No issuer relationship is inferred solely from a name.
- **Value** — A weighted ridge fit on 73 priced peers uses log TVL, signed weekly change, the magnitude of that change, listing maturity and sector. Ten families share their pooled estimate across 22 records by TVL. Older listings with smaller weekly moves receive more weight. The display shows a conditional value, a residual-based uncertainty band and a rank range from 200 bootstrap refits.
- **Validation** — On 32 held-out records ordered by listing age, median miss is ×1.575 and geometric miss ×2.284. TVL alone gives ×1.659 and ×2.345. Error falls on 18 of 32 records compared with v2.2. P90 falls from ×7.671 to ×7.229 and the maximum from ×21.072 to ×20.049. The method panel shows the worst misses and the untrimmed sample. This snapshot informed model selection and cannot establish future launch accuracy.
- **Peer status** — The ten-fold classifier uses 439 peers grouped by brand. On the fixed folds, Brier loss is 0.1512 against a training-prevalence baseline of 0.248, with AUC 0.8606 and 344/439 correct at a 0.5 threshold. Related records contribute raw TVL without their token labels. Brand matching is heuristic. This estimates how often similar protocols record a token on the snapshot date. The score does not determine valuation, reward share or launch probability.
- **Farm plans** — The 32 ranked categories map to 21 playbooks. The entry hurdle requires net proceeds equal to at least half the modeled cost. Pro rata is the 1× case. The 2× and 3× cases are sensitivity checks. Each tier includes entry and exit friction, modeled gas, 12 weeks of opportunity cost and the value of time. All 190 selected plans lose money at 40% of the assumed base payout. At the low end of the valuation band even a full pro rata payout leaves all 190 below break-even. Verify eligibility, access and costs independently. No incentive program is confirmed by the snapshot.

## Reproducibility

The same [engine](dashboard/engine.js) runs from [main.ts](main.ts) and [the browser](dashboard/app.js). The browser rechecks the serialized board fingerprint, including plan text, risk flags and intervals. The [canonical builder](vendor/makefun-board.ts) is unchanged. See [audit notes](notes/audit.md) for split definitions, model limitations and package checks.
