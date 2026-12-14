# ATLAS v4.1 · Reproduction notes

The input is the sealed 2026-11-14 snapshot with SHA-256 `42a71213519479f3a180cc5010cbbf6bd18a2447fa0ad29e4c5122b6c9184393`. No outside protocol data enters the program.

## Screening before valuation

Starting with 758 records, 416 have token evidence. Of the remaining 342, the classifier sets aside 146 products or exchanges and six possible siblings. Its 190 candidates include all 40 required records. The watchlist exceptions are marked for review and kept out of the farming selections.

The first six rows on the cover come from `screenPool`. Of 342 records with no token evidence, 132 meet the TVL floor. The screen removes 27 CEX records and one additional custody flag from the name rule. Of the remaining 104, 23 are bridges, 18 liquid staking, two restaked BTC, two versioned releases, one a stablecoin wrapper and one a possible sibling. Those 47 exclusions carry $44,439,293,566 in reported TVL. This sum can double count capital across protocols. The 57 retained records include two required watchlist exceptions that carry explicit warnings. The raw top 20 view includes exchanges and excludes 17 records. Its TVL positions 14, 15 and 20 map to value ranks 1, 2 and 3.

Each row preserves all v3.4 fields. Two additional values measure sensitivity to the peer sample and to sector assumptions. The model comparisons below document the retained v3.4 fit. Board SHA-256 is `4b017844d1fef966a6bfdf707d8243cffee590321b52ba655639aaa73aef29e5`.

## Valuation

Use 73 non-infrastructure records with observed market cap ≥ $1M and a cap-to-TVL ratio from 0.02 through 20. These restrictions depend on the target. Interpret errors as conditional on that inclusion rule. Also report the untrimmed 92 priced peers. Of the 73, 57 have a date. After a 25-row warm-up, the next 32 are evaluated one at a time using strictly older listings and withholding any shared brand. Ties in dates are not used as prior information.

The regression fits log market cap. Ridge uses λ 8 on standardized log TVL and a centered measure of weekly movement. The latter is `1 / (1 + 20 × |g|)` with weekly change `g` as a fraction clipped to [−0.5, 1]. A five percentage point move halves this feature before centering. The sign enters as a separate continuous variable. Maturity is `years / (1 + years)`. The same λ 8 applies to signed growth and maturity. Eligible sector indicators retain λ 96. The intercept is free. Missing age takes the training median. Missing weekly terms contribute zero.

The sector count n comes from the training rows, using the lead category for pooled families. Scarcity r is 1 / (1 + 3√n) with ridge penalty 3. The largest observed training value is 0.25. Assigning 1 to unseen categories is extrapolation. Of 190 candidates, 47 have no same-sector peer, including seven LEAN rows. For 27 of the 47, standardized log TVL z is positive. Here we use z/2 to limit the effect of unusually high TVL without a sector reference. The other 20 receive the usual z. The sensitivity value shown in the detail multiplies the unrounded adjusted price by its size factor one more time, keeping all other inputs fixed. This restores the full log-size contribution. The rule is continuous at z = 0. It is a modeling assumption outside the support of the fitted data.

For service categories (lending, staking, derivatives, bridge, privacy or collateral), overlap uses the mean fraction of training records listing each chain. Multiply by (1 + r/2) / √chain_count to discount exposure spread across many networks. Its ridge penalty is 4. Unseen networks contribute zero. Non-service categories and empty chain lists receive zero overlap. A pooled family uses its union of networks. Category indicators require eight training rows. No protocol name enters the regression.

For weights alone, set n to zero outside services. Raw training weights are `(1 + years)^2 × (1 + calm)^1.5 / sqrt(1 + n/4)`, capped at 2.5 times their own training mean and then normalized to mean one. Effective sample size (squared sum divided by sum of squares) is 54.13 out of 73. The largest weight contributes 3.48% after capping. For missing growth the weight uses training-mean calm. Omitting age, calm or sector also removes that factor from weighting. The comparison model v3 uses λ 10, the prior service indicator, and weights proportional to `sqrt(1 + years) × (1 + calm)`.

All scaling, imputation, category counts and network frequencies use only training rows. In a separate diagnostic, ten outer family folds each choose weighted or uniform ridge and λ from 1, 3, 10, 30 via inner leave-family-out geometric error. The combined miss is 2.747×. This evaluates a selection procedure. The displayed model uses weighted λ 8. The check does not select the exponents, scarcity rule or category group. The displayed band uses the 80th percentile of absolute leave-family-out log errors from the training sample. Coverage increases from 25/32 to 26/32 for core and from 32/45 to 33/45 for the broad refit. Endpoints are symmetric on log scale and are approximate.

| Age-ordered test | Cases | Median | Geometric | P90 | Maximum |
|---|---:|---:|---:|---:|---:|
| TVL alone | 32 | 1.659 | 2.345 | 7.456 | — |
| Core v3 | 32 | 1.575 | 2.284 | 7.229 | 20.049 |
| Core v3.1 | 32 | 1.542 | 2.218 | 6.471 | 16.584 |
| Core v3.2 | 32 | 1.519 | 2.204 | 6.464 | 15.656 |
| Core v3.3 | 32 | 1.537 | 2.203 | 6.198 | 14.763 |
| Core v3.4 | 32 | 1.524 | 2.148 | 6.166 | 12.145 |
| All priced, v3 | 45 | 1.929 | 4.098 | 27.440 | 656.460 |
| All priced, v3.1 | 45 | 1.896 | 3.971 | 23.101 | 638.878 |
| All priced, v3.2 | 45 | 1.883 | 3.972 | 22.814 | 617.317 |
| All priced, v3.3 | 45 | 1.892 | 3.927 | 22.765 | 526.521 |
| All priced, v3.4 | 45 | 1.891 | 3.830 | 22.707 | 473.555 |
| Core fit, all priced test, v3 | 45 | 2.763 | 3.862 | 35.674 | 448.223 |
| Core fit, all priced test, v3.1 | 45 | 2.543 | 3.840 | 34.503 | 472.992 |
| Core fit, all priced test, v3.2 | 45 | 2.558 | 3.812 | 34.210 | 465.906 |
| Core fit, all priced test, v3.3 | 45 | 2.547 | 3.825 | 34.135 | 438.584 |
| Core fit, all priced test, v3.4 | 45 | 2.575 | 3.597 | 34.124 | 419.564 |

Each number is a multiplicative error. Exponentiate the median, mean, empirical P90 or maximum absolute log error. P90 uses zero-based index floor(0.9 × n). Compared with v3.3, 19/32 core errors improve, including four of six cases with no sector peer. Seventeen estimates land within 2×. The worst four average 8.748× geometrically, down from 9.057×. Anvil improves from 14.763× to 11.369×. Resupply worsens from 11.064× to 12.145× and becomes the largest core miss. Of 45 broad refits, 26 improve, including eight of nine with no sector peer. Rain remains the largest miss. The worst five average 77.525× versus 80.794×. In transfer, 28/45 improve while median error rises.

Core leave-family-out geometric miss falls from 2.771× to 2.749×. Removing signed growth alone raises age-ordered geometric miss from 2.14791× to 2.14806×. Removing both weekly terms yields 2.21476× and removing age yields 2.21262×. Only the log TVL slope excludes zero among the four 90% continuous coefficient bootstrap intervals. Both placebos raise geometric error. Slug length improves median error. The average P10–P90 rank span widens from 24.95 to 30.91.

Twelve additional partitions hash seed|group with SHA-256 and use the first eight hexadecimal digits modulo ten, seeds 0 through 11. Relative to v3.3, median error improves in 9/12 partitions, geometric error and worst decile in 12/12, P90 in 3/12 and maximum in 5/12. Mean P90 increases from 6.521× to 6.589×. These are overlapping splits. Thousands of exploratory variants, including transformations, regularization, size attenuation and weight rules, were evaluated on the same snapshot. The final choices reflect performance on these data. No independent future sample is available.

### Influence of each peer family

Refitting on the remaining families after each omission produces 73 estimates for each of 190 rows. The UI and `drop_range_usd` in the board show their minimum and maximum after any family allocation. This diagnostic answers whether a single peer drives the estimated price. It is separate from both calibrated residual bounds and the 200 rank bootstrap refits. No influence statistic feeds back into the price.

## Sensitivity to selection

`transfer` starts with all 92 priced non-infrastructure records. After dropping undated records and reserving the first 25 by age, the same 45 targets are used for both bands. The point estimate uses strictly older core records outside the target family. To calibrate the interval, take each older case, remove its family as well, train on the remaining eligible core rows, and record the absolute log error. The original band evaluates core cases. The stress band includes every available priced case in this step. Each uses the empirical 80th percentile, indexed from zero at floor(0.8 × n).

| Calibration errors | Covered | Mean log width | Mean interval score | Largest overshoot |
|---|---:|---:|---:|---:|
| Core only | 31/45 | 3.218 | 7.481 | 83.82× |
| All priced | 34/45 | 3.676 | 7.290 | 69.74× |

The interval score adds ten times the absolute log distance outside the band to its full log width. Lower is better. Overshoot is measured from the nearest end of the interval. Full-sample width factors are 5.15× and 8.59× on either side of the core estimate. The displayed outer band uses the unrounded factors and the whole-dollar point value. The broader calibration is conservative on core cases and still misses 11 of the 45 untrimmed tests. No launch prices are observed. The current snapshot informed specification comparisons.

`wide_usd` retrains the weighted model on all 92 priced peers. `no_sector_usd` retains core peers but removes the category indicators, category weights, network and rarity effects and the unseen-sector size adjustment. Both use the same family pooling and split. The detail and comparison views apply the new value to the same capital and costs at 100% payout. Among 96 positive base plans, 63 turn negative in the broad fit and six turn negative without sector effects. Five are in both sets, leaving 32 positive in all three. These are sensitivities, not calibrated launch forecasts.

The exclusion table retains symbol and Gecko ID independently of price validity. Fifteen zero and one negative caps have other token evidence. None are usable market caps. Text changes to an exclusion reason cannot move a record through the screening steps. The browser checks all 416 token rows against the original fields.

## Recorded status and farm assumptions

The penalized logistic model (λ 2) estimates current recorded status for 439 peers with 244 positives. Family labels define group splits. Their identity, symbols, capitalization and watchlist membership are excluded from the predictor vector. New features include the interaction of standardized log size with log age, squared size and a chain matching the first name stem. A label-blind snapshot aggregate uses `log1p(other TVL / $50M)` for all other records with the same non-generic stem, including infrastructure. This context is available for held-out families and requires no outcome data. Stem collisions and overlapping TVL remain possible. Network frequencies and scaling are fit within each training fold.

The status model is unchanged. The ten family folds yield 195 true positives and 149 true negatives at 0.5. Brier score is 0.1512 and AUC is 0.8606. No status score enters price, rank or payout.

The 190 rows use 21 playbooks over 32 categories. Each has eight steps. Three deposit sizes ($2k, $10k, $40k) and three presets produce 1,710 combinations. The base scenario uses a 10% distribution, a 30% haircut, 5% annual carry and $25/hour. The entry hurdle requires net ≥ 50% of cost. Break-even requires net ≥ 0. Review flags always withhold participation. No conservative case clears, 39 pass the base hurdle and 115 pass the optimistic hurdle at some tier. At each row’s selected tier, 96 cover costs at full base payout. At the selected tiers none cover costs at 40% payout or at the lower valuation endpoint with full base payout. Costs and proportional allocations are comparison assumptions. Specific program availability, eligibility, principal recovery and reward schedules are unverified.

Use P for the hypothetical pool after haircut, C for capital and K for all-in cost. Pro rata pays P × C / (TVL + C). Holding P and K constant, break-even TVL is C × (P / K − 1). Splitting equally among N eligible participants instead pays P / N and covers cost through floor(P / K) people. The weekly step rounds both limits down using integer ten-thousandths of dollars for the presets. Tests cross-check the boundary on both sides with BigInt arithmetic. In the live scenario, payout scales P and zero payout returns a limit of zero. At unchanged deposits, a 10,000-person split covers 27 of the 190 plans. The board’s equal mode instead minimizes total costs among the three tiers, conditional on all deposits qualifying for the same allocation. This changes 140 deposits and covers costs for 30 rows, one flagged. Its break-even pool fraction equals 10,000 times the selected cost divided by the value after haircut. Grade, the static plan and its weekly thresholds remain pro rata at the original deposit. The simulator allows manual gas quotes. These are alternatives, never additive. Neither allocation affects value rank. A grade still requires pro rata net of at least half the cost.

The snapshot contains no program minimum. The optional detail field filters both allocation rules locally. Tiers equal to the stated minimum still qualify. Applying a change resets the sliders and computes the plan again. Below-minimum capital hides net results. A minimum above $40,000 gives HOLD and no plan. A blank field models all three tiers without verifying eligibility. The comparison, ranking, saved board and exports use that baseline. At equal shares among 10,000 the unflagged counts covering costs are 29, 5, 0 and 0 for assumed floors of $2,000, $2,000.01, $10,000.01 and $40,000.01.

## Build checks

- 190 rows, 40 watchlist entries, 22 family members, two review flags and 568 excluded records. Fingerprint `6dfd0e04` covers every field in the emitted row array.
- 59,924 dashboard bytes. The dossier contains 60,272 text bytes with no truncation. The canonical dossier uses 479,971 bytes with SHA-256 `8eb839bae950966942dd2feb427a8d94f81afbf4b2a1c3a7e1fae3e534771e0a`.
- Board 1440 × 1218, detail 1440 × 1145, comparison 1440 × 1219. PNG checks cover dimensions, decoding, chunk CRCs and equality with dossier image streams.
- Chromium exercised all 190 rows, sorting, search, comparison, keyboard, sliders, reset and exports. Compact mode fits at 360, 390, 620, 701, 768, 976, 1024, 1081, 1280 and 1440 px. All columns can scroll within the table on a narrow device. The capture audit reconstructs the 104 screened records and the raw top 20. It verifies both the exclusion count and the retained rows’ detail navigation.
- The 68 tests run on Node 22.23.4 and 26.8.1. The local output audit reproduces the seven public requirements. The sealed scorer and competition judge run on make.fun.
