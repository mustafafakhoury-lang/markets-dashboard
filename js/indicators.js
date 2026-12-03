// Indicator maths and simplified trader playbooks.
// Bars: [{t, o, h, l, c, v, tb?}] oldest first. tb = taker-buy volume (crypto only).
(function (g) {
  'use strict';
  const last = (a, n = 1) => a[a.length - n];
  const sum = a => a.reduce((s, x) => s + x, 0);

  function sma(vals, n) {
    const out = new Array(vals.length).fill(null);
    let s = 0;
    for (let i = 0; i < vals.length; i++) {
      s += vals[i];
      if (i >= n) s -= vals[i - n];
      if (i >= n - 1) out[i] = s / n;
    }
    return out;
  }
  function ema(vals, n) {
    const out = new Array(vals.length).fill(null);
    const k = 2 / (n + 1);
    let e = null;
    for (let i = 0; i < vals.length; i++) {
      if (i === n - 1) e = sum(vals.slice(0, n)) / n;
      else if (i >= n) e = vals[i] * k + e * (1 - k);
      if (e !== null) out[i] = e;
    }
    return out;
  }
  function atr(bars, n = 14) {
    const tr = bars.map((b, i) => i === 0 ? b.h - b.l :
      Math.max(b.h - b.l, Math.abs(b.h - bars[i - 1].c), Math.abs(b.l - bars[i - 1].c)));
    return ema(tr, n);
  }
  function rsi(closes, n = 14) {
    if (closes.length <= n) return null;
    let gain = 0, loss = 0;
    for (let i = 1; i <= n; i++) {
      const d = closes[i] - closes[i - 1];
      if (d > 0) gain += d; else loss -= d;
    }
    gain /= n; loss /= n;
    for (let i = n + 1; i < closes.length; i++) {
      const d = closes[i] - closes[i - 1];
      gain = (gain * (n - 1) + Math.max(d, 0)) / n;
      loss = (loss * (n - 1) + Math.max(-d, 0)) / n;
    }
    return loss === 0 ? 100 : 100 - 100 / (1 + gain / loss);
  }

  // Buy share of volume, 0..1. Uses real taker-buy volume when present,
  // otherwise the close location value: a close at the high counts all volume as buying.
  function buyShare(bars) {
    let buy = 0, tot = 0;
    for (const b of bars) {
      if (!b.v) continue;
      if (b.tb != null) { buy += b.tb; tot += b.v; continue; }
      const r = b.h - b.l;
      const clv = r > 0 ? ((b.c - b.l) - (b.h - b.c)) / r : 0; // -1..1
      buy += b.v * (1 + clv) / 2;
      tot += b.v;
    }
    return tot > 0 ? buy / tot : null;
  }

  // --- Playbooks -----------------------------------------------------------
  // Each returns {state: 'up'|'down'|'flat', label, detail}
  function darvas(bars) {
    if (bars.length < 60) return null;
    const prior = bars.slice(-21, -1);
    const top = Math.max(...prior.map(b => b.h));
    const bottom = Math.min(...prior.map(b => b.l));
    const b = last(bars);
    const avgV = sum(bars.slice(-51, -1).map(x => x.v)) / 50;
    const volOk = avgV > 0 ? b.v >= 1.5 * avgV : true;
    const f = fmt;
    if (b.c > top) return { state: volOk ? 'up' : 'flat', label: volOk ? 'Box breakout' : 'Breakout, light volume',
      detail: `Closed ${f(b.c)} above the 20-day box top ${f(top)}${volOk ? ' on 1.5× average volume' : ' but volume is under 1.5× average'}. Darvas would buy and trail a stop at the box bottom ${f(bottom)}.` };
    if (b.c < bottom) return { state: 'down', label: 'Box breakdown',
      detail: `Closed ${f(b.c)} below the box bottom ${f(bottom)}. Darvas would be out.` };
    const pos = (b.c - bottom) / (top - bottom || 1);
    return { state: 'flat', label: `In box ${Math.round(pos * 100)}%`,
      detail: `Trading inside the 20-day box ${f(bottom)} to ${f(top)}. Wait for a close above ${f(top)} with strong volume.` };
  }

  function minervini(bars) {
    if (bars.length < 220) return null;
    const c = bars.map(b => b.c);
    const s50 = sma(c, 50), s150 = sma(c, 150), s200 = sma(c, 200);
    const p = last(c);
    const yr = bars.slice(-252);
    const hi = Math.max(...yr.map(b => b.h)), lo = Math.min(...yr.map(b => b.l));
    const checks = [
      ['Price above 150 and 200-day', p > last(s150) && p > last(s200)],
      ['150-day above 200-day', last(s150) > last(s200)],
      ['200-day rising for a month', last(s200) > s200[s200.length - 22]],
      ['50-day above 150 and 200', last(s50) > last(s150) && last(s50) > last(s200)],
      ['Price above 50-day', p > last(s50)],
      ['30%+ above 52-week low', p >= lo * 1.3],
      ['Within 25% of 52-week high', p >= hi * 0.75],
    ];
    const n = checks.filter(x => x[1]).length;
    const r10 = bars.slice(-10);
    const tight = (Math.max(...r10.map(b => b.h)) - Math.min(...r10.map(b => b.l))) / p;
    const failed = checks.filter(x => !x[1]).map(x => x[0]);
    return { state: n === 7 ? 'up' : n <= 3 ? 'down' : 'flat',
      label: `Trend template ${n}/7${n === 7 && tight < 0.08 ? ' · tight' : ''}`,
      detail: n === 7 ? `Passes all 7 trend checks. Last 10 days range is ${(tight * 100).toFixed(1)}% of price${tight < 0.08 ? ', a tight consolidation Minervini looks for before a breakout' : '; he would wait for it to tighten'}. He also requires strong earnings and sales growth, which this does not check.`
        : `Fails: ${failed.join('; ')}. Minervini only buys stage-2 uptrends.` };
  }

  function livermore(bars) {
    if (bars.length < 60) return null;
    const prior = bars.slice(-51, -1).map(b => b.c);
    const pivotHi = Math.max(...prior), pivotLo = Math.min(...prior);
    const b = last(bars);
    const avgV = sum(bars.slice(-21, -1).map(x => x.v)) / 20;
    const vol = avgV > 0 ? b.v / avgV : 1;
    if (b.c > pivotHi) return { state: 'up', label: 'Through pivot', detail: `Closed above the 50-day pivotal point ${fmt(pivotHi)} (volume ${vol.toFixed(1)}× average). Livermore added on such breaks when volume confirmed.` };
    if (b.c < pivotLo) return { state: 'down', label: 'Broke pivot low', detail: `Closed below the 50-day low ${fmt(pivotLo)}: the line of least resistance points down.` };
    const toHi = (pivotHi / b.c - 1) * 100;
    return { state: 'flat', label: `${toHi.toFixed(1)}% to pivot`, detail: `Between pivots ${fmt(pivotLo)} and ${fmt(pivotHi)}. Livermore waited for price to prove itself at the pivot.` };
  }

  function seykota(bars, settings) {
    if (bars.length < 210) return null;
    const c = bars.map(b => b.c);
    const e50 = ema(c, 50), e200 = ema(c, 200);
    const upNow = last(e50) > last(e200);
    let days = 0;
    for (let i = c.length - 1; i > 200; i--) { if ((e50[i] > e200[i]) === upNow) days++; else break; }
    const a = last(atr(bars, 20));
    const stop = 2 * a;
    const risk = (settings.acct || 10000) * (settings.risk || 1) / 100;
    const units = stop > 0 ? risk / stop : 0;
    return { state: upNow ? 'up' : 'down', label: `${upNow ? 'Uptrend' : 'Downtrend'} ${days}d`,
      detail: `50-day EMA is ${upNow ? 'above' : 'below'} the 200-day EMA, ${days} days since the cross. With a 2×ATR stop (${fmt(stop)}) and ${settings.risk || 1}% risk on ${(settings.acct || 10000).toLocaleString()}, size is about ${units >= 10 ? Math.floor(units) : units.toPrecision(2)} units.` };
  }

  function tudorJones(bars) {
    if (bars.length < 200) return null;
    const c = bars.map(b => b.c);
    const s = last(sma(c, 200)), p = last(c);
    const pct = (p / s - 1) * 100;
    return { state: p > s ? 'up' : 'down', label: `${pct >= 0 ? '+' : ''}${pct.toFixed(1)}% vs 200d`,
      detail: p > s ? `Above the 200-day average (${fmt(s)}). Jones's rule: play offense above it, look for 5:1 reward to risk.` : `Below the 200-day average (${fmt(s)}). Jones: "Nothing good happens below the 200-day", so play defense.` };
  }

  function simons(bars) {
    if (bars.length < 30) return null;
    const c = bars.map(b => b.c);
    const w = c.slice(-20);
    const m = sum(w) / 20;
    const sd = Math.sqrt(sum(w.map(x => (x - m) ** 2)) / 20);
    const z = sd > 0 ? (last(c) - m) / sd : 0;
    const r = rsi(c, 14);
    const state = z <= -2 ? 'up' : z >= 2 ? 'down' : 'flat';
    return { state, label: `z ${z.toFixed(1)} · RSI ${Math.round(r)}`,
      detail: `Price is ${Math.abs(z).toFixed(1)} standard deviations ${z >= 0 ? 'above' : 'below'} its 20-day mean; RSI ${Math.round(r)}. Statistical traders fade moves beyond ±2σ in range-bound markets. Renaissance's real models are secret; this is only the idea.` };
  }

  function pressure(bars) {
    const s20 = buyShare(bars.slice(-20));
    const s5 = buyShare(bars.slice(-5));
    return { s20, s5 };
  }

  function bias(results) {
    let score = 0, n = 0;
    for (const r of results) if (r) { n++; score += r.state === 'up' ? 1 : r.state === 'down' ? -1 : 0; }
    if (!n) return null;
    const v = score / n;
    return { score: v, state: v > 0.25 ? 'up' : v < -0.25 ? 'down' : 'flat',
      label: v > 0.5 ? 'Strong bullish' : v > 0.25 ? 'Bullish' : v < -0.5 ? 'Strong bearish' : v < -0.25 ? 'Bearish' : 'Mixed' };
  }

  function analyse(bars, settings) {
    const out = {
      darvas: darvas(bars), minervini: minervini(bars), livermore: livermore(bars),
      seykota: seykota(bars, settings), ptj: tudorJones(bars), simons: simons(bars),
    };
    out.bias = bias([out.darvas, out.minervini, out.livermore, out.seykota, out.ptj]);
    out.pressure = pressure(bars);
    const b = last(bars), p = bars[bars.length - 2];
    out.price = b.c;
    out.change = p ? (b.c / p.c - 1) * 100 : null;
    return out;
  }

  // Buy / sell reading of the price trend: 12 moving averages and 5 oscillators each vote buy (1), neutral (0) or sell (-1).
  // score = mean of the two groups' averages, so the many moving averages do not drown the oscillators.
  function rating(bars) {
    if (bars.length < 60) return null;
    const c = bars.map(b => b.c), n = c.length - 1, p = c[n], mas = [], osc = [];
    for (const len of [10, 20, 30, 50, 100, 200]) for (const f of [sma, ema]) { const m = f(c, len)[n]; if (m != null) mas.push(Math.sign(p - m)); }
    const turn = (now, before, low, high) => now < low && now > before ? 1 : now > high && now < before ? -1 : 0; // leaving an extreme
    osc.push(turn(rsi(c), rsi(c.slice(0, -1)), 30, 70));
    const fast = ema(c, 12), slow = ema(c, 26), macd = c.map((_, i) => slow[i] == null ? null : fast[i] - slow[i]).filter(x => x != null);
    osc.push(Math.sign(last(macd) - last(ema(macd, 9))));
    const k = c.map((x, i) => { if (i < 13) return 50; const w = bars.slice(i - 13, i + 1), lo = Math.min(...w.map(b => b.l)), hi = Math.max(...w.map(b => b.h)); return hi > lo ? (x - lo) / (hi - lo) * 100 : 50; });
    const K = sma(k, 3), D = sma(K.slice(2), 3), kv = K[n], dv = last(D);
    osc.push(kv < 20 && kv > dv ? 1 : kv > 80 && kv < dv ? -1 : 0);
    const tp = bars.map(b => (b.h + b.l + b.c) / 3);
    const cci = i => { const w = tp.slice(i - 19, i + 1), m = sum(w) / 20, dev = sum(w.map(x => Math.abs(x - m))) / 20; return dev ? (tp[i] - m) / (0.015 * dev) : 0; };
    osc.push(turn(cci(n), cci(n - 1), -100, 100));
    osc.push(Math.sign((p - c[n - 10]) - (c[n - 1] - c[n - 11])));
    const votes = mas.concat(osc), avg = a => sum(a) / a.length, score = (avg(mas) + avg(osc)) / 2;
    const level = score < -0.5 ? 0 : score < -0.1 ? 1 : score <= 0.1 ? 2 : score <= 0.5 ? 3 : 4;
    return { score, level, word: ['Strong sell', 'Sell', 'Neutral', 'Buy', 'Strong buy'][level], buy: votes.filter(v => v > 0).length, neutral: votes.filter(v => !v).length, sell: votes.filter(v => v < 0).length };
  }
  function fmt(x) {
    if (x == null || !isFinite(x)) return '–';
    const a = Math.abs(x);
    const d = a >= 1000 ? 0 : a >= 10 ? 2 : a >= 1 ? 3 : 5;
    return x.toLocaleString(undefined, { minimumFractionDigits: Math.min(d, 2), maximumFractionDigits: d });
  }

  g.Ind = { sma, ema, atr, rsi, buyShare, analyse, rating, fmt };
})(window);
