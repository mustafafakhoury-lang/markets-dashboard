{
'use strict';
const { store, settings, mapSymbol } = Data;
const { analyse, fmt, buyShare } = Ind;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const dark = () => { const t = document.documentElement.dataset.theme; return t ? t === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches; };
const cssVar = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const hhmm = t => new Date(t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
const APP_VERSION = '4';

// ---------------------------------------------------------------- watchlist
const DEFAULT_WL = [
  { tv: 'AMEX:SPY', name: 'S&P 500 ETF' },
  { tv: 'NASDAQ:NVDA', name: 'Nvidia' },
  { tv: 'NASDAQ:AAPL', name: 'Apple' },
  { tv: 'NASDAQ:MSFT', name: 'Microsoft' },
  { tv: 'OANDA:XAUUSD', name: 'Gold' },
  { tv: 'OANDA:XAGUSD', name: 'Silver' },
  { tv: 'BINANCE:BTCUSDT', name: 'Bitcoin' },
  { tv: 'BINANCE:ETHUSDT', name: 'Ethereum' },
  { tv: 'BINANCE:SOLUSDT', name: 'Solana' },
];
const PRESETS = [
  ['NASDAQ:TSLA', 'Tesla'], ['NASDAQ:AMZN', 'Amazon'], ['NASDAQ:META', 'Meta'], ['NASDAQ:GOOGL', 'Alphabet'], ['NASDAQ:AMD', 'AMD'],
  ['NASDAQ:AVGO', 'Broadcom'], ['NYSE:JPM', 'JPMorgan'], ['NYSE:BRK.B', 'Berkshire Hathaway'], ['NASDAQ:QQQ', 'Nasdaq 100 ETF'],
  ['AMEX:GLD', 'Gold ETF'], ['AMEX:SLV', 'Silver ETF'], ['OANDA:XPTUSD', 'Platinum'], ['OANDA:XCUUSD', 'Copper futures'],
  ['NYSE:BABA', 'Alibaba'], ['NYSE:BIDU', 'Baidu'], ['AMEX:FXI', 'China large-cap ETF'], ['AMEX:KWEB', 'China internet ETF'],
  ['BINANCE:XRPUSDT', 'XRP'], ['BINANCE:BNBUSDT', 'BNB'], ['BINANCE:DOGEUSDT', 'Dogecoin'], ['BINANCE:ADAUSDT', 'Cardano'],
  ['BINANCE:LINKUSDT', 'Chainlink'], ['BINANCE:AVAXUSDT', 'Avalanche'], ['BINANCE:PAXGUSDT', 'PAX Gold token'],
  ['FX:EURUSD', 'Euro / Dollar'], ['FX:USDCNH', 'Dollar / offshore yuan'], ['CAPITALCOM:DXY', 'US dollar index'],
];
let wl = store.get('mp-watchlist', null) || DEFAULT_WL.slice();
const saveWl = () => store.set('mp-watchlist', wl);
const results = new Map(); // tv -> {a: analysis} | {err}

// ---------------------------------------------------------------- TradingView widgets
// Every widget is remembered by element id so it can be redrawn when the theme changes.
// cfg may be a function, evaluated on each draw, for options that depend on the theme.
const widgets = new Map();
const stale = new Set();
const shown = el => el.getClientRects().length > 0;
function tv(el, name, cfg) {
  if (typeof el === 'string') el = document.getElementById(el);
  if (!el) return;
  widgets.set(el.id, [name, cfg]);
  stale.delete(el.id);
  el.classList.remove('failed');
  el.innerHTML = '';
  const box = document.createElement('div');
  box.className = 'tradingview-widget-container';
  const inner = document.createElement('div');
  inner.className = 'tradingview-widget-container__widget';
  box.appendChild(inner);
  const s = document.createElement('script');
  s.src = `https://s3.tradingview.com/external-embedding/embed-widget-${name}.js`;
  s.async = true;
  s.onerror = () => {
    el.classList.add('failed');
    el.innerHTML = `<div class="tv-err"><svg class="ico"><use href="#i-alert"/></svg><span>This TradingView widget could not load. Your network or an ad blocker may be blocking it.</span><button class="btn" type="button" data-tv-retry="${esc(el.id)}">Try again</button></div>`;
  };
  const conf = typeof cfg === 'function' ? cfg() : cfg;
  s.textContent = JSON.stringify(Object.assign({ locale: 'en', colorTheme: dark() ? 'dark' : 'light', isTransparent: true, width: '100%', height: '100%' }, conf));
  box.appendChild(s);
  el.appendChild(box);
}
// Widgets cannot switch theme live, so visible ones are recreated now and hidden ones when next shown.
function redrawWidgets() {
  for (const [id, [name, cfg]] of widgets) {
    const el = document.getElementById(id);
    if (!el) widgets.delete(id);
    else if (shown(el)) tv(el, name, cfg);
    else stale.add(id);
  }
}
function redrawStale() {
  for (const id of [...stale]) {
    const el = document.getElementById(id);
    if (el && shown(el)) tv(el, ...widgets.get(id));
  }
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-tv-retry]');
  if (b && widgets.has(b.dataset.tvRetry)) tv(b.dataset.tvRetry, ...widgets.get(b.dataset.tvRetry));
});

// ---------------------------------------------------------------- theme (Dark default, Light, System)
const THEME_COLOR = { dark: '#0F172A', light: '#FFFFFF' };
const sysDark = matchMedia('(prefers-color-scheme: dark)');
const themePref = () => { const p = store.get('mp-theme', 'dark'); return ['dark', 'light', 'system'].includes(p) ? p : 'dark'; };
function applyTheme(pref) {
  const root = document.documentElement;
  const mode = pref === 'system' ? (sysDark.matches ? 'dark' : 'light') : pref;
  root.dataset.themePref = pref;
  $('meta[name=theme-color]').content = THEME_COLOR[mode];
  $('#theme-toggle').setAttribute('aria-label', `Switch to ${mode === 'dark' ? 'light' : 'dark'} theme`);
  $('#theme-toggle').title = `Switch to ${mode === 'dark' ? 'light' : 'dark'} theme`;
  $$('#theme-pick input').forEach(r => { r.checked = r.value === pref; });
  if (root.dataset.theme === mode) return;
  root.dataset.theme = mode;
  redrawWidgets();
}
function setTheme(pref) { store.set('mp-theme', pref); applyTheme(pref); }
$('#theme-toggle').addEventListener('click', () => setTheme(dark() ? 'light' : 'dark'));
$('#theme-pick').addEventListener('change', e => setTheme(e.target.value));
sysDark.addEventListener('change', () => { if (themePref() === 'system') applyTheme('system'); });
addEventListener('storage', e => { if (e.key === 'mp-theme') applyTheme(themePref()); });
applyTheme(themePref());

// ---------------------------------------------------------------- connection + data freshness
let lastData = 0;
function status() {
  const el = $('#status');
  $('#offline').hidden = navigator.onLine;
  if (!navigator.onLine) { el.hidden = false; el.className = 'status offline'; el.textContent = 'Offline'; return; }
  if (!lastData) { el.hidden = true; return; }
  const old = Date.now() - lastData > 5 * 60e3;
  el.hidden = false;
  el.className = 'status ' + (old ? 'stale' : 'fresh');
  el.textContent = old ? `Pressure data from ${hhmm(lastData)}` : `Pressure updated ${hhmm(lastData)}`;
}
addEventListener('online', status);
addEventListener('offline', status);

// ---------------------------------------------------------------- router
const VIEWS = ['overview', 'watchlist', 'signals', 'news', 'screener', 'playbooks', 'setup'];
const inited = new Set();
const INIT = {};
function route() {
  const id = VIEWS.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'overview';
  for (const v of VIEWS) $('#v-' + v).hidden = v !== id;
  $$('[data-tab]').forEach(a => { if (a.dataset.tab === id) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  if ($('#detail').open) $('#detail').close();
  if (!inited.has(id)) { inited.add(id); INIT[id] && INIT[id](); }
  redrawStale();
  if (id === 'playbooks') renderMatrix();
  window.scrollTo(0, 0);
}
addEventListener('hashchange', route);

// ---------------------------------------------------------------- ticker tape
tv('tape', 'ticker-tape', {
  displayMode: 'adaptive', showSymbolLogo: true, height: 46,
  symbols: [
    { proName: 'FOREXCOM:SPXUSD', title: 'S&P 500' }, { proName: 'FOREXCOM:NSXUSD', title: 'Nasdaq 100' },
    { proName: 'FOREXCOM:DJI', title: 'Dow' }, { proName: 'OANDA:XAUUSD', title: 'Gold' }, { proName: 'OANDA:XAGUSD', title: 'Silver' },
    { proName: 'BINANCE:BTCUSDT', title: 'Bitcoin' }, { proName: 'BINANCE:ETHUSDT', title: 'Ethereum' },
    { proName: 'CAPITALCOM:DXY', title: 'Dollar index' }, { proName: 'FRED:DGS10', title: 'US 10Y yield' },
    { proName: 'SSE:000001', title: 'Shanghai' }, { proName: 'HSI:HSI', title: 'Hang Seng' }, { proName: 'FX:USDCNH', title: 'USD/CNH' },
  ],
});

// ---------------------------------------------------------------- pressure meters
// Sentiment word from buy share; colour is always paired with an arrow and the word itself.
function gauge(el, share) {
  const ok = share != null && isFinite(share);
  const word = !ok ? 'No data' : share >= 0.55 ? 'Strong buying' : share >= 0.515 ? 'Buying' : share <= 0.45 ? 'Strong selling' : share <= 0.485 ? 'Selling' : 'Balanced';
  const st = !ok ? 'na' : share >= 0.515 ? 'up' : share <= 0.485 ? 'down' : 'flat';
  el.className = 'mood ' + st;
  el.innerHTML = ok ? `<span class="arrow" aria-hidden="true">${st === 'up' ? '▲' : st === 'down' ? '▼' : '●'}</span>${word}` : 'No data available';
  return word;
}
// kind: 'reported' = exchange taker volume, 'estimated' = close-location proxy
function setMeter(id, windows, note, kind) {
  const card = $('#' + id);
  const main = windows.find(w => w.main) || windows[0];
  const word = gauge($('[data-g]', card), main ? main.share : null);
  const ok = !!main && main.share != null;
  card.removeAttribute('aria-busy');
  card.classList.toggle('is-na', !ok);
  $('[data-buy] b', card).textContent = ok ? `${(main.share * 100).toFixed(1)}%` : '–';
  $('[data-sell] b', card).textContent = ok ? `${(100 - main.share * 100).toFixed(1)}%` : '–';
  $('[data-bar] i', card).style.width = ok ? `${main.share * 100}%` : '0';
  const k = $('[data-kind]', card);
  k.className = 'kind ' + (ok ? kind : '');
  k.textContent = ok ? (kind === 'reported' ? 'Reported' : 'Estimated') : '';
  k.title = kind === 'reported' ? 'Exchange-reported taker buy and sell volume' : 'Estimated from where each bar closed within its range';
  $('[data-win]', card).innerHTML = windows.map(w => `<div>${esc(w.label)}<span class="sr"> buy share</span><b>${w.share != null ? (w.share * 100).toFixed(1) + '%' : '–'}</b></div>`).join('');
  $('[data-note]', card).innerHTML = note || '';
  return ok ? { word, share: main.share } : null;
}
function windowsFrom(barsList, spec) {
  return spec.map(([label, n, main]) => {
    let buy = 0, tot = 0;
    for (const bars of barsList) {
      const part = bars.slice(-n);
      const s = buyShare(part.map(b => b.qv != null ? Object.assign({}, b, { v: b.qv, tb: b.tbq }) : b));
      const vol = part.reduce((a, b) => a + (b.qv != null ? b.qv : b.v * b.c), 0);
      if (s != null && vol > 0) { buy += s * vol; tot += vol; }
    }
    return { label, share: tot ? buy / tot : null, main };
  });
}

const COINS = ['BTC', 'ETH', 'BNB', 'SOL', 'XRP', 'DOGE', 'ADA', 'TRX', 'AVAX', 'LINK'];
const meterState = {};
async function loadMeters() {
  const hasKey = !!settings().tdKey;
  const timeNote = `Updated ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}.`;
  // crypto: real taker buy vs sell volume
  try {
    const all = await Promise.all(COINS.map(c => Data.hourly({ src: 'binance', id: c + 'USDT' }, 24).catch(() => null)));
    const ok = all.filter(Boolean);
    if (!ok.length) throw new Error('Binance unreachable');
    meterState.crypto = setMeter('m-crypto', windowsFrom(ok, [['1 hour', 1], ['4 hours', 4], ['24 hours', 24, true]]),
      `Share of spot volume where buyers took the offer, across ${ok.length} large coins on Binance. ${timeNote}`, 'reported');
  } catch (e) {
    meterState.crypto = setMeter('m-crypto', [], `Could not reach Binance (${esc(e.message)}). Some networks block it; try another connection.`);
  }
  // stocks and metals
  if (hasKey) {
    try {
      const etfs = [];
      for (const s of ['SPY', 'QQQ', 'DIA', 'IWM']) etfs.push(await Data.hourly({ src: 'td', id: s }, 21).catch(() => null));
      const ok = etfs.filter(Boolean);
      meterState.stocks = setMeter('m-stocks', windowsFrom(ok, [['Last hour', 1], ['~1 session', 7, true], ['~3 sessions', 21]]),
        `Volume-weighted close location on hourly bars of ${ok.length} index ETFs (a proxy: stocks do not publish buyer/seller-initiated volume for free). ${timeNote}`, 'estimated');
    } catch (e) { meterState.stocks = setMeter('m-stocks', [], esc(e.message)); }
    try {
      const m = [];
      for (const s of ['GLD', 'SLV']) m.push(await Data.hourly({ src: 'td', id: s }, 21).catch(() => null));
      const ok = m.filter(Boolean);
      meterState.metals = setMeter('m-metals', windowsFrom(ok, [['Last hour', 1], ['~1 session', 7, true], ['~3 sessions', 21]]),
        `From hourly volume in the GLD and SLV ETFs. ${timeNote}`, 'estimated');
    } catch (e) { meterState.metals = setMeter('m-metals', [], esc(e.message)); }
  } else {
    meterState.stocks = setMeter('m-stocks', [], 'Add a free Twelve Data key in <a href="#setup">Settings</a> to measure stock volume. Meanwhile the indicator gauge below reads the trend.');
    try {
      const paxg = await Data.hourly({ src: 'binance', id: 'PAXGUSDT' }, 24);
      meterState.metals = setMeter('m-metals', windowsFrom([paxg], [['1 hour', 1], ['4 hours', 4], ['24 hours', 24, true]]),
        `Gold only, from PAX Gold (a gold-backed token) taker volume. Add a <a href="#setup">Twelve Data key</a> to use the GLD and SLV ETFs. ${timeNote}`, 'reported');
    } catch { meterState.metals = setMeter('m-metals', [], 'Add a free Twelve Data key in <a href="#setup">Settings</a> for gold and silver volume.'); }
  }
  if (Object.values(meterState).some(Boolean)) lastData = Date.now();
  status();
  writeHeadline();
}
function writeHeadline() {
  const parts = [['Crypto', meterState.crypto], ['US stocks', meterState.stocks], [settings().tdKey ? 'Gold and silver' : 'Gold', meterState.metals]].filter(x => x[1]);
  if (!parts.length) { $('#headline').textContent = 'Live markets, pressure meters waiting for data'; return; }
  parts.sort((a, b) => Math.abs(b[1].share - 0.5) - Math.abs(a[1].share - 0.5));
  const [name, m] = parts[0];
  const side = m.share >= 0.5 ? 'buyers' : 'sellers';
  const pct = (Math.max(m.share, 1 - m.share) * 100).toFixed(0);
  $('#headline').textContent = Math.abs(m.share - 0.5) < 0.015
    ? `Markets are balanced: no side holds more than ${pct}% of volume`
    : `${name}: ${side} hold ${pct}% of recent volume`;
}

INIT.overview = () => {
    loadMeters();
    setInterval(() => { if (!$('#v-overview').hidden && !document.hidden) loadMeters(); }, 60e3);
    tv('tv-overview', 'market-overview', () => ({
      dateRange: '1D', showChart: true, showSymbolLogo: true, showFloatingTooltip: true,
      plotLineColorGrowing: cssVar('--up'), plotLineColorFalling: cssVar('--down'),
      tabs: [
        { title: 'Indices', symbols: [{ s: 'FOREXCOM:SPXUSD', d: 'S&P 500' }, { s: 'FOREXCOM:NSXUSD', d: 'Nasdaq 100' }, { s: 'FOREXCOM:DJI', d: 'Dow 30' }, { s: 'AMEX:IWM', d: 'Russell 2000 ETF' }] },
        { title: 'Metals', symbols: [{ s: 'OANDA:XAUUSD', d: 'Gold' }, { s: 'OANDA:XAGUSD', d: 'Silver' }, { s: 'OANDA:XPTUSD', d: 'Platinum' }, { s: 'OANDA:XCUUSD', d: 'Copper' }] },
        { title: 'Crypto', symbols: [{ s: 'BINANCE:BTCUSDT', d: 'Bitcoin' }, { s: 'BINANCE:ETHUSDT', d: 'Ethereum' }, { s: 'BINANCE:SOLUSDT', d: 'Solana' }, { s: 'BINANCE:XRPUSDT', d: 'XRP' }] },
        { title: 'China', symbols: [{ s: 'SSE:000001', d: 'Shanghai Composite' }, { s: 'SZSE:399001', d: 'Shenzhen Component' }, { s: 'HSI:HSI', d: 'Hang Seng' }, { s: 'FX:USDCNH', d: 'USD / CNH' }] },
      ],
    }));
    const pick = $('#ta-pick');
    const opts = [['AMEX:SPY', 'S&P 500 (SPY)'], ['NASDAQ:QQQ', 'Nasdaq (QQQ)'], ['OANDA:XAUUSD', 'Gold'], ['OANDA:XAGUSD', 'Silver'], ['BINANCE:BTCUSDT', 'Bitcoin']]
      .concat(wl.map(w => [w.tv, w.name || w.tv]));
    const seen = new Set();
    pick.innerHTML = opts.filter(o => !seen.has(o[0]) && seen.add(o[0])).map(o => `<option value="${esc(o[0])}">${esc(o[1])}</option>`).join('');
    const drawTa = () => tv('tv-ta', 'technical-analysis', { interval: '1D', symbol: pick.value, showIntervalTabs: true, displayMode: 'single' });
    pick.addEventListener('change', drawTa);
    drawTa();
    tv('tv-news-mini', 'timeline', { feedMode: 'all_symbols', displayMode: 'compact' });
};

// ---------------------------------------------------------------- watchlist view
const SIG_COLS = [['darvas', 'Darvas'], ['minervini', 'Minervini'], ['livermore', 'Livermore']];
function pill(r, prefix) {
  if (!r) return '';
  return `<span class="pill ${r.state}" title="${esc(r.detail || '')}">${prefix ? esc(prefix) + ': ' : ''}${esc(r.label)}</span>`;
}
function presBar(s20, s5) {
  if (s20 == null) return '<span class="plabel">No volume data</span>';
  const b = Math.round(s20 * 100);
  return `<div class="pbar" aria-hidden="true"><i style="width:${b}%"></i><s></s></div>
    <span class="plabel">${b}% buy · 5d ${s5 != null ? Math.round(s5 * 100) + '%' : '–'}</span>`;
}
const errText = err => /credit|limit|too many/i.test(err) ? 'Twelve Data rate limit reached; signals retry in a few minutes' : 'No data: ' + esc(err);
function renderWl() {
  const tb = $('#wl-table tbody');
  if (!wl.length) { tb.innerHTML = '<tr><td colspan="7" class="empty"><b>Your watchlist is empty</b>Add a symbol above, or restore the default list in <a href="#setup">Settings</a>.</td></tr>'; return; }
  tb.innerHTML = wl.map((w, i) => {
    const r = results.get(w.tv);
    const a = r && r.a;
    let body;
    if (a) {
      const ch = a.change;
      body = `<td class="num">${fmt(a.price)}</td>
        <td class="num"><span class="chg ${ch > 0 ? 'up' : ch < 0 ? 'down' : 'flat'}">${ch == null ? '–' : (ch > 0 ? '+' : '') + ch.toFixed(2) + '%'}</span></td>
        <td class="c-pres">${presBar(a.pressure.s20, a.pressure.s5)}</td>
        <td class="c-bias">${a.bias ? `<span class="pill ${a.bias.state}">${esc(a.bias.label)}</span>` : '–'}</td>
        <td class="c-sigs">${SIG_COLS.map(([k, n]) => pill(a[k], n)).join('')}</td>`;
    } else {
      const msg = !r ? '<span class="skel" style="width:10em"></span><span class="sr">Loading…</span>' : r.err === 'nokey' ? 'Add a free data key in <a href="#setup">Settings</a> for signals' : errText(r.err);
      body = `<td class="num">–</td><td class="num">–</td><td colspan="3" class="c-sigs"><span class="plabel">${msg}</span></td>`;
    }
    return `<tr data-i="${i}" tabindex="0"${a ? '' : ' class="nodata"'}><td class="sym"><b>${esc(w.name || w.tv.split(':').pop())}</b><span>${esc(w.tv)}</span></td>${body}
      <td class="c-act"><button class="icon-btn" data-rm="${i}" aria-label="Remove ${esc(w.name || w.tv)}" title="Remove from watchlist"><svg class="ico"><use href="#i-x"/></svg></button></td></tr>`;
  }).join('');
  const needKey = wl.some(w => mapSymbol(w.tv).src === 'td') && !settings().tdKey;
  $('#wl-data-note').innerHTML = needKey ? 'Crypto signals use free Binance data. Stocks, ETFs, gold and silver need a free Twelve Data key in <a href="#setup">Settings</a>. Live prices in the quotes board above work without a key.' : 'Signals use daily bars and refresh every few minutes. Hover or tap a pill for the reasoning.';
}
async function loadAll() {
  const jobs = wl.map(async w => {
    try { const { bars } = await Data.daily(w.tv); results.set(w.tv, { a: analyse(bars, settings()) }); }
    catch (e) { results.set(w.tv, { err: e.code || e.message }); }
    if (!$('#v-watchlist').hidden) renderWl();
    if (!$('#v-playbooks').hidden) renderMatrix();
  });
  renderWl();
  await Promise.all(jobs);
  renderWl();
}
function drawQuotes() {
  tv('tv-wl-quotes', 'market-quotes', {
    showSymbolLogo: true,
    symbolsGroups: [{ name: 'My watchlist', symbols: wl.map(w => ({ name: w.tv, displayName: w.name || w.tv })) }],
  });
}
function openDetail(i) {
  const w = wl[i]; if (!w) return;
  const d = $('#detail');
  if (!d.open) d.showModal();
  $('#d-title').textContent = w.name || w.tv;
  tv('tv-detail-chart', 'advanced-chart', () => ({ autosize: true, symbol: w.tv, interval: 'D', timezone: 'Etc/UTC', theme: dark() ? 'dark' : 'light', backgroundColor: cssVar('--elev'), style: '1', allow_symbol_change: false, hide_side_toolbar: false, save_image: false, isTransparent: false }));
  tv('tv-detail-ta', 'technical-analysis', { interval: '1D', symbol: w.tv, showIntervalTabs: true, displayMode: 'single' });
  const r = results.get(w.tv), a = r && r.a;
  const names = { darvas: 'Darvas box', minervini: 'Minervini trend template', livermore: 'Livermore pivotal point', seykota: 'Seykota trend following', ptj: 'Tudor Jones 200-day rule', simons: 'Quant mean reversion' };
  const rmBtn = `<button class="btn danger" type="button" data-rm="${i}"><svg class="ico"><use href="#i-trash"/></svg>Remove from watchlist</button>`;
  $('#d-signals').innerHTML = a
    ? Object.keys(names).filter(k => a[k]).map(k => `<div class="sig"><h4>${names[k]} ${pill(a[k])}</h4><p>${esc(a[k].detail)}</p></div>`).join('') + rmBtn
    : `<p class="fine">${r && r.err === 'nokey' ? 'Signals need a free Twelve Data key (Settings). The chart and gauge above work without one.' : 'Signals are not available for this symbol yet.'}</p>${rmBtn}`;
}
function removeAt(i) {
  wl.splice(i, 1); saveWl();
  if ($('#detail').open) $('#detail').close();
  renderWl(); drawQuotes();
}
INIT.watchlist = () => {
  $('#presets').innerHTML = PRESETS.map(p => `<option value="${esc(p[0])}">${esc(p[1])}</option>`).join('');
  $('#add-form').addEventListener('submit', e => {
    e.preventDefault();
    let v = $('#add-sym').value.trim().toUpperCase().replace(/\s+/g, '');
    const err = $('#add-err');
    if (!/^([A-Z0-9_]+:)?[A-Z0-9_.!\-/]+$/.test(v)) { err.textContent = 'Use a TradingView symbol like NASDAQ:TSLA or BINANCE:BTCUSDT.'; return; }
    if (!v.includes(':') && /^(BTC|ETH|SOL|XRP|BNB|DOGE|ADA|AVAX|LINK|TRX|DOT|LTC|PEPE|SHIB|TON|SUI)$/.test(v)) v = `BINANCE:${v}USDT`;
    if (wl.some(w => w.tv === v)) { err.textContent = `${v} is already on your watchlist.`; return; }
    err.textContent = '';
    const preset = PRESETS.find(p => p[0] === v);
    wl.push({ tv: v, name: preset ? preset[1] : '' });
    saveWl(); $('#add-sym').value = '';
    renderWl(); drawQuotes();
    Data.daily(v).then(({ bars }) => results.set(v, { a: analyse(bars, settings()) }))
      .catch(e2 => results.set(v, { err: e2.code || e2.message })).finally(renderWl);
  });
  $('#wl-table').addEventListener('click', e => {
    if (e.target.closest('a')) return;
    const rm = e.target.closest('[data-rm]');
    if (rm) { e.stopPropagation(); removeAt(+rm.dataset.rm); return; }
    const tr = e.target.closest('tr[data-i]'); if (tr) openDetail(+tr.dataset.i);
  });
  $('#wl-table').addEventListener('keydown', e => { const tr = e.target.closest('tr[data-i]'); if (tr && e.key === 'Enter') openDetail(+tr.dataset.i); });
  $('#detail').addEventListener('click', e => {
    if (e.target === e.currentTarget) { e.currentTarget.close(); return; } // backdrop click
    const rm = e.target.closest('[data-rm]'); if (rm) removeAt(+rm.dataset.rm);
  });
  $('#d-close').addEventListener('click', () => { $('#detail').close(); });
  renderWl(); drawQuotes();
};

// ---------------------------------------------------------------- Signals (Fed & China)
const FOMC = [
  ['2026-12-09', 'Dec 8–9, 2026', 'with projections'], ['2027-01-27', 'Jan 26–27, 2027', ''], ['2027-03-17', 'Mar 16–17, 2027', ''],
  ['2027-04-28', 'Apr 27–28, 2027', ''], ['2027-06-09', 'Jun 8–9, 2027', ''], ['2027-07-28', 'Jul 27–28, 2027', ''],
  ['2027-09-15', 'Sep 14–15, 2027', ''], ['2027-10-27', 'Oct 26–27, 2027', 'strategy only, no rate decision'], ['2027-11-17', 'Nov 16–17, 2027', ''],
];
const READ_US = [
  ['Fed funds rate (DFF) and 2-year yield', 'DFF is the Fed\'s actual overnight rate. The 2-year yield tracks where traders expect it to go: 2-year well below DFF means cuts are priced in; above it, hikes. Rising rates are a headwind for growth stocks, gold and crypto.'],
  ['Yield curve (10-year minus 2-year)', 'Below zero (inverted) has often preceded recessions. A curve re-steepening back above zero as short rates fall often comes close to the slowdown itself.'],
  ['Dollar index (DXY)', 'A rising dollar tightens global liquidity and usually pressures gold, silver, crypto and emerging markets. A falling dollar is a tailwind for all of them.'],
  ['VIX fear gauge', 'Under 15: calm, trend-friendly. Above 20: stress rising. Above 30: panic, where contrarian buyers start to look.'],
  ['Fed balance sheet (WALCL)', 'Druckenmiller\'s favourite: "liquidity moves markets". A growing balance sheet (QE) adds liquidity; shrinking (QT) drains it.'],
  ['FOMC days', 'Decisions land at 2:00 p.m. New York time on the second day, with the press conference at 2:30. Volatility spikes; many traders cut size beforehand.'],
];
const READ_CN = [
  ['Shanghai and Hang Seng', 'The pulse of Chinese risk appetite. Stimulus headlines from Beijing tend to show up here first, then in copper, iron ore and Asian currencies.'],
  ['USD/CNH (offshore yuan)', 'A rising line means a weaker yuan: capital pressure or deliberate easing. Sharp yuan weakness has historically unsettled global markets.'],
  ['Policy moves from Beijing', 'PBoC cuts to the loan prime rate or bank reserve ratio, and fiscal stimulus packages, tend to lift Chinese stocks, copper and the yuan. Watch for them on the calendar below.'],
  ['Copper', '"Dr. Copper" is a growth gauge, and China buys about half the world\'s supply. Rising copper with rising Chinese stocks points to real demand.'],
  ['Gold and China', 'The PBoC and Chinese households have been large gold buyers. Reports of central-bank gold purchases are bullish for gold.'],
  ['China data calendar', 'PMIs (start of month), trade balance, CPI/PPI and credit data move Asian markets, metals and the yuan. All appear in the calendar below.'],
];
// [TradingView symbol, card title, index of its explanation in READ_US / READ_CN]
const IND_US = [['FRED:DFF', 'Fed funds rate', 0], ['FRED:DGS2', '2-year Treasury yield', 0], ['FRED:T10Y2Y', 'Yield curve (10Y minus 2Y)', 1],
  ['FRED:WALCL', 'Fed balance sheet', 4], ['CAPITALCOM:DXY', 'US dollar index', 2], ['CAPITALCOM:VIX', 'VIX volatility index', 3]];
const IND_CN = [['SSE:000001', 'Shanghai Composite', 0], ['SZSE:399001', 'Shenzhen Component', 0], ['HSI:HSI', 'Hang Seng', 0],
  ['FX:USDCNH', 'USD/CNH (offshore yuan)', 1], ['OANDA:XCUUSD', 'Copper', 3], ['OANDA:XAUUSD', 'Gold', 4]];
const why = (title, text, open) => `<details class="why"${open ? ' open' : ''}><summary><svg class="ico"><use href="#i-chevron"/></svg>Why it matters</summary><p><b>${esc(title)}.</b> ${esc(text)}</p></details>`;
INIT.signals = () => {
  const now = Date.now();
  const next = FOMC.find(f => Date.parse(f[0] + 'T18:00:00Z') > now);
  const cal = `<a class="btn" href="https://www.federalreserve.gov/monetarypolicy/fomccalendars.htm" target="_blank" rel="noopener">Fed calendar<svg class="ico"><use href="#i-external"/></svg></a>`;
  const days = next && Math.ceil((Date.parse(next[0] + 'T18:00:00Z') - now) / 864e5);
  $('#fomc').innerHTML = `<span class="tile-ico"><svg class="ico"><use href="#i-calendar"/></svg></span>` + (next
    ? `<div class="fomc-main"><small>Next Fed decision (FOMC)</small><b>${esc(next[1])}</b> ${next[2] ? `<span>(${esc(next[2])})</span>` : ''}</div><span class="count">in ${days} ${days === 1 ? 'day' : 'days'}</span>${cal}`
    : `<div class="fomc-main"><small>Next Fed decision (FOMC)</small><span>See the Fed's meeting calendar for upcoming dates.</span></div>${cal}`) +
    why(READ_US[5][0], READ_US[5][1]);
  const mini = (box, list, reads) => {
    const id = box.slice(1);
    $(box).innerHTML = list.map(([sym, name, r], i) => `<article class="card ind">
      <header class="ind-head"><h3>${esc(name)}</h3><span class="meta">${esc(sym)}</span></header>
      <div class="tv" id="${id}-${i}"></div>
      <div class="ind-src"><span>Data: ${esc(sym.split(':')[0])} via TradingView</span><span>12-month chart</span></div>
      ${why(reads[r][0], reads[r][1])}</article>`).join('');
    list.forEach(([s], i) => tv(`${id}-${i}`, 'mini-symbol-overview', { symbol: s, dateRange: '12M', autosize: true, chartOnly: false, noTimeScale: false }));
  };
  mini('#mini-us', IND_US, READ_US);
  mini('#mini-cn', IND_CN, READ_CN);
  // notes that are not tied to a single chart
  const used = l => new Set(l.map(x => x[2]));
  const cards = (l, skip) => l.filter((_, i) => !skip.has(i)).map(([h, p]) => `<div class="read"><h4>${esc(h)}</h4><p>${esc(p)}</p></div>`).join('');
  $('#read-us').innerHTML = cards(READ_US, new Set([...used(IND_US), 5]));
  $('#read-cn').innerHTML = cards(READ_CN, used(IND_CN));
  tv('tv-cal', 'events', { importanceFilter: '0,1', countryFilter: 'us,cn' });
};

// ---------------------------------------------------------------- news & screener chips
function chips(box, items, onPick) {
  const el = $(box);
  // it[2], when present, is a group label shown before the first chip of that group
  el.innerHTML = items.map((it, i) => (it[2] && (!i || items[i - 1][2] !== it[2]) ? `<span class="chip-sep" aria-hidden="true">${esc(it[2])}</span>` : '') +
    `<button type="button" role="tab" aria-selected="${i === 0}" data-i="${i}">${esc(it[0])}</button>`).join('');
  el.onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    $$('button', el).forEach(x => x.setAttribute('aria-selected', x === b));
    onPick(items[+b.dataset.i]);
  };
  onPick(items[0]);
}
INIT.news = () => {
  const items = [['All markets', { feedMode: 'all_symbols' }], ['Stocks', { feedMode: 'market', market: 'stock' }], ['Crypto', { feedMode: 'market', market: 'crypto' }],
    ['Forex', { feedMode: 'market', market: 'forex' }], ['Commodities', { feedMode: 'market', market: 'futures' }], ['Indices', { feedMode: 'market', market: 'index' }]]
    .concat(wl.slice(0, 10).map(w => [w.name || w.tv.split(':').pop(), { feedMode: 'symbol', symbol: w.tv }, 'Watchlist']));
  chips('#news-chips', items, it => tv('tv-news', 'timeline', Object.assign({ displayMode: 'regular' }, it[1])));
};
INIT.screener = () => {
  chips('#scr-chips', [
    ['US stocks', ['screener', { defaultColumn: 'overview', defaultScreen: 'most_capitalized', market: 'america', showToolbar: true }]],
    ['S&P 500 heatmap', ['stock-heatmap', { dataSource: 'SPX500', blockSize: 'market_cap_basic', blockColor: 'change', grouping: 'sector', hasTopBar: true, isDataSetEnabled: true, isZoomEnabled: true, hasSymbolTooltip: true, isMonoSize: false }]],
    ['Crypto', ['screener', { defaultColumn: 'overview', screener_type: 'crypto_mkt', displayCurrency: 'USD', market: 'crypto', showToolbar: true }]],
    ['Crypto heatmap', ['crypto-coins-heatmap', { dataSource: 'Crypto', blockSize: 'market_cap_calc', blockColor: 'change', hasTopBar: true, isDataSetEnabled: true, isZoomEnabled: true, hasSymbolTooltip: true }]],
    ['Forex', ['screener', { defaultColumn: 'overview', defaultScreen: 'general', market: 'forex', showToolbar: true }]],
  ], it => tv('tv-screener', it[1][0], it[1][1]));
};

// ---------------------------------------------------------------- playbooks
const BOOKS = [
  { n: 'Mark Minervini', s: 'Momentum and breakout', k: 'minervini',
    p: 'Buys leading stocks in confirmed stage-2 uptrends, right as a tight base (a volatility contraction pattern) breaks out on volume.',
    b: ['Trend template: price above rising 50, 150 and 200-day averages', 'Near 52-week highs, well above the lows', 'Strong earnings and sales growth', 'Cuts losers fast, usually 7–8% maximum loss'],
    r: 'Checks the 7 price rules of the trend template and flags a tight 10-day range. Earnings are not checked.' },
  { n: 'Nicolas Darvas', s: 'Momentum and breakout', k: 'darvas',
    p: 'Draws a "box" around a stock\'s recent trading range and buys only when price breaks out of the top on rising volume.',
    b: ['Box = recent high and low range', 'Buy the breakout above the box with volume', 'Trailing stop at the bottom of the newest box', 'Stays in as long as boxes keep stacking higher'],
    r: 'Box = prior 20 days. Breakout = close above the box top with volume at least 1.5× the 50-day average.' },
  { n: 'Jesse Livermore', s: 'Price action and pivots', k: 'livermore',
    p: 'Waited for "pivotal points", levels where a trend proves itself, then pressed winners and followed the line of least resistance.',
    b: ['Trade only leaders in leading groups', 'Enter when price clears a pivot on volume', 'Add to winners, never to losers', 'Patience: most of the time, do nothing'],
    r: 'Pivot = highest and lowest close of the prior 50 days. Shows distance to the pivot and volume versus the 20-day average.' },
  { n: 'Paul Tudor Jones', s: 'Macro and trend', k: 'ptj',
    p: 'Mixes macro views with chart levels and strict risk control. Famous rule: "Nothing good happens below the 200-day moving average."',
    b: ['Price vs 200-day average decides offense or defense', 'Only trades with about 5:1 reward to risk', 'Defense first: cut losers, never average down', 'Watches turning points around big macro events'],
    r: 'Shows how far price is above or below its 200-day simple average.' },
  { n: 'Ed Seykota', s: 'Systematic trend following', k: 'seykota',
    p: 'A mechanical trend follower: moving-average crossovers decide direction, volatility decides size, and the rules are followed without opinion.',
    b: ['Trade with the trend until it ends', 'Fast vs slow moving average crossover', 'Size positions by volatility (ATR)', '"The trend is your friend until it bends"'],
    r: '50 vs 200-day EMA crossover, days since the cross, and a position size from a 2×ATR stop and your risk setting.' },
  { n: 'Stanley Druckenmiller', s: 'Global macro', k: null,
    p: 'Makes large, concentrated bets when liquidity, central banks and the economy line up. "Earnings don\'t move the overall market; it\'s the Federal Reserve."',
    b: ['Follow central-bank liquidity, not headlines', 'Look 18 months ahead', 'Bet big when conviction is high, cut fast when wrong', 'Watch dollar, yields and credit'],
    r: 'Use the <a href="#signals">Signals</a> tab: Fed balance sheet, 2-year yield, dollar index and the FOMC calendar.' },
  { n: 'Jim Simons', s: 'Quantitative', k: 'simons',
    p: 'Renaissance Technologies finds small statistical edges across huge datasets and trades them thousands of times. No stories, only data.',
    b: ['Many small, uncorrelated bets', 'Mean reversion and short-term patterns', 'Strict, automated risk limits', 'The real models are secret'],
    r: 'A teaching proxy only: 20-day z-score (how stretched price is from its mean) and 14-day RSI.' },
  { n: 'Warren Buffett & Peter Lynch', s: 'Fundamental investing', k: null,
    p: 'Buy wonderful businesses at sensible prices and hold them. Lynch: "Know what you own", and look for growth at a reasonable price.',
    b: ['Durable competitive advantage, honest management', 'Price-to-earnings vs growth (Lynch\'s PEG under 1)', 'Ignore short-term price signals', 'Track Berkshire\'s quarterly 13F filings'],
    r: 'Not a chart signal. See Berkshire\'s holdings on <a href="https://www.sec.gov/cgi-bin/browse-edgar?company=berkshire+hathaway&type=13F-HR" target="_blank" rel="noopener">SEC EDGAR 13F filings</a>.' },
  { n: 'Michael Burry & David Tepper', s: 'Contrarian and distressed', k: null,
    p: 'Buy what others are forced to sell: deep value, distressed debt and mispriced risk, often well before the crowd agrees.',
    b: ['Contrarian: buy fear, question euphoria', 'Deep research into balance sheets', 'Tepper: buys when the Fed has the market\'s back', 'Positions are disclosed quarterly (with a 45-day delay)'],
    r: 'Filings: <a href="https://www.sec.gov/cgi-bin/browse-edgar?company=scion+asset&type=13F-HR" target="_blank" rel="noopener">Scion (Burry)</a> · <a href="https://www.sec.gov/cgi-bin/browse-edgar?company=appaloosa&type=13F-HR" target="_blank" rel="noopener">Appaloosa (Tepper)</a>.' },
];
const MATRIX_COLS = [['darvas', 'Darvas'], ['minervini', 'Minervini'], ['livermore', 'Livermore'], ['seykota', 'Seykota'], ['ptj', 'Tudor Jones'], ['simons', 'Quant z-score']];
function renderMatrix() {
  const t = $('#matrix');
  t.tHead.innerHTML = `<tr><th scope="col">Asset</th>${MATRIX_COLS.map(c => `<th scope="col">${c[1]}</th>`).join('')}<th scope="col">Overall</th></tr>`;
  t.tBodies[0].innerHTML = wl.map(w => {
    const r = results.get(w.tv), a = r && r.a;
    const nm = `<th scope="row"><b>${esc(w.name || w.tv.split(':').pop())}</b></th>`;
    if (!a) return `<tr>${nm}<td colspan="${MATRIX_COLS.length + 1}" class="plabel">${!r ? 'Loading…' : r.err === 'nokey' ? 'Needs a free data key (<a href="#setup">Settings</a>)' : 'No data'}</td></tr>`;
    return `<tr>${nm}${MATRIX_COLS.map(c => `<td>${a[c[0]] ? pill(a[c[0]]) : '<span class="plabel">Not enough history</span>'}</td>`).join('')}<td>${a.bias ? `<span class="pill ${a.bias.state}">${esc(a.bias.label)}</span>` : '–'}</td></tr>`;
  }).join('') || `<tr><td colspan="${MATRIX_COLS.length + 2}" class="empty"><b>No assets yet</b>Add assets to your <a href="#watchlist">watchlist</a> to see signals here.</td></tr>`;
}
INIT.playbooks = () => {
  $('#books').innerHTML = BOOKS.map(b => {
    const col = b.k && MATRIX_COLS.find(c => c[0] === b.k);
    const tag = col ? `<span class="kind calc" title="This simplified rule is calculated on your watchlist in the table above">Column: ${col[1]}</span>` : '<span class="kind edu">Reading only</span>';
    return `<article class="card book"><div class="book-head"><div><span class="style">${b.s}</span><h3>${b.n}</h3></div>${tag}</div><p>${b.p}</p>
    <h4>Key principles</h4><ul>${b.b.map(x => `<li>${x}</li>`).join('')}</ul><div class="rule"><b>${b.k ? 'In this app:' : 'How to follow:'}</b> ${b.r}</div></article>`;
  }).join('');
};

// ---------------------------------------------------------------- settings
INIT.setup = () => {
  const s = settings();
  $('#td-key').value = s.tdKey; $('#acct').value = s.acct; $('#risk').value = s.risk;
  const keyState = () => {
    const has = !!settings().tdKey;
    $('#key-state').className = 'key-state' + (has ? ' on' : '');
    $('#key-state').textContent = has ? 'A key is saved in this browser.' : 'No key saved. Crypto signals still work.';
  };
  keyState();
  $('#key-show').addEventListener('click', e => {
    const inp = $('#td-key'), show = inp.type === 'password';
    inp.type = show ? 'text' : 'password';
    e.currentTarget.setAttribute('aria-pressed', show);
    $('span', e.currentTarget).textContent = show ? 'Hide' : 'Show';
  });
  // risk inputs: empty falls back to the defaults, out-of-range values are flagged before saving
  const money = x => x.toLocaleString(undefined, { maximumFractionDigits: 0 });
  const checkRisk = () => {
    const acct = $('#acct').value === '' ? 10000 : +$('#acct').value, risk = $('#risk').value === '' ? 1 : +$('#risk').value;
    const badA = !(acct >= 100), badR = !(risk >= 0.1 && risk <= 5);
    $('#acct').setAttribute('aria-invalid', badA); $('#risk').setAttribute('aria-invalid', badR);
    const p = $('#risk-preview');
    p.className = badA || badR ? 'err' : 'fine';
    p.textContent = badA ? 'Account size must be at least 100.' : badR ? 'Risk per trade must be between 0.1% and 5%.'
      : `Each trade risks about ${money(acct * risk / 100)} (${risk}% of ${money(acct)}). The Seykota playbook sizes positions from this and a 2×ATR stop.`;
    return !(badA || badR);
  };
  $('#acct').addEventListener('input', checkRisk); $('#risk').addEventListener('input', checkRisk);
  checkRisk();
  $('#set-form').addEventListener('submit', e => {
    e.preventDefault();
    if (!checkRisk()) { $('#risk-ok').className = 'err'; $('#risk-ok').textContent = 'Not saved: fix the highlighted field.'; return; }
    const prev = settings().tdKey;
    const n = { tdKey: $('#td-key').value.trim(), acct: Math.max(100, +$('#acct').value || 10000), risk: Math.min(5, Math.max(0.1, +$('#risk').value || 1)) };
    store.set('mp-settings', n);
    keyState();
    for (const id of ['#set-ok', '#risk-ok']) { $(id).className = 'ok'; $(id).textContent = 'Saved.'; }
    setTimeout(() => { $('#set-ok').textContent = ''; $('#risk-ok').textContent = ''; }, 2500);
    if (n.tdKey !== prev) { results.clear(); loadMeters(); }
    loadAll();
  });
  const refresh = () => { $('#wl-json').value = JSON.stringify(wl, null, 1); };
  refresh();
  const msg = (t, bad) => { $('#wl-msg').className = bad ? 'err' : 'ok'; $('#wl-msg').textContent = t; setTimeout(() => { $('#wl-msg').textContent = ''; }, 3000); };
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  $('#app-info').innerHTML = [['Version', APP_VERSION], ['Running as', standalone ? 'Installed app' : 'Browser tab'],
    ['Offline shell', 'serviceWorker' in navigator && location.protocol === 'https:' ? 'Available' : 'Not available on this connection'],
    ['Saved in this browser', 'Watchlist, settings, theme and a short-lived market data cache']]
    .map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('');
  $('#wl-copy').addEventListener('click', async () => {
    refresh();
    try { await navigator.clipboard.writeText($('#wl-json').value); msg('Copied. Paste it into Settings on your other device.'); }
    catch { $('#wl-json').select(); msg('Select-all done: copy it manually.'); }
  });
  $('#wl-import').addEventListener('click', () => {
    let v;
    try {
      v = JSON.parse($('#wl-json').value);
      if (!Array.isArray(v) || !v.every(x => x && typeof x.tv === 'string')) throw new Error();
    } catch { msg('That text is not a valid watchlist.', true); return; }
    if (!confirm(`Replace your current watchlist (${wl.length} assets) with the pasted list (${v.length} assets)?`)) return;
    wl = v.map(x => ({ tv: x.tv.toUpperCase().slice(0, 40), name: String(x.name || '').slice(0, 60) }));
    saveWl(); results.clear(); loadAll(); if (inited.has('watchlist')) drawQuotes(); msg(`Imported ${wl.length} assets.`);
  });
  $('#wl-reset').addEventListener('click', () => {
    if (!confirm('Reset your watchlist to the default list? Assets you added will be removed.')) return;
    wl = DEFAULT_WL.slice(); saveWl(); refresh(); results.clear(); loadAll(); if (inited.has('watchlist')) drawQuotes(); msg('Reset to the default list.');
  });
};

// ---------------------------------------------------------------- start
route();
loadAll();
status();
setInterval(() => { if (!document.hidden) loadAll(); }, 5 * 60e3);
setInterval(status, 60e3);
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
}
