// Day-trade tools, ported from the open-source day-trader-skill (MIT, github.com/Jakeschincariol/day-trader-skill):
// the opening-range breakout rule (trader-scanner / trader-entry), the exit plan (trader-exit) and the
// Time Machine replays (trader-timemachine). US stocks only: the rules need the 9:30-16:00 New York session.
// Bars: [{d: 'YYYY-MM-DD', m: minutes after midnight New York time, o, h, l, c, v}] oldest first, 5-minute.
(function (g) {
  'use strict';
  const OPEN = 9 * 60 + 30;
  const SESSION_BARS = 78;      // 9:30 to 16:00
  const MIN_SESSIONS = 20;
  const COIN_FLIP = 0.05, STRONG = 0.15, MANY_NEITHER = 0.40;
  // 1:00 p.m. closes, from the skill (nyse.com/markets/hours-calendars)
  const EARLY_CLOSE = { '2026-11-27': 'day after Thanksgiving', '2026-12-24': 'Christmas Eve', '2027-11-26': 'day after Thanksgiving' };
  // Full-day closures, from the skill (trader-alerts). Sources that trade around the clock have bars on these days.
  const HOLIDAYS = new Set(['2026-01-01', '2026-01-19', '2026-02-16', '2026-04-03', '2026-05-25', '2026-06-19', '2026-07-03', '2026-09-07',
    '2026-11-26', '2026-12-25', '2027-01-01', '2027-01-18', '2027-02-15', '2027-03-26', '2027-05-31', '2027-06-18', '2027-07-05',
    '2027-09-06', '2027-11-25', '2027-12-24']);
  const tradingDay = d => { const w = new Date(d + 'T12:00:00Z').getUTCDay(); return w > 0 && w < 6 && !HOLIDAYS.has(d); };
  const US_EX = ['NASDAQ', 'NYSE', 'AMEX', 'ARCA', 'NYSEARCA', 'BATS', 'CBOE'];

  // The rules only make sense for US-listed stocks and ETFs.
  function isUS(tv) {
    const [ex, tk] = tv.includes(':') ? tv.toUpperCase().split(':') : ['', tv.toUpperCase()];
    return US_EX.includes(ex) && /^[A-Z][A-Z0-9.]{0,9}$/.test(tk);
  }

  // New York wall clock, whatever the viewer's time zone.
  function nyNow(t = Date.now()) {
    const p = {};
    for (const x of new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(t)) p[x.type] = x.value;
    return { d: `${p.year}-${p.month}-${p.day}`, m: (+p.hour % 24) * 60 + +p.minute };
  }
  const clock = m => `${(Math.floor(m / 60) % 12) || 12}:${String(m % 60).padStart(2, '0')} ${m < 720 ? 'AM' : 'PM'}`;
  const dayLabel = d => new Date(d + 'T12:00:00Z').toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' });
  function lastSlot(d) { return (EARLY_CLOSE[d] ? (13 * 60 - OPEN) / 5 : SESSION_BARS) - 1; }
  const r2 = x => Math.round(x * 100) / 100;
  const centsDown = x => Math.floor(Math.round(x * 1e6) / 1e4) / 100;

  // Regular-session bars on the 5-minute grid that are complete now, split by day: {date: [bar with .s slot]}.
  function sessions(bars, now = nyNow()) {
    const days = {};
    for (const b of bars) {
      const s = (b.m - OPEN) / 5;
      if (!Number.isInteger(s) || s < 0 || s > lastSlot(b.d) || !tradingDay(b.d)) continue;
      if (b.d > now.d || (b.d === now.d && b.m + 5 > now.m)) continue; // still forming
      (days[b.d] = days[b.d] || []).push(Object.assign({ s }, b));
    }
    for (const d in days) days[d].sort((a, b) => a.s - b.s);
    return days;
  }

  // Opening-range breakout on one session (long side, as in the skill):
  // range = first n bars, trigger = first completed bar to CLOSE above the range high.
  function orb(D, n = 3) {
    if (!D || D.length < n) return { state: 'forming', bars: D ? D.length : 0 };
    if (D.some((b, i) => b.s !== i)) return { state: 'gaps' }; // a missing bar is a halt or no trading
    const rng = D.slice(0, n);
    const oh = Math.max(...rng.map(b => b.h)), ol = Math.min(...rng.map(b => b.l));
    const base = { oh: r2(oh), ol: r2(ol), mid: (oh + ol) / 2, n, lastBar: D[D.length - 1] };
    for (let k = n; k < D.length; k++) {
      if (D[k].c > oh) return Object.assign(base, { state: 'triggered', k, price: r2(D[k].c), at: D[k].m + 5, pct: (D[k].c / oh - 1) * 100 });
    }
    const c = D[D.length - 1].c;
    if (D.length === n) return Object.assign(base, { state: 'range', price: c });
    return Object.assign(base, { state: c < ol ? 'below' : 'waiting', price: c, gap: (oh / c - 1) * 100 });
  }

  // The exit plan from trader-exit's defaults: stop at the range midpoint (rounded down to the cent), target at R times the risk.
  function plan(hit, rTarget = 2) {
    const entry = hit.price, stop = centsDown(hit.mid), risk = entry - stop;
    if (!(risk > 0)) return null;
    return { entry, stop, target: r2(entry + rTarget * risk), risk: r2(risk), rTarget };
  }

  // Small seeded generator so the same plan and data give the same numbers.
  function rng(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const pct = (a, q) => a[Math.min(a.length - 1, Math.floor(q * a.length))];
  const mean = a => a.reduce((s, x) => s + x, 0) / a.length;

  // Time Machine. p = {date, k (entry bar slot), entry, stop, target, orBars, rTarget}.
  // 1. Pool: every full past session's bar i as (o,h,l,c) / bar i-1's close.
  // 2. Each replay walks bars k+1..last from the entry price, drawing bar i from slots i±2.
  //    The stop is checked before the target inside a bar (the conservative call).
  // 3. History: the same opening-range rule re-run on every past full session.
  function timeMachine(bars, p, { replays = 10000, seed = 19, window = 2, now, minSessions = MIN_SESSIONS } = {}) {
    const days = sessions(bars, now);
    const full = Object.keys(days).filter(d => d < p.date && days[d].length === SESSION_BARS).sort().map(d => [d, days[d]]);
    if (full.length < minSessions) throw new Error(`Only ${full.length} full past sessions in the data; the Time Machine needs at least ${minSessions}.`);
    const last = lastSlot(p.date);
    if (!(p.k >= 0 && p.k < last)) throw new Error('The entry time must be after 9:30 AM and before the close.');
    const risk = p.entry - p.stop;
    if (!(risk > 0)) throw new Error('The stop must be below the entry (this rule is long only).');
    if (!(p.target > p.entry)) throw new Error('The target must be above the entry.');
    const rAtTarget = Math.round((p.target - p.entry) / risk * 1e4) / 1e4;

    const pool = Array.from({ length: SESSION_BARS }, () => []);
    for (const [, D] of full) for (let i = 1; i < SESSION_BARS; i++) {
      const pc = D[i - 1].c;
      pool[i].push([D[i].h / pc, D[i].l / pc, D[i].c / pc]);
    }
    const rand = rng(seed);
    const slot = i => window ? Math.min(SESSION_BARS - 1, Math.max(1, i + Math.floor(rand() * (2 * window + 1)) - window)) : i;
    let target = 0, stop = 0, green = 0;
    const closes = new Float64Array(replays), Rs = new Float64Array(replays);
    for (let n = 0; n < replays; n++) {
      let px = p.entry, out = null;
      for (let i = p.k + 1; i <= last; i++) {
        const pl = pool[slot(i)];
        const [h, l, c] = pl[Math.floor(rand() * pl.length)];
        if (!out) { if (px * l <= p.stop) out = 'stop'; else if (px * h >= p.target) out = 'target'; }
        px *= c;
      }
      closes[n] = px;
      if (out === 'target') { target++; green++; Rs[n] = rAtTarget; }
      else if (out === 'stop') { stop++; Rs[n] = -1; }
      else { if (px > p.entry) green++; Rs[n] = (px - p.entry) / risk; }
    }
    const srt = Array.from(closes).sort((a, b) => a - b);
    const mc = {
      replays, seed, sessions: full.length, from: full[0][0], to: full[full.length - 1][0], until: clock(OPEN + 5 * (last + 1)),
      p_target: target / replays, p_stop: stop / replays, p_neither: (replays - target - stop) / replays, p_green: green / replays,
      avg_R: mean(Rs), r_at_target: rAtTarget, close_p5: pct(srt, 0.05), close_med: pct(srt, 0.5), close_p95: pct(srt, 0.95),
    };
    mc.history = history(full, p.orBars || 3, p.rTarget || rAtTarget, last);
    mc.verdict = verdict(mc);
    mc.notes = notes(mc);
    return mc;
  }

  function history(full, n, rTarget, last) {
    const trades = [];
    for (const [d, D] of full) {
      const hit = orb(D.slice(0, last + 1), n);
      if (hit.state !== 'triggered') continue;
      const pl = plan(hit, rTarget);
      if (!pl) continue;
      let out = null;
      for (const b of D.slice(hit.k + 1, last + 1)) {
        if (b.l <= pl.stop) { out = 'stop'; break; }
        if (b.h >= pl.target) { out = 'target'; break; }
      }
      const cl = D[last].c, risk = pl.entry - pl.stop;
      trades.push({ d, out: out || 'close', R: out === 'target' ? (pl.target - pl.entry) / risk : out === 'stop' ? -1 : (cl - pl.entry) / risk });
    }
    return {
      sessions: full.length, triggered: trades.length,
      target: trades.filter(t => t.out === 'target').length, stop: trades.filter(t => t.out === 'stop').length,
      close: trades.filter(t => t.out === 'close').length, avg_R: trades.length ? mean(trades.map(t => t.R)) : null,
    };
  }

  // The target's share of replays that hit one side, against the share that breaks even at the target's R.
  function lean(mc) {
    const { p_target: pt, p_stop: ps } = mc;
    if (pt + ps <= 0) return null;
    const r = mc.r_at_target || 1, share = pt / (pt + ps), even = 1 / (1 + r);
    return [share - even, share, even];
  }
  function verdict(mc) {
    const lv = lean(mc);
    if (!lv) return { state: 'flat', head: 'No side reached', text: `No replay reached the target or the stop by ${mc.until}: the price at ${mc.until} decides every one.` };
    const [d, share, even] = lv;
    const oneR = Math.abs(mc.r_at_target - 1) < 0.005;
    const head = Math.abs(d) < COIN_FLIP ? (oneR ? 'Close to a coin flip' : 'Close to break-even')
      : Math.abs(d) < STRONG ? (d > 0 ? 'Leans toward the target' : 'Leans toward the stop')
      : (d > 0 ? 'Strongly toward the target' : 'Strongly toward the stop');
    const state = Math.abs(d) < COIN_FLIP ? 'flat' : d > 0 ? 'up' : 'down';
    const odds = `target first ${(100 * mc.p_target).toFixed(1)}% vs stop first ${(100 * mc.p_stop).toFixed(1)}%`;
    return { state, head, text: oneR ? `${odds}.`
      : `At ${+mc.r_at_target.toFixed(2)}R the target has to come first in ${Math.round(100 * even)}% of the replays that hit one side to break even; it did in ${Math.round(100 * share)}% (${odds}).` };
  }
  function notes(mc) {
    const out = [], lv = lean(mc);
    if (mc.p_neither > MANY_NEITHER && lv) out.push(`${(100 * mc.p_neither).toFixed(1)}% of the replays hit neither by ${mc.until}; the price at ${mc.until} decides those.`);
    if (lv && Math.abs(lv[0]) >= COIN_FLIP && mc.avg_R && (mc.avg_R > 0) !== (lv[0] > 0)) out.push(`Average R is ${mc.avg_R > 0 ? '+' : ''}${mc.avg_R.toFixed(3)} all the same: the replays that hit neither pull it the other way.`);
    return out;
  }

  g.DT = { OPEN, SESSION_BARS, EARLY_CLOSE, MIN_SESSIONS, isUS, nyNow, clock, dayLabel, sessions, orb, plan, timeMachine, lastSlot };
})(window);
