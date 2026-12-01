---
title: What seven years of training data actually show (after throwing out the mirages)
description: "Across 2,850 nights of watch biometrics, 500 runs, 280 lifting sessions, 378 food-logged days, and 367 board problems: most intuitive self-tracking stories fail basic statistical checks. Here is what actually survived."
date: 2026-12-01
draft: true
tags:
  - training
  - telemetry
  - data
---
<!-- DRAFT 2026-12-01: Integrated cross-domain analysis post (uncommitted, draft: true). All numbers verified through 2026-11-30 against the post-26-Nov audited athlete pipeline, pre-registered wearable checks, and refreshed Kilter models. -->

In [[training/about-the-analyses|About the training analyses]] I sketched the personal dataset I've been accumulating in the background: watch biometrics going back to January 2019 (`2,857` nights of resting heart rate, `2,761` nights of sleep, and `1,537` nights of overnight HRV since September 2022), `2,194` morning weigh-ins, and a custom tracker app holding `506` runs, `281` lifting days, `378` complete food-logged days, `326` body-measurement days, and `1,600+` logged climbs (including `367` unique problems on the Kilter board).

When you stare at your own dashboards every week, it is remarkably easy to talk yourself into stories. Almost everything in $n = 1$ time-series data conspires to manufacture false positives:

1. **Autocorrelation.** Body weight, fitness, and morning HRV move in slow multi-month waves. Two smooth curves over one summer will correlate at $\rho = -0.7$ with a naive $p < 10^{-50}$ even if they only share a calendar.
2. **Sensor and logging steps.** Buying a chest strap, turning off trail-run $\dot{\text{V}}\text{O}_{2\max}$ updates, or starting to log warm-up boulders creates clean step changes that look just like physiological adaptation if provenance isn't tracked.
3. **Shared inputs and circularity.** Garmin's daytime "stress" score and overnight HRV come from the same optical pulse stream; three different body-fat equations all read the same waist tape measure.
4. **Multiple testing.** Run a hundred exploratory slices across workouts, meals, and sleep stages and a handful will look compelling by pure luck.

Late in November I put the whole pipeline through the same pre-flight checks I use on neural recording data at work: Bartlett effective sample sizes ($n_{\text{eff}}$) or moving-block bootstraps to respect serial dependence, a single Benjamini–Hochberg false-discovery-rate (`BH-FDR`) family across all **125 pre-registered tests** (`27` passed at $q < 0.05$), within-month or within-grade permutation nulls, and held-out week-grouped cross-validation before allowing new wearable metrics into my app.

Most of the neat folklore I half-believed evaporated. What survived across recovery, nutrition, running, strength, and climbing is narrower, much harder to fool yourself with, and far more useful in practice.

---

## 1. Normal training barely moves next-night HRV — surplus eating and illness do

The most basic question for a multi-sport athlete training 6–7 days a week is: *what actually costs overnight autonomic recovery?* To strip out seasonal drift, each night's HRV, resting HR, and sleep score were expressed relative to the trailing 14-night median, and nine pre-specified daily exposures were compared against all other known days using Hodges–Lehmann shifts and 95% moving-block bootstrap intervals inside the global 125-test BH family.

![Next-night HRV shift across 9 daily exposures and across calorie quintiles](attachments/analysis-01-recovery-movers.png)

Two patterns jump straight out of **Panel A**:

- **Routine training sessions sit right around zero.** Days with a run (`+0.5 ms` all-time, `0.0 ms` in 2026), a heavy deadlift or squat session (`+1.0 ms`), a climbing session (`+0.5 to +1.0 ms`), or even a long run (`≥ 75 min`) or mountain day (`≥ 2 h`) show no systematic next-night HRV drop or resting-HR spike. Following Altman & Bland's classic rule — *absence of evidence is not evidence of absence* — that does **not** mean heavy squats or steep board sessions carry zero neuromuscular, tendon, or central fatigue. It means that once your body is adapted to the chronic load, normal sessions don't disturb overnight cardiac vagal tone. (The two exceptions on the activity side are 90-minute Monday night football in 2026 at **`−2.5 ms`** [$q = 0.045$], likely confounded by late kick-offs, and travel days at **`−4.0` sleep-score points** in 2026 [$q = 0.043$].)
- **High-intake days are the *only* everyday behavioural exposure that replicates in both 2025 and 2026.** Apart from acute illness (`−8.0 ms` HRV and `+2.5 bpm` RHR across 7 days in 3 episodes), days in the top third of caloric intake are followed by **`−3.0 ms` lower HRV in 2025 ($q = 0.043$)** and **`−3.0 ms` lower HRV in 2026 ($q = 0.015$)**, alongside **`+1.0 bpm` higher resting HR overall ($q = 0.039$)** and a matching negative hit from daily sugar in 2026 ($\rho = -0.28$, $n_{\text{eff}} = 188$, $q = 0.002$).

Crucially, **Panel B** shows the shape of that relationship across all **377 paired complete food days**: **it is a top-tail threshold, not a tax on fuelling hard training.** Across the first four quintiles — from ~`2,090 kcal` cut days right up to ~`2,915 kcal` big mountain/lifting days (`Q1–Q4`, up to `3,075 kcal`) — median next-night HRV shifts are flat to slightly positive (`+0.5` to `+2.8 ms`). Virtually the entire autonomic penalty sits in `Q5` (`> 3,090 kcal`, median `3,380 kcal`: **`−3.25 ms` `[−4.25, −2.00]`**), i.e. genuine digestive overload days.

Two popular recovery obsessions also came up completely empty inside my normal operating range:
- **Afternoon caffeine (`≥ 15:00`, 41% of a `290 mg/day` median in 2026) → sleep score:** $\rho = +0.01$ ($n = 256, n_{\text{eff}} = 175, q = 1.00$).
- **Sleep duration → same-night detrended HRV:** $\rho = +0.01$ in 2025 ($n_{\text{eff}} = 337, q = 1.00$) and $\rho = +0.04$ in 2026 ($n_{\text{eff}} = 239, q = 0.82$).

Neither null is a license to drink double espressos at 21:00 or sleep five hours — observational habits bake in self-regulation (I skip late coffee when wired, and 75% of my nights sit above 7.2 hours). What it does say is that inside a disciplined routine, night-to-night HRV noise isn't driven by +/-30 minutes in bed or an afternoon coffee.

---

## 2. Why self-tracking correlations lie: the slow-wave trap

In my September log I mentioned in passing that there was a strong relationship between my body weight and my HRV. Looking at raw 2026 numbers (**Panel B** below), you can see why anyone would think so: across `299` paired mornings in 2026, raw weight and raw HRV correlate at **$\rho = -0.74$** (a naive iid test prints $p < 10^{-50}$!).

![Five years of monthly HRV and weight, showing the raw 2026 autocorrelation trap vs the 30-day detrended signal](attachments/analysis-02-slow-waves-vs-acute.png)

Colouring those 299 dots by month gives the game away immediately. Between March and November 2026 (**Panel A**), body weight drifted down in one continuous wave (`~71.8 → 67.8 kg`) over the exact same months that weekly running mileage doubled (`9 → 20+ km/week`), Monday night football stopped, and monthly HRV rose by `20 ms`. Because both time series have huge week-to-week persistence, Bartlett's formula collapses `n = 299` days down to **`n_eff = 6.5` effective degrees of freedom** — too few to even run a valid test. Step back to the full five-year span since September 2022 (`1,285` paired days across several bulk/cut cycles), and raw weight vs raw HRV is **statistically indistinguishable from zero ($\rho = -0.18, n_{\text{eff}} = 29, q = 0.61$)**. Being 68 kg is not an automatic ticket to higher HRV than being 71 kg.

Now subtract each series' own trailing 30-day mean (**Panel C**), removing the slow multi-month waves while keeping `n_eff = 374` independent fluctuations. A smaller, rock-solid negative coupling emerges in **every single window** (`All data` $\rho = -0.33, q < 0.001$; `2025` $\rho = -0.51, q < 0.001$; `2026` $\rho = -0.40, q = 0.005$): mornings where scale weight jumps `+0.5 to +1.5 kg` above your current 30-day average — acute glycogen, water, and gut fill after a heavy eating day — consistently carry `−3 to −4 ms` lower overnight HRV. The real effect was acute energy/fluid balance all along, masquerading in 2026 as a chronic body-mass law.

---

## 3. Doubling easy running frequency moved flat pace and uphill PBs together

When comparing all `52` weeks of 2025 against the `47` completed weeks of 2026 across **23 weekly metrics** in every domain (recovery, body, nutrition, running, climbing, strength), only **four** passed the whole-report BH-FDR threshold — and three of them were running:

- **Run frequency:** **`+2.0` run days/week** (`1.5 → 3.3` days/week mean; only **1 zero-run week** in 47 during 2026 vs 12 in 2025; $q = 0.005$).
- **Weekly distance:** **`+10.9 km/week`** Hodges–Lehmann shift (`9.3 → 19.5 km/week` mean; `483 → 914 km` total; $q = 0.005$).
- **Weekly running time:** **`+58 min/week`** (`55 → 109 min/week` mean; $q = 0.005$), while shifting heart-rate time from **`45%` (`22 h`) to `61%` (`51 h`) in Z1–Z2** under identical retrospective HR-reserve bounds (`111–148 bpm`, after stripping bad wrist-HR locks).

![Running volume & easy share, submaximal road efficiency, and 2025 vs 2026 benchmarks](attachments/analysis-03-aerobic-shift.png)

To check submaximal aerobic progress without race-effort bias or watch changes, **Panel B** isolates flat, continuous steady road runs (`≥ 3 km`, `< 15 m/km` climb, `≥ 95%` moving time, `max − avg HR ≤ 25 bpm`) strictly on the Fenix 7X Pro (`Oct 2023 – Nov 2026`, $n = 158$). Across runs landing in the exact same **`140–155 bpm`** band (`median HR 145` in 2025 vs `146` in 2026), median road pace dropped by **`18 seconds/km` (`5:17/km → 4:59/km`)**, and **metres covered per heartbeat** beat 2025 in every shared month — climbing above `1.55 m/beat` (`5:00/km` at `~125–128 bpm`) by October and November.

That quiet base of ~20–25 km/week plus one short midweek tempo/interval run carried straight across to maximal efforts (**Panel C**): a **`19:32`** 5 km (stream-rounded; `19:31` truncated), a **`41:54`** negative-split 10 km, and all-time uphill segment PBs on the most-repeated climbs in the Pentlands (`West Kip 26:53` across 30 efforts since 2022, `Turnhouse 18:30` across 35, `Carnethy 30:02` across 21, and `1:45:15` on the full Pentland Skyline).

Two natural follow-up questions *didn't* survive clean controls, and are worth naming honestly:
1. **Air temperature (`254` steady road runs):** a piecewise fit initially suggested cold days below 15 °C lowered HR (`−0.50 bpm/°C`), until shuffling temperatures *within* the same calendar month reproduced the entire cold slope — it was winter fitness, not cold air on the day. Above 15 °C, heart rate rose `+0.61 bpm/°C` (`+0.25 to +0.97`), which matches textbook thermoregulation, except Edinburgh only gave me **five runs above 21 °C** in three years; drop those five and the confidence interval crosses zero (`−0.30 to +1.42`).
2. **Body weight's direct HR cost (`224` road runs):** physiology gives a rock-solid prior (~`+1.5 bpm/kg` at 5:00/km because absolute $\dot{\text{V}}\text{O}_2$ scales with mass), whereas fitting weight inside a 6-month fitness spline yields `+0.50 bpm/kg [−1.60, +2.61]`. Weight simply doesn't bounce up and down fast enough inside a constant-fitness window to measure ±1.5 bpm/kg observationally. Here basic physics beats regression.

---

## 4. Putting wearable metrics on trial before letting them into the app

Modern watches spit out dozens of biomechanical and power numbers. Before building tracker views around Garmin's **wrist running power** or **running dynamics**, I wrote down falsifiable priors and a fixed decision rule: *a metric only earns a spot in the app if it carries variance beyond speed and gradient, or improves out-of-sample heart-rate prediction by at least 0.5 bpm in week-grouped cross-validation.*

![Audit of Garmin wrist running power and wrist vs chest-strap running dynamics](attachments/analysis-04-wearables-audit.png)

Both metrics failed their audition cleanly:

- **Garmin wrist running power is an algebraic formula (`Panel A & B`):** across `305` runs (`213` road, `92` trail), `speed × climb + descent` alone explains **`94%` of variance on road** and **`91%` on trail**, leaving a tiny `~9–10 W` residual (`~3%` of the `315 W` mean) plus `+1.5%/kg` scaling from stored scale weight. When tested on held-out weeks — both 5-fold interpolation CV and chronological expanding-window forward CV — adding wrist power to `speed + climb + duration + time` made average HR error slightly **worse** (`7.87 → 7.93 bpm` on road, `7.78 → 7.81 bpm` on trail). That leftover 3% isn't unmeasured wind or running economy; as far as heart rate can tell, it's noise.
- **The chest-strap "form breakthrough" that wasn't (`Panel C`):** if you plot my vertical oscillation at 5:00/km across 2024–2026 without sensor tags, March 2026 looks like a sudden biomechanical leap forward. In reality, **1 March 2026** was the day I paired a **Garmin HRM-600 chest strap** (`88` runs) in place of wrist accelerometer estimates (`101` runs). Fitting a smooth spline with a step at the switch isolates an instant **`−0.77 cm` `[−1.00, −0.54]` sensor offset** (`−0.81%` vertical ratio). Ground contact time (`GCT`) was `94–98%` explained by `speed + cadence + climb` on both sensors, none of the five dynamics metrics correlated with morning HRV, RHR, or sleep (`all FDR ≥ 0.67`), and adding `cadence + GCT + VO` worsened held-out HR error (`4.45 → 4.87 bpm`). *(One real biomechanical change did survive sensor controls: cadence at 5:00/km stepped up by ~3–4 spm in mid-2025 and stayed higher — and trailing 28-day running volume failed to explain it out of sample, leaving shoe rotation or workout mix as the likely culprit.)*

---

## 5. Concurrent training & recomposition: why waist and `kg/BW` beat body-fat formulas

Doubling running frequency while dropping ~`3.6 kg` of body weight (`71.5 → 67.8 kg`) and `6 cm` off the waist (`80.0 → 74.0 cm` across `326` tape measurements) alongside four climbing days a week is textbook territory for losing maximal strength.

![Relative barbell strength vs bodyweight and comparison of three waist-based body-fat formulas](attachments/analysis-05-concurrent-recomp.png)

Instead, absolute strength held its ceiling and relative strength hit all-time highs (**Panel A**):
- **Bench press** was the fourth metric in the entire 2026-vs-2025 weekly comparison to pass global BH-FDR (**`+5.2 kg` `[+2.3, +6.3]`** weekly best e1RM shift, $q = 0.031$), and session-median e1RMs rose across all three lifts (`Deadlift 176 → 183 kg`, `Squat 138 → 144 kg`, `Bench 105 → 111 kg`).
- At the end of October (`67.3–67.8 kg`), I matched my all-time **190 kg deadlift** and **150 kg squat** singles (`110 kg` bench vs June's `115 kg`), pushing bodyweight-normalised strength from **`2.66× → 2.81× BW` on deadlift** and **`2.10× → 2.23× BW` on squat**, alongside `+60–65 kg` weighted pull-ups (`~1.9× BW` total load), a bodyweight one-arm pull-up, and a 5-second unassisted one-arm hang on 20 mm. Keeping protein high (`167 g/day` median across `267` logged days in 2026, hitting the `≥ 140 g` floor on `88%` of days overall and `97%` in Oct–Nov) and alternating heavy low-rep blocks with 4-week higher-rep capacity blocks kept concurrent interference at bay.

**Why I stopped quoting formula "lean mass in kg" (`Panel B`):** the US Navy tape equation puts my autumn body fat around `10.5–11.0%`, whereas the published Relative Fat Mass (`RFM`) height-to-waist equation says `19.5%` — a nine-point gulf! To see why, I fitted a direct girth-to-DXA regression on **`5,642` men (`227` lean, active 25–45-year-olds) with whole-body Hologic DXA scans in NHANES 2011–2018** (`out-of-fold MAE = 2.20` percentage points). It lands right in the middle at **`~16.6%`**: `RFM` is scale-free so it penalises being `165 cm` tall at a given BMI, while `Navy` subtracts neck circumference and gets pulled down by a thick neck. More importantly, **all three curves drop in parallel by ~3.5–4 points across 2026 because all three are algebraic functions of the exact same `80 → 74 cm` waist series** — not three independent confirmations of tissue composition. Until an actual whole-body DXA scan anchors the intercept, raw waist (`cm`) and `kg lifted / kg bodyweight` are the honest numbers.

---

## 6. Climbing: split venue, angle, and block before naming a "weakness"

Climbing data is uniquely easy to misread unless you separate logging habits, environment, and problem selection first (**Panel A** below):

1. **Logging granularity shifts counts:** my median logged problems rose from `21/week` (2025) to `34/week` (2026) while actual climbing days stayed completely flat (`4 vs 4 days/week`), simply because in 2026 I started logging warm-ups (`32%` Grade 4 rows at Eden vs `4%` in 2025).
2. **Grading scale ≠ environment:** logging an indoor `Font 7A` boulder on a Glasgow guest-wall trip (`24 Nov`) looks like an outdoor PB (`6C+` on *The Mantelshelf* at Bowden Doors) unless `indoor` vs `outdoor` style is split separately from the Font scale.
3. **Self-selection bends the top of the pyramid:** across identifiable `40°` Kilter problems in 2026, distinct-problem send fraction drops smoothly from `V4` (`98%`, `169/173`) → `V5` (`90%`) → `V6` (`72%`) → `V7` (`47%`, `9/19`), and then jumps back *up* to **`75%` (`6/8`) at V8**! Limit V8s aren't easier than V7s — you just hand-pick V8 projects that suit your morphology and walk past the ones that don't.

![Kilter problem send rates showing limit self-selection and within-grade first-go feature contrasts](attachments/analysis-06-climbing-style.png)

To ask an unconfounded question about climbing style, you have to condition on **exact community grade** on a standardized wall (`338` unique `40°` Kilter problems, using a shortest-path sequence solver built over `66,005` community-graded board problems that prices hand span, extension beyond available feet, and leave-one-out hold difficulty; **Panel B**):

- **What hurts my flash odds at a given grade:** the **single most expensive crux move (`−0.51 SD` raw, $q = 0.0005$)** and **hand-to-hand span (`−0.38 SD`, $q = 0.001$)** lead the list, ahead of **average hold badness (`−0.42 SD`, $q = 0.0005$)** and **foot-conditioned reach (`−0.31 SD`, $q = 0.001$)**. At `165 cm`, raw reach between holds barely registers on its own; reach *when the footholds run out underneath you* is what makes a move expensive.
- **What helps my flash odds at a given grade:** **sustained move count (`+0.33 SD`, $q = 0.007$)** points firmly *right*. When two problems share the same V-grade, a longer 9–11 move sequence spreads difficulty across smaller moves and suits me noticeably better than a 4-move boulder crux.
- **Even "style traits" adapt when you target them:** in my first board block (`Mar–Jul`), hold badness looked like a glaring weakness (`−0.56 SD`). In the second block (`Jul–Sep`) I deliberately selected problems with `+0.40 SD` worse holds ($p = 0.006$): the hold-badness penalty temporarily vanished (`−0.12 SD`, $q = 0.81$), I flashed 4 of 7 recommended "bad-hold anti-style" V4 trainers, and by the autumn block (`Oct–Nov`) my **grade-matched V6 flash rate had jumped `+39 percentage points` over spring ($p = 0.015$)** — while style-matched recommendations produced `5/5` V6 flashes and `2/3` V8 sends in 3 tries each.

---

## Summary: mirages vs what held up

| What looked true at first glance | Why it failed the audit | What actually held up (`data through 30 Nov 2026`) |
| --- | --- | --- |
| *"Lower body weight strongly raises my baseline HRV (`ρ = −0.74`)"* | Autocorrelation (`n_eff = 6.5` in 2026); 5-year raw `ρ = −0.18` (`q = 0.61`, null) | **Acute `+1 kg` jumps above 30-day trend** (fluid/gut load) pair with **`−3 to −4 ms` HRV** (`n_eff = 374`, `q ≤ 0.005` in every window) |
| *"Hard lifting / running days tank next-night HRV"* | Observational folklore; normal sessions sit at `0 to +1 ms` | **Top-quintile calorie overload (`>3,090 kcal`)** drops next-night HRV **`−3.25 ms`** (`Q1–Q4` up to `3,075 kcal` are flat/positive) |
| *"Cold mornings lower my running HR (`−0.50 bpm/°C`)"* | Within-month temperature shuffle reproduced it → winter fitness confound | **Doubling run frequency (`1.5 → 3.3 d/wk`, `61%` Z1–Z2)** cut road pace at `145 bpm` by **`18 s/km`** (`5:17 → 4:59/km`) + `19:32` 5k / `41:54` 10k |
| *"Garmin wrist power & running dynamics track efficiency gains"* | Wrist power = `91–94%` pace × grade; Mar '26 VO drop = **`−0.77 cm` chest-strap step** | Both **worsen held-out HR CV error** (`+0.04` to `+0.42 bpm`); rejected from the app |
| *"Doubling running while cutting 3.6 kg will cost maximal strength"* | Assumed interference | **190 kg DL (`2.81× BW`) & 150 kg SQ (`2.23× BW`)** matched at `67.5 kg`; weekly Bench e1RM **`+5.2 kg` (`q = 0.031`)** |
| *"Three body-fat formulas corroborate exact lean-mass retention"* | Navy (`11%`), NHANES OLS (`16.6%`), and RFM (`19.5%`) all share the same waist input | **Waist fell `80 → 74 cm`** while lifts held; absolute BF% requires a real DXA anchor |
| *"Pooled send rate & Block-1 crimps define my climbing profile"* | Warm-up logging (`4% → 32%`) & V8 cherry-picking (`75%` vs `47%` at V7) | Within exact grade (`n = 338`), **single hardest move (`−0.51 SD`)** dominates; **longer move count (`+0.33 SD`)** helps; V6 flash rate rose **`+39 %-pts`** |

The biggest takeaway from turning research-grade scepticism onto my own logs is actually reassuring: **almost none of the fiddly biohacking variables mattered, and all of the boring structural ones did.** Showing up to run three or four times a week mostly easy, keeping protein steady, fuelling normal training up to ~3,000 kcal without blowing past into digestive overload, cycling 4-week volume and intensity blocks on the bar and the board, and checking sensor provenance before believing a trend line explained almost everything worth knowing.

Next on the measurement wish list are the two ground-truth anchors a watch and tape measure genuinely can't fake: a proper **laboratory $\dot{\text{V}}\text{O}_{2\max}$ + blood-lactate profile** (to see how close Garmin's `63` sits to reality and pin down LT1/LT2) and a **whole-body composition DXA scan**.
