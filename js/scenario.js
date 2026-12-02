// Scenario simulator: Bull / Base / Bear for the next 1-4 weeks, from rules, not predictions.
// - Zones: sized by volatility. sigma = daily close-to-close volatility x sqrt(days); Base = price +/- 0.5 sigma,
//   Bull above, Bear below. ATR(14) sets the stops.
// - Odds: 10,000 replays of the coming days drawn from the asset's own last ~250 daily moves (the
//   Time Machine idea from day-trader-skill), seed 19, so they always add up to 100%.
// - Tilt: the trend bias of the playbooks and the 20-day buy/sell pressure move at most 10 points
//   between Bull and Bear. Shown next to the untilted odds: it is a rule of thumb, not a measured edge.
// - Setups: day-trader-skill's daily scan (20-day closing-high breakout, bull flag, reclaimed 20-day
//   average, oversold, oversold bounce). Stops: 2 x ATR (Seykota) or just under support.
// - Catalysts: dated events only (Fed, CPI, jobs, China data, earnings), worded as conditions,
//   following trader-skill's news rule: report what is scheduled, never say what the price will do.
(function (g) {
  'use strict';
  const { atr, sma, rsi } = Ind;
  const DAY = 864e5;
  const iso = t => new Date(t).toISOString().slice(0, 10);
  // Official BLS release schedule (bls.gov/schedule, read 2026-12-02). Dates after the last one are not loaded.
  const US_DATA = [
    ['2026-12-04', 'jobs', 'US jobs report (November)'], ['2026-12-10', 'cpi', 'US CPI (November)'],
    ['2027-01-08', 'jobs', 'US jobs report (December)'], ['2027-01-13', 'cpi', 'US CPI (December)'],
    ['2027-02-05', 'jobs', 'US jobs report (January)'], ['2027-02-11', 'cpi', 'US CPI (January)'],
    ['2027-03-05', 'jobs', 'US jobs report (February)'], ['2027-03-10', 'cpi', 'US CPI (February)'],
    ['2027-04-02', 'jobs', 'US jobs report (March)'], ['2027-04-13', 'cpi', 'US CPI (March)'],
  ];
  const US_DATA_UNTIL = '2027-04-13';
  const CHINA = /^(BABA|BIDU|PDD|NIO|JD|LI|XPEV|FXI|KWEB|MCHI|USDCNH|XCUUSD|COPPER|HG1!)$/;

  function kindOf(tv, src) {
    const tk = (tv.split(':').pop() || '').toUpperCase();
    if (src === 'binance' && !/^PAXG/.test(tk)) return 'crypto';
    if (/^(XAU|XAG|XPT|XPD|XCU)USD$|^(GOLD|SILVER|COPPER|PAXG)|^(GLD|SLV|IAU|GDX)$/.test(tk)) return 'metal';
    if (/^[A-Z]{6}$/.test(tk) && /^(FX|OANDA|FX_IDC|FOREXCOM|FXCM|SAXO|PEPPERSTONE)$/.test(tv.split(':')[0])) return 'fx';
    if (/^(SPX|SPXUSD|NSXUSD|NDX|DJI|US500|DXY|VIX|SPY|QQQ|DIA|IWM)$/.test(tk)) return 'index';
    return 'stock';
  }

  // day-trader-skill trader-scanner find_setups, on completed daily closes
  function setups(closes) {
    const c = closes;
    if (c.length < 30) return [];
    const last = c[c.length - 1], prev = c[c.length - 2];
    const hi20 = Math.max(...c.slice(-21, -1));
    const ma20 = c.slice(-20).reduce((a, b) => a + b, 0) / 20, ma20p = c.slice(-21, -1).reduce((a, b) => a + b, 0) / 20;
    const run = c[c.length - 6] / c[c.length - 16] - 1;
    const rng5 = (Math.max(...c.slice(-5)) - Math.min(...c.slice(-5))) / last;
    const r = rsi(c), rp = rsi(c.slice(0, -1));
    const out = [];
    if (last > hi20) out.push(['breakout_20d', '20-day closing-high breakout', 'up']);
    if (run > 0.10 && rng5 < 0.05) out.push(['bull_flag', 'bull flag', 'up']);
    if (prev < ma20p && last > ma20) out.push(['reclaim_ma20', 'reclaimed the 20-day average', 'up']);
    if (r != null && r < 30) out.push(['oversold', `oversold (RSI ${Math.round(r)})`, 'flat']);
    if (rp != null && rp < 30 && last > prev) out.push(['oversold_bounce', 'oversold bounce', 'up']);
    return out;
  }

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
  const q = (a, p) => a[Math.min(a.length - 1, Math.max(0, Math.floor(p * a.length)))];

  // Whole-number percentages that add up to exactly 100 (largest remainder).
  function to100(xs) {
    const raw = xs.map(x => x * 100), fl = raw.map(Math.floor);
    let left = 100 - fl.reduce((a, b) => a + b, 0);
    raw.map((x, i) => [x - fl[i], i]).sort((a, b) => b[0] - a[0]).forEach(([, i]) => { if (left > 0) { fl[i]++; left--; } });
    return fl;
  }

  // Events inside the window, worded per asset kind. fomc: [[iso date of decision, label]]
  function events(kind, tk, from, to, fomc, earn) {
    const inWin = d => d > from && d <= to;
    const ev = [];
    for (const [d, label] of fomc) if (inWin(d)) ev.push({ d, type: 'fed', label: `Fed decision (${label})` });
    for (const [d, type, label] of US_DATA) if (inWin(d)) ev.push({ d, type, label });
    if (kind === 'metal' || CHINA.test(tk)) {
      // NBS has not published its 2027 calendar yet: its usual timing, marked approximate
      for (let t = Date.parse(from); t <= Date.parse(to) + 31 * DAY; t += 28 * DAY) {
        const y = new Date(t).getUTCFullYear(), m = new Date(t).getUTCMonth();
        const cpi = iso(Date.UTC(y, m, 9)), pmi = iso(Date.UTC(y, m + 1, 0));
        if (inWin(cpi) && !ev.some(e => e.d === cpi && e.type === 'cn-cpi')) ev.push({ d: cpi, type: 'cn-cpi', label: 'China CPI (usually around the 9th)', approx: true });
        if (inWin(pmi) && !ev.some(e => e.d === pmi && e.type === 'cn-pmi')) ev.push({ d: pmi, type: 'cn-pmi', label: 'China official PMI (usually the last day of the month)', approx: true });
      }
    }
    if (kind === 'stock' && earn && earn.next && inWin(earn.next)) ev.push({ d: earn.next, type: 'earn', label: `Earnings${earn.estimated ? ' (date estimated)' : ''}`, approx: earn.estimated });
    return ev.sort((a, b) => a.d < b.d ? -1 : 1);
  }

  // How each event would read in each scenario, for this kind of asset.
  function triggerText(ev, side, kind) {
    const risk = kind !== 'fx';
    const t = {
      fed: { up: risk ? 'a dovish Fed (a cut, or signals of more)' : 'a Fed surprise in its favour', down: risk ? 'a hawkish Fed (no cut, or fewer cuts signalled)' : 'a Fed surprise against it', base: 'a Fed decision in line with expectations' },
      cpi: { up: 'a softer-than-expected CPI (lower yields' + (kind === 'metal' ? ', weaker dollar' : '') + ')', down: 'a hotter-than-expected CPI (higher yields)', base: 'CPI close to forecasts' },
      jobs: { up: 'a cooler jobs report that keeps rate cuts in play', down: 'a jobs report hot enough to push yields up', base: 'a jobs report near forecasts' },
      'cn-cpi': { up: 'firmer China prices or stimulus news', down: 'China deflation worries', base: 'China data near forecasts' },
      'cn-pmi': { up: 'a China PMI back above 50 (expansion)', down: 'a China PMI below 50 (contraction)', base: 'a China PMI near forecasts' },
      earn: { up: 'earnings that beat and raise guidance', down: 'an earnings miss or weak guidance', base: 'earnings close to forecasts' },
    }[ev.type];
    const day = new Date(ev.d + 'T12:00:00Z').toLocaleDateString(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC' });
    const tag = { fed: 'Fed', cpi: 'US CPI', jobs: 'Jobs', 'cn-cpi': 'China CPI', 'cn-pmi': 'China PMI', earn: 'Earnings' }[ev.type];
    return { when: `${ev.approx ? '~' : ''}${day}`, tag, text: t[side], title: ev.label };
  }

  // bars: daily, oldest first, last one may be today's unfinished bar. a: Ind.analyse output.
  function build({ tv, bars, src, a, weeks, fomc, earn, now = Date.now() }) {
    if (!bars || bars.length < 60) throw new Error('Not enough daily history (needs 60 days).');
    const kind = kindOf(tv, src), tk = tv.split(':').pop().toUpperCase();
    const P = bars[bars.length - 1].c;
    const done = bars.slice(0, -1); // completed days, for setups and levels
    const A = atr(bars, 14).pop();
    const days = kind === 'crypto' ? weeks * 7 : weeks * 5;
    const c = bars.map(b => b.c), rets = [];
    for (let i = Math.max(1, c.length - 250); i < c.length; i++) if (c[i] > 0 && c[i - 1] > 0) rets.push(Math.log(c[i] / c[i - 1]));
    // Zones use close-to-close volatility of the last 60 days; ATR (the full daily range) also counts
    // intraday and overnight wicks, which would make every range too wide. ATR still sets the stops.
    const r60 = rets.slice(-60), mu = r60.reduce((x, y) => x + y, 0) / r60.length;
    const dvol = Math.sqrt(r60.reduce((x, y) => x + (y - mu) ** 2, 0) / (r60.length - 1));
    const sigma = P * dvol * Math.sqrt(days);
    const baseLo = P - 0.5 * sigma, baseHi = P + 0.5 * sigma;

    // replays of the coming days from the last ~250 daily moves
    const R = rng(19), N = 10000, ends = new Float64Array(N);
    for (let n = 0; n < N; n++) { let s = 0; for (let k = 0; k < days; k++) s += rets[Math.floor(R() * rets.length)]; ends[n] = P * Math.exp(s); }
    const bull = [], base = [], bear = [];
    for (const e of ends) (e > baseHi ? bull : e < baseLo ? bear : base).push(e);
    [bull, base, bear].forEach(z => z.sort((x, y) => x - y));
    const raw = to100([bull.length / N, base.length / N, bear.length / N]);

    // tilt from the playbooks' trend bias and the 20-day pressure, at most 10 points
    const bias = a && a.bias ? a.bias.score : 0;
    const s20 = a && a.pressure ? a.pressure.s20 : null;
    const press = s20 == null ? 0 : Math.max(-1, Math.min(1, (s20 - 0.5) / 0.1));
    let tilt = Math.round(10 * Math.max(-1, Math.min(1, 0.6 * bias + 0.4 * press)));
    tilt = tilt > 0 ? Math.min(tilt, raw[2] - 1) : Math.max(tilt, -(raw[0] - 1));
    const prob = [raw[0] + tilt, raw[1], raw[2] - tilt];

    // levels
    const highs = done.map(b => b.h), lows = done.map(b => b.l), closes = done.map(b => b.c);
    const hi20 = Math.max(...highs.slice(-20)), lo20 = Math.min(...lows.slice(-20));
    const hi52 = Math.max(...highs.slice(-250)), lo52 = Math.min(...lows.slice(-250));
    const m50 = sma(c, 50).pop(), m200 = c.length >= 200 ? sma(c, 200).pop() : null;
    const named = [[lo20, '20-day low'], [hi20, '20-day high'], [m50, '50-day average'], [m200, '200-day average'], [lo52, '52-week low'], [hi52, '52-week high']].filter(x => x[0] != null && isFinite(x[0]));
    const below = named.filter(x => x[0] < P).sort((x, y) => y[0] - x[0]), above = named.filter(x => x[0] > P).sort((x, y) => x[0] - y[0]);
    const sup = below[0] || null, res = above[0] || null;
    // Seykota 2 x ATR, or just under support when support is closer than that
    const stop = sup && sup[0] > P - 2 * A ? sup[0] - 0.25 * A : P - 2 * A;
    const stopWhy = sup && sup[0] > P - 2 * A ? `just under support (${sup[1]})` : '2 × ATR below the price (Seykota)';

    // volume: last 5 days against the 50-day average (completed days)
    const vol = done.map(b => b.qv != null ? b.qv : b.v);
    const v5 = vol.slice(-5).reduce((x, y) => x + y, 0) / 5, v50 = vol.slice(-50).reduce((x, y) => x + y, 0) / Math.min(50, vol.length);
    const volRatio = v50 > 0 ? v5 / v50 : null;

    const today = iso(now), to = iso(now + weeks * 7 * DAY);
    const ev = events(kind, tk, today, to, fomc, earn);
    const st = setups(closes);
    const zone = (z, fallback) => z.length ? { mid: q(z, 0.5), lo: q(z, 0.25), hi: q(z, 0.75) } : fallback;
    const pct = x => (x / P - 1) * 100;

    const trig = side => {
      const list = ev.map(e => triggerText(e, side, kind));
      if (side === 'up') st.filter(s => s[2] === 'up').forEach(s => list.push({ tag: 'Setup', text: `follow-through on the ${s[1]}` }));
      if (side === 'down' && st.some(s => s[0] === 'oversold')) list.push({ tag: 'Setup', text: 'selling that keeps it oversold' });
      if (!list.length) list.push({ tag: 'Price', text: side === 'base' ? 'no scheduled catalyst in this window: drift within the range' : side === 'up' ? 'buyers keeping control (no scheduled catalyst in this window)' : 'sellers taking control (no scheduled catalyst in this window)' });
      return list;
    };
    const fmtLvl = x => `${Ind.fmt(x[0])} (${x[1]})`;
    const levels = { support: sup, resistance: res, stop, stopWhy };
    return {
      tv, kind, price: P, atr: A, atrPct: A / P * 100, volPct: dvol * 100, days, weeks, to, sigma, setups: st, events: ev, volRatio,
      tilt, raw, bias, s20, rets: rets.length, usUntil: US_DATA_UNTIL,
      scenarios: [
        { key: 'bull', name: 'Bull', arrow: '▲', p: prob[0], ...zone(bull, { mid: P + sigma, lo: baseHi, hi: P + 1.5 * sigma }),
          trigger: trig('up'), levels, invalid: `a daily close below ${fmtLvl(sup && sup[0] > baseLo ? sup : [baseLo, 'bottom of the base range'])}`, pct },
        { key: 'base', name: 'Base', arrow: '●', p: prob[1], mid: q(base, 0.5) || P, lo: baseLo, hi: baseHi,
          trigger: trig('base'), levels, invalid: `a daily close outside ${Ind.fmt(baseLo)} – ${Ind.fmt(baseHi)}`, pct },
        { key: 'bear', name: 'Bear', arrow: '▼', p: prob[2], ...zone(bear, { mid: P - sigma, lo: P - 1.5 * sigma, hi: baseLo }),
          trigger: trig('down'), levels, invalid: `a daily close above ${fmtLvl(res && res[0] < baseHi ? res : [baseHi, 'top of the base range'])}`, pct },
      ],
    };
  }

  g.Scn = { build, setups, to100, kindOf, US_DATA_UNTIL };
})(window);
