# ATLAS v4.1 — Token launch radar

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01)
[![Rank](https://make.fun/badge/token-radar-01/crewaevilo-sketch/atlas-token-radar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard)
[![Reward](https://make.fun/badge/token-radar-01/crewaevilo-sketch/atlas-token-radar/reward.svg)](https://make.fun/bounty/token-radar-01/leaderboard)

The five largest records left after exchange and custody screening are four bridges and a staked asset. Together they report $30.82B in TVL. A missing token field alone would leave all five in the running for an independent launch.

ATLAS follows all 758 records. At $50M and above, 132 have no recorded token. Apply 28 exchange and custody flags and the next screen has 104 rows. Inspect each decision, including the 47 set aside ($44.44B) and the 57 retained. The 57 include the entire official watchlist of 40 and 17 additional candidates. Another 133 below the floor bring the ranking to 190. The 104 are an intermediate screen specific to this app.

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

1. Open **Inspect all 104**. The first six TVL positions match the opening screen. Select a retained name to see how its value was estimated. **Raw top 20** includes exchanges and custody flags. It sets aside 17 of 20 records. On mobile, use **Show evidence**.
2. Select **Chain & net/h** to expand the ranking. The status score estimates whether comparable records have token data. It does not forecast a launch. A blank score means outside the fitted population. The thin bar over each value is relative to the highest estimate.
3. Open the first LEAN row after sorting by break-even pool. This is the detail capture. Removing one priced family at a time gives a much smaller spread than the 80% valuation band. The first checks model sensitivity to the sample. The second reflects observed prediction errors.
4. Change payout to 40% and then zero. Net changes while the implied market value stays fixed. Reset and change TVL to see both respond.
5. Select **Try equal split**. Net, hourly return and pool required now use the cheapest modeled deposit and equal shares among 10,000. Both sort orders update. The value rank and pro rata grade stay fixed. CSV and JSON retain the original plan and add the equal scenario, its capital, pool threshold and participant limit. The detail simulator opens at the chosen mode’s deposit. Compare shows the alternative at both common and minimum cost.
6. In a detail view, apply $2,000.01 as the minimum. The first tier is now excluded. Above $40,000 the scenario switches to HOLD and removes the plan. Clear the field and apply to restore defaults. This local assumption resets when you close the view. The ranking, comparison and exports use a common baseline with no known minimum.
7. Open a record marked **No sector peer**. When pooled log TVL exceeds the fitted mean, the detail shows the estimate with the full TVL effect alongside the damped result. The board uses the damped estimate. Neither scenario changes the recorded status model.
8. Select the protocol in the 40% payout summary. The first table compares protocols at the same deposit. The second compares all three deposits with the model's chosen plan. Among 570 pro rata scenarios one covers costs at 40%. Its net switches from +$13 at $10,000 to −$371 at the selected $40,000. There is no priced peer in this sector. All 570 miss break-even at the lower valuation bound.
9. Search **Exclusions** by symbol, Gecko ID, protocol or reason. For example, searching for TOKE shows a token record whose cap is unavailable. The 16 records with zero or negative market caps stay out of pricing and the pre-token board.
10. In the detail view compare the selected plan with the two refits. One admits all 92 priced peers. The other removes sector and network effects. The final two columns in the comparison use the selected plan capital at full payout. Among 96 positive simulated plans, 32 keep a positive net under both alternative valuations.

## Reading the evidence

- **Universe** — The 14 November 2026 snapshot contains 758 protocols. ATLAS covers all 40 watchlist entries, 17 additional records at or above $50M and 133 earlier records. It separates 416 token records and sets aside 146 infrastructure, exchange or product records and six possible brand siblings. The exclusion rules are heuristics. An absent record cannot establish that a token does not exist.
- **Exceptions** — Saturn is on the required watchlist despite its wrapper label. Mezo Earn shares a brand stem with a token record. Both stay visible with a review flag and a SKIP grade. No issuer relationship is inferred solely from a name.
- **Value** — A weighted ridge fit on 73 priced peers uses log TVL, signed weekly change, the magnitude of that change, listing maturity, sector and chain overlap in service categories. Ten families share their pooled estimate across 22 records by TVL. Longer listing histories and smaller weekly moves carry more weight. Frequent service categories receive a discount. Capping raw weights at 2.5 times their mean before normalization lowers the largest share from 4.17% to 3.48%. The display shows a conditional value, a residual-based uncertainty band and a rank range from 200 bootstrap refits. When a sector has no priced training peer, ATLAS halves the contribution from above-average log TVL. This is a modeling assumption. The network feature discounts exposure across many chains.
- **Validation** — Across 32 age-ordered cases, median error falls from 1.537× in v3.3 to 1.524× in v3.4. P90 falls from 6.198× to 6.166× and maximum error from 14.763× to 12.145×. TVL alone gives a median of 1.659×. A refit using all 92 priced peers reduces the worst of 45 misses from 526.521× to 473.555×. The broad median barely changes. When training on core peers and testing broadly, median error increases from 2.547× to 2.575×. Model selection used the same snapshot. Results concern observed market caps. Launch prices remain unknown.
- **Calibration** — An 80% error band derived on the 73 core peers covers 26 of 32 age-ordered core cases. On all 45 dated tests it covers 31. With the same core predictions, allowing every priced peer into the historical error sample raises that count to 34. The wider band appears in the detail view. Every target is excluded from its fit and calibration, together with its family. This is a diagnostic within one snapshot.
- **Peer status** — The ten-fold classifier uses 439 peers grouped by brand. On the fixed folds, Brier loss is 0.1512 against a training-prevalence baseline of 0.248, with AUC 0.8606 and 344/439 correct at a 0.5 threshold. Related records contribute raw TVL without their token labels. Brand matching is heuristic. This estimates how often similar protocols record a token on the snapshot date. The score does not determine valuation, reward share or launch probability.
- **Farm plans** — 21 playbooks cover 32 categories. Each includes transaction costs, gas, 12 weeks of carry, time and numerical exit limits. At the selected deposits, 96 plans cover costs at full pro rata payout. At these deposits all lose at 40% payout or the lower value bound. With 10,000 equal shares at minimum modeled cost, 30 cover costs, including one flagged row. An assumed minimum just above $2,000 reduces the unflagged count from 29 to five. For StableHodl at $10,000, modeled net is +$394 pro rata and −$343 if split equally. At $2,000 the latter becomes −$92 if eligible. No program terms, principal recovery or distributions are verified.

## Reproducibility

Version 4.1 adds `wide_usd` and `no_sector_usd` to every row. Removing these fields recovers the v3.4 and v4 rows exactly. The browser checks that the model factors multiply back to the ranked value before display rounding. The same [engine](dashboard/engine.js) runs from [main.ts](main.ts) and [the browser](dashboard/app.js). The browser rechecks the serialized board fingerprint, including plan text, risk flags and intervals. The [canonical builder](vendor/makefun-board.ts) is unchanged. See [audit notes](notes/audit.md) for split definitions, model limitations and package checks.
