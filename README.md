# ATLAS v3.4 — Token launch radar

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01)
[![Rank](https://make.fun/badge/token-radar-01/crewaevilo-sketch/atlas-token-radar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard)
[![Reward](https://make.fun/badge/token-radar-01/crewaevilo-sketch/atlas-token-radar/reward.svg)](https://make.fun/bounty/token-radar-01/leaderboard)

Which protocols would a simple TVL screen put at the top? Among records with no token data, ATLAS sets aside 17 of the 20 largest, accounting for $99.18B of $106.27B in reported TVL. ATLAS shows why each one leaves the list, values the remaining candidates and checks whether a hypothetical reward could cover participation costs.

The first screen traces five exclusions and the highest-ranked survivor of that group. Read across from TVL position to category and final value rank. An exchange or bridge can hold billions without being a separate launch candidate. A missing token record is only the starting point.

[Open the board capture](screenshots/1-board.png) · [Inspect a protocol](screenshots/2-detail.png) · [Compare at equal capital](screenshots/3-filtered.png)

## Run offline

Use Node.js 22.18 or later with the frozen DefiLlama snapshot from the [make.fun Token Radar kit](https://make.fun/bounty/token-radar-01). No package installation or network connection is required at runtime.

```sh
export ATLAS_SNAPSHOT=/path/to/token-radar-01-kit/input/snapshot.json
node main.ts --input "$ATLAS_SNAPSHOT" --output ./out
node --test tests/*.test.mjs
```

Open `out/dashboard/index.html` directly. Select a row for the model, priced peers, capital tiers and eight costed actions. Enter a minimum deposit and apply it, adjust a scenario input such as gas per transaction, or compare up to three protocols at a common deposit. The plot, exclusion ledger and methods are available from the header. Export the filtered ranking as CSV or JSON.

For the local capture audit, set `ATLAS_BROWSER` to a Chromium-based browser executable and run `node scripts/capture.mjs` after building. It verifies the built source, drives real controls and writes original PNGs to `notes/raw-shots/`. The shipped screenshots are 192-color palette copies. The comparison uses the first three visible Lean rows ordered by break-even pool. Keep each image within 512 KiB and use the original dimensions. Rebuild the dossier and rerun tests after replacing any image.

## A quick audit

1. Follow the first 20 records with **See all 20**. The cover samples the largest exchange, four other exclusions outside the exchange category and the highest-ranked survivor. The first 13 TVL rows are all screened out. The record in TVL position 14 leads by estimated value. Select its name for a detailed explanation. On mobile, **Show evidence** expands the examples and model metrics.
2. Select **All columns** for peer scores, chains and hourly net. Compare the first value rank with **Lowest break-even**. Each ordering answers a different question.
3. Open the first LEAN row after sorting by break-even pool. This is the detail capture. Removing one priced family at a time gives a much smaller spread than the 80% valuation band. The first checks model sensitivity to the sample. The second reflects observed prediction errors.
4. Change payout to 40% and then zero. Net changes while the implied market value stays fixed. Reset and change TVL to see both respond.
5. Select **Try equal split**. Net, hourly return and pool required now use the cheapest modeled deposit and equal shares among 10,000. Both sort orders update. The value rank and pro rata grade stay fixed. CSV and JSON retain the original plan and add the equal scenario, its capital, pool threshold and participant limit. The detail simulator opens at the chosen mode’s deposit. Compare shows the alternative at both common and minimum cost.
6. In a detail view, apply $2,000.01 as the minimum. The first tier is now excluded. Above $40,000 the scenario switches to HOLD and removes the plan. Clear the field and apply to restore defaults. This local assumption resets when you close the view. The ranking, comparison and exports use a common baseline with no known minimum.
7. Open a record marked **No sector peer**. When pooled log TVL exceeds the fitted mean, the detail shows the estimate with the full TVL effect alongside the damped result. The board uses the damped estimate. Neither scenario changes the recorded status model.

## Reading the evidence

- **Universe** — The 14 November 2026 snapshot contains 758 protocols. ATLAS covers all 40 watchlist entries, 17 additional records at or above $50M and 133 earlier records. It separates 416 token records and sets aside 146 infrastructure, exchange or product records and six possible brand siblings. The exclusion rules are heuristics. An absent record cannot establish that a token does not exist.
- **Exceptions** — Saturn is on the required watchlist despite its wrapper label. Mezo Earn shares a brand stem with a token record. Both stay visible with a review flag and a SKIP grade. No issuer relationship is inferred solely from a name.
- **Value** — A weighted ridge fit on 73 priced peers uses log TVL, signed weekly change, the magnitude of that change, listing maturity, sector and chain overlap in service categories. Ten families share their pooled estimate across 22 records by TVL. Longer listing histories and smaller weekly moves carry more weight. Frequent service categories receive a discount. Capping raw weights at 2.5 times their mean before normalization lowers the largest share from 4.17% to 3.48%. The display shows a conditional value, a residual-based uncertainty band and a rank range from 200 bootstrap refits. When a sector has no priced training peer, ATLAS halves the contribution from above-average log TVL. This is a modeling assumption. The network feature discounts exposure across many chains.
- **Validation** — Across 32 age-ordered cases, median error falls from 1.537× in v3.3 to 1.524× in v3.4. P90 falls from 6.198× to 6.166× and maximum error from 14.763× to 12.145×. TVL alone gives a median of 1.659×. A refit using all 92 priced peers reduces the worst of 45 misses from 526.521× to 473.555×. The broad median barely changes. When training on core peers and testing broadly, median error increases from 2.547× to 2.575×. Model selection used the same snapshot. Results concern observed market caps. Launch prices remain unknown.
- **Peer status** — The ten-fold classifier uses 439 peers grouped by brand. On the fixed folds, Brier loss is 0.1512 against a training-prevalence baseline of 0.248, with AUC 0.8606 and 344/439 correct at a 0.5 threshold. Related records contribute raw TVL without their token labels. Brand matching is heuristic. This estimates how often similar protocols record a token on the snapshot date. The score does not determine valuation, reward share or launch probability.
- **Farm plans** — 21 playbooks cover 32 categories. Each includes transaction costs, gas, 12 weeks of carry, time and numerical exit limits. At the selected deposits, 96 plans cover costs at full pro rata payout. At these deposits all lose at 40% payout or the lower value bound. With 10,000 equal shares at minimum modeled cost, 30 cover costs, including one flagged row. An assumed minimum just above $2,000 reduces the unflagged count from 29 to five. For StableHodl at $10,000, modeled net is +$394 pro rata and −$343 if split equally. At $2,000 the latter becomes −$92 if eligible. No program terms, principal recovery or distributions are verified.

## Reproducibility

Version 3.4 keeps all 190 candidates and all peer status scores from v3.3. Repricing changes 151 ranks and eight grades. Seven of the previous top ten remain. The model panel compares v3 and v3.4 on the same records. The same [engine](dashboard/engine.js) runs from [main.ts](main.ts) and [the browser](dashboard/app.js). The browser rechecks the serialized board fingerprint, including plan text, risk flags and intervals. The [canonical builder](vendor/makefun-board.ts) is unchanged. See [audit notes](notes/audit.md) for split definitions, model limitations and package checks.
