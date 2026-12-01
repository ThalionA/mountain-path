---
title: What seven years of training data actually show (after throwing out the mirages)
description: "Across 2,850 nights of watch biometrics, 2,190 smart-scale weigh-ins, 500 runs, 280 lifting sessions, and 378 food-logged days: most intuitive self-tracking stories fail basic statistical checks. Here is what actually survived."
date: 2026-12-01
draft: true
tags:
  - training
  - telemetry
  - data
---
<!-- DRAFT 2026-12-01: Revised integrated cross-domain analysis post (uncommitted, draft: true). Added dedicated Sleep & Decomposed-Nutrition sections, parked the wearable-metrics audit and detailed Kilter geometry breakdown for standalone posts, and updated HRM-600 + Index S2 sensor provenance. -->

In [[training/about-the-analyses|About the training analyses]] I sketched the personal dataset I've been accumulating in the background: [[gear/gadgets|Garmin watch]] biometrics going back to January 2019 (`2,857` nights of resting heart rate, `2,761` nights of sleep, and `1,537` nights of overnight HRV since September 2022), `2,194` morning weigh-ins on a **Garmin Index S2** smart scale, **Garmin HRM-600** chest-strap heart rate on runs, and a custom tracker app holding `506` runs, `281` lifting days, `378` complete food-logged days (`306` itemised with clock timestamps), `326` tape-measure days, and `1,600+` logged climbs.

When you stare at your own dashboards every week, it is remarkably easy to talk yourself into stories. Almost everything in $n = 1$ time-series data conspires to manufacture false positives:

1. **Autocorrelation.** Body weight, aerobic fitness, and morning HRV move in slow multi-month waves. Two smooth curves over one summer will correlate at $\rho = -0.7$ with a naive $p < 10^{-50}$ even if they only share a calendar.
2. **Collinearity.** On real eating days, grams of fat ($\rho = +0.82$) and grams of carbohydrate ($\rho = +0.85$) track total calories tightly — so a naive correlation blames a specific macronutrient for what was simply a huge meal.
3. **Shared inputs and circularity.** Watch sleep stages and overnight HRV read the same optical pulse stream; three different body-fat equations all read the same waist tape measure.
4. **Multiple testing and logging drift.** Run a hundred exploratory slices across workouts, meals, and sleep stages — or start logging warm-up climbs mid-year — and several trends will look compelling by pure luck or bookkeeping.

Late in November I put the whole pipeline through the same pre-flight checks I use on neural recording data at work: Bartlett effective sample sizes ($n_{\text{eff}}$) and moving-block bootstraps to respect serial dependence, Benjamini–Hochberg false-discovery-rate (`BH-FDR`) correction across pre-specified test families, partial correlations holding total calories or total sleep duration constant, and within-month permutation nulls.

Most of the neat biohacking folklore I half-believed evaporated. What survived across recovery, sleep, nutrition, running, and strength is narrower, much harder to fool yourself with, and far more useful in practice.

---

## 1. Normal training barely moves next-night HRV — surplus eating and illness do

The most basic question when training six or seven days a week across climbing, running, and weights is: *what actually costs overnight autonomic recovery?* To strip out seasonal drift, each night's HRV, resting HR, and sleep score were expressed relative to the trailing 14-night median, and nine pre-specified daily exposures were compared against all other known days using Hodges–Lehmann shifts and 95% moving-block bootstrap intervals inside a single whole-pipeline BH-FDR family (`125` tests).

![Next-night HRV shift across 9 daily exposures and across calorie quintiles](attachments/analysis-01-recovery-movers.png)

Two patterns jump straight out of **Panel A**:

- **Routine training sessions sit right around zero.** Days with a run (`+0.5 ms` all-time, `0.0 ms` in 2026), a heavy deadlift or squat session (`+1.0 ms`), a climbing session (`+0.5 to +1.0 ms`), or even a long run (`≥ 75 min`) or mountain day (`≥ 2 h`) show no systematic next-night HRV drop or resting-HR spike. Following Altman & Bland's classic rule — *absence of evidence is not evidence of absence* — that does **not** mean heavy squats or steep board sessions carry zero neuromuscular, tendon, or central fatigue. It means that once your body is adapted to the chronic load, normal training doesn't disturb overnight cardiac vagal tone. (The only non-food exposures that register are acute illness at **`−8.0 ms`** HRV / **`+2.5 bpm`** RHR, 90-minute Monday night football in 2026 at **`−2.5 ms`** [$q = 0.045$, confounded by late kick-offs], and travel days at **`−4.0` sleep-score points** [$q = 0.043$].)
- **High-intake days are the *only* everyday behavioural exposure that replicates in both 2025 and 2026.** Days in the top third of caloric intake are followed by **`−3.0 ms` lower HRV in 2025 ($q = 0.043$)** and **`−3.0 ms` lower HRV in 2026 ($q = 0.015$)**, alongside **`+1.0 bpm` higher resting HR overall ($q = 0.039$)**.

Crucially, **Panel B** shows the shape of that relationship across all **377 paired complete food days**: **it is a top-tail cliff, not a tax on fuelling hard training.** Across the first four quintiles — from ~`2,090 kcal` cut days right up to ~`2,915 kcal` big mountain/lifting days (`Q1–Q4`, up to `3,075 kcal`) — median next-night HRV shifts are flat to slightly positive (`+0.5` to `+2.8 ms`). Virtually the entire autonomic penalty sits in `Q5` (`> 3,090 kcal`, median `3,380 kcal`: **`−3.25 ms` `[−4.25, −2.00]`**), i.e. genuine digestive overload days.

---

## 2. Sleep across 2,761 nights: a 6.5-hour floor, bedtime as a duration lever, and resilient output

At first glance, running a linear correlation between sleep duration and detrended overnight HRV produced one of the most puzzling nulls in my dataset: $\rho = +0.01$ in 2025 ($n_{\text{eff}} = 337, q = 1.00$) and $\rho = +0.03$ in 2026 ($n_{\text{eff}} = 248, q = 0.92$). Does sleep duration really not matter for recovery?

Plotting the full curve across `1,516` paired HRV nights (**Panel A** below) explains why the linear slope was near zero — and mirrors the calorie result from the opposite end:

![Sleep duration plateau vs short-sleep cliff, bedtime-to-duration slope, and Fenix 7X Pro partial correlations](attachments/analysis-02-sleep-architecture.png)

- **Sleep duration operates as a floor (`< 6.5 h`), not a linear dial (`Panel A`).** Nearly nine out of ten nights (`89%`, median `7.95 h`, IQR `7.4–8.4 h`) sit between `6.5` and `9+` hours, where median HRV relative to the 14-night baseline is a flat plateau (`−0.5` to `+1.0 ms`). Drop below **`6.5 hours`** (`5.6%` of nights, $n = 85$), however, and same-night HRV falls off a **`−2.5 ms` `[−4.0, −1.5]`** cliff ($p = 0.002$ by moving-block bootstrap; `< 7.0 h`: `−1.5 ms`, $p = 0.018$). Once you habitually sleep ~7.5–8 hours, an extra 30 minutes in bed doesn't buy extra vagal tone — avoiding sub-6.5-hour short nights does.
- **Bedtime works through sleep duration, not as an independent magic clock (`Panel B`).** Across `2,751` detrended nights since 2019 (median bedtime `00:01` overall, shifting earlier in 2026 to **`23:43`** with a natural wake-up shift from `07:49` to **`07:27`**), going to bed an hour later than your trailing 30-night average costs **`−31.3 minutes` of total sleep** ($r = -0.53$), because morning commitments clamp wake time. Once total time asleep (`TST`) is held constant (`1,109` nights on the Fenix 7X Pro), neither **bedtime clock hour** ($\rho = -0.04, q = 0.70$) nor **night-to-night bedtime irregularity** ($\rho = -0.03, q = 0.36$) moves overnight HRV. Going to bed earlier helps for the simplest mechanical reason: it keeps you off the `< 6.5 h` cliff.
- **Watch sleep stages are partly circular, and single-day output is resilient (`Panel C`).** Restricting to a single sensor (`1,109` Fenix 7X Pro nights, `Oct 2023 – Nov 2026`, avoiding watch-upgrade steps in 2022 and 2023), watch-classified `Deep` ($\rho = +0.25 \mid \text{TST}$) and `REM` ($\rho = +0.22 \mid \text{TST}$) correlate positively with same-night HRV while `Awake in bed` ($\rho = -0.11 \mid \text{TST}, q = 0.005$) lowers it. Because optical sleep staging uses heart-rate variability as an input feature, `Deep`/`REM` vs HRV is partly shared measurement rather than independent physiology. More practically, once 6-week fitness and training-block progression are detrended out, **a single shorter night of sleep barely dents next-day steady road running efficiency ($\rho = +0.10, p = 0.22$) or barbell top-set e1RM ($\rho = -0.07, p = 0.39$)**. Chronic multi-week sleep and training habits carry performance; single-morning readiness noise mostly doesn't.

---

## 3. Decomposed nutrition: dietary fat was a calorie mirage — evening load and sugar do the work

Seeing high-calorie days depress next-night HRV immediately raises the nutrition question: *is it total energy, a specific macronutrient (fat, starch, sugar, protein), caffeine, or eating late at night?*

If you correlate each raw daily macro with next-night detrended HRV without controlling for total intake (the hollow circles in **Panel A** below), **carbohydrate ($\rho = -0.25, q = 0.004$), dietary fat ($\rho = -0.19, q = 0.012$), and sugar ($\rho = -0.24, q = 0.007$)** all look guilty. That is textbook collinearity: on unrestricted eating days, both carbohydrate ($\rho = +0.85$) and fat ($\rho = +0.82$) scale steeply with total calories, while protein sits anchored around a deliberate daily target (`167 g/day` median in 2026, IQR `154–181 g`).

![Decomposed macros and meal timing holding daily calories constant, 2025 vs 2026 macro split, and diurnal sugar vs caffeine profile](attachments/analysis-03-nutrition-macros.png)

Hold **trailing-30-day detrended total `kcal` constant** across a 27-test BH-FDR family (solid markers in **Panel A**), and the picture sharpens dramatically:

1. **Dietary fat and total starch vanish once calories are controlled.** At fixed daily calories, **dietary fat collapses to zero** ($\rho = -0.04$ `[−0.16, +0.08]`, $q = 0.57$; next-night RHR $\rho = -0.01, q = 0.97$), **carbohydrate drops below FDR** ($\rho = -0.13, q = 0.14$), and **protein leans mildly positive** ($\rho = +0.10, q = 0.29$). Inside non-overload days (`< 3,090 kcal`, `Q1–Q4`), all four macronutrients sit completely flat against HRV ($|\rho| \le 0.10$, all $p \ge 0.27$). Fat was purely a passenger on high-calorie days.
2. **Evening calorie load (`≥ 19:00`) and sugar survive isocaloric control — and survive controlling for each other.** At the *exact same* daily calorie total (`290` timestamped itemised days), packing more calories into the evening (`≥ 19:00`) raises **next-night resting HR** ($\rho = +0.29$ `[+0.17, +0.41]`, $n_{\text{eff}} = 174, q = 0.0003$; `≥ 20:00`: $\rho = +0.27, q = 0.0017$) and lowers **overnight HRV** ($\rho = -0.20, q = 0.015$), while a later final meal drags **Garmin sleep score down** ($\rho = -0.17, q = 0.026$). Daily **sugar** (`112 g/day` median, `64%` logged from `15:00` onwards; **Panel C**) independently predicts **lower HRV** ($\rho = -0.18, q = 0.021$) and **higher RHR** ($\rho = +0.20, q = 0.014$) even after partialing out both total `kcal` and `≥ 19:00` calories ($p = 0.004$). Notice the contrast: total daily `kcal` alone barely moved RHR ($\rho = +0.08, q = 0.45$) — *when* those calories land in the evening is what keeps overnight heart rate elevated.
3. **Habitual afternoon caffeine (`≥ 15:00`) is a clean null.** Across `282` paired itemised days (`290 mg/day` median in 2026, half of it logged by `13:30`; **Panel C**), afternoon caffeine shows zero association with sleep score ($\rho = +0.01, q = 0.97$), HRV ($\rho = +0.06, q = 0.42$), or RHR ($\rho = -0.07, q = 0.42$) — again bearing in mind observational self-regulation (skipping late espressos when already wired).
4. **How the 2026 cut spared recovery and strength (`Panel B`).** Dropping median intake by `~326 kcal/day` from 2025 (`2,810 kcal`) to 2026 (`2,484 kcal`) worked without digging a recovery hole because **protein actually rose slightly** (`160 → 167 g/day`, `23% → 27%` of energy, or `~2.45 g/kg` at `68 kg` — hitting the `≥ 140 g` [[training/nutrition|floor]] on `88%` of logged days in 2026 and `97%` across Oct–Nov), **carbohydrate share held steady at `47%`** (`287 g/day`, `~4.2 g/kg`) to fuel running and lifting, and **dietary fat absorbed ~64% of the calorie reduction** (`94 → 71 g/day`). Meanwhile, day-to-day jumps on the Index S2 scale ($\Delta W_{D \to D+1}$) tracked total `kcal` ($\rho = +0.21, p < 0.0001$); holding `kcal` constant, extra carbs added zero special scale bounce ($\rho = -0.04, p = 0.48$).

---

## 4. Why self-tracking correlations lie: the slow-wave weight–HRV trap

In my September log I mentioned in passing that there was a strong relationship between my body weight and my HRV. Looking at raw 2026 numbers (**Panel B** below), you can see why anyone would think so: across `299` paired mornings in 2026, Index S2 scale weight and overnight HRV correlate at **$\rho = -0.74$** (a naive iid test prints $p < 10^{-50}$!).

![Five years of monthly HRV and weight, showing the raw 2026 autocorrelation trap vs the 30-day detrended signal](attachments/analysis-04-slow-waves-vs-acute.png)

Colouring those 299 dots by month gives the game away immediately. Between March and November 2026 (**Panel A**), body weight drifted down in one continuous wave (`~71.8 → 67.8 kg`) over the exact same months that weekly running mileage doubled (`9 → 20+ km/week`), Monday night football stopped, bedtimes crept slightly earlier, and monthly HRV rose by `20 ms`. Because both time series have huge week-to-week persistence, Bartlett's formula collapses `n = 299` days down to **`n_eff = 6.5` effective degrees of freedom** — too few to even run a valid test. Step back to the full five-year span since September 2022 (`1,285` paired days across several bulk/cut cycles), and raw weight vs raw HRV is **statistically indistinguishable from zero ($\rho = -0.18, n_{\text{eff}} = 29, q = 0.61$)**. Being 68 kg is not an automatic ticket to higher HRV than being 71 kg.

Now subtract each series' own trailing 30-day mean (**Panel C**), removing the slow multi-month waves while keeping `n_eff = 374` independent fluctuations. A smaller, rock-solid negative coupling emerges in **every single window** (`All data` $\rho = -0.33, q < 0.001$; `2025` $\rho = -0.51, q < 0.001$; `2026` $\rho = -0.40, q = 0.005$): mornings where scale weight jumps `+0.5 to +1.5 kg` above your current 30-day average — acute glycogen, water, and gut fill after one of §1–3's heavy or late eating days — consistently carry `−3 to −4 ms` lower overnight HRV. The real effect was acute energy and evening digestive load all along, masquerading in 2026 as a chronic body-mass law.

---

## 5. Doubling easy running frequency moved flat pace and uphill PBs together

When comparing all `52` weeks of 2025 against the `47` completed weeks of 2026 across **23 weekly metrics** in every domain (recovery, body, nutrition, running, climbing, strength), only **four** passed the whole-report BH-FDR threshold — and three of them were running:

- **Run frequency:** **`+2.0` run days/week** (`1.5 → 3.3` days/week mean; only **1 zero-run week** in 47 during 2026 vs 12 in 2025; $q = 0.005$).
- **Weekly distance:** **`+10.9 km/week`** Hodges–Lehmann shift (`9.3 → 19.5 km/week` mean; `483 → 914 km` total; $q = 0.005$).
- **Weekly running time:** **`+58 min/week`** (`55 → 109 min/week` mean; $q = 0.005$), while shifting heart-rate time (measured on the **Garmin HRM-600** chest strap from March 2026 onwards) from **`45%` (`22 h`) to `61%` (`51 h`) in Z1–Z2** under identical retrospective HR-reserve bounds (`111–148 bpm`, after stripping isolated sensor-dropout artefacts).

![Running volume & easy share, submaximal road efficiency, and 2025 vs 2026 benchmarks](attachments/analysis-05-aerobic-shift.png)

To check submaximal aerobic progress without race-effort bias or watch changes, **Panel B** isolates flat, continuous steady road runs (`≥ 3 km`, `< 15 m/km` climb, `≥ 95%` moving time, `max − avg HR ≤ 25 bpm`) strictly during the Fenix 7X Pro era (`Oct 2023 – Nov 2026`, $n = 158$). Across runs landing in the exact same **`140–155 bpm`** band (`median HR 145` in 2025 vs `146` in 2026), median road pace dropped by **`18 seconds/km` (`5:17/km → 4:59/km`)**, and **metres covered per heartbeat** beat 2025 in every shared month — climbing above `1.55 m/beat` (`5:00/km` at `~125–128 bpm`) by October and November.

That quiet [[training/consistency|consistent]] base of ~20–25 km/week plus one short midweek tempo/interval run carried straight across to maximal efforts (**Panel C**): a **`19:32`** 5 km (`19:31` watch-truncated), a **`41:54`** negative-split 10 km, and all-time uphill segment PBs on my most-repeated climbs in the Pentlands (`West Kip 26:53` across 30 efforts since 2022, `Turnhouse 18:30` across 35, `Carnethy 30:02` across 21, and `1:45:15` on the full Pentland Skyline).

Two natural follow-up questions *didn't* survive clean controls, and are worth naming honestly:
1. **Air temperature (`254` steady road runs):** a piecewise fit initially suggested cold mornings below 15 °C lowered HR (`−0.50 bpm/°C`), until shuffling temperatures *within* the same calendar month reproduced the entire cold slope — it was autumn/winter fitness, not cold air on the day. Above 15 °C, heart rate rose `+0.61 bpm/°C` (`+0.25 to +0.97`), matching textbook thermoregulation, except Edinburgh only gave me **five runs above 21 °C** in three years; drop those five and the confidence interval crosses zero (`−0.30 to +1.42`).
2. **Body weight's direct HR cost (`224` road runs):** physiology gives a rock-solid prior (~`+1.5 bpm/kg` at 5:00/km because absolute $\dot{\text{V}}\text{O}_2$ scales with mass), whereas fitting weight inside a 6-month fitness spline yields `+0.50 bpm/kg [−1.60, +2.61]`. Weight simply doesn't bounce up and down fast enough inside a constant-fitness window to measure ±1.5 bpm/kg observationally. Here basic physics beats regression.

---

## 6. Concurrent training & recomposition: why waist and `kg/BW` beat body-fat formulas

Doubling running frequency while dropping ~`3.6 kg` on the Index S2 (`71.5 → 67.8 kg`) and `6 cm` off the waist (`80.0 → 74.0 cm` across `326` tape measurements) alongside four climbing days a week is textbook territory for losing maximal barbell strength.

![Relative barbell strength vs bodyweight and comparison of three waist-based body-fat formulas](attachments/analysis-06-concurrent-recomp.png)

Instead, absolute strength held its ceiling and relative strength hit all-time highs (**Panel A**):
- **Bench press** was the fourth metric in the entire 2026-vs-2025 weekly comparison to pass global BH-FDR (**`+5.2 kg` `[+2.3, +6.3]`** weekly best e1RM shift, $q = 0.031$), and session-median e1RMs rose across all three lifts (`Deadlift 176 → 183 kg`, `Squat 138 → 144 kg`, `Bench 105 → 111 kg`).
- At the end of October (`67.3–67.8 kg`), I matched my all-time **190 kg deadlift** and **150 kg squat** singles (`110 kg` bench vs June's `115 kg`), pushing bodyweight-normalised strength from **`2.66× → 2.81× BW` on deadlift** and **`2.10× → 2.23× BW` on squat**. Keeping protein at `~2.5 g/kg` (`167 g/day` median) and alternating 4-week higher-rep capacity blocks with heavy low-rep blocks kept concurrent interference at bay.
- **Climbing moved with the same strength-to-weight tailwind** — six `V8`s (`7B`) on the 40° Kilter board between September and November, `6C+` outdoors at Bowden Doors, a bodyweight one-arm pull-up, `+50 kg × 7 s` two-arm and `5 s` bodyweight one-arm hangs on 20 mm — though climbing logs carry their own statistical traps (starting to log warm-ups in 2026 shifted raw problem counts from `21 → 34/week` at an unchanged `4 days/week`, and cherry-picking style-friendly limit projects bends `V8` send rates above `V7`). Modelling climbing style and board geometry properly needs grade-matched controls across hundreds of problems, so I'm saving the full Kilter board analysis for a separate post.

**Why I stopped quoting formula "lean mass in kg" (`Panel B`):** the US Navy tape equation puts my autumn body fat around `10.5–11.0%`, whereas the published Relative Fat Mass (`RFM`) height-to-waist equation says `19.5%` — a nine-point gulf! To see why, I fitted a direct girth-to-DXA regression on **`5,642` men (`227` lean, active 25–45-year-olds) with whole-body Hologic DXA scans in NHANES 2011–2018** (`out-of-fold MAE = 2.20` percentage points). It lands right in the middle at **`~16.6%`**: `RFM` is scale-free so it penalises being `165 cm` tall at a given BMI, while `Navy` subtracts neck circumference and gets pulled down by a thicker neck. More importantly, **all three curves drop in parallel by ~3.5–4 points across 2026 because all three are algebraic functions of the exact same `80 → 74 cm` waist series** — not three independent confirmations of tissue composition. Until an actual whole-body DXA scan anchors the intercept, raw waist (`cm`) and `kg lifted / kg bodyweight` are the honest numbers.

---

## Summary: mirages vs what held up

| What looked true at first glance | Why it failed the audit | What actually held up (`data through 30 Nov 2026`) |
| --- | --- | --- |
| *"Hard lifting or running days tank next-night HRV"* | Observational folklore; normal sessions sit at `0 to +1 ms` | **Top-quintile calorie overload (`>3,090 kcal`)** drops next-night HRV **`−3.25 ms`** (`Q1–Q4` up to `3,075 kcal` are flat/positive) |
| *"Sleep duration doesn't move HRV (`ρ = +0.01–0.03`), or bedtime is magic"* | `89%` of nights sit on a flat `6.5–9+ h` plateau; bedtime `| TST` is null (`ρ = −0.04`) | **`< 6.5 h` short-sleep cliff costs `−2.5 ms` HRV (`p = 0.002`)**; `+1 h` later bedtime costs **`−31 min` sleep (`r = −0.53`)** |
| *"Dietary fat (`ρ = −0.19`) and carbs (`ρ = −0.25`) hurt overnight HRV"* | Both scale with total calories (`ρ = +0.82–0.85`); `fat | kcal` collapses to **`−0.04` (`q = 0.57`)** | Holding `kcal` fixed, **evening intake `≥ 19:00` (`+0.29` RHR, `−0.20` HRV)** and **sugar (`−0.18` HRV, `+0.20` RHR)** drive the hit; **PM caffeine is null (`+0.01`)** |
| *"Lower body weight strongly raises my baseline HRV (`ρ = −0.74`)"* | Autocorrelation (`n_eff = 6.5` in 2026); 5-year raw `ρ = −0.18` (`q = 0.61`, null) | **Acute `+1 kg` jumps above 30-day trend** (fluid/gut load) pair with **`−3 to −4 ms` HRV** (`n_eff = 374`, `q ≤ 0.005` in every window) |
| *"Cold mornings lower my running HR (`−0.50 bpm/°C`)"* | Within-month temperature shuffle reproduced it → winter fitness confound | **Doubling run frequency (`1.5 → 3.3 d/wk`, `61%` Z1–Z2)** cut road pace at `145 bpm` by **`18 s/km`** (`5:17 → 4:59/km`) + `19:32` 5k / `41:54` 10k |
| *"Doubling running while cutting 3.6 kg will cost maximal strength"* | Assumed interference; three BF% equations share one waist input | **190 kg DL (`2.81× BW`) & 150 kg SQ (`2.23× BW`)** matched at `67.5 kg` (`protein 167 g/d`, `fat −23 g/d`); weekly Bench e1RM **`+5.2 kg` (`q = 0.031`)** |

The biggest takeaway from turning research-grade scepticism onto my own logs is actually reassuring: **almost none of the fiddly day-to-day biohacking variables mattered, and all of the boring structural ones did.** Staying off the `< 6.5 h` sleep cliff by getting to bed on time, keeping protein steady around `2.5 g/kg` while letting fat absorb a mild deficit, fuelling normal training freely up to ~3,000 kcal without stacking heavy sugar and calories late in the evening, running three or four times a week mostly easy, and cycling 4-week volume and intensity blocks explained almost everything worth knowing.

Next on the measurement wish list are the two ground-truth anchors a watch, smart scale, and tape measure genuinely can't fake: a proper **laboratory $\dot{\text{V}}\text{O}_{2\max}$ + blood-lactate profile** (to see how close Garmin's `63` sits to reality and pin down LT1/LT2) and a **whole-body composition DXA scan**.
