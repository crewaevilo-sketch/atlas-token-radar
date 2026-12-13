# ATLAS v2.3 · Reproduction notes

The input is the sealed 2026-11-14 snapshot with SHA-256 `42a71213519479f3a180cc5010cbbf6bd18a2447fa0ad29e4c5122b6c9184393`. No outside protocol data enters the program.

## Valuation

Use 73 non-infrastructure records with observed market cap ≥ $1M and a cap-to-TVL ratio from 0.02 through 20. These restrictions depend on the target. Interpret errors as conditional on that inclusion rule. Also report the untrimmed 92 priced peers. Of the 73, 57 have a date. After a 25-row warm-up, the next 32 are evaluated one at a time using strictly older listings and withholding any shared brand. Ties in dates are not used as prior information.

The regression fits log market cap. Ridge uses λ 10 on standardized log TVL and a centered measure of weekly movement. The latter is `1 / (1 + 20 × |g|)` with weekly change `g` as a fraction clipped to [−0.5, 1]. A five percentage point move halves this feature before centering. The sign enters as a separate continuous variable. Maturity is `years / (1 + years)`. Signed growth, maturity and eligible category indicators receive 12 times the base penalty. The intercept is free. Missing age takes the training median. Missing weekly terms contribute zero.

In v2.3 training weights are proportional to `sqrt(1 + years) × (1 + calm)`, normalized to mean one. Missing growth uses the training mean calm for weighting. The extra sector terms are an indicator for lending, staking, derivatives, bridge, privacy and collateral categories and `0.5 / (1 + category count)`. The former is an exploratory grouping with a fitted coefficient. The latter measures the scarcity of comparables. Both take the base penalty. No protocol name enters price regression. Omitting age or calm drops its contribution to training weights too.

All normalization, centering, imputation and category eligibility use the training split. Separate nested validation selects λ from 1, 3, 10 and 30 inside ten family folds, producing ×2.898 geometric miss (v2.2 gave ×2.847). Bands use the 80th percentile of absolute leave-family-out log errors, computed on each training split for the age-ordered test. These bands cover 25 of 32 cases. The displayed interval is symmetric on the log scale. The endpoints are scenario bounds, without a claim of calibrated conditional deciles. The ten pooled families split estimates and bounds by TVL.

| Candidate | Median miss | Geometric miss | P90 miss |
|---|---:|---:|---:|
| Sector ratio | 3.795 | 3.725 | 12.592 |
| TVL | 1.659 | 2.345 | 7.456 |
| TVL and sector | 1.660 | 2.351 | 7.385 |
| Original M3, reevaluated | 1.747 | 2.377 | 6.403 |
| ATLAS v2 | 1.728 | 2.358 | 7.025 |
| ATLAS v2.2 | 1.613 | 2.316 | 7.671 |
| ATLAS v2.3 | 1.575 | 2.284 | 7.229 |
| Huber IRLS | 1.701 | 2.384 | 6.839 |
| Size curve with a hinge | 1.924 | 2.425 | 6.994 |
| v2.2 on all 92 priced peers | 1.987 | 4.127 | 32.767 |
| v2.3 on all 92 priced peers | 1.929 | 4.098 | 27.440 |

Each error is the absolute log difference. Exponentiate the median (midpoint for an even sample), mean or empirical P90, respectively. P90 uses zero-based index `floor(0.9 × n)`. The comparison with v2.2 uses the same records, age order, group exclusions and statistics. The new fit improves 18 of 32 cases, with 17 within a factor of two. Its worst miss is ×20.05 versus ×21.07. The leave-family-out geometric miss falls from ×2.865 to ×2.862. Removing both weekly terms raises the age-ordered geometric miss to ×2.340. Removing age raises it to ×2.296. For the untrimmed 92, the 45 age-ordered predictions still include a ×656.46 miss. Untrimmed leave-family-out error increases from ×4.368 to ×4.420. Only log TVL has a 90% bootstrap coefficient interval excluding zero among the four continuous inputs.

Six overlapping warm-ups from 15 to 40 records in steps of five favor v2.3 over v2.2 on the median and geometric measures. These are sensitivity checks on one snapshot. Several model choices were explored on these data. Neither these checks nor the nested λ search independently validates the entire selection process. The model estimates conditional market value without modeling the timing of issuance.

### Influence of each peer family

Refitting on the remaining families after each omission produces 73 estimates for each of 190 rows. The UI and `drop_range_usd` in the board show their minimum and maximum after any family allocation. This diagnostic answers whether a single peer drives the estimated price. It is separate from both calibrated residual bounds and the 200 rank bootstrap refits. No influence statistic feeds back into the price.

## Recorded status and farm assumptions

The penalized logistic model (λ 2) estimates current recorded status for 439 peers with 244 positives. Family labels define group splits. Their identity, symbols, capitalization and watchlist membership are excluded from the predictor vector. New features include the interaction of standardized log size with log age, squared size and a chain matching the first name stem. A label-blind snapshot aggregate uses `log1p(other TVL / $50M)` for all other records with the same non-generic stem, including infrastructure. This context is available for held-out families and requires no outcome data. Stem collisions and overlapping TVL remain possible. Network frequencies and scaling are fit within each training fold.

At a 0.5 cutoff the original ten folds give 195 true positives and 149 true negatives. Brier falls from 0.1716 to 0.1512, AUC rises from 0.8187 to 0.8606. For a separate sensitivity check after selection, the group hash input was suffixed with `|confirm-1` through `|confirm-12` before modulo 10. The new fit improved both metrics on all 12 partitions, averaging 0.15566 versus 0.17356 for Brier and 0.85182 versus 0.81522 for AUC. These tests reuse the same snapshot. No status score enters price, rank or payout.

The 190 rows use 21 playbooks over 32 categories. Each has eight steps. Three deposit sizes ($2k, $10k, $40k) and three presets produce 1,710 combinations. The base scenario uses a 10% distribution, a 30% haircut, 5% annual carry and $25/hour. The entry hurdle requires net ≥ 50% of cost. Break-even requires net ≥ 0. Review flags always withhold participation. No conservative case clears, 34 pass the base hurdle and 118 pass the optimistic hurdle at some tier. At each row’s selected tier, 98 cover costs at full base payout. None cover costs at 40% payout or at the lower valuation endpoint with full base payout. Costs and proportional allocations are comparison assumptions. Specific program availability, eligibility, principal recovery and reward schedules are unverified.

## Build checks

- 190 rows, 40 watchlist entries, 22 family members, two review flags and 568 excluded records. Fingerprint `0b97f018` covers every field in the emitted row array.
- 59,597 dashboard source bytes. All four files fit into 59,947 bytes of dossier text. The canonical dossier uses 452,633 bytes with SHA-256 `1d09bb2fe87c35d2c308c87e70392cf9b5617b79ccc1ea03fea5fdfd5cc28138`.
- Board 1440 × 1132, detail 1440 × 1046, comparison 1440 × 1108. PNG checks cover dimensions, decoding, chunk CRCs and equality with dossier image streams.
- Chromium exercised all 190 rows, sorting, search, comparison, keyboard, sliders, reset and exports. Compact mode fits at 360, 390, 1280 and 1440 px. All columns can scroll within the table on a narrow device. The capture audit reconstructs the raw top 20 and verifies both the exclusion count and the retained rows’ detail navigation.
- The 37 tests run on Node 22.23.4 and 26.8.1. The local output audit reproduces the seven public requirements. The sealed scorer and competition judge run on make.fun.
