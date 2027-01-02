// My Qimto: the page. Every figure comes from MyModel (js/my-model.js) and every price from Data (js/data.js), the same
// sources as the public site. Records live in memory only: nothing financial is written to the browser's storage. Only
// display preferences are saved (localStorage keys keep the mp- prefix).
(function () {
  'use strict';
  const M = window.MyModel, D = window.Data, store = D.store;
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const localIso = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const TODAY = localIso();
  const OZ = M.OZ, DAY = 864e5, sum = a => a.reduce((s, x) => s + x, 0);
  const daysBetween = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / DAY);
  const coarse = matchMedia('(pointer:coarse)').matches;
  const DATA_RAW = 'https://raw.githubusercontent.com/mustafafakhoury-lang/markets-dashboard/main/data/';
  const JEWEL_DEF = { making: 8, markup: 5, buyback: 4 };
  const jewelSet = () => Object.assign({}, JEWEL_DEF, store.get('mp-jewel', {}));
  // Shop mark-ups over metal value, from the Lebanese sellers' price lists on the Lebanon page (BULLION in js/app.js):
  // [metal, form, fine grams, mark-up, seller]. An item that matches none has no shop price.
  const SHOP = [
    ['gold', 'coin', 7, 860 / (7 * 3750.9 / OZ) - 1, 'Zoughaib & Sons (gold lira, 8 g 21K)'],
    ['gold', 'bar', OZ, 4391.1 / 4331.58 - 1, '961today (1 ounce Swiss bar)'],
    ['silver', 'bar', OZ, 71.53 / 64.54 - 1, '961today (1 ounce local silver bar)'],
  ];

  // ---- preferences (the only things saved) ---------------------------------------------------------------
  const prefs = Object.assign({ side: 'full', mask: false, cur: 'USD', range: '1Y', metric: 'portfolio', name: '' }, store.get('mp-my-prefs', {}));
  prefs.sim = Object.assign({ monthly: null, years: 10, rate: 6, inflation: 3, spread: 2, start: null }, prefs.sim || {});
  const savePrefs = () => store.set('mp-my-prefs', prefs);

  // ---- state ---------------------------------------------------------------------------------------------
  let S = null, memo = null, route = { page: 'dashboard', q: {} }, customizing = false, txLimit = 60;
  const P = {}, FX = { USD: 1, LBP: null, EUR: null }, FXsrc = {};
  const bump = () => { memo = null; };

  // ---- formatting ------------------------------------------------------------------------------------------
  const nfs = {};
  const nf = (c, dp, compact) => nfs[c + dp + compact] || (nfs[c + dp + compact] = new Intl.NumberFormat('en-US', { style: 'currency', currency: c, currencyDisplay: c === 'LBP' ? 'code' : 'symbol', minimumFractionDigits: compact ? 0 : dp, maximumFractionDigits: dp, notation: compact ? 'compact' : 'standard' }));
  const curNow = () => FX[prefs.cur] ? prefs.cur : 'USD';
  // money(usd, {dp, sign, show, compact, cur}): the display currency, hidden when balances are masked
  function money(usd, o = {}) {
    if (usd == null || !isFinite(usd)) return '–';
    if (prefs.mask && !o.show) return '••••';
    const c = o.cur || curNow(), v = usd * FX[c], dp = c === 'LBP' ? 0 : (o.dp || 0);
    const s = nf(c, dp, !!o.compact).format(Math.abs(v)).replace(/\u00a0/g, ' ');
    return (v < -1e-9 && Math.abs(v) >= (dp ? .005 : .5) ? '−' : o.sign && v > 1e-9 ? '+' : '') + s;
  }
  const usd = (v, dp = 2) => money(v, { dp, show: true, cur: 'USD' }); // market prices: public, in dollars
  const pct = (x, dp = 1, sign = true) => x == null || !isFinite(x) ? '–' : (x > 0 && sign ? '+' : x < 0 ? '−' : '') + Math.abs(x).toFixed(dp) + '%';
  const qtyFmt = (q, unit) => (unit === 'share' || unit === 'unit' || unit === 'item' ? +q.toFixed(4) : +q.toFixed(q < 1 ? 6 : 4)).toLocaleString('en-US', { maximumFractionDigits: 6 });
  const dfs = {};
  const fd = (iso, o) => (dfs[JSON.stringify(o)] || (dfs[JSON.stringify(o)] = new Intl.DateTimeFormat('en-GB', Object.assign({ timeZone: 'UTC' }, o)))).format(new Date(iso + 'T12:00:00Z'));
  const dShort = iso => fd(iso, { day: 'numeric', month: 'short' });
  const dLong = iso => fd(iso, { day: 'numeric', month: 'short', year: 'numeric' });
  const mLong = iso => fd(iso, { month: 'long', year: 'numeric' });
  const mShort = iso => fd(iso, { month: 'short', year: '2-digit' });
  const hhmm = t => new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(t);
  const chgCls = x => x > 0 ? 'up' : x < 0 ? 'down' : 'flat';
  const ico = id => `<svg class="ico" aria-hidden="true"><use href="#${id}"/></svg>`;
  const CLS = Object.fromEntries(M.CLASSES);
  const acc = id => S.accounts.find(a => a.id === id);
  const accName = id => (acc(id) || {}).name || id;
  const catName = (t) => t.type === 'income' ? (M.INCOME_CATS[t.category] || 'Income') : t.type === 'expense' ? (M.CATS[t.category] || 'Other') : t.type === 'transfer' ? 'Transfer' : t.type === 'buy' ? 'Investment bought' : 'Investment sold';
  const parseAmt = s => { const v = parseFloat(String(s || '').replace(/[,\s]/g, '')); return isFinite(v) ? v : NaN; };

  // ---- prices ----------------------------------------------------------------------------------------------
  const NEED = ['FOREXCOM:SPXUSD', 'FOREXCOM:NSXUSD', 'NASDAQ:NVDA', 'NASDAQ:AAPL', 'BINANCE:BTCUSDT', 'OANDA:XAUUSD', 'OANDA:XAGUSD', 'NASDAQ:MSFT', 'BINANCE:ETHUSDT'];
  const pending = {};
  function loadHistory(tv) {
    if (P[tv]) return Promise.resolve(P[tv]);
    return pending[tv] || (pending[tv] = D.candles(tv, '1d', 420).then(bars => {
      if (!bars || !bars.length) throw new Error('No data');
      const last = bars[bars.length - 1], prev = bars[bars.length - 2];
      return P[tv] = { s: bars.map(b => [b.t, b.c]), live: last.c, chg: prev ? (last.c / prev.c - 1) * 100 : null, at: Date.now() };
    }).finally(() => { delete pending[tv]; }));
  }
  async function loadFx() {
    const lb = await lbJson('lebanon.json');
    if (lb && lb.rate && lb.rate.usd_lbp > 0) { FX.LBP = lb.rate.usd_lbp; FXsrc.LBP = lb.rate; }
    try { const { prices } = await D.quotes(['FX:EURUSD']); const q = prices['FX:EURUSD']; if (q && q.p > 0) { FX.EUR = 1 / q.p; FXsrc.EUR = { at: Date.now() }; } } catch { /* EUR stays unavailable */ }
  }
  async function lbJson(name) {
    for (const u of [`${DATA_RAW}${name}?t=${Math.floor(Date.now() / 3e5)}`, `../data/${name}`]) {
      try { const r = await fetch(u, { cache: 'no-store' }); if (r.ok) return await r.json(); } catch { /* next */ }
    }
    return null;
  }
  async function refreshPrices() {
    if (document.hidden || !S) return;
    const list = Object.keys(P); if (!list.length) return;
    try {
      const { prices } = await D.quotes(list); let n = 0;
      for (const [tv, q] of Object.entries(prices)) if (q && q.p > 0 && P[tv]) { P[tv].live = q.p; if (q.chg != null) P[tv].chg = q.chg; P[tv].at = Date.now(); n++; }
      if (n) { bump(); soft(); }
    } catch { /* keep the last prices; they carry their time */ }
  }

  // ---- derived figures, worked out once per change ------------------------------------------------------------
  function calc() {
    if (memo) return memo;
    const pos = M.position(S, P, TODAY, TODAY), hist = M.history(S, P, TODAY);
    const per = M.payPeriod(TODAY, S.plan.payday), prev = M.prevPeriod(per, S.plan.payday), el = daysBetween(per.start, TODAY);
    const f = M.flows(S, per.start, TODAY), fpSame = M.flows(S, prev.start, M.addDays(prev.start, el)), fp = M.flows(S, prev.start, prev.end);
    const av = M.available(S, TODAY);
    // the last six pay periods' spending, oldest first (this one so far)
    const periods = [per]; while (periods.length < 6) periods.unshift(M.prevPeriod(periods[0], S.plan.payday));
    const spendHist = periods.map(p => ({ p, v: M.flows(S, p.start, p.end < TODAY ? p.end : TODAY).expense }));
    const h30 = hist[Math.max(0, hist.length - 31)];
    return memo = { pos, hist, per, prev, f, fp, fpSame, av, el, spendHist, h30 };
  }
  const monthsFull = () => M.months(S, TODAY);
  function classTotals(pos) {
    const by = {};
    for (const it of pos.items) { const x = by[it.cls] || (by[it.cls] = { cls: it.cls, v: 0, gain: 0, cost: 0, n: 0 }); x.v += it.value; x.gain += it.gain; x.cost += it.cost; x.n++; }
    if (pos.cash > 0) by.cash = { cls: 'cash', v: pos.cash, gain: null, cost: null, n: S.accounts.filter(a => !M.LIABILITY(a.type)).length };
    return M.CLASSES.map(([k]) => by[k]).filter(x => x && x.v > 0);
  }
  // Physical metal: acquisition cost, metal value, shop price today, resale estimate
  function physical(it) {
    const a = it.asset; if (!a.metal) return null;
    const spot = P[M.SPOT[a.metal]] && P[M.SPOT[a.metal]].live, js = jewelSet();
    if (!spot) return { cost: it.cost, intrinsic: null, retail: null, resale: null };
    const raw = spot / OZ * a.purity, intrinsic = raw * a.grams * it.qty;
    let retail = null, retailSrc = '';
    if (a.form === 'jewellery') { retail = (raw * (1 + js.markup / 100) + js.making) * a.grams * it.qty; retailSrc = `your jewellery charges: ${js.markup}% and ${usd(js.making)} a gram`; }
    else {
      const fine = a.grams * a.purity, m = SHOP.find(x => x[0] === a.metal && x[1] === a.form && Math.abs(fine - x[2]) / x[2] < .03);
      if (m) { retail = intrinsic * (1 + m[3]); retailSrc = `mark-up of ${esc(m[4])}, ${pct(m[3] * 100, 1, false)}`; }
    }
    return { cost: it.cost, intrinsic, retail, retailSrc, resale: intrinsic * (1 - js.buyback / 100), buyback: js.buyback };
  }

  // ---- charts -------------------------------------------------------------------------------------------------
  const drawers = new Map();
  const ro = 'ResizeObserver' in window ? new ResizeObserver(es => es.forEach(e => { const d = drawers.get(e.target); if (d && Math.abs(e.contentRect.width - d.w) > 1) { d.w = e.contentRect.width; d.fn(); } })) : null;
  function register(host, fn) { if (!host) return; drawers.set(host, { fn, w: host.clientWidth }); fn(); if (ro) ro.observe(host); }
  function prune() { for (const el of [...drawers.keys()]) if (!el.isConnected) { drawers.delete(el); if (ro) ro.unobserve(el); } }
  function nice(lo, hi, n) {
    if (!(hi > lo)) { const d = Math.abs(hi) * .1 || 1; lo -= d; hi += d; }
    const raw = (hi - lo) / n, mag = Math.pow(10, Math.floor(Math.log10(raw))), e = raw / mag;
    const step = (e >= 7.5 ? 10 : e >= 3.5 ? 5 : e >= 1.5 ? 2 : 1) * mag, a = Math.floor(lo / step) * step, b = Math.ceil(hi / step) * step, t = [];
    for (let v = a; v <= b + step / 2; v += step) t.push(+v.toFixed(8));
    return { lo: a, hi: b, ticks: t };
  }
  const tipEl = () => $('#tip');
  function tipShow(html, x, y, touch) {
    const t = tipEl(); t.innerHTML = html; t.hidden = false;
    const w = t.offsetWidth, h = t.offsetHeight, vw = innerWidth;
    let left = x + 14; if (left + w > vw - 8) left = x - w - 14; if (left < 8) left = Math.min(vw - w - 8, Math.max(8, x - w / 2));
    let top = y - h - (touch ? 40 : 12); if (top < 8) top = y + 16;
    t.style.left = left + 'px'; t.style.top = top + 'px';
  }
  const tipHide = () => { const t = tipEl(); if (t) t.hidden = true; };
  const tipRows = (title, rows) => `<b>${esc(title)}</b>` + rows.map(([k, v, sw]) => `<div><span>${sw ? `<i class="swatch" style="--sw:${sw}"></i>` : ''}${esc(k)}</span><span>${v}</span></div>`).join('');
  // Line chart with a crosshair: o = {n, x(i, short), lines:[{get, cls, dot, area}], band, h, zero, fy, tip(i), label}
  function lineChart(host, o) {
    register(host, () => {
      const W = Math.max(240, host.clientWidth), H = o.h || 240, L = prefs.mask ? 8 : (o.left || 60), R = 10, T = 10, B = 26;
      if (!o.n) { host.innerHTML = '<p class="empty">No figures for this period yet</p>'; return; }
      const vals = [];
      for (let i = 0; i < o.n; i++) { for (const l of o.lines) { const v = l.get(i); if (v != null) vals.push(v); } if (o.band) vals.push(o.band.lo(i), o.band.hi(i)); }
      let lo = Math.min(...vals), hi = Math.max(...vals); if (o.zero) lo = Math.min(0, lo);
      const sc = nice(lo, hi, H < 220 ? 3 : 4);
      const X = i => L + (o.n < 2 ? .5 : i / (o.n - 1)) * (W - L - R), Y = v => T + (1 - (v - sc.lo) / (sc.hi - sc.lo)) * (H - T - B);
      let g = '<g class="grid">' + sc.ticks.map(t => `<line x1="${L}" x2="${W - R}" y1="${Y(t).toFixed(1)}" y2="${Y(t).toFixed(1)}"/>`).join('') + '</g><g class="ax">';
      if (!prefs.mask) g += sc.ticks.map(t => `<text x="${L - 8}" y="${(Y(t) + 4).toFixed(1)}" text-anchor="end">${esc(o.fy(t))}</text>`).join('');
      const xt = Math.min(o.n, W < 420 ? 3 : 5);
      for (let k = 0; k < xt; k++) { const i = xt === 1 ? 0 : Math.round(k * (o.n - 1) / (xt - 1)); g += `<text x="${X(i).toFixed(1)}" y="${H - 6}" text-anchor="${k === 0 && xt > 1 ? 'start' : k === xt - 1 && xt > 1 ? 'end' : 'middle'}">${esc(o.x(i, true))}</text>`; }
      g += '</g>';
      const path = get => { let d = '', pen = false; for (let i = 0; i < o.n; i++) { const v = get(i); if (v == null) { pen = false; continue; } d += (pen ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(v).toFixed(1); pen = true; } return d; };
      let body = '';
      if (o.band) { let d = ''; for (let i = 0; i < o.n; i++) d += (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(o.band.hi(i)).toFixed(1); for (let i = o.n - 1; i >= 0; i--) d += 'L' + X(i).toFixed(1) + ' ' + Y(o.band.lo(i)).toFixed(1); body += `<path class="band" d="${d}Z"/>`; }
      const gid = 'ga' + Math.random().toString(36).slice(2, 8);
      for (const l of o.lines) if (l.area) {
        let first = 0; while (first < o.n && l.get(first) == null) first++;
        const d = path(l.get);
        if (d) body += `<defs><linearGradient id="${gid}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" style="stop-color:var(--chart);stop-opacity:.22"/><stop offset="1" style="stop-color:var(--chart);stop-opacity:0"/></linearGradient></defs><path class="area" fill="url(#${gid})" d="${d}L${X(o.n - 1).toFixed(1)} ${Y(sc.lo).toFixed(1)}L${X(first).toFixed(1)} ${Y(sc.lo).toFixed(1)}Z"/>`;
      }
      for (const l of o.lines.slice().reverse()) body += `<path class="${l.cls}" d="${path(l.get)}"/>`;
      const lv = o.lines[0].get(o.n - 1);
      if (lv != null) body += `<circle class="end" cx="${X(o.n - 1).toFixed(1)}" cy="${Y(lv).toFixed(1)}" r="3"/>`;
      body += `<g class="xhg" visibility="hidden"><line class="xh" y1="${T}" y2="${H - B}"/>${o.lines.map(l => `<circle class="${l.dot || 'dot'}" r="4"/>`).join('')}</g><rect x="${L}" y="0" width="${W - L - R}" height="${H}" fill="transparent"/>`;
      host.innerHTML = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.label || '')}">${g}${body}</svg>`;
      const svg = host.firstChild, xg = svg.querySelector('.xhg'), xl = xg.firstChild, dots = [...xg.querySelectorAll('circle')];
      let hideT;
      const show = e => {
        clearTimeout(hideT);
        const r = svg.getBoundingClientRect(), i = Math.max(0, Math.min(o.n - 1, Math.round((e.clientX - r.left - L) / (W - L - R) * (o.n - 1))));
        xg.setAttribute('visibility', 'visible'); xl.setAttribute('x1', X(i)); xl.setAttribute('x2', X(i));
        const ys = [];
        o.lines.forEach((l, k) => { const v = l.get(i); dots[k].setAttribute('visibility', v == null ? 'hidden' : 'visible'); if (v != null) { dots[k].setAttribute('cx', X(i)); dots[k].setAttribute('cy', Y(v)); ys.push(Y(v)); } });
        tipShow(o.tip(i), r.left + X(i), r.top + (ys.length ? Math.min(...ys) : T), e.pointerType === 'touch');
      };
      const hide = () => { xg.setAttribute('visibility', 'hidden'); tipHide(); };
      svg.addEventListener('pointermove', show); svg.addEventListener('pointerdown', show);
      svg.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') hide(); });
      svg.addEventListener('pointercancel', hide);
      svg.addEventListener('pointerup', e => { if (e.pointerType !== 'mouse') hideT = setTimeout(hide, 1800); });
    });
  }
  // Two bars per group (income and spending), 2px apart, rounded at the data end
  function barChart(host, o) {
    register(host, () => {
      const W = Math.max(240, host.clientWidth), H = o.h || 220, L = prefs.mask ? 8 : 56, R = 8, T = 10, B = 26, n = o.groups.length;
      if (!n) { host.innerHTML = '<p class="empty">No months to show yet</p>'; return; }
      const sc = nice(0, Math.max(1, ...o.groups.flatMap(g => [g.a, g.b])), 3);
      const Y = v => T + (1 - v / sc.hi) * (H - T - B), gw = (W - L - R) / n, bw = Math.max(3, Math.min(18, gw / 2 - 6));
      const bar = (x, v, cls) => { const y = Y(v), h = H - B - y, r = Math.min(4, h, bw / 2); return h <= 0 ? '' : `<path class="${cls}" d="M${x} ${H - B}V${y + r}Q${x} ${y} ${x + r} ${y}H${x + bw - r}Q${x + bw} ${y} ${x + bw} ${y + r}V${H - B}Z"/>`; };
      let s = '<g class="grid">' + sc.ticks.map(t => `<line x1="${L}" x2="${W - R}" y1="${Y(t)}" y2="${Y(t)}"/>`).join('') + '</g><g class="ax">';
      if (!prefs.mask) s += sc.ticks.map(t => `<text x="${L - 8}" y="${Y(t) + 4}" text-anchor="end">${esc(o.fy(t))}</text>`).join('');
      const every = Math.ceil(n / (W < 420 ? 4 : 8));
      o.groups.forEach((g, i) => { if (i % every === 0 || i === n - 1) s += `<text x="${L + gw * i + gw / 2}" y="${H - 6}" text-anchor="middle">${esc(g.short)}</text>`; });
      s += '</g>';
      o.groups.forEach((g, i) => { const c = L + gw * i + gw / 2; s += bar(c - bw - 1, g.a, 'bar-i') + bar(c + 1, g.b, 'bar-e') + `<rect data-i="${i}" x="${L + gw * i}" y="0" width="${gw}" height="${H}" fill="transparent"/>`; });
      host.innerHTML = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.label || '')}">${s}</svg>`;
      const svg = host.firstChild; let hideT;
      const show = e => { const r = e.target.closest('rect[data-i]'); if (!r) return; clearTimeout(hideT); const g = o.groups[+r.dataset.i], b = svg.getBoundingClientRect(); tipShow(o.tip(g), b.left + L + gw * +r.dataset.i + gw / 2, b.top + Y(Math.max(g.a, g.b)), e.pointerType === 'touch'); };
      svg.addEventListener('pointermove', show); svg.addEventListener('pointerdown', show);
      svg.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') tipHide(); });
      svg.addEventListener('pointerup', e => { if (e.pointerType !== 'mouse') hideT = setTimeout(tipHide, 1800); });
    });
  }
  function spark(vals, w = 240, h = 44) {
    const v = vals.filter(x => x != null); if (v.length < 2) return '';
    const lo = Math.min(...v), hi = Math.max(...v), X = i => i / (vals.length - 1) * w, Y = x => 3 + (1 - (x - lo) / ((hi - lo) || 1)) * (h - 6);
    const d = vals.map((x, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(x).toFixed(1)).join('');
    return `<svg class="spark" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true"><path class="fill" d="${d}L${w} ${h}L0 ${h}Z"/><path d="${d}" fill="none" stroke-width="2" vector-effect="non-scaling-stroke" stroke-linejoin="round"/></svg>`;
  }
  function donut(parts, total) {
    const R = 100, r0 = 70, c = 100; let a = -Math.PI / 2;
    const pt = (rad, ang) => `${(c + rad * Math.cos(ang)).toFixed(2)} ${(c + rad * Math.sin(ang)).toFixed(2)}`;
    return parts.map(p => {
      let da = p.v / total * Math.PI * 2; if (da >= Math.PI * 2) da = Math.PI * 2 - 1e-4;
      const a1 = a, a2 = a + da, big = da > Math.PI ? 1 : 0; a = a2;
      return `<path data-cls="${p.cls}" style="fill:var(--c-${p.cls})" d="M${pt(R, a1)}A${R} ${R} 0 ${big} 1 ${pt(R, a2)}L${pt(r0, a2)}A${r0} ${r0} 0 ${big} 0 ${pt(r0, a1)}Z"/>`;
    }).join('');
  }

  // ---- the growth chart (dashboard and the expanded view) ----------------------------------------------------
  const RANGES = [['1W', 7], ['1M', 30], ['3M', 91], ['6M', 182], ['YTD', 0], ['1Y', 365], ['3Y', 1095], ['ALL', -1]];
  const METRICS = [['portfolio', 'Portfolio'], ['networth', 'Net worth'], ['savings', 'Savings'], ['ivse', 'Income vs expenses']];
  function rangeFrom(key) {
    const r = RANGES.find(x => x[0] === key) || RANGES[5];
    if (r[1] === -1) return S.start;
    if (r[1] === 0) return TODAY.slice(0, 4) + '-01-01';
    return M.addDays(TODAY, -r[1]);
  }
  const rangeOk = key => { const r = RANGES.find(x => x[0] === key); return r[1] <= 0 || daysBetween(S.start, TODAY) >= r[1] * .9 || key === '1Y'; };
  function growthHead() {
    return `<div class="chart-ctl"><div class="seg-s" role="group" aria-label="Period">${RANGES.map(([k]) => { const ok = rangeOk(k); return `<button type="button" data-act="range" data-r="${k}" aria-pressed="${prefs.range === k}"${ok ? '' : ` disabled title="Your records start on ${dLong(S.start)}"`}>${k}</button>`; }).join('')}</div>
      <select class="sel-s" data-in="metric" aria-label="What to show">${METRICS.map(([k, n]) => `<option value="${k}"${prefs.metric === k ? ' selected' : ''}>${n}</option>`).join('')}</select></div>`;
  }
  function growthData() {
    const c = calc(), from = rangeFrom(prefs.range), h = c.hist.filter(x => x.d >= from), first = h[0] || c.hist[0];
    if (prefs.metric === 'ivse') {
      let ms = monthsFull().filter(m => m.m >= from.slice(0, 7)); if (ms.length < 3) ms = monthsFull().slice(-3);
      return { kind: 'bars', ms, inc: sum(ms.map(m => m.income)), exp: sum(ms.map(m => m.expense)) };
    }
    const key = prefs.metric === 'networth' ? 'nw' : prefs.metric === 'savings' ? 'sav' : 'inv';
    // the portfolio line includes cash waiting in the brokerage account, on both lines, so moving it into a holding is not a jump
    const rows = key === 'inv' ? h.map(x => Object.assign({}, x, { pv: x.inv + x.bro, pp: x.paid + x.bro })) : h;
    return { kind: 'line', h: rows, key: key === 'inv' ? 'pv' : key, first: rows[0], last: rows[rows.length - 1] };
  }
  function growthKpis(g) {
    const c = calc();
    if (g.kind === 'bars') return `<div class="kpis"><b class="big">${money(g.inc - g.exp, { sign: true })}</b><span>Income ${money(g.inc)} · Spending ${money(g.exp)} · ${g.ms.length} months</span></div>`;
    if (g.key === 'pv') {
      const ret = c.pos.cost > 0 ? c.pos.gain / c.pos.cost * 100 : null;
      return `<div class="kpis"><b class="big">${money(c.pos.invest + c.pos.brokerCash)}</b><span class="chg ${chgCls(c.pos.gain)}">${money(c.pos.gain, { sign: true })} (${pct(ret)})</span><span>on ${money(c.pos.cost)} paid for what you hold${c.pos.brokerCash > 0.5 ? `, plus ${money(c.pos.brokerCash)} cash in brokerage` : ''}</span></div>`;
    }
    const a = g.first[g.key], b = g.last[g.key], d = b - a;
    return `<div class="kpis"><b class="big">${money(b)}</b><span class="chg ${chgCls(d)}">${money(d, { sign: true })} (${pct(a ? d / Math.abs(a) * 100 : null)})</span><span>since ${dShort(g.first.d)}</span></div>`;
  }
  function growthLegend(g) {
    if (g.kind === 'bars') return '<div class="legend"><span><i class="box"></i>Income</span><span><i class="box e"></i>Spending</span></div>';
    if (g.key === 'pv') return '<div class="legend"><span><i></i>Portfolio value</span><span><i class="dash"></i>Net contributions (what you paid in)</span></div>';
    return '';
  }
  function drawGrowth(host, h) {
    const g = growthData(), fy = t => money(t, { compact: true, show: true });
    if (g.kind === 'bars') {
      barChart(host, { h, fy, label: 'Income and spending by month', groups: g.ms.map(m => ({ short: mShort(m.m + '-01'), long: mLong(m.m + '-01'), a: m.income, b: m.expense })),
        tip: x => tipRows(x.long, [['Income', money(x.a), 'var(--chart)'], ['Spending', money(x.b), 'var(--c-cash)'], ['Left over', money(x.a - x.b, { sign: true })]]) });
      return;
    }
    const lines = [{ get: i => g.h[i][g.key], cls: 'ln', area: true, dot: 'dot' }];
    if (g.key === 'pv') lines.push({ get: i => g.h[i].pp, cls: 'ln2', dot: 'dot2' });
    const name = { pv: 'Portfolio', nw: 'Net worth', sav: 'Savings' }[g.key];
    lineChart(host, { n: g.h.length, h, lines, fy, label: `${name}, ${dLong(g.h[0].d)} to ${dLong(TODAY)}`, x: i => dShort(g.h[i].d),
      tip: i => { const x = g.h[i]; return tipRows(dLong(x.d), g.key === 'pv' ? [['Value', money(x.pv), 'var(--chart)'], ['Paid in', money(x.pp), 'var(--text-2)'], ['Gain', money(x.pv - x.pp, { sign: true })]] : [[name, money(x[g.key]), 'var(--chart)']]); } });
  }
  function growthTable(g) {
    if (g.kind === 'bars') return `<table class="data-table"><thead><tr><th scope="col">Month</th><th class="num">Income</th><th class="num">Spending</th><th class="num">Left over</th></tr></thead><tbody>${g.ms.map(m => `<tr><th scope="row">${mLong(m.m + '-01')}</th><td class="num">${money(m.income)}</td><td class="num">${money(m.expense)}</td><td class="num">${money(m.income - m.expense, { sign: true })}</td></tr>`).join('')}</tbody></table>`;
    const step = Math.max(1, Math.round(g.h.length / 24)), rows = g.h.filter((x, i) => i % step === 0 || i === g.h.length - 1).reverse();
    return `<table class="data-table"><thead><tr><th scope="col">Date</th>${g.key === 'pv' ? '<th class="num">Value</th><th class="num">Paid in</th><th class="num">Gain</th>' : '<th class="num">Value</th>'}</tr></thead><tbody>${rows.map(x => `<tr><th scope="row">${dLong(x.d)}</th>${g.key === 'pv' ? `<td class="num">${money(x.pv)}</td><td class="num">${money(x.pp)}</td><td class="num">${money(x.pv - x.pp, { sign: true })}</td>` : `<td class="num">${money(x[g.key])}</td>`}</tr>`).join('')}</tbody></table>`;
  }

  // ---- widgets -------------------------------------------------------------------------------------------------
  const viewAll = (href, t = 'View all') => `<a class="link-btn" href="${href}">${t}${ico('i-chevron')}</a>`;
  const WIDGETS = {
    growth: { t: 'Portfolio growth', ic: 'i-growth', size: 'l',
      head: () => `<button class="icon-btn" type="button" data-act="expand" aria-label="Expand the chart">${ico('i-expand')}</button>`,
      body: () => { const g = growthData(); return growthHead() + growthKpis(g) + '<div class="chart" id="ch-growth"></div>' + growthLegend(g); },
      after: () => drawGrowth($('#ch-growth'), innerWidth < 640 ? 220 : 260) },
    alloc: { t: 'Asset allocation', ic: 'i-pie', size: 's', head: () => viewAll('#portfolio'),
      body: () => {
        const c = calc(), parts = classTotals(c.pos), total = sum(parts.map(p => p.v));
        if (!total) return '<p class="empty">Nothing to show yet</p>';
        return `<div class="alloc"><div class="donut" id="donut"><svg viewBox="-2 -2 204 204" role="img" aria-label="Asset allocation">${donut(parts, total)}</svg>
          <div class="donut-c" id="donut-c"><small>Total assets</small><b>${money(total)}</b><span>${parts.length} classes</span></div></div>
          <ul class="leg" id="leg">${parts.map(p => `<li tabindex="0" role="link" data-cls="${p.cls}"><i class="swatch" style="--sw:var(--c-${p.cls})"></i><span>${esc(CLS[p.cls])}</span><span class="v">${money(p.v)}</span><span class="p">${(p.v / total * 100).toFixed(1)}%</span></li>`).join('')}</ul></div>`;
      },
      after: () => {
        const box = $('#donut'); if (!box) return;
        const c = calc(), parts = classTotals(c.pos), total = sum(parts.map(p => p.v)), center = $('#donut-c'), base = center.innerHTML;
        let sel = null;
        const pick = cls => {
          sel = cls; box.classList.toggle('hl', !!cls);
          $$('path', box).forEach(p => p.classList.toggle('on', p.dataset.cls === cls)); $$('#leg li').forEach(l => l.classList.toggle('on', l.dataset.cls === cls));
          const p = parts.find(x => x.cls === cls);
          center.innerHTML = p ? `<small>${esc(CLS[p.cls])}</small><b>${money(p.v)}</b><span>${(p.v / total * 100).toFixed(1)}%${p.gain != null ? ` · <span class="${p.gain >= 0 ? 'pos' : 'neg'}">${money(p.gain, { sign: true })}</span>` : ''}</span>` : base;
        };
        const open = cls => { location.hash = cls === 'cash' ? '#accounts' : '#portfolio/' + cls; };
        const on = (el, get) => {
          el.addEventListener('pointerover', e => { if (e.pointerType === 'mouse') { const k = get(e); if (k) pick(k); } });
          el.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') pick(null); });
          el.addEventListener('click', e => { const k = get(e); if (!k) return; if (coarse && sel !== k) { pick(k); return; } open(k); });
        };
        on(box, e => e.target.closest('path') && e.target.closest('path').dataset.cls);
        on($('#leg'), e => e.target.closest('li') && e.target.closest('li').dataset.cls);
        $('#leg').addEventListener('keydown', e => { const li = e.target.closest('li'); if (li && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); open(li.dataset.cls); } });
        $('#leg').addEventListener('focusin', e => { const li = e.target.closest('li'); if (li) pick(li.dataset.cls); });
      } },
    spend: { t: 'Monthly spending', ic: 'i-budget', size: 's', head: () => viewAll('#budgets'),
      body: () => {
        const c = calc(), cats = Object.entries(c.f.byCat).sort((a, b) => b[1] - a[1]), tot = c.f.expense;
        if (!cats.length) return '<p class="empty">No spending recorded this pay period</p>';
        const max = cats[0][1];
        return `<p class="meta" style="margin:-8px 0 12px">${dShort(c.per.start)} to ${dShort(c.per.end)} · ${money(tot)} so far</p><ul class="bars">${cats.map(([k, v]) => `<li class="click" data-act="go" data-href="#transactions?type=expense&cat=${k}&from=${c.per.start}" tabindex="0" role="link"><span class="nm"><span>${esc(M.CATS[k])}</span></span><span class="vl">${money(v)}<small>${(v / tot * 100).toFixed(0)}%</small></span><span class="track"><i style="width:${(v / max * 100).toFixed(1)}%"></i></span></li>`).join('')}</ul>`;
      } },
    goals: { t: 'Savings goals', ic: 'i-target', size: 's', head: () => `<button class="link-btn" type="button" data-act="add" data-type="goal">${ico('i-plus')}Add goal</button>`,
      body: () => S.goals.length ? `<ul class="bars">${S.goals.map(goalRow).join('')}</ul>` : '<p class="empty">No goals yet</p>' },
    sim: { t: 'What if I invest more?', ic: 'i-growth', size: 's', body: () => simWidget(), after: () => simWire() },
    tips: { t: 'Improvement opportunities', ic: 'i-lamp', size: 'm', head: () => viewAll('#insights'),
      body: () => { const ins = M.insights(S, P, TODAY).slice(0, 4); return ins.length ? `<ul class="ins">${ins.map(insRow).join('')}</ul>` : '<p class="empty">Nothing stands out right now</p>'; } },
    recent: { t: 'Recent transactions', ic: 'i-swap', size: 'm', head: () => viewAll('#transactions'),
      body: () => `<ul class="tx-list">${S.txs.slice().sort(newest).slice(0, 6).map(txRow).join('')}</ul>` },
    bills: { t: 'Upcoming bills', ic: 'i-calendar', size: 'm',
      body: () => {
        const b = M.upcoming(S, TODAY, M.addDays(TODAY, 30)), days = n => n === 1 ? 'tomorrow' : `in ${n} days`;
        return b.length ? `<ul class="tx-list">${b.slice(0, 6).map(x => `<li><span class="tx-ic">${ico(x.kind === 'transfer' ? 'i-swap' : x.kind === 'subscription' ? 'i-refresh' : 'i-calendar')}</span><span class="tx-t"><b>${esc(x.name)}</b><small>${dLong(x.date)} · ${esc(accName(x.account))}${x.id === 'power' ? ' · amount varies' : ''}</small></span><span class="tx-a">${money(x.amount, { dp: 2 })}<small>${days(daysBetween(TODAY, x.date))}</small></span></li>`).join('')}</ul><p class="fine">${b.length > 6 ? `${b.length - 6} more. ` : ''}${money(sum(b.map(x => x.amount)), { dp: 2 })} due in the next 30 days</p>` : '<p class="empty">No bills in the next 30 days</p>';
      } },
    budget: { t: 'Budget performance', ic: 'i-budget', size: 'm', head: () => viewAll('#budgets', 'Edit budgets'), body: () => budgetBars(5) },
    ivse: { t: 'Income vs expenses', ic: 'i-signals', size: 'm',
      body: () => '<div class="chart" id="ch-ivse"></div><div class="legend"><span><i class="box"></i>Income</span><span><i class="box e"></i>Spending</span></div>',
      after: () => { const ms = monthsFull().slice(-6); barChart($('#ch-ivse'), { h: 200, fy: t => money(t, { compact: true, show: true }), label: 'Income and spending, last six months', groups: ms.map(m => ({ short: mShort(m.m + '-01'), long: mLong(m.m + '-01'), a: m.income, b: m.expense })), tip: x => tipRows(x.long, [['Income', money(x.a), 'var(--chart)'], ['Spending', money(x.b), 'var(--c-cash)'], ['Left over', money(x.a - x.b, { sign: true })]]) }); } },
    subs: { t: 'Subscriptions', ic: 'i-refresh', size: 's',
      body: () => { const s = S.recurring.filter(r => r.kind === 'subscription'), t = sum(s.map(x => x.amount)); return `<div class="rows">${s.map(x => `<div><span>${esc(x.name)}</span><b>${money(x.amount, { dp: 2 })}</b></div>`).join('')}</div><p class="fine">${money(t, { dp: 2 })} a month, ${money(t * 12)} a year</p>`; } },
    activity: { t: 'Investment activity', ic: 'i-stocks', size: 's', head: () => viewAll('#portfolio'),
      body: () => { const t = S.txs.filter(x => x.type === 'buy' || x.type === 'sell').sort(newest).slice(0, 5); return t.length ? `<ul class="tx-list">${t.map(txRow).join('')}</ul>` : '<p class="empty">No purchases or sales yet</p>'; } },
    watch: { t: 'Watchlist', ic: 'i-star', size: 's', head: () => viewAll('#watchlist'),
      body: () => S.watch.length ? `<div class="rows">${S.watch.map(tv => { const p = P[tv]; return `<div><span>${esc((M.MARKET[tv] || [tv])[0])}</span><b>${p ? usd(p.live) : '–'} ${p && p.chg != null ? `<small class="chg ${chgCls(p.chg)}">${pct(p.chg, 2)}</small>` : ''}</b></div>`; }).join('')}</div>` : '<p class="empty">Nothing on your watchlist</p>' },
    rate: { t: 'Savings rate', ic: 'i-pulse', size: 's',
      body: () => {
        const ms = monthsFull().slice(0, -1).slice(-6), r = m => m.income ? (m.income - m.expense) / m.income * 100 : null, avg = sum(ms.map(m => m.income - m.expense)) / Math.max(1, sum(ms.map(m => m.income))) * 100;
        return `<p class="big-num">${pct(avg, 0, false)}</p><p class="meta">of income kept over the last ${ms.length} full months</p><ul class="bars" style="margin-top:12px">${ms.map(m => `<li><span class="nm"><span>${mLong(m.m + '-01')}</span></span><span class="vl">${pct(r(m), 0, false)}</span><span class="track"><i style="width:${Math.max(0, Math.min(100, r(m) || 0))}%"></i></span></li>`).join('')}</ul>`;
      } },
    emerg: { t: 'Emergency fund', ic: 'i-shield', size: 's',
      body: () => {
        const ms = monthsFull().slice(0, -1).slice(-3), avg = sum(ms.map(m => m.expense)) / Math.max(1, ms.length), sav = calc().pos.savings, cover = avg ? sav / avg : 0;
        return `<p class="big-num">${cover.toFixed(1)} months</p><p class="meta">of spending covered by ${money(sav)} in savings</p><ul class="bars" style="margin-top:12px"><li><span class="nm"><span>Towards six months</span></span><span class="vl">${Math.min(100, cover / 6 * 100).toFixed(0)}%</span><span class="track"><i class="${cover >= 6 ? 'done' : ''}" style="width:${Math.min(100, cover / 6 * 100)}%"></i></span></li></ul><p class="fine">Six months would be ${money(avg * 6)}, based on your average spending of ${money(avg)} a month.</p>`;
      } },
  };
  const DEF_LAYOUT = [['growth', 'l'], ['alloc', 's'], ['spend', 's'], ['goals', 's'], ['sim', 's'], ['tips', 'm'], ['recent', 'm'], ['bills', 'm'], ['budget', 'm']];
  let layout = (store.get('mp-my-layout:demo', null) || DEF_LAYOUT).filter(x => Array.isArray(x) && WIDGETS[x[0]]);
  const saveLayout = () => store.set('mp-my-layout:demo', layout);
  let pickAll = false; // the widget picker shows four suggestions until asked for all

  // drag a widget by its grip: it lifts, follows the pointer, and the others part around it (FLIP)
  function dragWire() {
    const grid = $('#page');
    if (grid._drag) return; grid._drag = true;
    grid.addEventListener('pointerdown', e => {
      const h = e.target.closest('.customizing .w-grip'); if (!h || e.button > 0) return;
      const w = h.closest('.w'), wg = w.parentElement; e.preventDefault(); try { h.setPointerCapture(e.pointerId); } catch { /* a pointer that cannot be captured still drags while over the grip */ }
      const p0 = { x: e.clientX, y: e.clientY }, s0 = w.getBoundingClientRect(); let tx = 0, ty = 0, last = 0;
      w.classList.add('lifted');
      const place = ev => { const r = w.getBoundingClientRect(), sx = r.left - tx, sy = r.top - ty; tx = ev.clientX - p0.x + s0.left - sx; ty = ev.clientY - p0.y + s0.top - sy; w.style.translate = `${tx}px ${ty}px`; };
      const move = ev => {
        place(ev);
        if (ev.clientY < 90) scrollBy(0, -14); else if (ev.clientY > innerHeight - 90) scrollBy(0, 14);
        if (performance.now() - last < 90) return;
        const over = document.elementsFromPoint(ev.clientX, ev.clientY).map(x => x.closest && x.closest('.w[data-w]')).find(x => x && x !== w && x.parentElement === wg);
        if (!over) return;
        const r = over.getBoundingClientRect(), after = ev.clientY > r.top + r.height * .5 || (ev.clientX > r.left + r.width * .5 && ev.clientY > r.top + r.height * .25);
        const ref = after ? over.nextElementSibling : over;
        if (ref === w || (after ? over.nextElementSibling === w : w.nextElementSibling === over)) return;
        last = performance.now();
        const at = Motion.rects(wg, 'data-w'); wg.insertBefore(w, ref); Motion.flip(wg, 'data-w', at, w); place(ev);
      };
      const up = () => {
        h.removeEventListener('pointermove', move); h.removeEventListener('pointerup', up); h.removeEventListener('pointercancel', up);
        const done = () => { w.classList.remove('lifted'); w.style.translate = ''; const order = [...wg.querySelectorAll(':scope > .w[data-w]')].map(x => x.dataset.w); layout = order.map(k => layout.find(l => l[0] === k)).filter(Boolean); saveLayout(); render(); };
        if (Motion.calm()) { done(); return; }
        w.animate([{ translate: `${tx}px ${ty}px` }, { translate: '0px 0px' }], { duration: 220, easing: Motion.GLIDE }).finished.then(done, done); w.style.translate = '';
      };
      h.addEventListener('pointermove', move); h.addEventListener('pointerup', up); h.addEventListener('pointercancel', up);
    });
  }
  const SIZES = [['s', 'Small'], ['m', 'Medium'], ['l', 'Large'], ['xl', 'Full width']];
  function widgetHtml([id, size], i) {
    const w = WIDGETS[id];
    return `<section class="w" data-w="${id}" data-size="${size}" aria-labelledby="wh-${id}">
      <div class="w-tools"><span class="w-grip" aria-hidden="true" title="Drag to move">${ico('i-dots')}</span><span class="meta">Move or resize</span>
        <button type="button" data-act="w-up" data-id="${id}" aria-label="Move ${esc(w.t)} earlier"${i ? '' : ' disabled'}>${ico('i-up')}</button>
        <button type="button" data-act="w-down" data-id="${id}" aria-label="Move ${esc(w.t)} later"${i < layout.length - 1 ? '' : ' disabled'}>${ico('i-down')}</button>
        <select data-in="w-size" data-id="${id}" aria-label="Size of ${esc(w.t)}">${SIZES.map(([k, n]) => `<option value="${k}"${k === size ? ' selected' : ''}>${n}</option>`).join('')}</select>
        <button type="button" data-act="w-rm" data-id="${id}" aria-label="Remove ${esc(w.t)}">${ico('i-x')}</button></div>
      <div class="w-h"><h2 id="wh-${id}">${ico(w.ic)}${esc(w.t)}</h2>${w.head ? w.head() : ''}</div><div class="w-b">${w.body()}</div></section>`;
  }
  const newest = (a, b) => a.date < b.date ? 1 : a.date > b.date ? -1 : (b.seq || 0) - (a.seq || 0);
  function txIcon(t) { return t.type === 'income' ? 'i-wallet' : t.type === 'transfer' ? 'i-swap' : t.type === 'buy' || t.type === 'sell' ? (String(t.asset).startsWith('phys:') ? 'i-metals' : 'i-stocks') : 'i-card'; }
  function txAmount(t, dp = 2) {
    if (t.type === 'income' || t.type === 'sell') return `<span class="tx-a in">${money(t.amount, { dp, sign: true })}</span>`;
    if (t.type === 'transfer') return `<span class="tx-a">${money(t.amount, { dp })}</span>`;
    return `<span class="tx-a">${money(-t.amount, { dp })}</span>`;
  }
  function txRow(t) {
    const where = t.type === 'transfer' ? `${accName(t.account)} to ${accName(t.to)}` : accName(t.account);
    const what = t.type === 'buy' || t.type === 'sell' ? `${t.type === 'buy' ? 'Bought' : 'Sold'} ${qtyFmt(t.qty, M.asset(S, t.asset).unit)} ${esc(M.asset(S, t.asset).unit === 'item' ? 'item' + (t.qty === 1 ? '' : 's') : M.asset(S, t.asset).unit)}` : esc(catName(t));
    return `<li><span class="tx-ic">${ico(txIcon(t))}</span><span class="tx-t"><b>${esc(t.payee || catName(t))}</b><small>${dShort(t.date)} · ${what} · ${esc(where)}</small></span>${txAmount(t)}</li>`;
  }
  function insRow(x) { return `<li class="${x.tone}">${ico(x.tone === 'good' ? 'i-shield' : x.tone === 'bad' ? 'i-alert' : x.tone === 'warn' ? 'i-alert' : 'i-lamp')}<div><b>${esc(prefs.mask ? x.title.replace(/\$[\d,]+/g, '••••') : x.title)}</b><p>${esc(prefs.mask ? x.body.replace(/\$[\d,]+/g, '••••') : x.body)}</p></div></li>`; }
  function goalRow(g) {
    const gd = M.goalDate(g, g.monthly, TODAY), p = Math.min(100, g.saved / g.target * 100), late = g.date && gd.date && gd.date > g.date;
    return `<li class="click" data-act="goal" data-id="${g.id}" tabindex="0" role="button"><span class="nm"><span class="gicon">${ico(g.icon === 'shield' ? 'i-shield' : g.icon === 'home' ? 'i-home' : 'i-target')}</span><span>${esc(g.name)}</span></span><span class="vl">${money(g.saved)} <small>of ${money(g.target)}</small></span><span class="track"><i class="${p >= 100 ? 'done' : ''}" style="width:${p.toFixed(1)}%"></i></span>
      <span class="sub2"><span>${p.toFixed(0)}% · ${money(Math.max(0, g.target - g.saved))} to go</span><span>${gd.done ? 'Reached' : gd.date ? `${late ? 'Late: ' : ''}${mLong(gd.date)}` : 'Add a monthly amount'}</span></span></li>`;
  }
  function budgetBars(limit) {
    const c = calc(), rows = Object.entries(S.budgets).map(([k, b]) => ({ k, b, s: c.f.byCat[k] || 0 })).sort((a, b) => b.s / (b.b || 1) - a.s / (a.b || 1)).slice(0, limit || 99);
    const frac = c.el / Math.max(1, daysBetween(c.per.start, c.per.next));
    return `<p class="meta" style="margin:-8px 0 12px">${Math.round(frac * 100)}% of the pay period has passed</p><ul class="bars">${rows.map(r => { const p = r.b ? r.s / r.b * 100 : 0; return `<li class="click" data-act="go" data-href="#transactions?type=expense&cat=${r.k}&from=${c.per.start}" tabindex="0" role="link"><span class="nm"><span>${esc(M.CATS[r.k])}</span></span><span class="vl">${money(r.s)} <small>of ${money(r.b)}</small></span><span class="track"><i class="${p > 100 ? 'over' : ''}" style="width:${Math.min(100, p).toFixed(1)}%"></i></span><span class="sub2"><span>${p > 100 ? `${money(r.s - r.b)} over` : `${money(r.b - r.s)} left`}</span><span>${p.toFixed(0)}%</span></span></li>`; }).join('')}</ul>`;
  }

  // ---- simulator ---------------------------------------------------------------------------------------------
  const simP = () => { const c = calc(); return { start: prefs.sim.start != null ? prefs.sim.start : Math.round(c.pos.invest), monthly: prefs.sim.monthly != null ? prefs.sim.monthly : S.plan.invest, years: prefs.sim.years, rate: prefs.sim.rate, inflation: prefs.sim.inflation, spread: prefs.sim.spread }; };
  const YEARS = [1, 2, 3, 5, 10, 15, 20, 25, 30], RATES = [2, 3, 4, 5, 6, 7, 8, 9, 10, 12];
  function simWidget() {
    const s = simP(), r = M.project(s).pop();
    return `<div class="sim"><label class="fld"><span>Invest each month</span><div class="sim-amt"><input type="range" min="0" max="3000" step="25" value="${s.monthly}" data-in="sim-monthly" aria-label="Monthly amount"><input type="number" inputmode="numeric" min="0" step="25" value="${s.monthly}" data-in="sim-monthly" aria-label="Monthly amount in dollars"></div></label>
      <div class="sim-row"><label class="fld"><span>For</span><select data-in="sim-years">${YEARS.map(y => `<option value="${y}"${y === s.years ? ' selected' : ''}>${y} year${y > 1 ? 's' : ''}</option>`).join('')}</select></label>
      <label class="fld"><span>Expected return</span><select data-in="sim-rate">${RATES.map(y => `<option value="${y}"${y === s.rate ? ' selected' : ''}>${y}% a year</option>`).join('')}</select></label></div>
      <div class="sim-out"><div><small>Could grow to</small><b id="sim-v">${money(r.value)}</b></div><div><small>You would pay in</small><b id="sim-p">${money(r.paid)}</b></div></div>
      <p class="meta">Hypothetical, starting from your portfolio of ${money(s.start)}. Returns are not guaranteed.</p>
      <div style="display:flex;gap:8px;flex-wrap:wrap"><a class="btn brand" href="#simulator">Run simulation</a><button class="btn" type="button" data-act="sim-plan">Use in my plan</button></div></div>`;
  }
  function simWire() { /* inputs are delegated; outputs update in simUpdate */ }
  function simUpdate() {
    const s = simP(), rows = M.project(s), r = rows[rows.length - 1];
    $$('[data-in=sim-monthly]').forEach(i => { if (document.activeElement !== i) i.value = s.monthly; });
    const v = $('#sim-v'), p = $('#sim-p'); if (v) v.textContent = money(r.value); if (p) p.textContent = money(r.paid);
    if (route.page === 'simulator') simPageUpdate();
  }

  // ---- pages -----------------------------------------------------------------------------------------------------
  const PAGES = {};
  const T = (t, sub) => ({ title: t, sub });
  PAGES.dashboard = () => {
    const c = calc(), { pos, f, fpSame, av, per } = c;
    const incChg = fpSame.income ? (f.income / fpSame.income - 1) * 100 : null, expChg = fpSame.expense ? (f.expense / fpSame.expense - 1) * 100 : null;
    const nwChg = c.h30 && c.h30.nw ? (pos.netWorth - c.h30.nw) / Math.abs(c.h30.nw) * 100 : null;
    const maxS = Math.max(1, ...c.spendHist.map(x => x.v)), topCats = Object.entries(f.byCat).sort((a, b) => b[1] - a[1]).slice(0, 2);
    const vs = 'vs the same point last pay period';
    const row1 = `<section class="row1" aria-label="This pay period">
      <button class="st" type="button" data-act="go" data-href="#transactions?type=income&from=${per.start}"><span class="st-h">${ico('i-wallet')}Income${ico('i-chevron').replace('class="ico"', 'class="ico go"')}</span><span class="st-v" data-roll="inc">${money(f.income)}</span>
        <span class="st-c">${incChg == null ? 'Nothing to compare yet' : `<span class="chg ${chgCls(incChg)}">${pct(incChg)}</span> ${vs}`}</span>
        <span class="st-x">${Object.entries(f.byIncome).map(([k, v]) => `<div><span>${esc(M.INCOME_CATS[k] || k)}</span><b>${money(v)}</b></div>`).join('') || '<div><span>No income yet this period</span></div>'}</span></button>
      <button class="st nw" type="button" data-act="go" data-href="#accounts"><span class="st-h">${ico('i-pie')}Net worth${ico('i-chevron').replace('class="ico"', 'class="ico go"')}</span><span class="st-v" data-roll="nw">${money(pos.netWorth)}</span>
        <span class="st-c">${nwChg == null ? '' : `<span class="chg ${chgCls(nwChg)}">${pct(nwChg)}</span> in 30 days`}</span>${prefs.mask ? '' : spark(c.hist.slice(-90).map(x => x.nw))}
        <span class="st-x"><div><span>Assets</span><b>${money(pos.assets)}</b></div><div><span>Liabilities</span><b>${money(-pos.liabilities)}</b></div></span></button>
      <button class="st" type="button" data-act="go" data-href="#transactions?type=expense&from=${per.start}"><span class="st-h">${ico('i-card')}Expenses${ico('i-chevron').replace('class="ico"', 'class="ico go"')}</span><span class="st-v" data-roll="exp">${money(f.expense)}</span>
        <span class="st-c">${expChg == null ? 'Nothing to compare yet' : `<b class="${expChg > 0 ? 'neg' : 'pos'}">${pct(expChg)}</b> ${vs}`}</span>
        <span class="st-x">${topCats.map(([k, v]) => `<div><span>${esc(M.CATS[k])}</span><b>${money(v)}</b></div>`).join('')}</span>
        <span class="mini-bars" aria-hidden="true">${c.spendHist.map((x, i) => `<i class="${i === c.spendHist.length - 1 ? 'now' : ''}" style="height:${Math.max(4, x.v / maxS * 100)}%"></i>`).join('')}</span></button>
      <div class="st av"><span class="st-h">${ico('i-calendar')}Available to spend</span><span class="st-v ${av.left < 0 ? 'neg' : ''}" data-roll="av">${money(av.left)}</span>
        <span class="st-c">${per.daysLeft} days to payday, ${dShort(per.next)}</span>
        <span class="st-x"><div><span>Each day</span><b>${money(av.perDay)}</b></div><div><span>Set aside</span><b>${money(av.committed)}</b></div></span>
        <button class="btn plan-btn" type="button" data-act="plan">View plan</button></div></section>`;
    const qa = `<div class="qa" role="group" aria-label="Quick actions"><button type="button" data-act="add" data-type="expense">${ico('i-card')}Expense</button><button type="button" data-act="add" data-type="income">${ico('i-wallet')}Income</button><button type="button" data-act="add" data-type="transfer">${ico('i-swap')}Transfer</button><button type="button" data-act="add" data-type="invest">${ico('i-stocks')}Invest</button></div>`;
    const hidden = Object.keys(WIDGETS).filter(k => !layout.some(x => x[0] === k));
    const grid = `<div class="wgrid${customizing ? ' customizing' : ''}" id="wgrid">${layout.map(widgetHtml).join('')}${customizing ? `<div class="w-add"><span class="meta">${hidden.length ? 'Add a widget' : 'Every widget is on your dashboard'}</span>${hidden.slice(0, pickAll ? 99 : 4).map(k => `<button class="btn" type="button" data-act="w-add" data-id="${k}">${ico('i-plus')}${esc(WIDGETS[k].t)}</button>`).join('')}${!pickAll && hidden.length > 4 ? `<button class="btn ghost" type="button" data-act="w-all">Show all ${hidden.length}</button>` : ''}</div>` : ''}</div>`;
    const tools = `<div class="dash-tools">${customizing ? `<button class="btn ghost" type="button" data-act="w-reset">Reset layout</button><button class="btn brand" type="button" data-act="custom">Done</button>` : `<button class="btn ghost" type="button" data-act="custom">${ico('i-layout')}Customize dashboard</button>`}</div>`;
    return { html: `<h2 class="sr">Dashboard</h2>${row1}${qa}${grid}${tools}`, after: () => layout.forEach(([id]) => WIDGETS[id].after && WIDGETS[id].after()) };
  };

  PAGES.accounts = () => {
    const c = calc(), b = c.pos.accounts, tot = c.pos.assets;
    const rows = S.accounts.map(a => ({ a, v: b[a.id] || 0 }));
    return { html: `<div class="pg-head"><div><h2>Accounts</h2><p>Each balance is its opening balance plus every record since ${dLong(S.start)}.</p></div><div class="acts"><button class="btn" type="button" data-act="add" data-type="transfer">${ico('i-swap')}Transfer money</button></div></div>
      <div class="sum"><div><small>Assets</small><b>${money(c.pos.assets)}</b><span>cash ${money(c.pos.cash)} · investments ${money(c.pos.invest)}</span></div><div><small>Liabilities</small><b>${money(-c.pos.liabilities)}</b><span>card and loan</span></div><div><small>Net worth</small><b>${money(c.pos.netWorth)}</b><span>assets minus liabilities</span></div></div>
      <div class="table-panel"><table class="data-table stack"><thead><tr><th scope="col">Account</th><th scope="col">Type</th><th class="num" scope="col">Balance</th><th class="num" scope="col">Share of assets</th></tr></thead><tbody>
      ${rows.map(({ a, v }) => `<tr class="click" data-act="go" data-href="#transactions?acc=${a.id}"><th scope="row">${esc(a.name)}<small>${M.LIABILITY(a.type) ? 'You owe this' : 'Yours'}</small></th><td data-l="Type">${esc(M.ACCOUNT_TYPES[a.type])}</td><td class="num"><b>${money(v, { dp: 2 })}</b></td><td class="num" data-l="Share">${!M.LIABILITY(a.type) && v > 0 ? (v / tot * 100).toFixed(1) + '%' : '–'}</td></tr>`).join('')}
      <tr class="click" data-act="go" data-href="#portfolio"><th scope="row">Investments<small>Valued at today's prices</small></th><td data-l="Type">Holdings</td><td class="num"><b>${money(c.pos.invest, { dp: 2 })}</b></td><td class="num" data-l="Share">${(c.pos.invest / tot * 100).toFixed(1)}%</td></tr>
      </tbody></table></div>` };
  };

  // Transactions: filters live in the address, so a card on the dashboard can open the list already filtered
  const PERIODS = [['', 'All time'], ['period', 'This pay period'], ['last', 'Last pay period'], ['3m', 'Last 3 months'], ['12m', 'Last 12 months']];
  function txFilter(q) {
    const c = calc(); let from = q.from || '', to = q.to || '';
    if (q.per === 'period') { from = c.per.start; to = ''; } else if (q.per === 'last') { from = c.prev.start; to = c.prev.end; } else if (q.per === '3m') from = M.addDays(TODAY, -91); else if (q.per === '12m') from = M.addDays(TODAY, -365);
    const s = (q.s || '').toLowerCase();
    return S.txs.filter(t => (!q.type || t.type === q.type) && (!q.cat || t.category === q.cat) && (!q.acc || t.account === q.acc || t.to === q.acc) && (!from || t.date >= from) && (!to || t.date <= to)
      && (!s || [t.payee, t.note, catName(t), accName(t.account)].join(' ').toLowerCase().includes(s))).sort(newest);
  }
  function txTable(q) {
    const list = txFilter(q), inc = sum(list.filter(t => t.type === 'income').map(t => t.amount)), exp = sum(list.filter(t => t.type === 'expense').map(t => t.amount));
    return `<p class="meta" style="margin-bottom:12px">${list.length} record${list.length === 1 ? '' : 's'} · income ${money(inc)} · spending ${money(exp)}</p>
      ${list.length ? `<div class="table-panel"><table class="data-table stack"><thead><tr><th scope="col">Date</th><th scope="col">Description</th><th scope="col">Category</th><th scope="col">Account</th><th class="num" scope="col">Amount</th><th class="act"><span class="sr">Actions</span></th></tr></thead><tbody>
      ${list.slice(0, txLimit).map(t => `<tr data-k="${t.id}" data-swipe><td data-l="Date">${dLong(t.date)}</td><th scope="row">${esc(t.payee || catName(t))}${t.note ? `<small>${esc(t.note)}</small>` : ''}${t.orig && t.orig.cur !== 'USD' ? `<small>${esc(nf(t.orig.cur, 0).format(t.orig.amount))} entered</small>` : ''}</th><td data-l="Category">${esc(catName(t))}</td><td data-l="Account">${esc(t.type === 'transfer' ? `${accName(t.account)} to ${accName(t.to)}` : accName(t.account))}</td><td class="num">${txAmount(t)}</td><td class="act"><button class="btn ghost" type="button" data-act="del-tx" data-id="${t.id}" aria-label="Delete ${esc(t.payee || 'record')} of ${dLong(t.date)}">${ico('i-trash')}</button></td></tr>`).join('')}
      </tbody></table></div>${list.length > txLimit ? `<div class="more-row"><button class="btn" type="button" data-act="tx-more">Show ${Math.min(60, list.length - txLimit)} more</button></div>` : ''}` : '<p class="empty"><b>No records match</b>Change the filters to see more</p>'}`;
  }
  PAGES.transactions = r => {
    const q = r.q, opt = (v, n, cur) => `<option value="${v}"${cur === v ? ' selected' : ''}>${esc(n)}</option>`;
    const cats = q.type === 'income' ? M.INCOME_CATS : M.CATS;
    return { html: `<div class="pg-head"><div><h2>Transactions</h2><p>Spending and income. Transfers and investments move money between your own accounts, so they are not counted as spending.</p></div><div class="acts"><button class="btn primary" type="button" data-act="add" data-type="expense">${ico('i-plus')}Add transaction</button></div></div>
      <div class="filters" role="search"><input type="search" data-in="tx-f" data-k="s" value="${esc(q.s || '')}" placeholder="Search" aria-label="Search records" enterkeyhint="search" autocapitalize="off">
      <select data-in="tx-f" data-k="type" aria-label="Type">${opt('', 'All types', q.type || '')}${opt('expense', 'Spending', q.type)}${opt('income', 'Income', q.type)}${opt('transfer', 'Transfers', q.type)}${opt('buy', 'Investments bought', q.type)}${opt('sell', 'Investments sold', q.type)}</select>
      <select data-in="tx-f" data-k="cat" aria-label="Category">${opt('', 'All categories', q.cat || '')}${Object.entries(cats).map(([k, n]) => opt(k, n, q.cat)).join('')}</select>
      <select data-in="tx-f" data-k="acc" aria-label="Account">${opt('', 'All accounts', q.acc || '')}${S.accounts.map(a => opt(a.id, a.name, q.acc)).join('')}</select>
      <select data-in="tx-f" data-k="per" aria-label="Period">${PERIODS.map(([k, n]) => opt(k, n, q.per || '')).join('')}</select>
      ${q.from || q.to ? `<button class="btn ghost" type="button" data-act="tx-clear-dates">From ${dShort(q.from || S.start)}${q.to ? ' to ' + dShort(q.to) : ''} ${ico('i-x')}</button>` : ''}</div>
      <div id="tx-out">${txTable(q)}</div>` };
  };

  PAGES.budgets = () => {
    const c = calc(), tb = sum(Object.values(S.budgets)), ts = sum(Object.keys(S.budgets).map(k => c.f.byCat[k] || 0));
    return { html: `<div class="pg-head"><div><h2>Budgets</h2><p>This pay period, ${dLong(c.per.start)} to ${dLong(c.per.end)}. Change an amount and every figure on the page follows.</p></div></div>
      <div class="sum"><div><small>Budgeted</small><b>${money(tb)}</b></div><div><small>Spent so far</small><b>${money(ts)}</b><span>${(ts / Math.max(1, tb) * 100).toFixed(0)}% of the budget</span></div><div><small>Left</small><b>${money(tb - ts)}</b><span>${c.per.daysLeft} days to payday</span></div></div>
      <div class="pg-grid"><section class="w"><div class="w-h"><h2>${ico('i-budget')}By category</h2></div>${budgetBars()}</section>
      <section class="w"><div class="w-h"><h2>${ico('i-settings')}Monthly amounts</h2></div><div class="fgrid">${Object.entries(S.budgets).map(([k, v]) => `<label class="fld"><span>${esc(M.CATS[k])}</span><input type="number" inputmode="numeric" min="0" step="10" value="${v}" data-in="budget" data-k="${k}"></label>`).join('')}</div><p class="fine">Budgets apply to each pay period. In the demo they reset when you reload the page.</p></section></div>` };
  };

  PAGES.goals = () => {
    const un = M.unallocated(S), free = sum(Object.values(un));
    return { html: `<div class="pg-head"><div><h2>Savings goals</h2><p>Goals share your savings account. Change a monthly amount to see when you would get there.</p></div><div class="acts"><button class="btn primary" type="button" data-act="add" data-type="goal">${ico('i-plus')}Add goal</button></div></div>
      <div class="sum"><div><small>Saved towards goals</small><b>${money(sum(S.goals.map(g => g.saved)))}</b></div><div><small>Targets</small><b>${money(sum(S.goals.map(g => g.target)))}</b></div><div><small>Not given to a goal</small><b>${money(free)}</b><span>in ${esc(accName('sav'))}</span></div><div><small>Each month</small><b>${money(sum(S.goals.map(g => g.monthly)))}</b><span>across ${S.goals.length} goals</span></div></div>
      <div class="pg-grid">${S.goals.map(g => `<section class="w" style="grid-column:span 4"><div class="w-h"><h2>${ico(g.icon === 'shield' ? 'i-shield' : g.icon === 'home' ? 'i-home' : 'i-target')}${esc(g.name)}</h2><button class="link-btn" type="button" data-act="goal" data-id="${g.id}">Details${ico('i-chevron')}</button></div>
        <ul class="bars">${goalRow(g).replace('class="click" data-act="goal"', 'data-x="goal"')}</ul>
        <label class="fld" style="margin-top:16px"><span>Each month: <b data-out="gm-${g.id}">${money(g.monthly, { show: true })}</b></span><input type="range" min="0" max="2000" step="10" value="${g.monthly}" data-in="goal-monthly" data-id="${g.id}" aria-label="Monthly amount for ${esc(g.name)}"></label>
        <p class="meta" data-out="gd-${g.id}">${goalWhen(g, g.monthly)}</p></section>`).join('')}</div>` };
  };
  function goalWhen(g, monthly) {
    const gd = M.goalDate(g, monthly, TODAY);
    if (gd.done) return 'Reached';
    if (!gd.date) return 'Add a monthly amount to see a date';
    const t = g.date ? (gd.date <= g.date ? `, on time for ${mLong(g.date)}` : `, ${daysBetween(g.date, gd.date) > 0 ? Math.round(daysBetween(g.date, gd.date) / 30.4) : 0} months after your target of ${mLong(g.date)}`) : '';
    return `Reached in ${gd.months} month${gd.months === 1 ? '' : 's'}, ${mLong(gd.date)}${t}`;
  }

  PAGES.portfolio = r => {
    const c = calc(), pos = c.pos, parts = classTotals(pos).filter(p => p.cls !== 'cash'), cls = r.arg && CLS[r.arg] ? r.arg : '';
    const items = pos.items.filter(i => !cls || i.cls === cls).sort((a, b) => b.value - a.value), realized = sum(Object.values(M.holdings(S)).map(h => h.realized));
    const phys = items.filter(i => i.asset.metal);
    const act = S.txs.filter(t => (t.type === 'buy' || t.type === 'sell') && (!cls || M.asset(S, t.asset).cls === cls)).sort(newest);
    return { html: `<div class="pg-head"><div><h2>Portfolio${cls ? ': ' + esc(CLS[cls]) : ''}</h2><p>Valued at live prices from the same sources as Qimto's markets pages. Buying and selling moves money; it is not spending.</p></div><div class="acts"><button class="btn primary" type="button" data-act="add" data-type="invest">${ico('i-plus')}Record a purchase</button><button class="btn" type="button" data-act="add" data-type="invest" data-side="sell">Record a sale</button></div></div>
      <div class="sum"><div><small>Value</small><b>${money(pos.invest)}</b></div><div><small>Paid in</small><b>${money(pos.cost)}</b></div><div><small>Gain or loss</small><b class="${pos.gain >= 0 ? 'pos' : 'neg'}">${money(pos.gain, { sign: true })}</b><span>${pct(pos.cost ? pos.gain / pos.cost * 100 : null)} on what you paid</span></div><div><small>Realised from sales</small><b>${money(realized, { sign: true })}</b></div><div><small>Cash in brokerage</small><b>${money(pos.brokerCash)}</b></div></div>
      <div class="chips" role="group" aria-label="Asset class"><button type="button" data-act="go" data-href="#portfolio" aria-pressed="${!cls}">All</button>${parts.map(p => `<button type="button" data-act="go" data-href="#portfolio/${p.cls}" aria-pressed="${cls === p.cls}"><i class="swatch" style="--sw:var(--c-${p.cls});margin-right:6px"></i>${esc(CLS[p.cls])}</button>`).join('')}</div>
      <div class="table-panel"><table class="data-table stack"><thead><tr><th scope="col">Holding</th><th class="num" scope="col">Quantity</th><th class="num" scope="col">Price</th><th class="num" scope="col">Value</th><th class="num" scope="col">Paid</th><th class="num" scope="col">Gain or loss</th><th class="act"><span class="sr">Actions</span></th></tr></thead><tbody>
      ${items.map(i => { const u = i.value / i.qty; return `<tr><th scope="row"><span style="display:inline-flex;align-items:center;gap:8px"><i class="swatch" style="--sw:var(--c-${i.cls})"></i>${esc(i.name)}</span><small>${esc(CLS[i.cls])}${i.asset.metal ? ` · ${i.asset.grams.toFixed(i.asset.grams % 1 ? 2 : 0)} g, ${Math.round(i.asset.purity * 1000)}/1000 fine` : ''}</small></th><td class="num" data-l="Quantity">${qtyFmt(i.qty, i.unit)} ${esc(i.unit === 'item' ? '' : i.unit)}</td><td class="num" data-l="Price">${usd(u)}</td><td class="num"><b>${money(i.value)}</b></td><td class="num" data-l="Paid">${money(i.cost)}</td><td class="num" data-l="Gain or loss"><span class="chg ${chgCls(i.gain)}">${money(i.gain, { sign: true })}</span><small>${pct(i.cost ? i.gain / i.cost * 100 : null)}</small></td><td class="act"><button class="btn ghost" type="button" data-act="add" data-type="invest" data-asset="${esc(i.id)}">Buy</button><button class="btn ghost" type="button" data-act="add" data-type="invest" data-side="sell" data-asset="${esc(i.id)}">Sell</button></td></tr>`; }).join('') || '<tr><td colspan="7"><p class="empty">No holdings in this class</p></td></tr>'}
      </tbody></table></div>
      ${pos.unpriced.length ? `<p class="fine">${pos.unpriced.map(u => esc(u.name)).join(', ')}: price unavailable right now, so ${pos.unpriced.length === 1 ? 'it is' : 'they are'} left out of the totals.</p>` : ''}
      ${phys.length ? `<h3 style="margin:32px 0 4px">Gold and silver you hold</h3><p class="meta" style="margin-bottom:12px">Four different figures: what you paid, the metal inside at today's price, what a shop would charge for the same item today, and what a shop might pay you for it.</p>
      <div class="table-panel"><table class="data-table stack"><thead><tr><th scope="col">Item</th><th class="num" scope="col">You paid</th><th class="num" scope="col">Metal value</th><th class="num" scope="col">Shop price today</th><th class="num" scope="col">Resale estimate</th></tr></thead><tbody>
      ${phys.map(i => { const x = physical(i); return `<tr><th scope="row">${esc(i.name)}<small>${i.qty} item${i.qty === 1 ? '' : 's'} · ${esc(i.asset.form)}</small></th><td class="num" data-l="You paid">${money(x.cost)}</td><td class="num" data-l="Metal value"><b>${money(x.intrinsic)}</b></td><td class="num" data-l="Shop price today">${x.retail ? money(x.retail) : '–'}${x.retailSrc ? `<small>${x.retailSrc}</small>` : '<small>No shop price for this item</small>'}</td><td class="num" data-l="Resale estimate">${money(x.resale)}<small>metal value less ${x.buyback}%</small></td></tr>`; }).join('')}
      </tbody></table></div><p class="fine">Shop prices and charges follow the Lebanon page: <a href="../#lebanon/gold">gold and silver in Lebanon</a>. Your jewellery charges and buy-back rate are in <a href="../#setup">Settings</a> on the markets site.</p>` : ''}
      <h3 style="margin:32px 0 12px">Investment activity</h3>${act.length ? `<div class="table-panel"><table class="data-table stack"><thead><tr><th scope="col">Date</th><th scope="col">Holding</th><th class="num" scope="col">Quantity</th><th class="num" scope="col">Price</th><th class="num" scope="col">Amount</th></tr></thead><tbody>${act.slice(0, 40).map(t => `<tr><td data-l="Date">${dLong(t.date)}</td><th scope="row">${t.type === 'buy' ? 'Bought' : 'Sold'} ${esc(M.asset(S, t.asset).name)}<small>${esc(t.payee || '')} · ${esc(accName(t.account))}</small></th><td class="num" data-l="Quantity">${qtyFmt(t.qty, M.asset(S, t.asset).unit)}</td><td class="num" data-l="Price">${usd(t.amount / t.qty)}</td><td class="num">${txAmount(t)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="empty">No purchases or sales yet</p>'}` };
  };

  PAGES.watchlist = () => {
    const held = M.holdings(S), avail = Object.keys(M.MARKET).filter(k => !S.watch.includes(k));
    return { html: `<div class="pg-head"><div><h2>Watchlist</h2><p>Live prices for what you follow. Alerts are checked each time prices refresh while My Qimto is open.</p></div></div>
      <div class="filters"><select id="w-pick" aria-label="Instrument to watch">${avail.map(k => `<option value="${k}">${esc(M.MARKET[k][0])}</option>`).join('')}</select><button class="btn" type="button" data-act="watch-add">${ico('i-plus')}Add to watchlist</button></div>
      <div class="table-panel"><table class="data-table stack"><thead><tr><th scope="col">Instrument</th><th class="num" scope="col">Price</th><th class="num" scope="col">24 hours</th><th class="num" scope="col">You hold</th><th class="act"><span class="sr">Actions</span></th></tr></thead><tbody>
      ${S.watch.map(tv => { const p = P[tv], h = held[tv]; return `<tr data-k="${esc(tv)}" data-swipe><th scope="row">${esc(M.MARKET[tv][0])}<small>${esc(CLS[M.MARKET[tv][1]])}</small></th><td class="num" data-l="Price"><b>${p ? usd(p.live) : 'Price unavailable'}</b></td><td class="num" data-l="24 hours">${p && p.chg != null ? `<span class="chg ${chgCls(p.chg)}">${pct(p.chg, 2)}</span>` : '–'}</td><td class="num" data-l="You hold">${h && h.qty ? qtyFmt(h.qty, M.MARKET[tv][2]) : '–'}</td><td class="act"><button class="btn ghost" type="button" data-act="add" data-type="invest" data-asset="${tv}">Buy</button><button class="btn ghost" type="button" data-act="alert" data-asset="${tv}">Alert</button><button class="btn ghost" type="button" data-act="watch-rm" data-asset="${tv}" aria-label="Remove ${esc(M.MARKET[tv][0])}">${ico('i-x')}</button></td></tr>`; }).join('') || '<tr><td colspan="5"><p class="empty">Nothing on your watchlist</p></td></tr>'}
      </tbody></table></div>
      <h3 style="margin:32px 0 12px">Price alerts</h3>${S.alerts.length ? `<div class="table-panel"><table class="data-table stack"><thead><tr><th scope="col">Instrument</th><th scope="col">When</th><th class="num" scope="col">Price now</th><th scope="col">Status</th><th class="act"><span class="sr">Actions</span></th></tr></thead><tbody>${S.alerts.map(a => { const p = P[a.tv] && P[a.tv].live, hit = alertHit(a); return `<tr data-k="${a.id}" data-swipe><th scope="row">${esc((M.MARKET[a.tv] || [a.tv])[0])}</th><td data-l="When">${a.dir === 'above' ? 'Rises above' : 'Falls below'} ${usd(a.price)}</td><td class="num" data-l="Price now">${p ? usd(p) : '–'}</td><td data-l="Status">${hit ? '<span class="kind warn">Reached</span>' : p ? `${pct(Math.abs(a.price / p - 1) * 100, 1, false)} away` : 'Waiting for a price'}</td><td class="act"><button class="btn ghost" type="button" data-act="alert-rm" data-id="${a.id}" aria-label="Remove this alert">${ico('i-x')}</button></td></tr>`; }).join('')}</tbody></table></div>` : '<p class="empty">No alerts</p>'}` };
  };
  const alertHit = a => { const p = P[a.tv] && P[a.tv].live; return !!p && (a.dir === 'above' ? p >= a.price : p <= a.price); };

  PAGES.simulator = () => {
    const s = simP();
    return { html: `<div class="pg-head"><div><h2>Growth simulator <span class="hyp">Hypothetical</span></h2><p>What regular investing could grow to. Returns vary from year to year and can be negative; past prices do not predict future ones. This is not financial advice.</p></div></div>
      <div class="pg-grid"><section class="w" style="grid-column:span 4"><div class="w-h"><h2>${ico('i-settings')}Assumptions</h2></div><div class="sim">
        <label class="fld"><span>Start with</span><input type="number" inputmode="numeric" min="0" step="100" value="${s.start}" data-in="sim-start"><small>Your portfolio today is ${money(calc().pos.invest)}</small></label>
        <label class="fld"><span>Invest each month</span><input type="range" min="0" max="3000" step="25" value="${s.monthly}" data-in="sim-monthly" aria-label="Monthly amount"><input type="number" inputmode="numeric" min="0" step="25" value="${s.monthly}" data-in="sim-monthly" aria-label="Monthly amount in dollars"><small>Your plan invests ${money(S.plan.invest, { show: true })} a month</small></label>
        <div class="sim-row"><label class="fld"><span>For</span><select data-in="sim-years">${YEARS.map(y => `<option value="${y}"${y === s.years ? ' selected' : ''}>${y} year${y > 1 ? 's' : ''}</option>`).join('')}</select></label>
        <label class="fld"><span>Expected return</span><select data-in="sim-rate">${RATES.map(y => `<option value="${y}"${y === s.rate ? ' selected' : ''}>${y}% a year</option>`).join('')}</select></label>
        <label class="fld"><span>Inflation</span><select data-in="sim-infl">${[0, 2, 3, 4, 5].map(y => `<option value="${y}"${y === s.inflation ? ' selected' : ''}>${y}% a year</option>`).join('')}</select></label>
        <label class="fld"><span>Scenario range</span><select data-in="sim-spread">${[1, 2, 3, 4].map(y => `<option value="${y}"${y === s.spread ? ' selected' : ''}>± ${y} points</option>`).join('')}</select></label></div>
        <button class="btn" type="button" data-act="sim-plan">Use this amount in my plan</button></div></section>
      <section class="w" style="grid-column:span 8"><div class="w-h"><h2>${ico('i-growth')}Projection</h2></div><div id="sim-out"></div><div class="chart" id="ch-sim"></div>
        <div class="legend"><span><i></i>Expected value</span><span><i class="band"></i>Lower to higher return</span><span><i class="mint"></i>In today's money</span><span><i class="dash"></i>What you pay in</span></div></section>
      <section class="w" style="grid-column:span 12"><div class="w-h"><h2>${ico('i-list')}Year by year</h2></div><div class="table-panel" id="sim-table"></div></section></div>`, after: simPageUpdate };
  };
  function simPageUpdate() {
    const s = simP(), base = M.project(s), lo = M.project(Object.assign({}, s, { rate: Math.max(0, s.rate - s.spread) })), hi = M.project(Object.assign({}, s, { rate: s.rate + s.spread }));
    const e = base[base.length - 1], out = $('#sim-out'); if (!out) return;
    out.innerHTML = `<div class="sum" style="margin-top:0"><div><small>Expected after ${s.years} year${s.years > 1 ? 's' : ''}</small><b>${money(e.value)}</b><span>at ${s.rate}% a year</span></div><div><small>Lower return</small><b>${money(lo[lo.length - 1].value)}</b><span>at ${Math.max(0, s.rate - s.spread)}%</span></div><div><small>Higher return</small><b>${money(hi[hi.length - 1].value)}</b><span>at ${s.rate + s.spread}%</span></div><div><small>You pay in</small><b>${money(e.paid)}</b><span>growth ${money(e.value - e.paid, { sign: true })}</span></div><div><small>In today's money</small><b>${money(e.real)}</b><span>after ${s.inflation}% inflation</span></div></div>`;
    lineChart($('#ch-sim'), { n: base.length, h: 280, fy: t => money(t, { compact: true, show: true }), label: 'Hypothetical projection', x: i => i ? `Year ${base[i].y}` : 'Now', band: { lo: i => lo[i].value, hi: i => hi[i].value },
      lines: [{ get: i => base[i].value, cls: 'ln', dot: 'dot' }, { get: i => base[i].real, cls: 'ln3', dot: 'dot3' }, { get: i => base[i].paid, cls: 'ln2', dot: 'dot2' }],
      tip: i => tipRows(i ? `After ${base[i].y} year${base[i].y > 1 ? 's' : ''}` : 'Now', [['Expected', money(base[i].value), 'var(--chart)'], ['Range', `${money(lo[i].value)} to ${money(hi[i].value)}`], ["Today's money", money(base[i].real), 'var(--chart-2)'], ['Paid in', money(base[i].paid), 'var(--text-2)']]) });
    $('#sim-table').innerHTML = `<table class="data-table stack"><thead><tr><th scope="col">Year</th><th class="num" scope="col">Paid in</th><th class="num" scope="col">Growth</th><th class="num" scope="col">Expected value</th><th class="num" scope="col">Lower to higher</th><th class="num" scope="col">In today's money</th></tr></thead><tbody>${base.slice(1).map((x, i) => `<tr><th scope="row">${x.y}</th><td class="num" data-l="Paid in">${money(x.paid)}</td><td class="num" data-l="Growth">${money(x.value - x.paid, { sign: true })}</td><td class="num"><b>${money(x.value)}</b></td><td class="num" data-l="Range">${money(lo[i + 1].value)} to ${money(hi[i + 1].value)}</td><td class="num" data-l="Today's money">${money(x.real)}</td></tr>`).join('')}</tbody></table>`;
  }

  PAGES.insights = () => {
    const ins = M.insights(S, P, TODAY), ms = monthsFull().slice(0, -1).slice(-6);
    return { html: `<div class="pg-head"><div><h2>Financial insights</h2><p>Plain rules applied to your own records, each with the figures behind it. Nothing here is a prediction.</p></div></div>
      <div class="pg-grid"><section class="w" style="grid-column:span 7"><div class="w-h"><h2>${ico('i-lamp')}What stands out</h2></div><ul class="ins">${ins.map(insRow).join('')}</ul></section>
      <section class="w" style="grid-column:span 5"><div class="w-h"><h2>${ico('i-pulse')}Kept each month</h2></div><ul class="bars">${ms.map(m => { const r = m.income ? (m.income - m.expense) / m.income * 100 : 0; return `<li><span class="nm"><span>${mLong(m.m + '-01')}</span></span><span class="vl">${money(m.income - m.expense)} <small>${pct(r, 0, false)}</small></span><span class="track"><i style="width:${Math.max(0, Math.min(100, r))}%"></i></span></li>`; }).join('')}</ul></section>
      <section class="w" style="grid-column:span 12"><div class="w-h"><h2>${ico('i-info')}How these are worked out</h2></div><div class="rows">
        <div><span>Income kept</span><span>Income minus spending, over the last three full months</span></div>
        <div><span>Emergency cover</span><span>Savings account balance divided by average monthly spending; six months is the usual target</span></div>
        <div><span>Money sitting idle</span><span>Everyday account balance above two months of spending</span></div>
        <div><span>Over budget</span><span>Category spending this pay period above its budget</span></div>
        <div><span>Subscriptions and card</span><span>Your recurring subscriptions and the card balance today</span></div></div></section></div>` };
  };

  PAGES.reports = () => {
    const ms = monthsFull(), cats = Object.keys(M.CATS);
    return { html: `<div class="pg-head"><div><h2>Reports</h2><p>Calendar months from ${mLong(S.start)}. The current month runs to today.</p></div><div class="acts"><button class="btn" type="button" data-act="export" data-f="csv">${ico('i-download')}Export CSV</button><button class="btn" type="button" data-act="export" data-f="json">${ico('i-download')}Export JSON</button></div></div>
      <h3 style="margin-bottom:12px">Income and spending</h3><div class="table-panel"><table class="data-table stack"><thead><tr><th scope="col">Month</th><th class="num" scope="col">Income</th><th class="num" scope="col">Spending</th><th class="num" scope="col">Left over</th><th class="num" scope="col">Kept</th></tr></thead><tbody>
      ${ms.slice().reverse().map(m => `<tr class="click" data-act="go" data-href="#transactions?from=${m.m}-01&to=${M.mkDate(+m.m.slice(0, 4), +m.m.slice(5, 7) - 1, 31)}"><th scope="row">${mLong(m.m + '-01')}${m.m === TODAY.slice(0, 7) ? '<small>so far</small>' : ''}</th><td class="num" data-l="Income">${money(m.income)}</td><td class="num" data-l="Spending">${money(m.expense)}</td><td class="num"><b>${money(m.income - m.expense, { sign: true })}</b></td><td class="num" data-l="Kept">${m.income ? pct((m.income - m.expense) / m.income * 100, 0, false) : '–'}</td></tr>`).join('')}
      <tr><th scope="row">Total</th><td class="num" data-l="Income"><b>${money(sum(ms.map(m => m.income)))}</b></td><td class="num" data-l="Spending"><b>${money(sum(ms.map(m => m.expense)))}</b></td><td class="num"><b>${money(sum(ms.map(m => m.income - m.expense)), { sign: true })}</b></td><td class="num"></td></tr></tbody></table></div>
      <h3 style="margin:32px 0 12px">Spending by category</h3><div class="table-panel"><table class="data-table"><thead><tr><th scope="col">Category</th>${ms.slice(-6).map(m => `<th class="num" scope="col">${mShort(m.m + '-01')}</th>`).join('')}<th class="num" scope="col">12-month average</th></tr></thead><tbody>
      ${cats.map(k => `<tr><th scope="row">${esc(M.CATS[k])}</th>${ms.slice(-6).map(m => `<td class="num">${money(m.byCat[k] || 0)}</td>`).join('')}<td class="num"><b>${money(sum(ms.slice(0, -1).slice(-12).map(m => m.byCat[k] || 0)) / Math.max(1, Math.min(12, ms.length - 1)))}</b></td></tr>`).join('')}</tbody></table></div>
      <p class="fine">Exports are made in your browser from the records on this page. In the demo they contain the fictional records.</p>` };
  };

  PAGES.settings = () => {
    const js = jewelSet(), th = document.documentElement.dataset.themePref || 'system';
    const cur = (k, n) => `<label><input type="radio" name="cur" value="${k}" data-in="cur"${prefs.cur === k ? ' checked' : ''}${FX[k] ? '' : ' disabled'}><span>${n}</span></label>`;
    return { html: `<div class="pg-head"><div><h2>Settings</h2><p>Display choices are saved on this device. Records are not.</p></div></div>
      <div class="pg-grid">
      <section class="w" style="grid-column:span 6"><div class="w-h"><h2>${ico('i-user')}Profile</h2></div><label class="fld"><span>Your name, for the greeting</span><input type="text" value="${esc(prefs.name)}" data-in="name" autocomplete="given-name" autocapitalize="words" maxlength="40" enterkeyhint="done"><small>Kept on this device only</small></label></section>
      <section class="w" style="grid-column:span 6"><div class="w-h"><h2>${ico('i-globe')}Display</h2></div>
        <fieldset class="seg" style="grid-template-columns:repeat(3,minmax(0,1fr))"><legend class="sr">Currency</legend>${cur('USD', 'US dollar')}${cur('LBP', 'Lebanese pound')}${cur('EUR', 'Euro')}</fieldset>
        <p class="fine">${FX.LBP ? `1 USD = ${FX.LBP.toLocaleString('en-US')} LBP, from ${esc(FXsrc.LBP.source || 'the Lebanon page')}${FXsrc.LBP.as_of ? ', ' + dLong(String(FXsrc.LBP.as_of).slice(0, 10)) : ''}. ` : 'The lira rate is unavailable right now. '}${FX.EUR ? `1 EUR = ${usd(1 / FX.EUR, 4)} live.` : 'The euro rate is unavailable right now.'} Records stay in dollars; this only changes how they are shown.</p>
        <label class="fld" style="margin-top:16px"><span>Theme</span><select data-in="theme">${[['system', 'Same as this device'], ['dark', 'Dark'], ['light', 'Light']].map(([k, n]) => `<option value="${k}"${th === k ? ' selected' : ''}>${n}</option>`).join('')}</select></label></section>
      <section class="w" style="grid-column:span 6"><div class="w-h"><h2>${ico('i-calendar')}Pay day and plan</h2></div><div class="rows"><div><span>Pay day</span><b>Day ${S.plan.payday} of each month</b></div><div><span>Saving</span><b>${money(S.plan.save)} a month</b></div><div><span>Investing</span><b>${money(S.plan.invest)} a month</b></div><div><span>Cash reserve</span><b>${money(S.plan.reserve)} a month</b></div></div><p style="margin-top:12px"><button class="btn" type="button" data-act="plan">Change the plan</button></p></section>
      <section class="w" style="grid-column:span 6"><div class="w-h"><h2>${ico('i-ring')}Gold and jewellery prices</h2></div><div class="rows"><div><span>Jeweller's mark-up</span><b>${js.markup}%</b></div><div><span>Making charge</span><b>${usd(js.making)} a gram</b></div><div><span>Buy-back below metal value</span><b>${js.buyback}%</b></div></div><p class="fine">The same charges as the jewellery calculator. Change them in <a href="../#setup">Settings on the markets site</a>.</p></section>
      <section class="w" style="grid-column:span 6"><div class="w-h"><h2>${ico('i-layout')}Dashboard</h2></div><p class="meta">Choose, order and size the widgets on your dashboard.</p><p style="margin-top:12px;display:flex;gap:8px;flex-wrap:wrap"><button class="btn" type="button" data-act="custom-go">Customize dashboard</button><button class="btn ghost" type="button" data-act="w-reset">Reset layout</button></p></section>
      <section class="w" style="grid-column:span 6"><div class="w-h"><h2>${ico('i-refresh')}Demo records</h2></div><p class="meta">Start again with the original fictional records. Your display choices stay.</p><p style="margin-top:12px"><button class="btn danger" type="button" data-act="reset-demo">Start the demo again</button></p></section>
      <section class="w" style="grid-column:span 12"><div class="w-h"><h2>${ico('i-shield')}Account and security</h2><span class="kind">Arrives with sign-in</span></div>
        <p class="meta">There is no sign-in yet, so nothing here is switched on and nothing you enter leaves this page. With accounts, My Qimto will add:</p>
        <div class="rows" style="margin-top:8px"><div><span>Sign-in</span><span>Email and password or a passkey, with sessions you can end from any device</span></div><div><span>Two-step verification</span><span>Optional, with an authenticator app</span></div><div><span>Private records</span><span>Stored in a database where each person can read only their own rows</span></div><div><span>Sync and backup</span><span>The same records on phone and computer, with recovery</span></div><div><span>Export and deletion</span><span>Download everything, or delete the account and its records</span></div></div></section>
      </div>` };
  };

  // ---- sheets ----------------------------------------------------------------------------------------------------
  const sheet = () => $('#sheet');
  function openSheet(title, body, foot, mount, wide) {
    const d = sheet(); tipHide();
    $('#sheet-box').innerHTML = `<div class="sh-h"><h2 id="sheet-title">${esc(title)}</h2><button class="icon-btn" type="button" data-act="close" aria-label="Close">${ico('i-x')}</button></div><div class="sh-b" id="sh-b">${body}</div>${foot ? `<div class="sh-f">${foot}</div>` : ''}`;
    d.style.width = wide ? 'min(1100px, calc(100vw - 24px))' : '';
    if (!d.open) d.showModal();
    if (mount) mount();
    if (!coarse) { const f = $('#sh-b input:not([type=range]):not([type=radio]), #sh-b select'); if (f) f.focus(); }
  }
  const closeSheet = () => { const d = sheet(); if (d.open) d.close(); };

  // Add a record: expense, income, transfer, investment (buy or sell), goal
  let F = null;
  const ADD_TABS = [['expense', 'Expense'], ['income', 'Income'], ['transfer', 'Transfer'], ['invest', 'Investment'], ['goal', 'Goal']];
  // what was used last for each kind of record (account, category, form): only choices, never amounts
  const LAST_KEYS = ['account', 'category', 'to', 'kind', 'metal', 'form', 'karat', 'cur'];
  function remember() {
    if (!F || F.type === 'goal') return;
    const k = F.type === 'invest' ? 'invest-' + F.side : F.type;
    prefs.last = Object.assign({}, prefs.last, { [k]: Object.fromEntries(LAST_KEYS.filter(x => F[x] != null && F[x] !== '').map(x => [x, F[x]])), type: F.type });
    savePrefs();
  }
  function openAdd(type, pre) {
    const t = type || 'expense', side = (pre && pre.side) || 'buy', last = (prefs.last || {})[t === 'invest' ? 'invest-' + side : t] || {};
    const known = Object.fromEntries(Object.entries(last).filter(([k, v]) => k === 'account' || k === 'to' ? S.accounts.some(a => a.id === v) : k === 'cur' ? !!FX[v] || v === 'USD' : true));
    F = Object.assign({ type: t, side: 'buy', kind: 'market', cur: curNow() === 'EUR' ? 'EUR' : 'USD', date: TODAY, asset: 'OANDA:XAUUSD', metal: 'gold', form: 'coin', grams: 8, karat: 21, items: 1 }, known, pre || {});
    if (F.asset && String(F.asset).startsWith('phys:') && F.side === 'buy') { const a = S.assets[F.asset]; if (a) Object.assign(F, { kind: 'physical', metal: a.metal, form: a.form, grams: a.grams, karat: karatOf(a.purity, a.metal), name: a.name, existing: F.asset }); }
    if (F.metal && pre && pre.kind === 'physical') F.kind = 'physical';
    renderAdd();
  }
  const karatOf = (p, metal) => metal === 'silver' ? Math.round(p * 1000) : ({ 0.999: 24, 0.916: 22, 0.875: 21, 0.75: 18 })[p] || 24;
  const purityOf = (k, metal) => metal === 'silver' ? k / 1000 : ({ 24: .999, 22: .916, 21: .875, 18: .75 })[k] || .999;
  function accOpts(sel, filter) { return S.accounts.filter(filter || (() => true)).map(a => `<option value="${a.id}"${a.id === sel ? ' selected' : ''}>${esc(a.name)} · ${money(calc().pos.accounts[a.id], { dp: 2 })}</option>`).join(''); }
  function curSel() { return `<select data-f="cur" aria-label="Currency">${['USD', 'LBP', 'EUR'].map(k => `<option value="${k}"${F.cur === k ? ' selected' : ''}${FX[k] ? '' : ' disabled'}>${k}</option>`).join('')}</select>`; }
  const amtField = (label, ph) => `<label class="fld"><span>${label}</span><div class="amt-in"><input data-f="amount" type="text" inputmode="decimal" autocomplete="off" enterkeyhint="done" placeholder="${ph || '0.00'}" value="${esc(F.amount || '')}" aria-describedby="f-conv">${curSel()}</div><small id="f-conv"></small></label>`;
  function renderAdd() {
    const t = F.type, tabs = `<div class="sh-tabs" role="group" aria-label="What are you adding">${ADD_TABS.map(([k, n]) => `<button type="button" data-f-tab="${k}" aria-pressed="${t === k}">${n}</button>`).join('')}</div>`;
    let body = '';
    if (t === 'expense') body = amtField('Amount') + `<div class="fgrid"><label class="fld"><span>Category</span><select data-f="category">${Object.entries(M.CATS).map(([k, n]) => `<option value="${k}"${F.category === k ? ' selected' : ''}>${n}</option>`).join('')}</select></label>
      <label class="fld"><span>Paid from</span><select data-f="account">${accOpts(F.account || 'chk', a => a.type !== 'loan' && a.type !== 'brokerage')}</select></label>
      <label class="fld"><span>Payee</span><input data-f="payee" type="text" autocomplete="off" autocapitalize="words" enterkeyhint="next" value="${esc(F.payee || '')}"></label>
      <label class="fld"><span>Date</span><input data-f="date" type="date" max="${TODAY}" value="${F.date}"></label>
      <label class="fld full"><span>Note</span><input data-f="note" type="text" autocomplete="off" value="${esc(F.note || '')}"></label></div><p class="note-box" id="f-impact"></p>`;
    else if (t === 'income') body = amtField('Amount') + `<div class="fgrid"><label class="fld"><span>Type</span><select data-f="category">${Object.entries(M.INCOME_CATS).map(([k, n]) => `<option value="${k}"${F.category === k ? ' selected' : ''}>${n}</option>`).join('')}</select></label>
      <label class="fld"><span>Paid into</span><select data-f="account">${accOpts(F.account || 'chk', a => !M.LIABILITY(a.type))}</select></label>
      <label class="fld"><span>From</span><input data-f="payee" type="text" autocomplete="off" autocapitalize="words" value="${esc(F.payee || '')}"></label>
      <label class="fld"><span>Date</span><input data-f="date" type="date" max="${TODAY}" value="${F.date}"></label></div><p class="note-box" id="f-impact"></p>`;
    else if (t === 'transfer') body = amtField('Amount') + `<div class="fgrid"><label class="fld"><span>From</span><select data-f="account">${accOpts(F.account || 'chk', a => a.type !== 'loan')}</select></label>
      <label class="fld"><span>To</span><select data-f="to">${accOpts(F.to || 'sav')}</select></label>
      <label class="fld"><span>Date</span><input data-f="date" type="date" max="${TODAY}" value="${F.date}"></label></div><p class="note-box">Moving money between your own accounts is not spending. Paying the card or the loan lowers what you owe.</p>`;
    else if (t === 'invest') body = investBody();
    else body = `<div class="fgrid"><label class="fld full"><span>Goal</span><input data-f="name" type="text" autocapitalize="sentences" placeholder="For example, a new car" value="${esc(F.name || '')}"></label>
      <label class="fld"><span>Target, in dollars</span><input data-f="target" type="text" inputmode="decimal" value="${esc(F.target || '')}"></label>
      <label class="fld"><span>Each month, in dollars</span><input data-f="monthly" type="text" inputmode="decimal" value="${esc(F.monthly || '')}"></label>
      <label class="fld"><span>Target date (optional)</span><input data-f="gdate" type="month" min="${TODAY.slice(0, 7)}" value="${esc(F.gdate || '')}"></label>
      <label class="fld"><span>Start with, from savings</span><input data-f="startAmt" type="text" inputmode="decimal" value="${esc(F.startAmt || '')}"><small>${money(sum(Object.values(M.unallocated(S))))} of your savings is not given to a goal</small></label></div><p class="note-box" id="f-impact"></p>`;
    const label = t === 'invest' ? (F.side === 'sell' ? 'Record the sale' : 'Record the purchase') : t === 'goal' ? 'Add the goal' : 'Save';
    openSheet(F.type === 'invest' ? 'Record an investment' : 'Add a record', tabs + body + '<p class="err-t" id="f-err" role="alert"></p>', `<button class="btn ghost" type="button" data-act="close">Cancel</button><button class="btn primary" type="button" data-act="f-save">${label}</button>`, () => { addLive(); if (t === 'invest') investPrice(); });
  }
  function investBody() {
    const held = M.holdings(S), heldIds = Object.keys(held).filter(k => held[k].qty > 0);
    const side = `<div class="seg" style="grid-template-columns:1fr 1fr"><label><input type="radio" name="f-side" value="buy" data-f="side"${F.side === 'buy' ? ' checked' : ''}><span>Buy</span></label><label><input type="radio" name="f-side" value="sell" data-f="side"${F.side === 'sell' ? ' checked' : ''}><span>Sell</span></label></div>`;
    if (F.side === 'sell') {
      if (!heldIds.includes(F.asset)) F.asset = heldIds[0];
      const a = F.asset && M.asset(S, F.asset);
      return side + (heldIds.length ? `<div class="fgrid"><label class="fld full"><span>Holding</span><select data-f="asset">${heldIds.map(k => `<option value="${esc(k)}"${k === F.asset ? ' selected' : ''}>${esc(M.asset(S, k).name)} · you hold ${qtyFmt(held[k].qty, M.asset(S, k).unit)}</option>`).join('')}</select></label>
        <label class="fld"><span>Quantity</span><input data-f="qty" type="text" inputmode="decimal" value="${esc(F.qty || '')}" placeholder="0"><small>Up to ${qtyFmt(held[F.asset].qty, a.unit)}</small></label>
        <label class="fld"><span>Price for each, in dollars</span><input data-f="price" type="text" inputmode="decimal" value="${esc(F.price || '')}"><small id="f-pnow"></small></label>
        <label class="fld"><span>Money goes to</span><select data-f="account">${accOpts(F.account || (a && a.metal ? 'chk' : 'brk'), x => !M.LIABILITY(x.type))}</select></label>
        <label class="fld"><span>Date</span><input data-f="date" type="date" max="${TODAY}" value="${F.date}"></label></div><p class="note-box" id="f-impact"></p>` : '<p class="empty">You hold nothing to sell yet</p>');
    }
    const kinds = `<div class="fgrid"><label class="fld full"><span>What</span><select data-f="kind"><option value="market"${F.kind === 'market' ? ' selected' : ''}>Stock, index fund, metal or crypto, at the market price</option><option value="physical"${F.kind === 'physical' ? ' selected' : ''}>Physical gold or silver: coin, bar or jewellery</option><option value="manual"${F.kind === 'manual' ? ' selected' : ''}>Something you value yourself, like property</option></select></label></div>`;
    let b = '';
    if (F.kind === 'market') {
      const groups = [['etf', 'Index funds'], ['stocks', 'Stocks'], ['gold', 'Metals'], ['crypto', 'Crypto']];
      b = `<div class="fgrid"><label class="fld full"><span>Instrument</span><select data-f="asset">${groups.map(([g, n]) => `<optgroup label="${n}">${Object.entries(M.MARKET).filter(([, v]) => (g === 'gold' ? ['gold', 'silver', 'other'].includes(v[1]) : v[1] === g)).map(([k, v]) => `<option value="${k}"${k === F.asset ? ' selected' : ''}>${esc(v[0])}</option>`).join('')}</optgroup>`).join('')}</select></label>
        <label class="fld"><span>Quantity</span><input data-f="qty" type="text" inputmode="decimal" value="${esc(F.qty || '')}" placeholder="0"></label>
        <label class="fld"><span>Price for each, in dollars</span><input data-f="price" type="text" inputmode="decimal" value="${esc(F.price || '')}"><small id="f-pnow">Loading the price…</small></label>
        <label class="fld"><span>Paid from</span><select data-f="account">${accOpts(F.account || 'brk', x => !M.LIABILITY(x.type))}</select></label>
        <label class="fld"><span>Date</span><input data-f="date" type="date" max="${TODAY}" value="${F.date}"></label></div>`;
    } else if (F.kind === 'physical') {
      const ks = F.metal === 'silver' ? [[999, '999 fine'], [925, '925 sterling']] : [[24, '24K'], [22, '22K'], [21, '21K'], [18, '18K']];
      if (!ks.some(k => k[0] === +F.karat)) F.karat = ks[0][0];
      b = `<div class="fgrid"><label class="fld"><span>Metal</span><select data-f="metal"><option value="gold"${F.metal === 'gold' ? ' selected' : ''}>Gold</option><option value="silver"${F.metal === 'silver' ? ' selected' : ''}>Silver</option></select></label>
        <label class="fld"><span>Form</span><select data-f="form">${[['coin', 'Coin'], ['bar', 'Bar'], ['jewellery', 'Jewellery']].map(([k, n]) => `<option value="${k}"${F.form === k ? ' selected' : ''}>${n}</option>`).join('')}</select></label>
        <label class="fld"><span>Weight of each, grams</span><input data-f="grams" type="text" inputmode="decimal" value="${esc(F.grams)}"></label>
        <label class="fld"><span>Purity</span><select data-f="karat">${ks.map(([k, n]) => `<option value="${k}"${+F.karat === k ? ' selected' : ''}>${n}</option>`).join('')}</select></label>
        <label class="fld"><span>How many</span><input data-f="items" type="text" inputmode="numeric" value="${esc(F.items)}"></label>
        <label class="fld"><span>You paid for each, in dollars</span><input data-f="price" type="text" inputmode="decimal" value="${esc(F.price || '')}"></label>
        <label class="fld full"><span>Name</span><input data-f="name" type="text" autocapitalize="sentences" value="${esc(F.name || '')}" placeholder="For example, gold lira"></label>
        <label class="fld"><span>Paid from</span><select data-f="account">${accOpts(F.account || 'chk', x => !M.LIABILITY(x.type) || x.type === 'credit')}</select></label>
        <label class="fld"><span>Date</span><input data-f="date" type="date" max="${TODAY}" value="${F.date}"></label></div><div class="note-box" id="f-metal"></div>`;
    } else {
      b = `<div class="fgrid"><label class="fld full"><span>Name</span><input data-f="name" type="text" autocapitalize="sentences" value="${esc(F.name || '')}" placeholder="For example, flat in Achrafieh"></label>
        <label class="fld"><span>Kind</span><select data-f="mcls"><option value="realestate"${F.mcls !== 'other' ? ' selected' : ''}>Real estate</option><option value="other"${F.mcls === 'other' ? ' selected' : ''}>Other</option></select></label>
        <label class="fld"><span>You paid, in dollars</span><input data-f="price" type="text" inputmode="decimal" value="${esc(F.price || '')}"></label>
        <label class="fld"><span>Worth today, your estimate</span><input data-f="value" type="text" inputmode="decimal" value="${esc(F.value || '')}"><small>Qimto has no price for this; your figure is used as it is</small></label>
        <label class="fld"><span>Paid from</span><select data-f="account">${accOpts(F.account || 'chk', x => !M.LIABILITY(x.type))}</select></label>
        <label class="fld"><span>Date</span><input data-f="date" type="date" max="${TODAY}" value="${F.date}"></label></div>`;
    }
    return side + kinds + b + '<p class="note-box" id="f-impact"></p>';
  }
  // the price of the instrument chosen, loaded when needed (never guessed)
  async function investPrice() {
    const el = $('#f-pnow');
    if (F.kind === 'physical') { if (!P[M.SPOT[F.metal]]) { try { await loadHistory(M.SPOT[F.metal]); } catch { /* shown below */ } } addLive(); return; }
    if (F.kind !== 'market' && F.side !== 'sell') return;
    const a = F.asset && M.asset(S, F.asset); if (!a || !el) return;
    if (a.manual) { el.textContent = 'Your own estimate'; if (!F.price) { F.price = String(a.value); const i = $('[data-f=price]'); if (i) i.value = F.price; } addLive(); return; }
    if (a.tv && !P[a.tv]) { el.textContent = 'Loading the price…'; try { await loadHistory(a.tv); bump(); } catch { el.textContent = 'No price available right now. Enter the price you paid.'; return; } }
    const u = M.unitValue(S, P, F.asset, TODAY, TODAY);
    if (u == null) { el.textContent = 'No price available right now. Enter the price you paid.'; return; }
    el.textContent = `Now ${usd(u)}${P[a.tv] ? `, updated ${hhmm(P[a.tv].at)}` : ''}`;
    if (!F.priceTouched) { F.price = String(+u.toFixed(u < 10 ? 4 : 2)); const i = $('[data-f=price]'); if (i) i.value = F.price; }
    addLive();
  }
  const toUsd = (v, cur) => cur === 'USD' ? v : v / FX[cur];
  // live preview of what the record changes, before it is saved
  function addLive() {
    const imp = $('#f-impact'), conv = $('#f-conv'), amt = parseAmt(F.amount), c = calc();
    if (conv) conv.textContent = F.cur !== 'USD' && amt > 0 ? `${usd(toUsd(amt, F.cur))} at ${F.cur === 'LBP' ? FX.LBP.toLocaleString('en-US') + ' LBP' : usd(1 / FX.EUR, 4)} per ${F.cur === 'LBP' ? 'dollar' : 'euro'}` : '';
    if (F.type === 'expense' && imp) {
      const v = amt > 0 ? toUsd(amt, F.cur) : 0, inP = F.date >= c.per.start, cat = F.category || 'housing', b = S.budgets[cat] || 0, sp = (c.f.byCat[cat] || 0) + (inP ? v : 0);
      imp.innerHTML = v ? `${inP ? `Available to spend goes from <b>${money(c.av.left)}</b> to <b>${money(c.av.left - v)}</b>, ${money((c.av.left - v) / Math.max(1, c.per.daysLeft))} a day. ` : 'Before this pay period, so what is available now does not change. '}${b ? `${esc(M.CATS[cat])}: ${money(sp)} of ${money(b)} budgeted${sp > b ? `, <b>${money(sp - b)} over</b>` : ''}.` : ''}` : 'Spending lowers the account balance, what is available to spend and the category budget.';
    }
    if (F.type === 'income' && imp) { const v = amt > 0 ? toUsd(amt, F.cur) : 0; imp.innerHTML = v && F.date >= c.per.start ? `Available to spend goes from <b>${money(c.av.left)}</b> to <b>${money(c.av.left + v)}</b>.` : 'Income raises the account balance and, in this pay period, what is available to spend.'; }
    if (F.type === 'goal' && imp) { const g = { target: parseAmt(F.target) || 0, saved: parseAmt(F.startAmt) || 0 }, m = parseAmt(F.monthly) || 0; imp.textContent = g.target ? goalWhen(Object.assign(g, { date: F.gdate ? F.gdate + '-01' : null }), m) : 'Set a target to see when you would reach it.'; }
    if (F.type === 'invest') {
      const q = F.kind === 'physical' ? parseAmt(F.items) : F.kind === 'manual' ? 1 : parseAmt(F.qty), pr = parseAmt(F.price), tot = q > 0 && pr > 0 ? q * pr : 0;
      if (F.kind === 'physical') {
        const m = $('#f-metal'), spot = P[M.SPOT[F.metal]] && P[M.SPOT[F.metal]].live, g = parseAmt(F.grams), pur = purityOf(+F.karat, F.metal), items = parseAmt(F.items) || 1;
        if (m) {
          if (!spot) m.innerHTML = `No live ${F.metal} price right now, so the metal value cannot be shown. You can still record what you paid.`;
          else if (g > 0) {
            const fake = { asset: { metal: F.metal, grams: g, purity: pur, form: F.form }, qty: items, cost: tot }, x = physical(fake);
            m.innerHTML = `<div class="rows"><div><span>Metal value now</span><b>${usd(x.intrinsic)}</b></div><div><span>Shop price today</span><b>${x.retail ? usd(x.retail) : 'No shop price for this item'}</b></div><div><span>Resale estimate</span><b>${usd(x.resale)}</b></div>${tot ? `<div><span>You paid</span><b>${usd(tot)}</b></div>` : ''}</div>`;
            if (!F.priceTouched && (x.retail || x.intrinsic)) { F.price = String(+((x.retail || x.intrinsic) / items).toFixed(2)); const i = $('[data-f=price]'); if (i && document.activeElement !== i) i.value = F.price; }
          }
        }
      }
      if (imp) imp.innerHTML = F.side === 'sell' ? `${tot ? `You receive <b>${usd(tot)}</b> into ${esc(accName(F.account || 'brk'))}. ` : ''}A sale is not income: your net worth changes only by any gain or loss already in the holding.` : `${tot ? `<b>${usd(tot)}</b> moves from ${esc(accName(F.account || (F.kind === 'market' ? 'brk' : 'chk')))} into the holding. ` : ''}Buying an investment is not spending: your net worth stays the same on the day, then follows the price.`;
    }
  }
  function saveAdd() {
    const err = $('#f-err'), amt = parseAmt(F.amount), c = calc();
    const fail = m => { err.textContent = m; return false; };
    let r, msg;
    if (F.type === 'expense' || F.type === 'income' || F.type === 'transfer') {
      if (!(amt > 0)) return fail('Enter an amount above zero.');
      const v = toUsd(amt, F.cur), base = { type: F.type, date: F.date, amount: v, account: F.account || 'chk' };
      if (F.cur !== 'USD') base.orig = { amount: amt, cur: F.cur, rate: FX[F.cur] };
      if (F.type === 'expense') Object.assign(base, { category: F.category || 'housing', payee: (F.payee || '').trim() || M.CATS[F.category || 'housing'], note: F.note || '' });
      if (F.type === 'income') Object.assign(base, { category: F.category || 'salary', payee: (F.payee || '').trim() || M.INCOME_CATS[F.category || 'salary'] });
      if (F.type === 'transfer') Object.assign(base, { to: F.to || 'sav', category: 'transfer', payee: `To ${accName(F.to || 'sav')}` });
      r = M.addTx(S, base); msg = F.type === 'expense' ? `Added ${money(v, { dp: 2, show: true })} to ${M.CATS[base.category]}` : F.type === 'income' ? `Added ${money(v, { dp: 2, show: true })} of income` : `Moved ${money(v, { dp: 2, show: true })}`;
    } else if (F.type === 'goal') {
      const target = parseAmt(F.target), monthly = parseAmt(F.monthly) || 0, start = parseAmt(F.startAmt) || 0, free = sum(Object.values(M.unallocated(S)));
      if (!(F.name || '').trim()) return fail('Name the goal.');
      if (!(target > 0)) return fail('Enter a target above zero.');
      if (start > free + .005) return fail(`Only ${money(free, { show: true })} of your savings is not given to a goal.`);
      const g = { id: 'g' + Date.now().toString(36), name: F.name.trim(), target, saved: Math.max(0, start), monthly, account: 'sav', icon: 'target', date: F.gdate ? F.gdate + '-01' : null };
      S.goals.push(g); bump(); closeSheet(); render(); toast(`Added the goal ${g.name}`, () => { S.goals = S.goals.filter(x => x !== g); bump(); render(); }, true);
      return true;
    } else {
      const pr = parseAmt(F.price);
      if (F.side === 'sell') {
        const q = parseAmt(F.qty); if (!(q > 0)) return fail('Enter a quantity above zero.'); if (!(pr > 0)) return fail('Enter the price for each.');
        r = M.addTx(S, { type: 'sell', date: F.date, account: F.account || 'brk', asset: F.asset, qty: q, amount: q * pr, price: pr, payee: M.asset(S, F.asset).name, category: 'invest' });
        msg = `Sold ${qtyFmt(q, M.asset(S, F.asset).unit)} ${M.asset(S, F.asset).name}`;
      } else if (F.kind === 'market') {
        const q = parseAmt(F.qty); if (!(q > 0)) return fail('Enter a quantity above zero.'); if (!(pr > 0)) return fail('Enter the price for each.');
        r = M.addTx(S, { type: 'buy', date: F.date, account: F.account || 'brk', asset: F.asset, qty: q, amount: q * pr, price: pr, payee: M.MARKET[F.asset][0], category: 'invest' });
        msg = `Bought ${qtyFmt(q, M.MARKET[F.asset][2])} ${M.MARKET[F.asset][0]}`;
      } else if (F.kind === 'physical') {
        const g = parseAmt(F.grams), n = Math.round(parseAmt(F.items)); if (!(g > 0)) return fail('Enter the weight in grams.'); if (!(n >= 1)) return fail('Enter how many.'); if (!(pr > 0)) return fail('Enter what you paid for each.');
        const pur = purityOf(+F.karat, F.metal), k = F.metal === 'silver' ? `${F.karat}` : `${F.karat}K`;
        let id = F.existing;
        if (!id || !S.assets[id] || S.assets[id].grams !== g || S.assets[id].purity !== pur) { id = 'phys:' + Date.now().toString(36); S.assets[id] = { name: (F.name || '').trim() || `${F.metal === 'gold' ? 'Gold' : 'Silver'} ${F.form} (${+g.toFixed(2)} g, ${k})`, metal: F.metal, grams: g, purity: pur, form: F.form }; }
        r = M.addTx(S, { type: 'buy', date: F.date, account: F.account || 'chk', asset: id, qty: n, amount: n * pr, price: pr, payee: S.assets[id].name, category: 'invest' });
        if (r.error && id !== F.existing) delete S.assets[id];
        msg = `Recorded ${n} × ${S.assets[id] ? S.assets[id].name : ''}`;
      } else {
        const v = parseAmt(F.value) || pr; if (!(pr > 0)) return fail('Enter what you paid.'); if (!(F.name || '').trim()) return fail('Name it.');
        const id = 'own:' + Date.now().toString(36); S.assets[id] = { name: F.name.trim(), cls: F.mcls === 'other' ? 'other' : 'realestate', manual: true, value: v };
        r = M.addTx(S, { type: 'buy', date: F.date, account: F.account || 'chk', asset: id, qty: 1, amount: pr, price: pr, payee: F.name.trim(), category: 'invest' });
        msg = `Added ${F.name.trim()}`;
      }
    }
    if (r.error) return fail(r.error);
    bump(); closeSheet(); render();
    remember();
    const tx = r.tx; toast(msg, () => { M.removeTx(S, tx.id); bump(); render(); }, true);
    void c; return true;
  }

  // The plan: try amounts and compare before saving; nothing changes until Save
  function openPlan(pre) {
    const base = Object.assign({}, S.plan), next = Object.assign({}, S.plan, pre || {});
    const sp = prefs.sim, inv0 = calc().pos.invest;
    const proj = p => M.project({ start: inv0, monthly: p.invest, years: sp.years, rate: sp.rate, inflation: sp.inflation }).pop().value;
    const fld = (k, n, max) => `<label class="fld"><span>${n}</span><div class="sim-amt"><input type="range" min="0" max="${max}" step="25" value="${next[k]}" data-p="${k}" aria-label="${n}"><input type="number" inputmode="numeric" min="0" step="25" value="${next[k]}" data-p="${k}" aria-label="${n} in dollars"></div></label>`;
    const cmp = () => {
      const changed = ['payday', 'save', 'invest', 'reserve'].some(k => next[k] !== base[k]), st = $$('#plan-steps li');
      st[1].classList.toggle('on', changed); st[1].toggleAttribute('aria-current', changed); const sv = $('#plan-save'); if (sv) sv.disabled = !changed;
      const a = M.available(S, TODAY, base), b = M.available(S, TODAY, next), row = (n, x, y, f = money) => `<span>${n}</span><span class="r">${f(x)}</span><span class="r ${Math.abs(x - y) > .005 ? 'chgd' : ''}">${f(y)}</span>`;
      $('#plan-cmp').innerHTML = `<span class="h">Each month</span><span class="h r">Now</span><span class="h r">With changes</span>${row('Saving', base.save, next.save)}${row('Investing', base.invest, next.invest)}${row('Cash reserve', base.reserve, next.reserve)}${row('Left to spend until payday', a.left, b.left)}${row('Each day', a.perDay, b.perDay)}${row(`Portfolio in ${sp.years} years, hypothetical`, proj(base), proj(next))}`;
    };
    openSheet('Your plan until payday', `<ol class="steps" id="plan-steps" aria-label="Steps"><li class="on">Try amounts</li><li>Compare</li><li>Save</li></ol><p class="meta">Money set aside each pay period before the rest is free to spend. Try amounts here: nothing changes until you save.</p>
      <label class="fld"><span>Pay day</span><select data-p="payday">${Array.from({ length: 31 }, (_, i) => `<option value="${i + 1}"${next.payday === i + 1 ? ' selected' : ''}>Day ${i + 1}</option>`).join('')}</select></label>
      ${fld('save', 'Saving each month', 3000)}${fld('invest', 'Investing each month', 3000)}${fld('reserve', 'Cash reserve each month', 1000)}
      <div class="cmp" id="plan-cmp"></div><p class="fine">The portfolio figure assumes ${sp.rate}% a year, as in the growth simulator. It is not a forecast.</p>`,
      `<button class="btn ghost" type="button" data-act="close">Cancel</button><button class="btn primary" type="button" id="plan-save">Save plan</button>`, () => {
        cmp(); $('#plan-save').title = 'Change an amount to save';
        $('#sh-b').addEventListener('input', e => { const k = e.target.dataset.p; if (!k) return; const v = Math.max(0, +e.target.value || 0); next[k] = k === 'payday' ? Math.min(31, Math.max(1, v)) : v; $$(`[data-p=${k}]`).forEach(i => { if (i !== e.target) i.value = next[k]; }); cmp(); });
        $('#sh-b').addEventListener('change', e => { const k = e.target.dataset.p; if (k === 'payday') { next.payday = +e.target.value; cmp(); } });
        $('#plan-save').addEventListener('click', () => { S.plan = next; bump(); closeSheet(); render(); toast('Plan saved', () => { S.plan = base; bump(); render(); }, true); });
      });
  }

  function openGoal(id) {
    const g = S.goals.find(x => x.id === id); if (!g) return;
    let monthly = g.monthly;
    openSheet(g.name, `<div class="sum" style="margin:0"><div><small>Saved</small><b>${money(g.saved)}</b></div><div><small>Target</small><b>${money(g.target)}</b></div><div><small>To go</small><b>${money(Math.max(0, g.target - g.saved))}</b></div></div>
      <label class="fld"><span>Each month: <b id="gm-v">${money(monthly, { show: true })}</b></span><input type="range" min="0" max="2000" step="10" value="${monthly}" id="gm" aria-label="Monthly amount"></label>
      <p class="note-box" id="gm-when">${goalWhen(g, monthly)}</p>
      <div class="fgrid"><label class="fld"><span>Add money now, in dollars</span><input id="g-add" type="text" inputmode="decimal" placeholder="0.00"></label><label class="fld"><span>From</span><select id="g-from">${accOpts('sav', a => !M.LIABILITY(a.type) && a.type !== 'brokerage')}</select><small>From savings, the money is simply given to this goal</small></label>
      <label class="fld"><span>Target, in dollars</span><input id="g-target" type="text" inputmode="decimal" value="${g.target}"></label></div><p class="err-t" id="g-err" role="alert"></p>`,
      `<button class="btn danger" type="button" id="g-del">Delete goal</button><span style="flex:1"></span><button class="btn ghost" type="button" data-act="close">Cancel</button><button class="btn primary" type="button" id="g-save">Save</button>`, () => {
        $('#gm').addEventListener('input', e => { monthly = +e.target.value; $('#gm-v').textContent = money(monthly, { show: true }); $('#gm-when').textContent = goalWhen(Object.assign({}, g, { target: parseAmt($('#g-target').value) || g.target }), monthly); });
        $('#g-del').addEventListener('click', () => { const i = S.goals.indexOf(g); S.goals.splice(i, 1); bump(); closeSheet(); render(); toast(`Deleted ${g.name}. Its money stays in savings`, () => { S.goals.splice(i, 0, g); bump(); render(); }); });
        $('#g-save').addEventListener('click', () => {
          const add = parseAmt($('#g-add').value) || 0, from = $('#g-from').value, target = parseAmt($('#g-target').value), err = $('#g-err'), before = Object.assign({}, g);
          if (!(target > 0)) { err.textContent = 'Enter a target above zero.'; return; }
          if (add > 0 && from === g.account && add > sum(Object.values(M.unallocated(S))) + .005) { err.textContent = `Only ${money(sum(Object.values(M.unallocated(S))), { show: true })} of your savings is not given to a goal.`; return; }
          let tx = null; if (add > 0) { const r = M.fundGoal(S, g.id, add, from, TODAY); if (r.error) { err.textContent = r.error; return; } tx = r.tx; }
          g.monthly = monthly; g.target = target; bump(); closeSheet(); render();
          toast(`Saved ${g.name}`, () => { if (tx) M.removeTx(S, tx.id); Object.assign(g, before); bump(); render(); }, true);
        });
      });
  }

  function openAlert(tv) {
    const p = P[tv] && P[tv].live, name = (M.MARKET[tv] || [tv])[0];
    openSheet(`Price alert: ${name}`, `<p class="meta">${p ? `Now ${usd(p)}.` : 'No price right now.'} The alert shows in notifications when the price reaches your level while My Qimto is open.</p>
      <div class="fgrid"><label class="fld"><span>When the price</span><select id="al-dir"><option value="above">Rises above</option><option value="below">Falls below</option></select></label><label class="fld"><span>Price, in dollars</span><input id="al-p" type="text" inputmode="decimal" value="${p ? +(p * 1.05).toFixed(p < 10 ? 4 : 2) : ''}"></label></div><p class="err-t" id="al-err" role="alert"></p>`,
      `<button class="btn ghost" type="button" data-act="close">Cancel</button><button class="btn primary" type="button" id="al-save">Set alert</button>`, () => {
        $('#al-dir').addEventListener('change', e => { if (p) $('#al-p').value = +(p * (e.target.value === 'above' ? 1.05 : .95)).toFixed(p < 10 ? 4 : 2); });
        $('#al-save').addEventListener('click', () => { const v = parseAmt($('#al-p').value); if (!(v > 0)) { $('#al-err').textContent = 'Enter a price above zero.'; return; } const a = { id: 'a' + Date.now().toString(36), tv, dir: $('#al-dir').value, price: v, on: true }; S.alerts.push(a); if (!S.watch.includes(tv)) S.watch.push(tv); bump(); closeSheet(); render(); toast(`Alert set for ${name}`, () => { S.alerts = S.alerts.filter(x => x !== a); render(); }); });
      });
  }

  function openExpand() {
    const g = growthData();
    openSheet(METRICS.find(m => m[0] === prefs.metric)[1], growthHead() + growthKpis(g) + '<div class="chart" id="ch-big"></div>' + growthLegend(g) + `<details style="margin-top:16px"><summary class="link-btn">Show as a table</summary><div class="table-panel" style="margin-top:8px">${growthTable(g)}</div></details>`, '', () => drawGrowth($('#ch-big'), innerWidth < 640 ? 260 : 380), true);
  }

  function openMore() {
    const l = (h, i, n) => `<a href="${h}"${route.page === h.slice(1) ? ' aria-current="page"' : ''}>${ico(i)}${n}</a>`;
    openSheet('More', `<nav class="more-nav" aria-label="More sections">${l('#accounts', 'i-wallet', 'Accounts')}${l('#budgets', 'i-budget', 'Budgets')}${l('#goals', 'i-target', 'Savings goals')}${l('#watchlist', 'i-star', 'Watchlist')}${l('#simulator', 'i-growth', 'Growth simulator')}${l('#insights', 'i-lamp', 'Financial insights')}${l('#reports', 'i-report', 'Reports')}${l('#settings', 'i-settings', 'Settings')}<hr>
      <button type="button" data-act="theme">${ico(document.documentElement.dataset.theme === 'dark' ? 'i-sun' : 'i-moon')}${document.documentElement.dataset.theme === 'dark' ? 'Light theme' : 'Dark theme'}</button><a href="../#overview">${ico('i-back')}Back to Qimto</a><button type="button" data-act="sign-out">${ico('i-logout')}Sign out</button></nav>`);
  }

  // Notifications: bills due, budgets over, alerts reached, goals behind. Worked out from the records each time.
  function notes() {
    const c = calc(), out = [];
    for (const a of S.alerts) if (alertHit(a)) out.push({ tone: 'warn', ic: 'i-bell', t: `${(M.MARKET[a.tv] || [a.tv])[0]} is ${a.dir} ${usd(a.price)}`, s: `Now ${usd(P[a.tv].live)}`, href: '#watchlist' });
    for (const b of M.upcoming(S, TODAY, M.addDays(TODAY, 7))) out.push({ tone: 'info', ic: 'i-calendar', t: `${b.name} due ${dShort(b.date)}`, s: `${money(b.amount, { dp: 2 })} from ${accName(b.account)}`, href: '#dashboard' });
    for (const [k, lim] of Object.entries(S.budgets)) if ((c.f.byCat[k] || 0) > lim) out.push({ tone: 'bad', ic: 'i-alert', t: `${M.CATS[k]} is over budget`, s: `${money(c.f.byCat[k])} of ${money(lim)} this pay period`, href: '#budgets' });
    for (const g of S.goals) { const gd = M.goalDate(g, g.monthly, TODAY); if (gd.done) out.push({ tone: 'good', ic: 'i-target', t: `${g.name} is reached`, s: `${money(g.saved)} saved`, href: '#goals' }); else if (g.date && gd.date && gd.date > g.date) out.push({ tone: 'warn', ic: 'i-target', t: `${g.name} is behind`, s: `At ${money(g.monthly)} a month you get there in ${mLong(gd.date)}, after ${mLong(g.date)}`, href: '#goals' }); }
    return out;
  }
  function openNotes() {
    const n = notes(), d = $('#notes');
    $('#notes-box').innerHTML = `<div class="sh-h"><h2 id="notes-title">Notifications</h2><button class="icon-btn" type="button" data-act="notes-close" aria-label="Close">${ico('i-x')}</button></div>${n.length ? `<ul>${n.map(x => `<li class="${x.tone}"><a href="${x.href}" data-act="notes-close">${ico(x.ic)}<span><b>${esc(x.t)}</b><small>${esc(x.s)}</small></span></a></li>`).join('')}</ul>` : '<p class="empty">Nothing needs your attention</p>'}`;
    d.showModal();
  }

  // ---- toasts with Undo (the public site's pattern) --------------------------------------------------------------------
  // notices stack with the newest in front (js/motion.js); a save shows a tick that draws itself
  const toast = (msg, undo, ok) => Motion.toast(msg, { undo, ok });

  // ---- render and route -----------------------------------------------------------------------------------------
  const TITLES = { dashboard: 'Dashboard', accounts: 'Accounts', transactions: 'Transactions', budgets: 'Budgets', goals: 'Savings goals', portfolio: 'Portfolio', watchlist: 'Watchlist', simulator: 'Growth simulator', insights: 'Financial insights', reports: 'Reports', settings: 'Settings' };
  function parseHash() {
    const h = location.hash.slice(1), i = h.indexOf('?'), path = i < 0 ? h : h.slice(0, i), qs = i < 0 ? '' : h.slice(i + 1), [page, arg] = path.split('/');
    return { page: page || 'dashboard', arg: arg ? decodeURIComponent(arg) : '', q: Object.fromEntries(new URLSearchParams(qs)) };
  }
  function header() {
    const h = new Date().getHours(), greet = h < 5 ? 'Good evening' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening', name = (prefs.name || '').trim();
    $('#hello').textContent = `${greet}${name ? ', ' + name : ''}`;
    $('#hello-sub').textContent = `My Qimto · ${mLong(TODAY)}`;
    $('#avatar-t').innerHTML = name ? esc(name.split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase()) : ico('i-user');
    document.title = gated() ? 'Sign in · My Qimto' : `${TITLES[route.page]} · My Qimto`;
    $$('[data-page]').forEach(a => { if (a.dataset.page === route.page) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    const n = notes().filter(x => x.tone !== 'info').length, dot = $('#bell-n');
    dot.hidden = !n; dot.textContent = n; $('#bell').setAttribute('aria-label', n ? `Notifications, ${n} need attention` : 'Notifications');
    $('#mask').setAttribute('aria-pressed', prefs.mask); $('#mask').setAttribute('aria-label', prefs.mask ? 'Show balances' : 'Hide balances');
    document.body.classList.toggle('mask-on', prefs.mask);
  }
  function render() {
    if (!S) return;
    tipHide();
    const out = (PAGES[route.page] || PAGES.dashboard)(route), was = new Map($$('#page [data-roll]').map(x => [x.dataset.roll, x.getAttribute('aria-label') || x.textContent]));
    $('#page').innerHTML = out.html;
    $$('#page [data-roll]').forEach(x => Motion.roll(x, was.get(x.dataset.roll)));
    prune();
    if (out.after) out.after();
    header();
  }
  // a quiet re-render for price updates: skipped while someone is typing or reading a chart
  function soft() {
    const a = document.activeElement;
    if (a && $('#page').contains(a) && /INPUT|SELECT|TEXTAREA/.test(a.tagName)) return;
    if (!$('#tip').hidden || sheet().open) { header(); return; }
    const y = scrollY; render(); scrollTo(0, y);
  }
  function go() {
    if (gated()) return; // the sign-in screen is up; entering the demo routes to the address as it is then
    const r = parseHash();
    if (r.page === 'add') { history.replaceState(null, '', '#dashboard'); route = { page: 'dashboard', q: {} }; render(); deepAdd(r.q); return; }
    const changed = r.page !== route.page;
    route = PAGES[r.page] ? r : { page: 'dashboard', q: {} };
    if (changed) { txLimit = 60; customizing = false; pickAll = false; }
    render(); if (changed) scrollTo(0, 0);
  }
  // Links from the markets pages: my/#add?type=buy|sell|watch|alert&asset=TV, or a physical item with metal, form, grams, karat, name
  async function deepAdd(q) {
    const tv = q.asset && M.MARKET[q.asset] ? q.asset : null;
    if (tv && !P[tv]) { try { await loadHistory(tv); bump(); } catch { /* the sheet says so */ } }
    if (q.type === 'watch' && tv) { if (!S.watch.includes(tv)) S.watch.push(tv); location.hash = '#watchlist'; toast(`Added ${M.MARKET[tv][0]} to your watchlist`); return; }
    if (q.type === 'alert' && tv) { openAlert(tv); return; }
    if (q.metal === 'gold' || q.metal === 'silver') { openAdd('invest', { kind: 'physical', metal: q.metal, form: ['coin', 'bar', 'jewellery'].includes(q.form) ? q.form : 'coin', grams: +q.grams || (q.metal === 'gold' ? 8 : OZ), karat: +q.karat || (q.metal === 'gold' ? 21 : 999), name: q.name || '' }); return; }
    openAdd(q.type === 'expense' || q.type === 'income' || q.type === 'transfer' ? q.type : 'invest', { side: q.type === 'sell' ? 'sell' : 'buy', kind: 'market', asset: tv || 'OANDA:XAUUSD' });
  }

  // ---- events (one listener per kind, for the whole page) ---------------------------------------------------------------
  function setTheme(pref, from) {
    const r = document.documentElement, dark = pref === 'system' ? matchMedia('(prefers-color-scheme: dark)').matches : pref === 'dark';
    const apply = () => { r.dataset.theme = dark ? 'dark' : 'light'; r.dataset.themePref = pref; const m = $('meta[name=theme-color]'); if (m) m.content = dark ? '#01010D' : '#FFFFFF'; render(); };
    store.set('mp-theme', pref);
    if ((r.dataset.theme === 'dark') === dark) { apply(); return; }
    Motion.wipe(from, apply);
  }
  function exportData(f) {
    const stamp = TODAY, name = `my-qimto-${S.demo ? 'demo-' : ''}${stamp}.${f}`;
    let blob;
    if (f === 'json') blob = new Blob([JSON.stringify({ exported: new Date().toISOString(), demo: !!S.demo, currency: 'USD', accounts: S.accounts, assets: S.assets, budgets: S.budgets, plan: S.plan, goals: S.goals, recurring: S.recurring, transactions: S.txs }, null, 2)], { type: 'application/json' });
    else {
      const cell = v => { const s = String(v == null ? '' : v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
      const rows = [['date', 'type', 'payee', 'category', 'account', 'to_account', 'asset', 'quantity', 'amount_usd', 'note']].concat(S.txs.slice().sort((a, b) => -newest(a, b)).map(t => [t.date, t.type, t.payee, t.category, accName(t.account), t.to ? accName(t.to) : '', t.asset ? M.asset(S, t.asset).name : '', t.qty || '', t.amount.toFixed(2), t.note || '']));
      blob = new Blob(['\ufeff' + rows.map(r => r.map(cell).join(',')).join('\r\n')], { type: 'text/csv' });
    }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }
  function delTx(id) { const tx = M.removeTx(S, id); if (!tx) return; bump(); render(); toast(`Deleted ${tx.payee || 'the record'}`, () => { S.txs.push(tx); bump(); render(); }); }
  document.addEventListener('click', e => {
    const t = e.target.closest('[data-act],[data-f-tab]'); if (!t) return;
    if (t.dataset.fTab) { F.type = t.dataset.fTab; renderAdd(); return; }
    const a = t.dataset.act, id = t.dataset.id;
    if (a === 'go') { location.hash = t.dataset.href; return; }
    if (a === 'add') { e.preventDefault(); if (t.dataset.type === 'goal') openAdd('goal'); else openAdd(t.dataset.type, t.dataset.asset ? { asset: t.dataset.asset, side: t.dataset.side || 'buy', kind: 'market' } : { side: t.dataset.side || 'buy' }); return; }
    if (a === 'close') { closeSheet(); return; }
    if (a === 'notes-close') { $('#notes').close(); return; }
    if (a === 'plan') { openPlan(); return; }
    if (a === 'expand') { openExpand(); return; }
    if (a === 'goal') { openGoal(id); return; }
    if (a === 'alert') { openAlert(t.dataset.asset); return; }
    if (a === 'f-save') { saveAdd(); return; }
    if (a === 'range') { prefs.range = t.dataset.r; savePrefs(); if (sheet().open) { openExpand(); render(); } else render(); return; }
    if (a === 'custom' || a === 'custom-go') { customizing = a === 'custom-go' ? true : !customizing; pickAll = false; if (a === 'custom-go') location.hash = '#dashboard'; render(); return; }
    if (a === 'w-up' || a === 'w-down') { const i = layout.findIndex(x => x[0] === id), j = i + (a === 'w-up' ? -1 : 1); if (j < 0 || j >= layout.length) return; [layout[i], layout[j]] = [layout[j], layout[i]]; saveLayout(); const at = Motion.rects($('#page'), 'data-w'); render(); Motion.flip($('#page'), 'data-w', at); const b = $(`[data-act="${a}"][data-id="${id}"]`); if (b && !b.disabled) b.focus(); return; }
    if (a === 'w-rm') { const i = layout.findIndex(x => x[0] === id), x = layout[i]; Motion.fold(t.closest('[data-w]'), $('#page'), 'data-w', () => { layout.splice(i, 1); saveLayout(); render(); }); toast(`Removed ${WIDGETS[id].t}`, () => { layout.splice(i, 0, x); saveLayout(); render(); }); return; }
    if (a === 'w-add') { const at = Motion.rects($('#page'), 'data-w'); layout.push([id, WIDGETS[id].size]); saveLayout(); render(); Motion.flip($('#page'), 'data-w', at); return; }
    if (a === 'w-all') { pickAll = true; render(); const b = $('.w-add .btn:nth-of-type(5)'); if (b) b.focus(); return; }
    if (a === 'w-reset') { const old = layout; layout = DEF_LAYOUT.map(x => x.slice()); store.del('mp-my-layout:demo'); render(); toast('Dashboard layout reset', () => { layout = old; saveLayout(); render(); }); return; }
    if (a === 'del-tx') { Motion.fold(t.closest('[data-k]'), $('#page'), 'data-k', () => delTx(id)); return; }
    if (a === 'tx-more') { txLimit += 60; $('#tx-out').innerHTML = txTable(route.q); return; }
    if (a === 'tx-clear-dates') { delete route.q.from; delete route.q.to; history.replaceState(null, '', '#transactions?' + new URLSearchParams(route.q)); render(); return; }
    if (a === 'watch-add') { const tv = $('#w-pick').value; if (!tv) return; S.watch.push(tv); loadHistory(tv).then(() => { bump(); render(); }, () => render()); render(); return; }
    if (a === 'watch-rm') { const tv = t.dataset.asset, i = S.watch.indexOf(tv); Motion.fold(t.closest('[data-k]'), $('#page'), 'data-k', () => { S.watch.splice(i, 1); render(); }); toast(`Removed ${M.MARKET[tv][0]}`, () => { S.watch.splice(i, 0, tv); render(); }); return; }
    if (a === 'alert-rm') { const i = S.alerts.findIndex(x => x.id === id), x = S.alerts[i]; Motion.fold(t.closest('[data-k]'), $('#page'), 'data-k', () => { S.alerts.splice(i, 1); render(); }); toast('Alert removed', () => { S.alerts.splice(i, 0, x); render(); }); return; }
    if (a === 'sim-plan') { openPlan({ invest: simP().monthly }); return; }
    if (a === 'export') { exportData(t.dataset.f); return; }
    if (a === 'reset-demo') { S = M.demo(TODAY, P); bump(); render(); toast('The demo started again'); return; }
    if (a === 'theme') { closeSheet(); setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark', $('#more-open') || t); return; }
    if (a === 'sign-out') { signOut(); return; }
  });
  document.addEventListener('keydown', e => {
    const t = e.target.closest && e.target.closest('[data-act="go"],[data-act="goal"]');
    if (t && (e.key === 'Enter' || e.key === ' ') && !/BUTTON|A/.test(t.tagName)) { e.preventDefault(); t.click(); }
    if (e.key === 'Enter' && e.target.matches && e.target.matches('#sh-b input[data-f]') && F) { e.preventDefault(); saveAdd(); }
  });
  let txT;
  document.addEventListener('input', e => {
    const el = e.target, k = el.dataset.in;
    if (el.dataset.f && F) { F[el.dataset.f] = el.value; if (el.dataset.f === 'price') F.priceTouched = true; addLive(); return; }
    if (!k) return;
    if (k === 'sim-monthly') { prefs.sim.monthly = Math.max(0, Math.round(+el.value || 0)); savePrefs(); simUpdate(); return; }
    if (k === 'sim-start') { prefs.sim.start = Math.max(0, +el.value || 0); savePrefs(); simUpdate(); return; }
    if (k === 'goal-monthly') { const g = S.goals.find(x => x.id === el.dataset.id); if (!g) return; const v = +el.value; $(`[data-out="gm-${g.id}"]`).textContent = money(v, { show: true }); $(`[data-out="gd-${g.id}"]`).textContent = goalWhen(g, v); return; }
    if (k === 'tx-f' && el.dataset.k === 's') { clearTimeout(txT); txT = setTimeout(() => { if (el.value) route.q.s = el.value; else delete route.q.s; history.replaceState(null, '', '#transactions?' + new URLSearchParams(route.q)); txLimit = 60; $('#tx-out').innerHTML = txTable(route.q); }, 150); return; }
  });
  document.addEventListener('change', e => {
    const el = e.target, k = el.dataset.in;
    if (el.dataset.f && F) {
      F[el.dataset.f] = el.value;
      if (['side', 'kind', 'metal', 'asset'].includes(el.dataset.f)) { if (el.dataset.f !== 'metal') { F.price = ''; F.priceTouched = false; } F.qty = F.qty || ''; if (el.dataset.f === 'metal') { F.karat = el.value === 'silver' ? 999 : 21; F.grams = el.value === 'silver' ? +OZ.toFixed(2) : 8; F.priceTouched = false; } if (el.dataset.f === 'form' && !F.name) F.name = ''; renderAdd(); }
      else if (['form', 'karat', 'grams', 'items'].includes(el.dataset.f)) { F.priceTouched = F.priceTouched && el.dataset.f === 'items'; addLive(); }
      return;
    }
    if (!k) return;
    if (k === 'metric') { prefs.metric = el.value; savePrefs(); if (sheet().open) openExpand(); render(); return; }
    if (k === 'w-size') { const x = layout.find(w => w[0] === el.dataset.id); if (x) { x[1] = el.value; saveLayout(); render(); } return; }
    if (k === 'sim-years') { prefs.sim.years = +el.value; savePrefs(); simUpdate(); return; }
    if (k === 'sim-rate') { prefs.sim.rate = +el.value; savePrefs(); simUpdate(); return; }
    if (k === 'sim-infl') { prefs.sim.inflation = +el.value; savePrefs(); simUpdate(); return; }
    if (k === 'sim-spread') { prefs.sim.spread = +el.value; savePrefs(); simUpdate(); return; }
    if (k === 'goal-monthly') { const g = S.goals.find(x => x.id === el.dataset.id); if (g) { const old = g.monthly; g.monthly = +el.value; bump(); header(); toast(`${g.name}: ${money(g.monthly, { show: true })} a month`, () => { g.monthly = old; bump(); render(); }); } return; }
    if (k === 'budget') { const v = Math.max(0, +el.value || 0), old = S.budgets[el.dataset.k]; S.budgets[el.dataset.k] = v; bump(); render(); toast(`${M.CATS[el.dataset.k]} budget: ${money(v, { show: true })}`, () => { S.budgets[el.dataset.k] = old; bump(); render(); }); return; }
    if (k === 'tx-f' && el.dataset.k !== 's') { if (el.value) route.q[el.dataset.k] = el.value; else delete route.q[el.dataset.k]; if (el.dataset.k === 'type') delete route.q.cat; if (el.dataset.k === 'per') { delete route.q.from; delete route.q.to; } history.replaceState(null, '', '#transactions?' + new URLSearchParams(route.q)); txLimit = 60; render(); return; }
    if (k === 'cur') { prefs.cur = el.value; savePrefs(); render(); return; }
    if (k === 'name') { prefs.name = el.value.trim().slice(0, 40); savePrefs(); header(); return; }
    if (k === 'theme') { setTheme(el.value); return; }
  });
  $('#sheet').addEventListener('click', e => { if (e.target === e.currentTarget) closeSheet(); });
  $('#sheet').addEventListener('close', () => { F = null; tipHide(); });
  $('#notes').addEventListener('click', e => { if (e.target === e.currentTarget) e.currentTarget.close(); });
  $('#bell').addEventListener('click', openNotes);
  $('#add-open').addEventListener('click', () => openAdd('expense'));
  dragWire();
  Motion.slide($('#side-nav'), 'a[aria-current=page]'); Motion.slide($('#my-bottom'), 'a[aria-current=page]');
  Motion.swipe($('#page'), 'tr[data-swipe]', 'Delete', row => { const b = row.querySelector('[data-act=del-tx],[data-act=watch-rm],[data-act=alert-rm]'); if (b) b.click(); });
  $('#fab').addEventListener('click', () => { const t = (prefs.last || {}).type; openAdd(['expense', 'income', 'transfer', 'invest'].includes(t) ? t : 'expense'); });
  $('#more-open').addEventListener('click', openMore);
  $('#sign-out').addEventListener('click', signOut);
  $('#gate-demo').addEventListener('click', enter);
  $('#gate-theme').addEventListener('click', e => setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark', e.currentTarget));
  $('#theme-toggle').addEventListener('click', e => setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark', e.currentTarget));
  $('#mask').addEventListener('click', () => { prefs.mask = !prefs.mask; savePrefs(); render(); });
  const fold = $('#side-fold');
  const sideState = () => { const mini = prefs.side === 'mini'; if (mini) document.documentElement.dataset.side = 'mini'; else delete document.documentElement.dataset.side; fold.setAttribute('aria-expanded', !mini); fold.setAttribute('aria-label', mini ? 'Expand the sidebar' : 'Collapse the sidebar'); $$('.side-nav a, .side-foot a, .side-foot button').forEach(a => { if (mini || innerWidth <= 1024) a.title = a.textContent.trim(); else a.removeAttribute('title'); }); };
  fold.addEventListener('click', () => { prefs.side = prefs.side === 'mini' ? 'full' : 'mini'; savePrefs(); sideState(); });
  sideState();
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { if ((document.documentElement.dataset.themePref || 'system') === 'system') setTheme('system'); });
  addEventListener('hashchange', go);
  addEventListener('online', () => { $('#offline').hidden = true; refreshPrices(); });
  addEventListener('offline', () => { $('#offline').hidden = false; });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { if (window.qTextSize) window.qTextSize(); refreshPrices(); } });
  document.addEventListener('touchstart', () => {}, { passive: true }); // lets :active styles show on iPhone
  addEventListener('scroll', tipHide, { passive: true });

  // ---- sign-in screen --------------------------------------------------------------------------------------------------
  // A split page: sign-in beside what My Qimto does. Accounts arrive in phase 2 (supabase/), so only the demo opens
  // and nothing here asks for a password. The flag lives in sessionStorage (this tab only) and holds no records.
  const GATE_KEY = 'mp-my-in';
  function gated() { return document.documentElement.classList.contains('gated'); }
  const GATE = [
    ['nw', 'Your net worth, in one figure', 'Accounts, cards and loans together: what you own minus what you owe, and how it moved in 30 days.'],
    ['spend', 'See where the money goes', 'Spending by category each pay period, and what is left to spend until payday.'],
    ['port', 'A portfolio at live prices', "Stocks, funds, crypto, and gold and silver by the gram, valued at the same prices as Qimto's markets."],
    ['goals', 'Goals with a finish date', 'Each goal shows when you will reach it at what you set aside each month.'],
    ['plan', 'Try a change before you make it', 'Invest more each month? Compare the plan side by side before you save it.'],
  ];
  function gatePreview(k) {
    const L = w => `<span class="gp-l" style="width:${w}%"></span>`, T = w => `<span class="gp-track"><i style="width:${w}%"></i></span>`;
    const line = '<svg viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true"><path class="ar" d="M0 34 L10 30 L20 31 L30 24 L40 26 L50 18 L60 20 L70 12 L80 15 L90 8 L100 6 L100 40 L0 40Z"/><path class="ln2" d="M0 36 L25 32 L50 26 L75 20 L100 14"/><path class="ln" d="M0 34 L10 30 L20 31 L30 24 L40 26 L50 18 L60 20 L70 12 L80 15 L90 8 L100 6"/></svg>';
    const body = {
      nw: `<div class="gp-in" style="grid-template-columns:1.4fr 1fr"><div class="gp-card">${L(40)}<span class="gp-l big" style="width:70%"></span><div style="flex:1;min-height:24px">${line}</div></div><div class="gp-card" style="justify-content:center"><span class="gp-donut"></span>${L(80)}${L(55)}</div></div>`,
      spend: `<div class="gp-in"><div class="gp-card" style="justify-content:space-around">${[82, 56, 34, 18].map(w => `<div class="gp-row">${L(28)}<span style="width:20%">${L(100)}</span></div>${T(w)}`).join('')}</div></div>`,
      port: `<div class="gp-in" style="grid-template-rows:auto 1fr"><div class="gp-row">${L(30)}<span class="gp-l big" style="width:26%;flex:none"></span></div><div class="gp-card" style="padding:12px 10px">${line}</div></div>`,
      goals: `<div class="gp-in"><div class="gp-card" style="justify-content:space-around">${[71, 24, 50].map(w => `<div class="gp-row"><span class="gp-dot"></span>${L(100)}</div>${T(w)}`).join('')}</div></div>`,
      plan: `<div class="gp-in"><div class="gp-card" style="display:grid;grid-template-columns:1.2fr 1fr 1fr;gap:9px 10px;align-content:space-around">${L(60)}${L(50)}${L(70)}${[0, 1, 2, 3].map(i => `${L(80)}${L(55)}<span class="gp-l" style="width:60%;background:var(--accent);opacity:${i === 1 || i === 3 ? .9 : .3}"></span>`).join('')}</div></div>`,
    }[k];
    return `<div class="gp" aria-hidden="true"><div class="gp-bar"><i></i><i></i><i></i><b></b></div>${body}</div>`;
  }
  let gAt = 0, gTimer = 0, gStop = false;
  function gateGo(i, user) {
    const n = GATE.length, was = gAt; gAt = (i + n) % n;
    $$('#gate-slides .gate-slide').forEach((s, j) => { s.classList.toggle('on', j === gAt); s.classList.toggle('gone', j === was && j !== gAt); s.inert = j !== gAt; s.setAttribute('aria-hidden', String(j !== gAt)); });
    $$('#gate-dots button').forEach((b, j) => b.setAttribute('aria-current', String(j === gAt)));
    if (user) { gStop = true; clearInterval(gTimer); }
  }
  // turns by itself every 6 seconds; pauses while pointed at or focused, stops once you choose, never with reduced motion
  function gateAuto() { clearInterval(gTimer); if (gStop || Motion.calm() || !gated()) return; gTimer = setInterval(() => { if (!document.hidden) gateGo(gAt + 1); }, 6000); }
  function gateInit() {
    $('#gate-slides').innerHTML = GATE.map(([k, t, p], i) => `<div class="gate-slide${i ? '' : ' on'}" role="group" aria-roledescription="slide" aria-label="${i + 1} of ${GATE.length}"${i ? ' aria-hidden="true" inert' : ''}>${gatePreview(k)}<h2>${esc(t)}</h2><p>${esc(p)}</p></div>`).join('');
    $('#gate-dots').innerHTML = GATE.map(([, t], i) => `<button type="button" aria-label="Show: ${esc(t)}" aria-current="${!i}" data-i="${i}"></button>`).join('');
    $('#gate-dots').addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (b) gateGo(+b.dataset.i, true); });
    const art = $('#gate-art');
    art.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') clearInterval(gTimer); });
    art.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') gateAuto(); });
    art.addEventListener('focusin', () => clearInterval(gTimer));
    art.addEventListener('focusout', e => { if (!art.contains(e.relatedTarget)) gateAuto(); });
    let sx = null; // swipe between features
    $('#gate-slides').addEventListener('pointerdown', e => { sx = e.clientX; });
    $('#gate-slides').addEventListener('pointerup', e => { if (sx == null) return; const dx = e.clientX - sx; sx = null; if (Math.abs(dx) > 40) gateGo(gAt + (dx < 0 ? 1 : -1), true); });
    if (gated()) { document.title = 'Sign in · My Qimto'; gateAuto(); }
  }
  function enter() {
    try { sessionStorage.setItem(GATE_KEY, '1'); } catch { /* the demo still opens */ }
    clearInterval(gTimer);
    const done = () => { document.documentElement.classList.remove('gated'); $('#gate').classList.remove('leaving'); scrollTo(0, 0); go(); $('#main').focus({ preventScroll: true }); };
    if (Motion.calm()) done(); else { $('#gate').classList.add('leaving'); setTimeout(done, 220); }
  }
  function signOut() {
    closeSheet(); if ($('#notes').open) $('#notes').close();
    try { sessionStorage.removeItem(GATE_KEY); } catch { /* nothing to clear */ }
    document.documentElement.classList.add('gated'); scrollTo(0, 0); document.title = 'Sign in · My Qimto';
    gStop = false; gateGo(0); gateAuto(); $('#gate-title').focus();
    toast('You left the demo. What you changed stays until you reload the page');
  }

  gateInit();

  // ---- start -------------------------------------------------------------------------------------------------------------
  (async function start() {
    $('#offline').hidden = navigator.onLine !== false;
    await Promise.all([Promise.allSettled(NEED.map(loadHistory)), loadFx()]);
    S = M.demo(TODAY, P);
    const missing = NEED.filter(tv => !P[tv]);
    route = parseHash(); if (!PAGES[route.page] && route.page !== 'add') route = { page: 'dashboard', q: {} };
    if (missing.length) {
      const bar = document.createElement('div'); bar.className = 'banner warn'; bar.setAttribute('role', 'status');
      bar.innerHTML = `${ico('i-alert')}<span>No price right now for ${missing.map(tv => esc(M.MARKET[tv][0])).join(', ')}. The demo leaves out purchases it cannot price, so nothing is guessed.</span>`;
      $('#demo-bar').after(bar);
    }
    go();
    setInterval(refreshPrices, 60e3);
  })();
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('../sw.js', { scope: '../' }).catch(() => {});
})();
