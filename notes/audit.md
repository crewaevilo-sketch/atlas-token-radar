# Data Audit — ATLAS Token Radar (`snapshot.json`, `as_of: 2026-11-14`)

Audit dilakukan langsung atas `/input/snapshot.json` (`758` protokol, `floor_usd = $50,000,000`, `40` watchlist) memakai `dashboard/engine.js` dan `tests/atlas-math.test.mjs` dan `tests/atlas.test.mjs` (14/14 tes lulus di Node 22 & Node 26).

## 1. Universe Lanes (`758` protokol → 1 lane per protokol, 0 nama hardcoded)
- **TOKEN:** `416` (`gecko_id`, `symbol`, atau `mcap_usd > 0`)
- **INFRA:** `146` (kategori produk infrastruktur + akhiran versi + kata `wrapped/staked/staking` + awalan nama bursa)
- **SIBLING:** `6` (`Solv Strategies`, `Manta CeDeFi`, `GMX Solana`, `Kava Mint`, `MetalX Swap`, `Flying Tulip ftUSD` — cocok stem merek protokol bertoken, `0` menyentuh watchlist)
- **RANKED (`190` total):** `40` `WATCH` + `17` `OFFLIST` (`≥ $50M`) + `133` `EARLY` (`< $50M`)
- **Pre-token families:** `10` keluarga asli (`avant`, `exponent`, `felix`, `figure`, `katana`, `loopscale`, `plasma`, `stellar`, `theo`, `ultrayield` — `22` anggota); kata generik `project` (`Project 0` vs `Project X`) dikecualikan.

## 2. Clean Comps & Sensitivitas
- Native priced total (`TOKEN` non-INFRA dengan `mcap_usd > 0`): **`92`** (M3 miss `×4.41`)
- Clean `[mcap ≥ $1M, 0.02 ≤ mcap/TVL ≤ 20]`: **`73`** (`16` undated, `0` null 7d; M3 LOO `×2.88`)
- Strict `[mcap ≥ $1M, 0.05 ≤ mcap/TVL ≤ 10]`: **`65`** (M3 miss `×2.53`)
- Infra set-aside (`TOKEN` INFRA dengan `mcap_usd > 0`): **`36`** (M3 miss `×6.69`)
- Kategori dengan `≥ 8` clean comps: `Lending (10)`, `Dexs (9)`, `RWA (9)`; `45` comps kategori jarang jatuh ke baseline `other`.

## 3. Model Ladder (`M0 → M3`, Huber Cross-Check, 2/2 Placebos, Out-of-Time Calibration)
- **M0 (median rasio kategori):** LOO `×4.14` · WF `k=1 ×3.68` · OOT 80% `81.3%`
- **M1 (+ln TVL):** `λ=10` · LOO `×2.87` · Nested CV `×2.85` · WF `k=1 ×2.36` · OOT 80% `81.3%`
- **M2 (+kategori 4×):** `λ=10` · LOO `×2.87` · Nested CV `×2.91` · WF `k=1 ×2.39` · OOT 80% `84.4%`
- **M3 (+growth +usia = ATLAS):** `λ=10` · LOO `×2.88` · Nested CV `×2.89` · WF `k=1 ×2.41` · **OOT 80% `84.4%`** (non-sirkular, terkalibrasi dalam `[70%, 90%]`)
- **Huber IRLS cross-check:** LOO `×2.87` · WF `k=1 ×2.42` (med `×1.95`, slope TVL `0.391` vs Ridge `0.381`)
- **Placebos:** `2/2` ditolak (`slug hash ×2.90`, `slug length ×2.91`)
- **Cek dominasi TVL:** Spearman `ρ = 0.90` vs TVL (`2/10` Top-10 berbeda dari urutan TVL).

## 4. Distribusi Grade Farm (3 Tier × 3 Preset Disclosed, Exact 0.00 Parity)
- **Pass per preset:** Conservative `0` · Base `22` · Optimistic `44`
- **Grades:** **`0 ROBUST` · `22 LEAN` · `22 SPEC` · `146 SKIP`** (ambang tidak diturunkan; cover menonjolkan tiga LEAN dengan break-even terendah: `Manifest Trade`, `BounceBit Prime`, `Byreal`)
- **Step parity across 190 rows:** `maxCashErr < 1e-9`, `maxMinErr = 0` (`270 min = 4.5h`).

## 5. Verifikasi revisi

- Dashboard `59,924 B`, empat file utuh dalam teks dossier `60,271 B`. Dossier `559,129 B`, cocok byte per byte dengan builder resmi. Gate `7/7`.
- Tiga screenshot berasal dari snapshot dan source yang sama (fingerprint `6f891d92`). Chromium headless memverifikasi pencarian dengan input berturut-turut, akses detail via keyboard, filter dan compare, serta respons What-If. Nol error halaman, overflow horizontal, dan tabrakan label pada cover.
- M3 walk-forward meleset dengan median `×2.02` dan geometric mean `×2.41`. OOT 80% mencakup `27/32` observasi. Sembilan protokol menggunakan base rate global. Kandidat LEAN lolos pada preset Base dan Optimistic, sedangkan preset Conservative menghasilkan nol ROBUST pada snapshot ini.
