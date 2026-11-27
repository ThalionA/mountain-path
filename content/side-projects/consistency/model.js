/* model.js — a toy of the training process: stimulus, fatigue, adaptation, decay.
 *
 * Pure functions, no DOM. Loads in the browser (window.TRAIN) and in node
 * (module.exports) so the behaviour can be checked headless.
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * WHY THIS IS THE SECOND VERSION
 *
 * The first version fixed the size of a session in absolute units and gave the
 * athlete a fixed ceiling. That version was wrong in a way worth recording: its
 * consistent athlete plateaued after EIGHT WEEKS and gained 13 % across the next
 * two years, because a session that never grows becomes a smaller and smaller
 * ask as you adapt. With nothing left to gain, missing sessions cost nothing,
 * and the page concluded that consistency barely matters — which was an artefact
 * of the missing mechanism, not a finding.
 *
 * The missing mechanism is progressive overload, and it runs both ways: your
 * capacity for training grows as you train, and what counts as "a session" grows
 * with it. So this version is written in RELATIVE terms throughout.
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * THE MODEL
 *
 *   capacity C   what you can currently handle. The headline quantity.
 *   fatigue  h   in units of sessions — h = 1 is "one normal session ago".
 *
 *   Every day:
 *     h ← h · exp(−1/τ_h)                        fatigue clears in days
 *     C ← C_floor + (C − C_floor) · exp(−1/τ_d)  capacity leaks when unused
 *
 *   A session asks for absolute work w, but what matters is what w is relative
 *   to what you can currently handle:
 *     demand    = w / C
 *     h        ← h + demand
 *     readiness = exp(−h / H_ref)                you adapt poorly when wrecked
 *     C        ← C + γ · C · demand · readiness · (1 − C/C_max)
 *
 *   The `· C` is the compounding the first version lacked: a fitter athlete's
 *   normal session is objectively bigger, so it moves them further. The last
 *   term is the genetic ceiling, years away rather than weeks.
 *
 *     form = C · (1 − h/H_form)                  what you could show today
 *
 * HOW BIG IS "A SESSION"? Two answers, and the difference is the point:
 *   'progressive' — you train relative to what you can do TODAY, so sessions
 *                   grow as you do and demand stays where you can use it.
 *   'fixed'       — you train the numbers you trained before. After a layoff
 *                   that is more than you can currently handle: demand climbs
 *                   past 1, fatigue spikes, and the injury draw turns against
 *                   you. This is how people actually get hurt coming back.
 *
 * Banister's fitness–fatigue model (Banister 1975; Calvert et al. 1976) is the
 * ancestor, but the multiplicative growth, the relative demand and the ceiling
 * are additions; the plain linear model has neither an optimal frequency nor any
 * way to overtrain.
 *
 * Still a caricature: no idea what kind of training you did, no sleep, no food,
 * no age, no skill — and skill is most of what improves in a technical sport.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.TRAIN = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const DEFAULTS = {
    tauH: 3.5,       // days — fatigue clears
    tauD: 110,       // days — capacity leaks when unused
    Href: 3.0,       // fatigue (in sessions) at which adaptation falls to 1/e
    Hform: 9,        // fatigue at which you could show nothing at all
    gamma: 0.055,    // how strongly one session moves capacity
    C0: 100,         // where an untrained person starts
    Cfloor: 100,     // capacity never falls below untrained
    Cbase: 170,      // the ceiling you have before you have earned any of it
    Kmax: 150,       // the most the ceiling can be raised by years of training
    tauK: 800,       // days — an earned ceiling leaks away over years, not months
    mu: 0.075,       // how fast holding form raises the ceiling
    hurtAt: 1.4,     // demand above this is more than you are prepared for
    hurtRisk: 0,     // daily chance of a setback when overreached (0 = off)
    hurtDays: 14,    // how long a setback costs you
  };

  function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; }; }

  /* Run a programme.
   *   plan: array of daily RELATIVE intensities (0 = rest, 1 = a normal session).
   *   opts: overrides, plus { mode: 'progressive' | 'fixed', seed }.
   */
  function simulate(plan, opts = {}) {
    const P = { ...DEFAULTS, ...opts };
    const mode = opts.mode || 'progressive';
    const dH = Math.exp(-1 / P.tauH), dD = Math.exp(-1 / P.tauD), dK = Math.exp(-1 / P.tauK);
    const rand = rng(opts.seed || 1);
    const start = opts.startC != null ? opts.startC : P.C0;
    let C = start, h = 0, hurtLeft = 0, K = opts.startK || 0;   // K = ceiling earned so far
    let anchor = C;                       // what "a normal session" meant at your best
    const n = plan.length;
    const out = { C: new Float64Array(n), h: new Float64Array(n), form: new Float64Array(n), ceiling: new Float64Array(n),
      work: new Float64Array(n), demand: new Float64Array(n), setbacks: [], P, mode };
    let totalWork = 0, sessions = 0, sumDemand = 0, peakC = C;
    for (let i = 0; i < n; i++) {
      h *= dH;
      C = P.Cfloor + (C - P.Cfloor) * dD;
      /* The ceiling is EARNED. Holding a high fraction of it raises it, slowly, and it
       * leaks away over years rather than months. Without this every athlete training
       * the same number of days a week converges on the same capacity no matter what
       * their history was — which would mean consistency could only ever change the
       * journey and never the destination. It does not: years of turning up buy you a
       * higher ceiling, and that is the part you cannot cram. */
      const Cmax = P.Cbase + K;
      K += P.mu * (C / Cmax) * Math.max(0, 1 - K / P.Kmax); K *= dK;
      let r = plan[i];
      if (hurtLeft > 0) { r = 0; hurtLeft--; }
      if (r > 0) {
        const w = r * (mode === 'fixed' ? anchor : C);
        const demand = w / C;
        h += demand;
        const readiness = Math.exp(-h / P.Href);
        C += P.gamma * C * demand * readiness * Math.max(0, 1 - C / Cmax);
        totalWork += w; sessions++; sumDemand += demand;
        out.work[i] = w; out.demand[i] = demand;
        if (P.hurtRisk > 0 && hurtLeft === 0 && demand > P.hurtAt) {
          if (rand() < P.hurtRisk * (demand - P.hurtAt)) { hurtLeft = P.hurtDays; out.setbacks.push(i); }
        }
      }
      if (C > peakC) { peakC = C; anchor = C; }
      out.C[i] = C; out.h[i] = h; out.ceiling[i] = Cmax; out.form[i] = C * Math.max(0, 1 - h / P.Hform);
    }
    out.finalC = C; out.peakC = peakC; out.finalK = K; out.finalCeiling = P.Cbase + K;
    out.totalWork = totalWork; out.sessions = sessions;
    out.meanDemand = sessions ? sumDemand / sessions : 0;
    out.gain = C - start;
    let m = Infinity; const from = Math.min(56, Math.floor(n * 0.2));
    for (let i = from; i < n; i++) if (out.C[i] < m) m = out.C[i];
    out.floorC = Number.isFinite(m) ? m : C;
    out.setbackCount = out.setbacks.length;
    let hr = h; for (let i = 0; i < 7; i++) hr *= dH;
    out.rested = C * Math.max(0, 1 - hr / P.Hform);
    out.peakFatigue = n ? Math.max(...out.h) : 0;
    return out;
  }

  /* ---------------------------------------------------------- schedules */

  function evenWeek(perWeek) {
    const days = [0, 0, 0, 0, 0, 0, 0];
    if (perWeek <= 0) return days;
    for (let i = 0; i < perWeek; i++) days[Math.round(i * 7 / perWeek) % 7] = 1;
    return days;
  }

  /* A daily plan of relative intensities.
   *   intensity  how hard a normal session is (1 = a normal hard session)
   *   ramp       intensity multiplier per week
   *   adherence  fraction of sessions actually done
   *   offSpell   0 → misses land independently; > 0 → they arrive in spells of
   *              that many DAYS, laid down as an exact quota
   */
  function programme(o) {
    const { weeks = 26, perWeek = 4, intensity = 1, adherence = 1, ramp = 0,
      seed = 1, breakWeeks = 0, breakAt = 0, offSpell = 0, maxIntensity = 3 } = o;
    const rand = rng(seed);
    const totalDays = weeks * 7;
    const bursty = offSpell > 0 && adherence < 1;
    const offDay = new Uint8Array(totalDays);
    if (bursty) {
      const need = Math.round((1 - adherence) * totalDays);
      let placed = 0, guard = 0;
      while (placed < need && guard++ < 20000) {
        const s = Math.floor(rand() * totalDays);
        const e = Math.min(totalDays, s + Math.min(offSpell, need - placed));
        for (let i = s; i < e; i++) if (!offDay[i]) { offDay[i] = 1; placed++; }
      }
    }
    const pattern = evenWeek(perWeek);
    const plan = new Array(totalDays).fill(0);
    let day = 0;
    for (let w = 0; w < weeks; w++) {
      const bw = Math.min(breakWeeks, Math.max(0, weeks - 1 - breakAt));
      const onPlannedBreak = bw > 0 && w >= breakAt && w < breakAt + bw;
      const r = Math.min(maxIntensity, intensity * Math.pow(1 + ramp, w));
      for (let d = 0; d < 7; d++, day++) {
        if (!pattern[d] || onPlannedBreak) continue;
        const doIt = bursty ? !offDay[day] : (rand() < adherence);
        if (doIt) plan[day] = r;
      }
    }
    return plan;
  }

  /* ---------------------------------------------------------- experiments */

  function frequencySweep(o = {}) {
    const rows = [];
    for (let f = 1; f <= 7; f++) {
      const r = simulate(programme({ ...o, perWeek: f }), o);
      rows.push({ perWeek: f, work: r.totalWork, C: r.finalC, rested: r.rested, peakFatigue: r.peakFatigue });
    }
    return rows;
  }

  function intensitySweep(o = {}, levels = [0.4, 0.6, 0.8, 1.0, 1.2, 1.5, 1.8, 2.2]) {
    return levels.map(intensity => {
      const r = simulate(programme({ ...o, intensity }), o);
      return { intensity, C: r.finalC, rested: r.rested, work: r.totalWork, peakFatigue: r.peakFatigue };
    });
  }

  return { DEFAULTS, simulate, programme, evenWeek, frequencySweep, intensitySweep, rng };
});
