{
'use strict';
const { store, settings, mapSymbol } = Data;
const { analyse, fmt, buyShare } = Ind;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const dark = () => { const t = document.documentElement.dataset.theme; return t ? t === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches; };
const cssVar = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const hexA = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };
const hhmm = t =>new Date(t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
const APP_VERSION = '10';

// ---------------------------------------------------------------- watchlist
// g = the list an asset belongs to ('' = only under All)
const DEFAULT_WL = [
  { tv: 'FOREXCOM:SPXUSD', name: 'S&P 500', g: 'Stocks' },
  { tv: 'NASDAQ:NVDA', name: 'Nvidia', g: 'Stocks' },
  { tv: 'NASDAQ:AAPL', name: 'Apple', g: 'Stocks' },
  { tv: 'NASDAQ:MSFT', name: 'Microsoft', g: 'Stocks' },
  { tv: 'OANDA:XAUUSD', name: 'Gold', g: 'Metals' },
  { tv: 'OANDA:XAGUSD', name: 'Silver', g: 'Metals' },
  { tv: 'BINANCE:BTCUSDT', name: 'Bitcoin', g: 'Crypto' },
  { tv: 'BINANCE:ETHUSDT', name: 'Ethereum', g: 'Crypto' },
  { tv: 'BINANCE:SOLUSDT', name: 'Solana', g: 'Crypto' },
];
// Built-in search suggestions: [TradingView symbol, name, type, extra search words]
const CATALOG = [
  ['NASDAQ:AAPL', 'Apple', 'Stock'], ['NASDAQ:MSFT', 'Microsoft', 'Stock'], ['NASDAQ:NVDA', 'Nvidia', 'Stock'], ['NASDAQ:AMZN', 'Amazon', 'Stock'],
  ['NASDAQ:GOOGL', 'Alphabet', 'Stock', 'google'], ['NASDAQ:META', 'Meta', 'Stock', 'facebook'], ['NASDAQ:TSLA', 'Tesla', 'Stock'],
  ['NASDAQ:AVGO', 'Broadcom', 'Stock'], ['NASDAQ:AMD', 'AMD', 'Stock', 'advanced micro devices'], ['NASDAQ:NFLX', 'Netflix', 'Stock'],
  ['NASDAQ:INTC', 'Intel', 'Stock'], ['NASDAQ:COST', 'Costco', 'Stock'], ['NASDAQ:PLTR', 'Palantir', 'Stock'], ['NASDAQ:ADBE', 'Adobe', 'Stock'],
  ['NASDAQ:QCOM', 'Qualcomm', 'Stock'], ['NASDAQ:PYPL', 'PayPal', 'Stock'], ['NASDAQ:COIN', 'Coinbase', 'Stock'], ['NASDAQ:MSTR', 'Strategy (MicroStrategy)', 'Stock', 'microstrategy'],
  ['NYSE:JPM', 'JPMorgan', 'Stock', 'jp morgan chase'], ['NYSE:BRK.B', 'Berkshire Hathaway', 'Stock', 'buffett'], ['NYSE:V', 'Visa', 'Stock'],
  ['NYSE:MA', 'Mastercard', 'Stock'], ['NYSE:WMT', 'Walmart', 'Stock'], ['NYSE:XOM', 'Exxon Mobil', 'Stock'], ['NYSE:JNJ', 'Johnson & Johnson', 'Stock'],
  ['NYSE:LLY', 'Eli Lilly', 'Stock'], ['NYSE:UNH', 'UnitedHealth', 'Stock'], ['NYSE:BAC', 'Bank of America', 'Stock'], ['NYSE:KO', 'Coca-Cola', 'Stock'],
  ['NYSE:DIS', 'Disney', 'Stock'], ['NYSE:BA', 'Boeing', 'Stock'], ['NYSE:GS', 'Goldman Sachs', 'Stock'], ['NYSE:CAT', 'Caterpillar', 'Stock'],
  ['NYSE:BABA', 'Alibaba', 'Stock'], ['NASDAQ:BIDU', 'Baidu', 'Stock'], ['NASDAQ:PDD', 'PDD (Temu)', 'Stock', 'temu pinduoduo'], ['NYSE:NIO', 'NIO', 'Stock'],
  ['AMEX:SPY', 'S&P 500 ETF', 'ETF', 'sp500 spx'], ['NASDAQ:QQQ', 'Nasdaq 100 ETF', 'ETF'], ['AMEX:DIA', 'Dow Jones ETF', 'ETF', 'dow'],
  ['AMEX:IWM', 'Russell 2000 ETF', 'ETF', 'small caps'], ['AMEX:GLD', 'Gold ETF', 'ETF'], ['AMEX:SLV', 'Silver ETF', 'ETF'],
  ['NASDAQ:TLT', '20+ year Treasury ETF', 'ETF', 'bonds'], ['AMEX:FXI', 'China large-cap ETF', 'ETF'], ['AMEX:KWEB', 'China internet ETF', 'ETF'],
  ['AMEX:XLE', 'Energy sector ETF', 'ETF'], ['AMEX:XLF', 'Financials sector ETF', 'ETF'], ['NASDAQ:SMH', 'Semiconductor ETF', 'ETF', 'chips'],
  ['OANDA:XAUUSD', 'Gold', 'Metal', 'xau'], ['OANDA:XAGUSD', 'Silver', 'Metal', 'xag'], ['OANDA:XPTUSD', 'Platinum', 'Metal'],
  ['OANDA:XPDUSD', 'Palladium', 'Metal'], ['OANDA:XCUUSD', 'Copper', 'Metal'],
  ['BINANCE:BTCUSDT', 'Bitcoin', 'Crypto', 'btc'], ['BINANCE:ETHUSDT', 'Ethereum', 'Crypto', 'eth ether'], ['BINANCE:SOLUSDT', 'Solana', 'Crypto', 'sol'],
  ['BINANCE:XRPUSDT', 'XRP', 'Crypto', 'ripple'], ['BINANCE:BNBUSDT', 'BNB', 'Crypto', 'binance coin'], ['BINANCE:DOGEUSDT', 'Dogecoin', 'Crypto', 'doge'],
  ['BINANCE:ADAUSDT', 'Cardano', 'Crypto', 'ada'], ['BINANCE:LINKUSDT', 'Chainlink', 'Crypto', 'link'], ['BINANCE:AVAXUSDT', 'Avalanche', 'Crypto', 'avax'],
  ['BINANCE:TRXUSDT', 'TRON', 'Crypto', 'trx'], ['BINANCE:DOTUSDT', 'Polkadot', 'Crypto', 'dot'], ['BINANCE:LTCUSDT', 'Litecoin', 'Crypto', 'ltc'],
  ['BINANCE:TONUSDT', 'Toncoin', 'Crypto', 'ton'], ['BINANCE:SUIUSDT', 'Sui', 'Crypto'], ['BINANCE:PEPEUSDT', 'Pepe', 'Crypto'],
  ['BINANCE:SHIBUSDT', 'Shiba Inu', 'Crypto', 'shib'], ['BINANCE:PAXGUSDT', 'PAX Gold token', 'Crypto', 'gold'],
  ['FX:EURUSD', 'Euro / Dollar', 'Forex'], ['FX:GBPUSD', 'Pound / Dollar', 'Forex', 'sterling cable'], ['FX:USDJPY', 'Dollar / Yen', 'Forex'],
  ['FX:USDCNH', 'Dollar / offshore yuan', 'Forex', 'china renminbi'], ['FX:AUDUSD', 'Australian dollar / Dollar', 'Forex'],
  ['CAPITALCOM:DXY', 'US dollar index', 'Index', 'dxy'], ['FOREXCOM:SPXUSD', 'S&P 500 index', 'Index', 'spx'],
  ['FOREXCOM:NSXUSD', 'Nasdaq 100 index', 'Index', 'ndx'], ['FOREXCOM:DJI', 'Dow 30 index', 'Index', 'dow jones'],
];
let wl = store.get('mp-watchlist', null) || DEFAULT_WL.map(w => Object.assign({}, w));
const saveWl = () => store.set('mp-watchlist', wl);
const results = new Map(); // tv -> {a: analysis} | {err}
// Lists: names kept in order (so an empty list survives); each asset's g says which list it is in.
let lists = store.get('mp-wl-lists', []);
let tab = store.get('mp-wl-tab', '');
const saveLists = () => store.set('mp-wl-lists', lists);
const allLists = () => { const out = lists.slice(); for (const w of wl) if (w.g && !out.includes(w.g)) out.push(w.g); return out; };
const inTab = w => !tab || w.g === tab;
// Watchlist table columns the user can switch on and off
const COLS = [['price', 'Price'], ['chg', '1 day'], ['pres', 'Pressure (20d)'], ['bias', 'Trend bias'], ['sigs', 'Playbook signals']];
const SIG_ALL = [['darvas', 'Darvas'], ['minervini', 'Minervini'], ['livermore', 'Livermore'], ['seykota', 'Seykota'], ['ptj', 'Tudor Jones'], ['simons', 'Quant']];
const COL_DEFAULT = ['price', 'chg', 'pres', 'bias', 'sigs', 'darvas', 'minervini', 'livermore'];
let cols = store.get('mp-wl-cols', COL_DEFAULT);
if (!Array.isArray(cols)) cols = COL_DEFAULT.slice();
const on = k => cols.includes(k);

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
const VIEWS = ['overview', 'watchlist', 'signals', 'news', 'screener', 'playbooks', 'lebanon', 'setup'];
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
  if (id === 'lebanon') { if (lb.map) setTimeout(() => lb.map.invalidateSize(), 0); if (lb.gold) lbJewel(); }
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
  // stocks and metals: the user's Twelve Data key (ETF volume), else free Hyperliquid markets that track them
  const tdSet = async ids => (await Promise.all(ids.map(s => Data.hourly({ src: 'td', id: s }, 21).catch(() => null)))).filter(Boolean);
  const hlSet = async ids => (await Promise.all(ids.map(s => Data.hourly({ src: 'hl', id: 'xyz:' + s }, 24).catch(() => null)))).filter(Boolean);
  const TD_WIN = [['Last hour', 1], ['~1 session', 7, true], ['~3 sessions', 21]], HL_WIN = [['1 hour', 1], ['4 hours', 4], ['24 hours', 24, true]];
  const HL_NOTE = 'Hyperliquid\'s perpetual markets, which trade around the clock and track the real prices; the volume is traded there, not on the exchange.';
  {
    const td = hasKey ? await tdSet(['SPY', 'QQQ', 'DIA', 'IWM']) : [];
    const hl = td.length ? [] : await hlSet(['SP500', 'XYZ100']);
    meterState.stocks = td.length
      ? setMeter('m-stocks', windowsFrom(td, TD_WIN), `Volume-weighted close location on hourly bars of ${td.length} index ETFs (a proxy: stocks do not publish buyer/seller-initiated volume for free). ${timeNote}`, 'estimated')
      : hl.length
        ? setMeter('m-stocks', windowsFrom(hl, HL_WIN), `Close location on hourly bars of the S&P 500 and Nasdaq 100 in ${HL_NOTE} Add a <a href="#setup">Twelve Data key</a> to use the SPY, QQQ, DIA and IWM ETFs instead. ${timeNote}`, 'estimated')
        : setMeter('m-stocks', [], 'Could not reach a stock data source. Check your connection, or add a Twelve Data key in <a href="#setup">Settings</a>.');
  }
  {
    const td = hasKey ? await tdSet(['GLD', 'SLV']) : [];
    const hl = td.length ? [] : await hlSet(['GOLD', 'SILVER']);
    if (td.length) meterState.metals = setMeter('m-metals', windowsFrom(td, TD_WIN), `From hourly volume in the GLD and SLV ETFs. ${timeNote}`, 'estimated');
    else if (hl.length) meterState.metals = setMeter('m-metals', windowsFrom(hl, HL_WIN), `Close location on hourly bars of gold and silver in ${HL_NOTE} ${timeNote}`, 'estimated');
    else {
      try {
        const paxg = await Data.hourly({ src: 'binance', id: 'PAXGUSDT' }, 24);
        meterState.metals = setMeter('m-metals', windowsFrom([paxg], HL_WIN), `Gold only, from PAX Gold (a gold-backed token) taker volume. ${timeNote}`, 'reported');
        meterState.metals.goldOnly = true;
      } catch { meterState.metals = setMeter('m-metals', [], 'Could not reach a gold or silver data source. Check your connection.'); }
    }
  }
  if (Object.values(meterState).some(Boolean)) lastData = Date.now();
  status();
  writeHeadline();
}
function writeHeadline() {
  const parts = [['Crypto', meterState.crypto], ['US stocks', meterState.stocks], [meterState.metals && meterState.metals.goldOnly ? 'Gold' : 'Gold and silver', meterState.metals]].filter(x => x[1]);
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
const label = w => w.name || w.tv.split(':').pop();
function renderTabs() {
  const names = allLists();
  if (tab && !names.includes(tab)) tab = '';
  const count = n => wl.filter(w => !n || w.g === n).length;
  $('#wl-tabs').innerHTML = [''].concat(names).map(n => `<button type="button" role="tab" aria-selected="${n === tab}" data-list="${esc(n)}">${n ? esc(n) : 'All'}<span class="count">${count(n)}</span></button>`).join('');
  $('#list-rename').hidden = $('#list-del').hidden = !tab;
}
function renderWl() {
  renderTabs();
  const sigs = SIG_ALL.filter(([k]) => on(k));
  const data = ['pres', 'bias', 'sigs'].filter(on); // the cells a "no data" message spans
  $('#wl-table thead').innerHTML = `<tr><th scope="col">Asset</th>${on('price') ? '<th scope="col" class="num">Price</th>' : ''}${on('chg') ? '<th scope="col" class="num">1 day</th>' : ''}${on('pres') ? '<th scope="col">Pressure (20d)</th>' : ''}${on('bias') ? '<th scope="col">Trend bias</th>' : ''}${on('sigs') ? '<th scope="col">Playbook signals</th>' : ''}<th scope="col"><span class="sr">Actions</span></th></tr>`;
  const span = 2 + ['price', 'chg'].filter(on).length + data.length;
  const tb = $('#wl-table tbody');
  if (!wl.length) { tb.innerHTML = `<tr><td colspan="${span}" class="empty"><b>Your watchlist is empty</b>Search above to add an asset, or restore the default list in <a href="#setup">Settings</a>.</td></tr>`; return; }
  const rows = wl.map((w, i) => [w, i]).filter(([w]) => inTab(w));
  if (!rows.length) { tb.innerHTML = `<tr><td colspan="${span}" class="empty"><b>“${esc(tab)}” is empty</b>Search above to add assets to this list, or move one here from its details.</td></tr>`; return; }
  tb.innerHTML = rows.map(([w, i]) => {
    const r = results.get(w.tv);
    const a = r && r.a;
    let body = '', note = '';
    if (a) {
      const ch = a.change;
      if (on('price')) body += `<td class="num c-price">${fmt(a.price)}</td>`;
      if (on('chg')) body += `<td class="num c-chg"><span class="chg ${ch > 0 ? 'up' : ch < 0 ? 'down' : 'flat'}">${ch == null ? '–' : (ch > 0 ? '+' : '') + ch.toFixed(2) + '%'}</span></td>`;
      if (on('pres')) body += `<td class="c-pres">${presBar(a.pressure.s20, a.pressure.s5)}</td>`;
      if (on('bias')) body += `<td class="c-bias">${a.bias ? `<span class="pill ${a.bias.state}">${esc(a.bias.label)}</span>` : '–'}</td>`;
      if (on('sigs')) body += `<td class="c-sigs">${sigs.map(([k, n]) => pill(a[k], n)).join('') || '<span class="plabel">No playbooks chosen (Columns)</span>'}</td>`;
    } else {
      const msg = !r ? '<span class="skel" style="width:10em"></span><span class="sr">Loading…</span>' : r.err === 'nokey' ? 'No free data source for this asset. A free Twelve Data key in <a href="#setup">Settings</a> adds it' : errText(r.err);
      if (on('price')) body += '<td class="num c-price">–</td>';
      if (on('chg')) body += '<td class="num c-chg">–</td>';
      if (data.length) body += `<td colspan="${data.length}" class="c-sigs"><span class="plabel">${msg}</span></td>`;
      else note = `<span class="plabel">${msg}</span>`;
    }
    return `<tr data-i="${i}" tabindex="0"${a ? '' : ' class="nodata"'}><td class="sym"><b>${esc(label(w))}</b><span>${esc(w.tv)}${!tab && w.g ? ` · ${esc(w.g)}` : ''}${r && r.src === 'hl' ? ' · Hyperliquid' : ''}</span>${note}</td>${body}
      <td class="c-act"><button class="icon-btn" data-rm="${i}" aria-label="Remove ${esc(label(w))}" title="Remove from watchlist"><svg class="ico"><use href="#i-x"/></svg></button></td></tr>`;
  }).join('');
  const anyHl = wl.some(w => (results.get(w.tv) || {}).src === 'hl'), needKey = wl.some(w => (results.get(w.tv) || {}).err === 'nokey');
  $('#wl-data-note').innerHTML = 'Signals use daily bars and refresh every few minutes. Hover or tap a pill for the reasoning. Crypto uses Binance.' +
    (anyHl ? ' Rows marked “Hyperliquid” use its free markets that track the stock or metal: prices follow the real ones, but the volume is traded on Hyperliquid, not the exchange.' : '') +
    (anyHl || needKey ? ' A free Twelve Data key in <a href="#setup">Settings</a> switches them to exchange data and covers every US stock.' : '');
}
async function loadAll() {
  const jobs = wl.map(async w => {
    try { const { bars, map } = await Data.daily(w.tv); results.set(w.tv, { a: analyse(bars, settings()), src: map.src }); }
    catch (e) { results.set(w.tv, { err: e.code || e.message }); }
    if (!$('#v-watchlist').hidden) renderWl();
    if (!$('#v-playbooks').hidden) renderMatrix();
  });
  renderWl();
  await Promise.all(jobs);
  renderWl();
}
function drawQuotes() {
  const items = wl.filter(inTab);
  if (!items.length) {
    const el = $('#tv-wl-quotes');
    widgets.delete(el.id); stale.delete(el.id);
    el.classList.add('failed');
    el.innerHTML = `<div class="tv-err"><svg class="ico"><use href="#i-list"/></svg><span>No assets ${tab ? `in “${esc(tab)}”` : 'yet'}. Search above to add one.</span></div>`;
    return;
  }
  tv('tv-wl-quotes', 'market-quotes', {
    showSymbolLogo: true,
    symbolsGroups: [{ name: tab || 'My watchlist', symbols: items.map(w => ({ name: w.tv, displayName: w.name || w.tv })) }],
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
  const listPick = `<label class="d-list"><svg class="ico"><use href="#i-folder"/></svg>List<select id="d-list" data-i="${i}"><option value="">No list (All only)</option>${allLists().map(n => `<option${n === w.g ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select></label>`;
  $('#d-signals').innerHTML = listPick + (a
    ? Object.keys(names).filter(k => a[k]).map(k => `<div class="sig"><h4>${names[k]} ${pill(a[k])}</h4><p>${esc(a[k].detail)}</p></div>`).join('') + rmBtn
    : `<p class="fine">${r && r.err === 'nokey' ? 'There is no free data source for this asset\'s signals; a free Twelve Data key (Settings) adds it. The chart and gauge above work without one.' : 'Signals are not available for this symbol yet.'}</p>${rmBtn}`);
}
function removeAt(i) {
  wl.splice(i, 1); saveWl();
  if ($('#detail').open) $('#detail').close();
  renderWl(); drawQuotes();
}
// Adds a symbol to the watchlist (and to the open list). Returns an error message, or '' when added.
function addSymbol(raw, name) {
  let v = raw.trim().toUpperCase().replace(/\s+/g, '');
  if (!/^([A-Z0-9_]+:)?[A-Z0-9_.!\-/]+$/.test(v)) return 'Use a TradingView symbol like NASDAQ:TSLA or BINANCE:BTCUSDT, or pick a suggestion.';
  if (!v.includes(':') && /^(BTC|ETH|SOL|XRP|BNB|DOGE|ADA|AVAX|LINK|TRX|DOT|LTC|PEPE|SHIB|TON|SUI)$/.test(v)) v = `BINANCE:${v}USDT`;
  const have = wl.find(w => w.tv === v);
  if (have) return `${v} is already on your watchlist${have.g ? ` (in “${have.g}”)` : ''}.`;
  const known = CATALOG.find(p => p[0] === v);
  wl.push({ tv: v, name: (name || (known ? known[1] : '')).slice(0, 60), g: tab });
  saveWl();
  renderWl(); drawQuotes();
  Data.daily(v).then(({ bars, map }) => results.set(v, { a: analyse(bars, settings()), src: map.src }))
    .catch(e2 => results.set(v, { err: e2.code || e2.message })).finally(renderWl);
  return '';
}

// ---- search box (combobox): built-in list first, then Twelve Data's US stocks and ETFs
const norm = s => String(s).toLowerCase().replace(/[^a-z0-9]/g, '');
function localMatches(q) {
  const n = norm(q);
  if (!n) return [];
  const out = [];
  for (const [sym, name, type, extra] of CATALOG) {
    const tk = norm(sym.split(':')[1]), nm = name.toLowerCase(), words = (nm + ' ' + (extra || '')).split(/[^a-z0-9]+/);
    const score = tk === n || norm(nm) === n ? 0 : tk.startsWith(n) ? 1 : norm(nm).startsWith(n) ? 2 : words.some(x => x && x.startsWith(n)) ? 3 : norm(nm + (extra || '')).includes(n) ? 4 : -1;
    if (score >= 0) out.push({ tv: sym, name, type, score });
  }
  return out.sort((a, b) => a.score - b.score).slice(0, 8);
}
const TD_EX = { NASDAQ: 'NASDAQ', NYSE: 'NYSE', 'NYSE ARCA': 'AMEX', NYSEARCA: 'AMEX', AMEX: 'AMEX', 'NYSE AMERICAN': 'AMEX', CBOE: 'CBOE', 'CBOE BZX': 'CBOE', BATS: 'CBOE' };
function remoteToItems(data) {
  const out = [];
  for (const x of data) {
    const ex = TD_EX[String(x.exchange).toUpperCase()];
    if (!ex || x.country !== 'United States' || !/^[A-Z][A-Z0-9.]{0,9}$/.test(x.symbol)) continue;
    const type = /etf|fund/i.test(x.instrument_type) ? 'ETF' : /stock|receipt/i.test(x.instrument_type) ? 'Stock' : x.instrument_type;
    out.push({ tv: `${ex}:${x.symbol}`, name: x.instrument_name, type });
  }
  return out.slice(0, 8);
}
function initSearch() {
  const inp = $('#add-sym'), box = $('#add-list'), err = $('#add-err');
  const remote = new Map(); // query -> items
  let items = [], active = -1, timer = 0, q = '';
  const close = () => { box.hidden = true; inp.setAttribute('aria-expanded', 'false'); inp.removeAttribute('aria-activedescendant'); active = -1; };
  const setActive = i => {
    active = i;
    $$('[role=option]', box).forEach((li, k) => li.setAttribute('aria-selected', k === i));
    const li = box.querySelector(`#opt-${i}`);
    if (li) { inp.setAttribute('aria-activedescendant', li.id); li.scrollIntoView({ block: 'nearest' }); } else inp.removeAttribute('aria-activedescendant');
  };
  const draw = loading => {
    const typed = q.trim().toUpperCase().replace(/\s+/g, '');
    const seen = new Set();
    items = localMatches(q).concat(remote.get(norm(q)) || []).filter(x => !seen.has(x.tv) && seen.add(x.tv)).slice(0, 12);
    if (/^[A-Z0-9_]+:[A-Z0-9_.!\-/]+$/.test(typed) && !seen.has(typed)) items.push({ tv: typed, name: '', type: 'As typed' });
    if (!q.trim()) { close(); return; }
    box.innerHTML = items.map((x, i) => {
      const have = wl.some(w => w.tv === x.tv);
      return `<li role="option" id="opt-${i}" data-k="${i}" aria-selected="false"${have ? ' aria-disabled="true"' : ''}>
        <span class="o-main"><b>${esc(x.name || x.tv)}</b><span>${esc(x.tv)}${have ? ' · already added' : ''}</span></span><span class="kind">${esc(x.type)}</span></li>`;
    }).join('') + (loading ? '<li class="o-note" role="presentation">Searching more US stocks and ETFs…</li>' : '') +
      (!items.length && !loading ? '<li class="o-note" role="presentation">No matches. Try a ticker, or type a TradingView code like LSE:SHEL.</li>' : '');
    box.hidden = false; inp.setAttribute('aria-expanded', 'true');
    setActive(-1);
    $('#add-live').textContent = loading ? '' : `${items.length} suggestion${items.length === 1 ? '' : 's'}`;
  };
  const pick = i => {
    const x = items[i]; if (!x) return;
    if (wl.some(w => w.tv === x.tv)) { err.textContent = `${x.tv} is already on your watchlist.`; return; }
    const msg = addSymbol(x.tv, x.name);
    err.textContent = msg;
    if (!msg) { inp.value = ''; q = ''; close(); $('#add-live').textContent = `Added ${x.name || x.tv}${tab ? ` to ${tab}` : ''}.`; }
  };
  inp.addEventListener('input', () => {
    q = inp.value; err.textContent = '';
    clearTimeout(timer);
    const key = norm(q);
    const want = key.length >= 2 && !q.includes(':') && !remote.has(key);
    draw(want);
    if (want) timer = setTimeout(() => {
      Data.search(q.trim()).then(d => remote.set(key, remoteToItems(d))).catch(() => remote.set(key, []))
        .finally(() => { if (norm(inp.value) === key && document.activeElement === inp) draw(false); });
    }, 300);
  });
  inp.addEventListener('keydown', e => {
    const n = items.length;
    if (e.key === 'ArrowDown') { e.preventDefault(); if (box.hidden && q.trim()) draw(false); setActive(n ? (active + 1) % n : -1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(n ? (active <= 0 ? n - 1 : active - 1) : -1); }
    else if (e.key === 'Enter' && !box.hidden && active >= 0) { e.preventDefault(); pick(active); }
    else if (e.key === 'Escape' && !box.hidden) { e.preventDefault(); close(); }
  });
  inp.addEventListener('blur', () => setTimeout(close, 120));
  inp.addEventListener('focus', () => { if (inp.value.trim()) { q = inp.value; draw(false); } });
  box.addEventListener('pointerdown', e => e.preventDefault()); // keep focus in the input
  box.addEventListener('click', e => { const li = e.target.closest('[role=option]'); if (li) pick(+li.dataset.k); });
  $('#add-form').addEventListener('submit', e => {
    e.preventDefault();
    // Enter with no highlighted suggestion: take the single obvious match, else the text as a TradingView code
    const exact = items.find(x => norm(x.tv.split(':')[1]) === norm(inp.value) || x.tv === inp.value.trim().toUpperCase());
    const msg = exact ? addSymbol(exact.tv, exact.name) : addSymbol(inp.value);
    err.textContent = msg;
    if (!msg) { inp.value = ''; q = ''; close(); }
  });
}

// ---- lists (tabs) and columns
function initLists() {
  const form = $('#list-form'), name = $('#list-name'), msg = t => { $('#list-msg').textContent = t; setTimeout(() => { $('#list-msg').textContent = ''; }, 3500); };
  let mode = 'new';
  const open = (m) => {
    mode = m; form.hidden = false;
    $('#list-label').textContent = m === 'new' ? 'New list name' : `Rename “${tab}” to`;
    name.value = m === 'new' ? '' : tab; name.focus(); name.select();
  };
  const select = n => { tab = n; store.set('mp-wl-tab', tab); renderWl(); drawQuotes(); };
  $('#wl-tabs').addEventListener('click', e => { const b = e.target.closest('[data-list]'); if (b) select(b.dataset.list); });
  $('#list-new').addEventListener('click', () => open('new'));
  $('#list-rename').addEventListener('click', () => open('rename'));
  $('#list-cancel').addEventListener('click', () => { form.hidden = true; });
  form.addEventListener('submit', e => {
    e.preventDefault();
    const n = name.value.trim().replace(/\s+/g, ' ').slice(0, 30);
    const clash = allLists().find(x => x.toLowerCase() === n.toLowerCase() && x !== (mode === 'rename' ? tab : null));
    if (!n || /^all$/i.test(n) || clash) { msg(!n ? 'Give the list a name.' : `There is already a list called “${clash || n}”.`); name.focus(); return; }
    if (mode === 'new') { lists = allLists().concat(n); saveLists(); form.hidden = true; select(n); msg(`Created “${n}”. Assets you add now go into it.`); return; }
    const old = tab;
    lists = allLists().map(x => x === old ? n : x); saveLists();
    wl.forEach(w => { if (w.g === old) w.g = n; }); saveWl();
    form.hidden = true; select(n); msg(`Renamed to “${n}”.`);
  });
  $('#list-del').addEventListener('click', () => {
    const old = tab, n = wl.filter(w => w.g === old).length;
    if (!confirm(`Delete the list “${old}”?${n ? ` Its ${n} asset${n === 1 ? '' : 's'} stay on your watchlist under All.` : ''}`)) return;
    lists = allLists().filter(x => x !== old); saveLists();
    wl.forEach(w => { if (w.g === old) w.g = ''; }); saveWl();
    select(''); msg(`Deleted “${old}”.`);
  });
  $('#list-auto').addEventListener('click', () => {
    const kind = w => { const m = mapSymbol(w.tv); return m.metal || /^(OANDA|TVC|FX_IDC):X(PT|PD|CU)/.test(w.tv) ? 'Metals' : m.src === 'binance' ? 'Crypto' : /^(FX|OANDA|FX_IDC|FOREXCOM|FXCM|PEPPERSTONE|SAXO):[A-Z]{6}$/.test(w.tv) ? 'Forex' : DT.isUS(w.tv) ? 'Stocks' : 'Other'; };
    const loose = wl.filter(w => !w.g);
    if (!loose.length) { msg('Every asset is already in a list.'); return; }
    loose.forEach(w => { w.g = kind(w); });
    saveWl();
    lists = allLists(); saveLists();
    renderWl(); drawQuotes();
    msg(`Sorted ${loose.length} asset${loose.length === 1 ? '' : 's'} into ${new Set(loose.map(w => w.g)).size} list${new Set(loose.map(w => w.g)).size === 1 ? '' : 's'}.`);
  });
}
function initColumns() {
  const pop = $('#col-pop'), menu = $('#col-menu');
  const box = (k, n) => `<label class="check"><input type="checkbox" value="${k}"${on(k) ? ' checked' : ''}>${n}</label>`;
  const draw = () => {
    pop.innerHTML = `<fieldset><legend>Columns</legend>${COLS.map(([k, n]) => box(k, n)).join('')}</fieldset>
      <fieldset${on('sigs') ? '' : ' disabled'}><legend>Playbook signals shown</legend>${SIG_ALL.map(([k, n]) => box(k, n)).join('')}</fieldset>
      <button type="button" class="btn ghost sm" id="col-reset">Reset to default</button>`;
  };
  draw();
  pop.addEventListener('change', e => {
    const k = e.target.value;
    cols = e.target.checked ? cols.concat(k) : cols.filter(x => x !== k);
    store.set('mp-wl-cols', cols);
    if (k === 'sigs') { draw(); pop.querySelector(`input[value=sigs]`).focus(); }
    renderWl();
  });
  pop.addEventListener('click', e => { if (e.target.id === 'col-reset') { cols = COL_DEFAULT.slice(); store.set('mp-wl-cols', cols); draw(); renderWl(); } });
  document.addEventListener('click', e => { if (menu.open && !menu.contains(e.target)) menu.open = false; });
  menu.addEventListener('keydown', e => { if (e.key === 'Escape' && menu.open) { menu.open = false; $('summary', menu).focus(); } });
}

INIT.watchlist = () => {
  initSearch(); initLists(); initColumns();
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
  $('#detail').addEventListener('change', e => {
    if (e.target.id !== 'd-list') return;
    const w = wl[+e.target.dataset.i]; if (!w) return;
    w.g = e.target.value; saveWl(); renderWl(); drawQuotes();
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
  $('.jump').addEventListener('click', e => {
    const b = e.target.closest('[data-jump]'); if (!b) return;
    document.getElementById(b.dataset.jump).scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  });
  // Dow Jones
  tv('tv-dow-chart', 'symbol-overview', () => ({
    symbols: [['Dow 30', 'FOREXCOM:DJI|12M']], chartOnly: false, autosize: true, chartType: 'area', lineWidth: 2, showVolume: false, hideDateRanges: false,
    scalePosition: 'right', changeMode: 'price-and-percent', lineColor: cssVar('--accent'),
    topColor: hexA(cssVar('--accent'), 0.28), bottomColor: hexA(cssVar('--accent'), 0),
    dateRanges: ['1d|1', '1m|30', '3m|60', '12m|1D', '60m|1W', 'all|1M'],
  }));
  tv('tv-dow-ta', 'technical-analysis', { interval: '1D', symbol: 'AMEX:DIA', showIntervalTabs: true, displayMode: 'single' });
  tv('tv-dow-heat', 'stock-heatmap', { dataSource: 'DJDJI', blockSize: 'market_cap_basic', blockColor: 'change', grouping: 'sector', hasTopBar: false, isDataSetEnabled: false, isZoomEnabled: true, hasSymbolTooltip: true, isMonoSize: false });
  $('#dow-why').innerHTML = why('Reading the Dow', 'The Dow Jones Industrial Average tracks 30 large US companies and is price-weighted: a $500 share moves it far more than a $50 one, whatever the company\'s size. It is narrower than the S&P 500, so compare the two: when one rises while the other lags, leadership is narrow. Dow Theory adds a check: a new high in the Dow Industrials means more when the Dow Transports make one too.');
  initDayTrade();
  initScenario();
};

// ---------------------------------------------------------------- day trading (opening-range scanner + Time Machine)
// Dow members after the June 29, 2026 change (Alphabet replaced Verizon); the heatmap above always shows the current list.
const DOW30 = ['AAPL', 'AMGN', 'AMZN', 'AXP', 'BA', 'CAT', 'CRM', 'CSCO', 'CVX', 'DIS', 'GS', 'HD', 'HON', 'IBM', 'JNJ', 'JPM', 'KO', 'MCD', 'MMM', 'MRK', 'MSFT', 'NKE', 'NVDA', 'PG', 'SHW', 'TRV', 'UNH', 'V', 'WMT', 'GOOGL'];
const money2 = x => x.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
function initDayTrade() {
  const form = $('#scan-form'), go = $('#scan-go'), wrap = $('#scan-wrap');
  let run = 0, rows = [];
  const tickers = () => wl.filter(w => DT.isUS(w.tv)).map(w => ({ t: w.tv.split(':')[1], name: label(w) }));
  $('#tm-syms').innerHTML = [...new Set(tickers().map(x => x.t).concat(DOW30))].map(t => `<option value="${t}">`).join('');
  const cell = r => {
    const x = r.res;
    if (!x) return ['<span class="skel" style="width:6em"></span><span class="sr">Checking…</span>', '', '', ''];
    const range = x.oh != null ? `${money2(x.ol)} – ${money2(x.oh)}` : '–';
    switch (x.state) {
      case 'triggered': return [`<span class="pill up">Triggered ${DT.clock(x.at)}</span>`, range,
        `<b>${money2(x.price)}</b> <span class="plabel">+${x.pct.toFixed(2)}% over the high</span>`,
        x.plan ? `Stop ${money2(x.plan.stop)} · target ${money2(x.plan.target)} <span class="plabel">(${x.plan.rTarget}R, risk ${money2(x.plan.risk)}/share)</span>` : '–'];
      case 'waiting': return ['<span class="pill flat">Waiting</span>', range, `${money2(x.price)} <span class="plabel">${x.gap.toFixed(2)}% under the high</span>`, '<span class="plabel">No close above the range yet</span>'];
      case 'below': return ['<span class="pill down">Below range</span>', range, `${money2(x.price)} <span class="plabel">under the range low</span>`, '<span class="plabel">Long-only rule: no entry</span>'];
      case 'range': return ['<span class="pill flat">Range just set</span>', range, money2(x.price), '<span class="plabel">Waiting for the first bar after the range</span>'];
      case 'forming': return ['<span class="pill flat">Range forming</span>', '–', '–', `<span class="plabel">${x.bars} of ${+$('#scan-or').value} opening bars in</span>`];
      case 'gaps': return ['<span class="pill flat">Skipped</span>', '–', '–', '<span class="plabel">Missing 5-minute bars (a halt or thin trading)</span>'];
      default: return ['<span class="pill flat">No data</span>', '–', '–', `<span class="plabel">${errText(x.err)}</span>`];
    }
  };
  const draw = () => {
    if (!rows.length) { wrap.innerHTML = ''; return; }
    const order = { triggered: 0, waiting: 1, range: 2, forming: 3, below: 4 };
    const sorted = rows.map((r, i) => [r, i]).sort((a, b) => (a[0].res ? order[a[0].res.state] ?? 5 : 6) - (b[0].res ? order[b[0].res.state] ?? 5 : 6));
    wrap.innerHTML = `<table class="scan"><thead><tr><th scope="col">Stock</th><th scope="col">Status</th><th scope="col">Opening range</th><th scope="col">Price</th><th scope="col">Plan</th><th scope="col"><span class="sr">Actions</span></th></tr></thead><tbody>${sorted.map(([r, i]) => {
      const [st, range, price, plan] = cell(r);
      const tm = r.res && r.res.plan ? `<button class="btn sm" type="button" data-tm="${i}"><svg class="ico"><use href="#i-play"/></svg>Time Machine</button>` : '';
      return `<tr><th scope="row" class="sym"><b>${esc(r.t)}</b>${r.name !== r.t ? `<span>${esc(r.name)}</span>` : ''}</th><td class="c-st">${st}</td><td class="num" data-label="Opening range">${range}</td><td class="num" data-label="Price">${price}</td><td data-label="Plan">${plan}</td><td class="c-act">${tm}</td></tr>`;
    }).join('')}</tbody></table>`;
  };
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const me = ++run, n = +$('#scan-or').value, R = +$('#scan-r').value, scope = $('#scan-scope').value;
    const status = $('#scan-status'), skip = $('#scan-skip');
    skip.textContent = '';
    let list = scope === 'dow' ? DOW30.map(t => ({ t, name: t })) : tickers();
    list = list.filter((x, i) => list.findIndex(y => y.t === x.t) === i);
    if (scope === 'wl') {
      const other = wl.filter(w => !DT.isUS(w.tv)).map(label);
      if (other.length) skip.textContent = `Not scanned: ${other.join(', ')}. The rule needs the 9:30 AM to 4:00 PM New York stock session.`;
    } else skip.textContent = 'Dow members as of the June 29, 2026 change (Alphabet replaced Verizon). The heatmap below always shows the current 30.';
    if (!list.length) { rows = []; draw(); status.textContent = 'No US stocks or ETFs on your watchlist yet. Add some, or scan the Dow 30.'; return; }
    rows = list.map(x => Object.assign({ res: null }, x));
    draw();
    go.disabled = true;
    const now = DT.nyNow();
    let done = 0;
    const dates = {};
    const srcs = new Set();
    status.textContent = `Checking ${list.length} stock${list.length === 1 ? '' : 's'}…${settings().tdKey ? ` Twelve Data's free plan allows 8 requests a minute, so this takes about ${Math.max(1, Math.round(list.length * 7.6 / 60))} min.` : ''}`;
    for (const r of rows) {
      try {
        const bars = await Data.bars5(r.t, 100);
        srcs.add(bars.src);
        const days = DT.sessions(bars, now);
        const d = Object.keys(days).sort().pop();
        if (!d) throw new Error('no regular-session bars');
        r.res = Object.assign(DT.orb(days[d], n), { date: d });
        if (r.res.state === 'triggered') r.res.plan = DT.plan(r.res, R);
        dates[d] = (dates[d] || 0) + 1;
      } catch (err) { r.res = { state: 'error', err: err.code === 'nokey' ? 'no free 5-minute data for this stock (a Twelve Data key adds it)' : err.message }; }
      if (me !== run) return;
      done++;
      draw();
      if (done < rows.length) status.textContent = `Checked ${done} of ${rows.length}…`;
    }
    go.disabled = false;
    const d = Object.keys(dates).sort((a, b) => dates[b] - dates[a])[0];
    const live = d === now.d && now.m < 16 * 60;
    const hits = rows.filter(r => r.res.state === 'triggered').length;
    status.textContent = !d ? 'No session data came back. Try again in a minute.'
      : `${hits} of ${rows.length} triggered. Session: ${DT.dayLabel(d)}${live ? `, today (bars up to ${DT.clock(Math.floor((now.m) / 5) * 5)} New York time)` : ' (latest full session; the market is closed now)'}. Checked at ${hhmm(Date.now())}. ` +
        (srcs.has('hl') ? `Data: ${srcs.has('td') ? 'Twelve Data and ' : ''}Hyperliquid's markets that track these stocks (free, no key; prices follow the real stocks, volume is traded on Hyperliquid).` : 'Data: Twelve Data.');
  });
  wrap.addEventListener('click', e => {
    const b = e.target.closest('[data-tm]'); if (!b) return;
    const r = rows[+b.dataset.tm], x = r.res;
    $('#tm-sym').value = r.t; $('#tm-entry').value = x.plan.entry; $('#tm-stop').value = x.plan.stop; $('#tm-target').value = x.plan.target;
    $('#tm-time').value = `${String(Math.floor(x.at / 60)).padStart(2, '0')}:${String(x.at % 60).padStart(2, '0')}`;
    const f = $('#tm-form');
    f.dataset.date = x.date; f.dataset.r = x.plan.rTarget; f.dataset.or = x.n;
    $('#tm-card').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
    f.requestSubmit();
  });
  // Time Machine
  const tmf = $('#tm-form'), out = $('#tm-out'), tmErr = $('#tm-err');
  ['tm-sym'].forEach(id => $('#' + id).addEventListener('input', () => { delete tmf.dataset.date; delete tmf.dataset.r; delete tmf.dataset.or; }));
  tmf.addEventListener('submit', async e => {
    e.preventDefault();
    const sym = $('#tm-sym').value.trim().toUpperCase().replace(/^[A-Z]+:/, '');
    const entry = +$('#tm-entry').value, stop = +$('#tm-stop').value, target = +$('#tm-target').value;
    const [hh, mm] = ($('#tm-time').value || '').split(':').map(Number), at = hh * 60 + mm;
    const bad = !/^[A-Z][A-Z0-9.]{0,9}$/.test(sym) ? 'Enter a US stock ticker, like TSLA.'
      : !(entry > 0 && stop > 0 && target > 0) ? 'Fill in the entry, stop and target prices.'
      : !(stop < entry) ? 'The stop must be below the entry (this rule is long only).'
      : !(target > entry) ? 'The target must be above the entry.'
      : !(at >= DT.OPEN + 5 && at <= 15 * 60 + 55 && at % 5 === 0) ? 'Pick an entry time between 9:35 AM and 3:55 PM, on a 5-minute mark.' : '';
    tmErr.textContent = bad;
    if (bad) return;
    $('#tm-go').disabled = true;
    out.innerHTML = `<p class="fine"><span class="skel" style="width:1em"></span> Fetching recent 5-minute bars for ${esc(sym)} and replaying the session 10,000 times…</p>`;
    try {
      const bars = await Data.bars5(sym, 5000);
      const days = DT.sessions(bars);
      const date = tmf.dataset.date || Object.keys(days).sort().pop();
      if (!date) throw new Error('No regular-session bars came back for ' + sym + '.');
      await new Promise(r => setTimeout(r, 30)); // let the loading line paint
      const p = { date, k: (at - DT.OPEN) / 5 - 1, entry, stop, target, orBars: +(tmf.dataset.or || $('#scan-or').value), rTarget: tmf.dataset.r ? +tmf.dataset.r : null };
      // the free source keeps ~17 days of 5-minute bars, so it runs on fewer sessions and says so
      out.innerHTML = renderTM(sym, p, at, DT.timeMachine(bars, p, { minSessions: bars.src === 'hl' ? 8 : DT.MIN_SESSIONS }), bars.src);
    } catch (err) {
      out.innerHTML = `<p class="err">${err.code === 'nokey' ? 'There is no free 5-minute data for this stock. A free Twelve Data key in <a href="#setup">Settings</a> adds it.' : esc(/credit|limit|too many/i.test(err.message) ? 'Twelve Data rate limit reached. Wait a minute and run it again.' : err.message)}</p>`;
    }
    $('#tm-go').disabled = false;
  });
}
function renderTM(sym, p, at, mc, src) {
  const pc = x => (100 * x).toFixed(1) + '%';
  const R = x => (x > 0 ? '+' : '') + x.toFixed(2) + 'R';
  const h = mc.history;
  const range = d => new Date(d + 'T12:00:00Z').toLocaleDateString(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC' });
  return `<div class="tm-res">
    <p class="tm-plan"><b>${esc(sym)}</b> · ${DT.dayLabel(p.date)} · entry ${money2(p.entry)} at ${DT.clock(at)} · stop ${money2(p.stop)} · target ${money2(p.target)} (${+mc.r_at_target.toFixed(2)}R) · until ${mc.until}</p>
    <div class="tm-bar" role="img" aria-label="Target first ${pc(mc.p_target)}, stop first ${pc(mc.p_stop)}, still open ${pc(mc.p_neither)}">
      <i class="t" style="width:${100 * mc.p_target}%"></i><i class="s" style="width:${100 * mc.p_stop}%"></i><i class="n" style="width:${100 * mc.p_neither}%"></i></div>
    <div class="tm-stats">
      <div><small>Hit the target first</small><b class="up">▲ ${pc(mc.p_target)}</b></div>
      <div><small>Hit the stop first</small><b class="down">▼ ${pc(mc.p_stop)}</b></div>
      <div><small>Still open at ${mc.until}</small><b class="flat">● ${pc(mc.p_neither)}</b></div>
    </div>
    <div class="tm-verdict ${mc.verdict.state}"><b>${esc(mc.verdict.head)}</b><p>${esc(mc.verdict.text)}</p>${mc.notes.map(n => `<p>${esc(n)}</p>`).join('')}</div>
    <dl class="facts">
      <dt>Price at ${mc.until}</dt><dd>median ${money2(mc.close_med)} · 90% of replays between ${money2(mc.close_p5)} and ${money2(mc.close_p95)}</dd>
      <dt>Average result</dt><dd>${R(mc.avg_R)} per trade · ${pc(mc.p_green)} finished green</dd>
      <dt>Same rule, real days</dt><dd>${h.triggered ? `Fired on ${h.triggered} of ${h.sessions} sessions: target first ${h.target}, stop first ${h.stop}, open at the close ${h.close} · average ${R(h.avg_R)}` : `Did not fire on any of the ${h.sessions} past sessions`}</dd>
      <dt>Built from</dt><dd>${mc.sessions} full sessions (${range(mc.from)} – ${range(mc.to)}) · ${mc.replays.toLocaleString()} replays · seed ${mc.seed}</dd>
      <dt>Data</dt><dd>${src === 'hl' ? 'Hyperliquid\'s market that tracks this stock (free, no key). It keeps about 17 days of 5-minute bars' : 'Twelve Data 5-minute bars'}</dd>
    </dl>
    ${mc.sessions < DT.MIN_SESSIONS ? `<p class="tm-warn"><svg class="ico"><use href="#i-alert"/></svg><span>Only ${mc.sessions} past sessions: the skill wants at least ${DT.MIN_SESSIONS} and normally uses about 60, so treat these odds as rough. A free Twelve Data key in <a href="#setup">Settings</a> gives about 60 sessions.</span></p>` : ''}
    <p class="fine">A simulation built from the stock's own recent bars, not a prediction: earnings, news and halts can do what those days never did, and a stop can fill worse than its price in a fast market or a gap. A coin flip is not a reason to take or skip a trade; it is a reason to know what you are buying.</p>
  </div>`;
}

// ---------------------------------------------------------------- scenario simulator
const SCN_SUGGEST = [['NASDAQ:NVDA', 'Nvidia'], ['OANDA:XAUUSD', 'Gold'], ['BINANCE:BTCUSDT', 'Bitcoin']];
const SRC_NAME = { binance: 'Binance', td: 'Twelve Data', hl: 'Hyperliquid' };
const sgn = x => (x >= 0 ? '+' : '') + x.toFixed(1) + '%';
const shortDay = d => new Date(d + 'T12:00:00Z').toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' });
function scnCard(w, i, r) {
  const head = `<header class="scn-head"><div><h3>${esc(label(w))}</h3><span class="meta">${esc(w.tv)}${r && r.s ? ` · last ${fmt(r.s.price)} · ${SRC_NAME[r.s.src] || ''}` : ''}</span></div>
    <button class="icon-btn" type="button" data-scn-rm="${i}" aria-label="Remove ${esc(label(w))} from the simulator" title="Remove"><svg class="ico"><use href="#i-x"/></svg></button></header>`;
  if (!r) return `<article class="card scn" aria-busy="true">${head}<p class="fine"><span class="skel" style="width:12em"></span><span class="sr">Calculating…</span></p></article>`;
  if (r.err) return `<article class="card scn is-na">${head}<p class="plabel">${r.err === 'nokey' ? 'No free data source for this asset. A free Twelve Data key in <a href="#setup">Settings</a> adds it.' : esc(/credit|limit|too many/i.test(r.err) ? 'Twelve Data rate limit reached. Recalculate in a minute.' : r.err)}</p></article>`;
  const s = r.s;
  const tf = `Next ${s.weeks === 1 ? 'week' : s.weeks + ' weeks'} (to ${shortDay(s.to)})`;
  const lvl = x => x ? `${fmt(x[0])} <span class="plabel">${x[1]}</span>` : '<span class="plabel">none nearby</span>';
  const tiltTxt = s.tilt ? `${Math.abs(s.tilt)} pts toward ${s.tilt > 0 ? 'Bull' : 'Bear'}` : 'none';
  const cards = s.scenarios.map(c => `<section class="scn-card ${c.key}" aria-label="${c.name} scenario, ${c.p}% probability">
      <div class="scn-top"><h4><span aria-hidden="true">${c.arrow}</span>${c.name}</h4><b class="scn-p">${c.p}%</b></div>
      <p class="scn-target">${fmt(c.mid)} <span class="chg ${c.pct(c.mid) > 0 ? 'up' : c.pct(c.mid) < 0 ? 'down' : 'flat'}">${sgn(c.pct(c.mid))}</span></p>
      <p class="scn-range">Range ${fmt(c.lo)} – ${fmt(c.hi)} <span>(${sgn(c.pct(c.lo))} to ${sgn(c.pct(c.hi))})</span></p>
      <dl class="scn-dl">
        <dt>Trigger (any of)</dt><dd><ul class="scn-trig">${c.trigger.map(t => `<li${t.title ? ` title="${esc(t.title)}"` : ''}><span class="when">${t.when ? esc(t.when) + ' · ' : ''}${esc(t.tag)}</span>${esc(t.text)}</li>`).join('')}</ul></dd>
        <dt>Key levels</dt><dd>Support ${lvl(c.levels.support)}<br>Resistance ${lvl(c.levels.resistance)}<br>Stop ${fmt(c.levels.stop)} <span class="plabel">${esc(c.levels.stopWhy)}</span></dd>
        <dt>Invalidated by</dt><dd>${esc(c.invalid)}</dd>
        <dt>Timeframe</dt><dd>${tf}</dd>
      </dl></section>`).join('');
  const evs = s.events.length ? s.events.map(e => `${shortDay(e.d)}: ${esc(e.label)}${e.approx ? ' (approximate)' : ''}`).join(' · ') : 'none in this window';
  const earn = s.kind === 'stock' ? (r.earn ? ` Earnings: next ${r.earn.estimated ? 'estimated around' : 'on'} ${shortDay(r.earn.next)} (${esc(r.earn.src)}${r.earn.last ? `, last ${shortDay(r.earn.last)}` : ''}).` : ' Earnings date: not found.') : '';
  return `<article class="card scn">${head}
    <div class="tm-bar" role="img" aria-label="Bull ${s.scenarios[0].p}%, Base ${s.scenarios[1].p}%, Bear ${s.scenarios[2].p}%"><i class="t" style="width:${s.scenarios[0].p}%"></i><i class="n" style="width:${s.scenarios[1].p}%"></i><i class="s" style="width:${s.scenarios[2].p}%"></i></div>
    <p class="scn-ctx">${tf} · daily volatility ${s.volPct.toFixed(1)}% · ATR ${fmt(s.atr)}${s.volRatio ? ` · volume ${s.volRatio.toFixed(1)}× its 50-day average` : ''}${s.setups.length ? ` · setups: ${s.setups.map(x => x[1]).join(', ')}` : ''} · signals tilt: ${tiltTxt}</p>
    <div class="scn-cards">${cards}</div>
    <details class="why"><summary><svg class="ico"><use href="#i-chevron"/></svg>How this was worked out</summary>
      <p>Base range = price ± half a typical ${s.days}-day move (daily close-to-close volatility of the last 60 days × √${s.days}); ATR sets the stops. Counted in ${s.kind === 'crypto' ? 'days' : 'trading days'}. Odds from 10,000 replays of the next ${s.days} days drawn from the last ${s.rets} daily moves (seed 19): Bull ${s.raw[0]}%, Base ${s.raw[1]}%, Bear ${s.raw[2]}%. Signals tilt (at most 10 points): ${tiltTxt}, from the playbooks' trend bias (${s.bias >= 0 ? '+' : ''}${s.bias.toFixed(2)}) and 20-day buy pressure (${s.s20 != null ? Math.round(s.s20 * 100) + '%' : 'n/a'}). Targets are the median replay in each zone; ranges its middle half.</p>
      <p>Events in the window: ${evs}. US CPI and jobs dates are BLS's official schedule up to ${shortDay(Scn.US_DATA_UNTIL)}; China dates follow the usual timing until its 2027 calendar is out.${earn}</p>
    </details></article>`;
}
function initScenario() {
  let list = store.get('mp-scenarios', []);
  if (!Array.isArray(list)) list = [];
  const save = () => store.set('mp-scenarios', list);
  const out = $('#scn-out'), status = $('#scn-status'), err = $('#scn-err'), weeks = $('#scn-weeks');
  weeks.value = String([1, 2, 4].includes(store.get('mp-scn-weeks', 2)) ? store.get('mp-scn-weeks', 2) : 2);
  $('#scn-list').innerHTML = CATALOG.map(p => `<option value="${esc(p[0])}">${esc(p[1])}</option>`).join('');
  const res = new Map();
  let run = 0, updated = 0;
  const draw = () => {
    out.innerHTML = list.length ? list.map((w, i) => scnCard(w, i, res.get(w.tv))).join('')
      : `<div class="card empty scn-empty"><b>No assets yet</b>Add any symbol above, or start with: ${SCN_SUGGEST.map(([tv, n]) => `<button class="btn sm" type="button" data-scn-add="${tv}">${n}</button>`).join(' ')}</div>`;
  };
  const one = async (w, wk) => {
    try {
      const { bars, map } = await Data.daily(w.tv);
      const a = analyse(bars, settings());
      const kind = Scn.kindOf(w.tv, map.src);
      const earn = kind === 'stock' && DT.isUS(w.tv) ? await Data.earnings(w.tv.split(':').pop()).catch(() => null) : null;
      const s = Scn.build({ tv: w.tv, bars, src: map.src, a, weeks: wk, fomc: FOMC.map(f => [f[0], f[1]]), earn });
      s.src = map.src;
      return { s, earn };
    } catch (e) { return { err: e.code || e.message }; }
  };
  const calc = async (only) => {
    const me = only ? run : ++run, wk = +weeks.value; // a single added asset never cancels a full run
    const todo = only ? list.filter(w => w.tv === only) : list;
    todo.forEach(w => res.delete(w.tv));
    draw();
    if (!list.length) { status.textContent = ''; return; }
    status.textContent = `Calculating ${todo.length} asset${todo.length === 1 ? '' : 's'}…`;
    await Promise.all(todo.map(async w => {
      const r = await one(w, wk);
      if (me !== run && !only) return;
      res.set(w.tv, r); draw();
    }));
    if (me !== run && !only) return;
    updated = Date.now();
    status.textContent = `Last updated ${hhmm(updated)} · ${list.length} asset${list.length === 1 ? '' : 's'} · timeframe ${weeks.selectedOptions[0].textContent.toLowerCase()}.`;
  };
  const add = (raw, name) => {
    let v = raw.trim().toUpperCase().replace(/\s+/g, '');
    if (!/^[A-Z0-9_]+:[A-Z0-9_.!\-/]+$/.test(v)) { err.textContent = 'Use a TradingView symbol with its exchange, like NASDAQ:NVDA, OANDA:XAUUSD or BINANCE:BTCUSDT.'; return; }
    if (list.some(w => w.tv === v)) { err.textContent = `${v} is already in the simulator.`; return; }
    err.textContent = '';
    const known = CATALOG.find(p => p[0] === v) || wl.find(w => w.tv === v);
    list.push({ tv: v, name: name || (known ? (known[1] || known.name || '') : '') });
    save(); $('#scn-sym').value = '';
    calc(v);
  };
  $('#scn-form').addEventListener('submit', e => { e.preventDefault(); add($('#scn-sym').value); });
  out.addEventListener('click', e => {
    const rm = e.target.closest('[data-scn-rm]');
    if (rm) { const w = list[+rm.dataset.scnRm]; list.splice(+rm.dataset.scnRm, 1); save(); res.delete(w.tv); draw(); if (!list.length) status.textContent = ''; return; }
    const ad = e.target.closest('[data-scn-add]');
    if (ad) add(ad.dataset.scnAdd, ad.textContent);
  });
  $('#scn-recalc').addEventListener('click', () => calc());
  weeks.addEventListener('change', () => { store.set('mp-scn-weeks', +weeks.value); calc(); });
  calc();
}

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
    ['Stock heatmap', ['stock-heatmap', { dataSource: 'SPX500', blockSize: 'market_cap_basic', blockColor: 'change', grouping: 'sector', hasTopBar: true, isDataSetEnabled: true, isZoomEnabled: true, hasSymbolTooltip: true, isMonoSize: false }]],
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
    if (!a) return `<tr>${nm}<td colspan="${MATRIX_COLS.length + 1}" class="plabel">${!r ? 'Loading…' : r.err === 'nokey' ? 'No free source: needs a Twelve Data key (<a href="#setup">Settings</a>)' : 'No data'}</td></tr>`;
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

// ---------------------------------------------------------------- Lebanon
// Fuel prices and the USD/LBP rate come from data/lebanon.json, written hourly by a GitHub Action
// (scripts/update-lebanon.mjs). Gold and silver use the live prices the rest of the site uses.
const OZ = 31.1035;
const KARATS = [[18, 0.750], [21, 0.875], [24, 0.999]];
const JEWEL_DEF = { making: 8, markup: 5, buyback: 4 };
const jewelSet = () => Object.assign({}, JEWEL_DEF, store.get('mp-jewel', {}));
// What you pay at the jeweller = gold value x (1 + markup) + making charge; what they pay you = gold value x (1 - buyback).
function jewelPrice(spotOz, purity, s = jewelSet()) {
  const raw = spotOz / OZ * purity;
  const sell = raw * (1 + s.markup / 100) + s.making;
  const buy = raw * (1 - s.buyback / 100);
  return { raw, sell, buy, spread: sell - buy, spreadPct: (sell - buy) / sell * 100 };
}
const DATA_RAW = 'https://raw.githubusercontent.com/mustafafakhoury-lang/markets-dashboard/main/data/';
const lb = { data: null, rents: null, gold: null, silver: null, at: 0, map: null, layer: null };
const usd2 = x => '$' + x.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const lbpFmt = x => Math.round(x).toLocaleString('en-US') + ' LBP';
const lbRate = () => lb.data && lb.data.rate ? lb.data.rate.usd_lbp : null;
const both = x => `<b>${usd2(x)}</b><span>${lbRate() ? lbpFmt(x * lbRate()) : 'LBP: rate unavailable'}</span>`;
const longDay = d => new Date(d + (d.length === 10 ? 'T12:00:00Z' : '')).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric', timeZone: d.length === 10 ? 'UTC' : undefined });
const when = t => `${new Date(t).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}, ${hhmm(t)}`;
// The committed file on GitHub is fresher than the copy Pages last built; fall back to the local copy.
async function lbJson(name) {
  for (const u of [`${DATA_RAW}${name}?t=${Math.floor(Date.now() / 3e5)}`, `data/${name}`]) {
    try { const r = await fetch(u, { cache: 'no-store' }); if (r.ok) return await r.json(); } catch { /* try the next one */ }
  }
  return null;
}

function lbRateBanner() {
  const r = lb.data && lb.data.rate;
  $('#lb-rate').innerHTML = r
    ? `<span class="tile-ico"><svg class="ico"><use href="#i-globe"/></svg></span><div><small>USD/LBP rate used on this page</small><b>1 USD = ${r.usd_lbp.toLocaleString('en-US')} LBP</b></div>
       <span class="meta">Source: <a href="${esc(r.url)}" target="_blank" rel="noopener">Rates By Exchange Rate API</a> · as of ${when(r.as_of)}</span>`
    : '<span class="tile-ico"><svg class="ico"><use href="#i-alert"/></svg></span><div><b>Exchange rate unavailable</b><small>Lira amounts are hidden until the rate loads.</small></div>';
}

async function lbMetals() {
  const box = $('#lb-metals');
  const get = async tv => { try { const { bars, map } = await Data.daily(tv); const b = bars[bars.length - 1], p = bars[bars.length - 2]; return { price: b.c, chg: p ? (b.c / p.c - 1) * 100 : null, src: map.src }; } catch (e) { return { err: e.code || e.message }; } };
  const [g, s] = await Promise.all([get('OANDA:XAUUSD'), get('OANDA:XAGUSD')]);
  lb.gold = g; lb.silver = s; lb.at = Date.now();
  const card = (name, m) => m.err ? `<article class="card lb-card is-na"><h3>${name}</h3><p class="plabel">No price available right now (${esc(m.err === 'nokey' ? 'no data source' : m.err)}).</p></article>`
    : `<article class="card lb-card"><header class="lb-card-head"><h3>${name}</h3><span class="chg ${m.chg > 0 ? 'up' : m.chg < 0 ? 'down' : 'flat'}">${m.chg == null ? '' : (m.chg > 0 ? '+' : '') + m.chg.toFixed(2) + '% today'}</span></header>
       <div class="lb-two"><div class="lb-val"><small>Per ounce</small>${both(m.price)}</div><div class="lb-val"><small>Per gram (pure)</small>${both(m.price / OZ)}</div></div>
       <p class="meta">International spot price via ${SRC_NAME[m.src] || m.src}</p></article>`;
  box.innerHTML = card('Gold', g) + card('Silver', s);
  $('#lb-metals-upd').textContent = `Updated ${hhmm(lb.at)}`;
  $('#lb-metals-note').innerHTML = 'Spot prices for pure metal, not a shop\'s price. Zoughaib &amp; Sons blocks automated access and Boghos lists its bars and coins without prices, so shop prices cannot be read here; add quotes you receive under <a href="#lebanon" data-jump-to="s-lb-jewel">My shop quotes</a>.';
  lbJewel();
}

function lbJewel() {
  const t = $('#lb-jewel'), s = jewelSet(), g = lb.gold;
  if (!g || g.err) { t.innerHTML = '<tbody><tr><td class="empty"><b>No gold price</b>The jeweller estimate needs the live gold price.</td></tr></tbody>'; $('#lb-calc-out').innerHTML = ''; lbQuotes(); return; }
  $('#lb-jewel-upd').textContent = `Gold ${usd2(g.price)}/oz · updated ${hhmm(lb.at)}`;
  $('#lb-jewel-formula').innerHTML = `<b>You pay</b> = gold value + ${s.markup}% jeweller markup + ${usd2(s.making)} making charge per gram. <b>You get back</b> (selling used gold) = gold value − ${s.buyback}% buyback discount. Gold value per gram = ounce price ÷ 31.1035 × purity.`;
  t.innerHTML = `<thead><tr><th scope="col">Karat</th><th scope="col" class="num">Gold value / g</th><th scope="col" class="num">You pay / g<small>jeweller sells</small></th><th scope="col" class="num">You get / g<small>jeweller buys</small></th><th scope="col" class="num">Jeweller's spread / g</th></tr></thead><tbody>` +
    KARATS.map(([k, pur]) => {
      const p = jewelPrice(g.price, pur, s);
      return `<tr${k === 18 ? ' class="lb-hl"' : ''}><th scope="row"><b>${k}K</b><span>${(pur * 1000).toFixed(0)} purity</span></th><td class="num lb-cell" data-label="Gold value / g">${both(p.raw)}</td><td class="num lb-cell" data-label="You pay / g">${both(p.sell)}</td><td class="num lb-cell" data-label="You get / g">${both(p.buy)}</td><td class="num lb-cell" data-label="Spread / g">${both(p.spread)}<span>${p.spreadPct.toFixed(1)}% of the price</span></td></tr>`;
    }).join('') + '</tbody>';
  lbCalc(); lbQuotes();
}

function lbCalc() {
  const out = $('#lb-calc-out'), g = lb.gold, grams = +$('#lb-g').value, k = +$('#lb-k').value;
  if (!g || g.err) { out.innerHTML = ''; return; }
  if (!(grams > 0 && grams <= 100000)) { out.innerHTML = '<p class="err">Enter a weight in grams, more than 0.</p>'; return; }
  const p = jewelPrice(g.price, KARATS.find(x => x[0] === k)[1]);
  const pay = p.sell * grams, get = p.buy * grams;
  out.innerHTML = `<div class="lb-two"><div class="lb-val"><small>You would pay to buy</small>${both(pay)}</div><div class="lb-val"><small>You would get if you sell</small>${both(get)}</div></div>
    <p class="fine">${grams} g of ${k}K: ${usd2(p.sell)}/g to buy, ${usd2(p.buy)}/g to sell. Buying and selling straight back would cost about ${usd2(pay - get)} (${p.spreadPct.toFixed(1)}%).</p>`;
}

function lbQuotes() {
  const list = store.get('mp-lb-quotes', []), box = $('#lb-quotes'), g = lb.gold;
  if (!list.length) { box.innerHTML = '<p class="plabel">No quotes yet.</p>'; return; }
  const avg = KARATS.map(([k, pur]) => {
    const q = list.filter(x => x.k === k);
    if (!q.length) return '';
    const a = q.reduce((s, x) => s + x.usd, 0) / q.length;
    const est = g && !g.err ? jewelPrice(g.price, pur).sell : null;
    return `<div class="lb-avg"><small>${k}K average of ${q.length} quote${q.length === 1 ? '' : 's'}</small>${both(a)}${est ? `<span class="plabel">${a >= est ? '+' : ''}${((a / est - 1) * 100).toFixed(1)}% vs the estimate (${usd2(est)})</span>` : ''}</div>`;
  }).join('');
  box.innerHTML = `<div class="lb-avgs">${avg}</div><div class="scroll"><table class="lb-table lb-qt"><thead><tr><th scope="col">Shop</th><th scope="col">Karat</th><th scope="col" class="num">Per gram</th><th scope="col">Added</th><th scope="col"><span class="sr">Remove</span></th></tr></thead><tbody>${
    list.map((x, i) => `<tr><td>${esc(x.shop || '–')}</td><td>${x.k}K</td><td class="num">${usd2(x.usd)}${lbRate() ? `<span class="plabel"> · ${lbpFmt(x.usd * lbRate())}</span>` : ''}</td><td>${esc(longDay(x.d))}</td><td class="c-act"><button class="icon-btn" type="button" data-q-rm="${i}" aria-label="Remove quote from ${esc(x.shop || 'shop')}"><svg class="ico"><use href="#i-x"/></svg></button></td></tr>`).join('')}</tbody></table></div>`;
}

function lbFuel() {
  const f = lb.data && lb.data.fuel, box = $('#lb-fuel'), r = lbRate();
  if (!f) { box.innerHTML = '<div class="card empty"><b>Fuel prices unavailable</b>The data file could not be loaded. Check your connection and reload.</div>'; $('#lb-fuel-note').textContent = ''; return; }
  box.innerHTML = f.items.map(x => {
    const d = x.prev ? x.lbp - x.prev : null;
    return `<article class="card lb-card"><header class="lb-card-head"><h3>${esc(x.name)}</h3>${d != null ? `<span class="chg ${d > 0 ? 'up' : d < 0 ? 'down' : 'flat'}" title="Previous ${x.prev.toLocaleString('en-US')} LBP${x.prevDate ? ' on ' + esc(longDay(x.prevDate)) : ''}">${d > 0 ? '+' : ''}${d.toLocaleString('en-US')} LBP (${d > 0 ? '+' : ''}${(d / x.prev * 100).toFixed(1)}%)</span>` : ''}</header>
      <div class="lb-val lb-big"><small>Per ${esc(x.unit)}</small><b>${x.lbp.toLocaleString('en-US')} LBP</b><span>${r ? usd2(x.lbp / r) : 'USD: rate unavailable'}</span></div>
      <p class="meta">${x.date ? esc(longDay(x.date)) : ''}${x.decision ? ` · decision ${esc(x.decision)}` : ''}</p></article>`;
  }).join('');
  const err = lb.data.errors && lb.data.errors.fuel;
  $('#lb-fuel-note').innerHTML = `Official prices from the <a href="${esc(f.url)}" target="_blank" rel="noopener">${esc(f.source)}</a>, in lira; dollars at the rate above. Checked automatically every hour; last check ${when(lb.data.checked)}.` +
    (err ? ` <span class="err">The last check could not reach the ministry (${esc(err)}); showing the latest schedule it had.</span>` : '');
}

// ---- rent map (Leaflet + OpenStreetMap), from data/realestate/map.json
function loadLeaflet() {
  if (window.L) return Promise.resolve();
  return new Promise((res, rej) => {
    const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.css'; document.head.appendChild(l);
    const s = document.createElement('script'); s.src = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.js';
    s.onload = res; s.onerror = () => rej(new Error('The map library could not load. Your network or an ad blocker may be blocking it.'));
    document.head.appendChild(s);
  });
}
// Rows come from data/realestate/map.json, built by the real estate collector (scripts/realestate/collect.mjs) from
// the providers in config/realestate-providers.json. Filters only recompute in the browser: no API call per change.
const RENT_COLORS = ['#BFDBFE', '#60A5FA', '#3B82F6', '#1D4ED8', '#1E3A8A'];
const LEVELS = [['governorate', 'governorates', 0], ['district', 'districts', 9], ['city', 'cities and towns', 11], ['neighborhood', 'neighbourhoods', 13]];
let RE = null; // scripts/realestate/lib.mjs, shared with the collector
function rentLevel() {
  const z = lb.map ? lb.map.getZoom() : 8, lv = (lb.re && lb.re.levels) || {};
  const want = LEVELS.filter(l => z >= l[2]).pop();
  // fall back to the nearest coarser level that has data
  for (let i = LEVELS.indexOf(want); i >= 0; i--) if ((lv[LEVELS[i][0]] || []).length) return LEVELS[i];
  return want;
}
function rentRows() {
  const type = $('#lb-r-type').value, bed = $('#lb-r-bed').value, size = +$('#lb-r-sqm').value || 0;
  const C = (lb.reStatus && lb.reStatus.config) || {}, level = rentLevel();
  const opts = { tolerance: C.comparable_size_tolerance ?? 0.2, minComparable: C.min_comparable_listings ?? 5, minObs: C.min_observations_per_location ?? 3 };
  const groups = ((lb.re && lb.re.levels) || {})[level[0]] || [];
  const out = [];
  for (const g of groups) {
    const rows = g.rows.filter(r => (type === '' || r[3] === +type) && (bed === '' || (bed === '4' ? r[2] >= 4 : r[2] === +bed))).map(r => ({ rent: r[0], sqm: r[1] || null }));
    const e = RE.estimate(rows, size, opts);
    if (e.value == null) continue; // not enough actual observations: no marker
    out.push(Object.assign({ name: g.name, parent: g.parent, lat: g.lat, lon: g.lon, updated: g.updated, providers: g.providers.map(i => (lb.re.providers[i] || {}).name || '?') }, e));
  }
  return { level, size, rows: out.sort((a, b) => b.value - a.value) };
}
function drawRents() {
  if (!RE) return;
  const { level, size, rows } = rentRows(), r = lbRate(), msg = $('#lb-map-msg');
  const qs = rows.map(x => x.value).sort((a, b) => a - b);
  const cut = [0.2, 0.4, 0.6, 0.8].map(p => qs[Math.floor(p * qs.length)]);
  const bin = v => cut.filter(c => v > c).length;
  const showNames = lb.map && (lb.map.getZoom() >= 10 || rows.length <= 12);
  if (lb.layer) lb.layer.clearLayers();
  if (lb.map && window.L) for (const x of rows) {
    const icon = window.L.divIcon({ className: 'rent-pin-wrap', iconSize: null,
      html: `<div class="rent-pin c${bin(x.value)}${x.confidence === 'Low' ? ' low' : ''}"><b>${usd0(x.value)}</b>${showNames ? `<span>${esc(x.name)}</span>` : ''}</div>` });
    window.L.marker([x.lat, x.lon], { icon, keyboard: true, title: `${x.name}: ${usd0(x.value)} a month` })
      .bindPopup(`<div class="rent-pop"><b>${esc(x.name)}</b>${x.parent ? `<span>${esc(x.parent)}</span>` : ''}
        <dl><dt>${size ? `Estimated rent, ${size} m²` : 'Median asking rent'}</dt><dd><b>${usd0(x.value)}</b>/month${r ? ` · ${lbpFmt(x.value * r)}` : ''}</dd>
        <dt>Average asking rent</dt><dd>${usd0(x.avg)}</dd><dt>Median asking rent</dt><dd>${usd0(x.median)}</dd>
        <dt>Median rent per m²</dt><dd>${x.medianPerSqm ? usd2(x.medianPerSqm) : 'n/a (no sizes)'}</dd>
        <dt>Typical range</dt><dd>${usd0(x.p25)} – ${usd0(x.p75)} (middle half)</dd>
        <dt>Listings</dt><dd>${x.n}${size ? ` · ${x.comparable || 0} of similar size` : ''}</dd>
        <dt>Method</dt><dd>${esc(x.method)}</dd><dt>Data providers</dt><dd>${esc(x.providers.join(', '))}</dd>
        <dt>Last updated</dt><dd>${x.updated ? esc(longDay(x.updated)) : '–'}</dd><dt>Data confidence</dt><dd>${x.confidence}</dd></dl>
        <small>Advertised asking rents, not signed leases.</small></div>`, { minWidth: 270, maxWidth: 320 })
      .addTo(lb.layer);
  }
  const total = lb.re ? lb.re.unique_listings : 0;
  msg.hidden = rows.length > 0;
  msg.innerHTML = !total ? '<b>No rental listings collected yet</b>The map fills in after the first authorized collection. See Data sources below for what each provider still needs.'
    : `<b>No ${level[1]} with enough listings</b>Each marker needs at least ${(lb.reStatus && lb.reStatus.config || {}).min_observations_per_location ?? 3} real listings${size ? ' with a size' : ''}. Try a wider filter or zoom out.`;
  $('#lb-rent-level').textContent = rows.length ? `Showing ${rows.length} ${level[1]}${level[0] !== 'neighborhood' ? ' · zoom in for more detail' : ''}` : '';
  // legend: only the colour steps that actually hold a marker, labelled with the real min–max inside each
  const steps = RENT_COLORS.map((c, i) => { const v = rows.filter(x => bin(x.value) === i).map(x => x.value); return v.length ? `<span class="lb-sw"><i style="background:${c}"></i>${v.length === 1 || Math.round(Math.min(...v)) === Math.round(Math.max(...v)) ? usd0(v[0]) : `${usd0(Math.min(...v))} – ${usd0(Math.max(...v))}`}</span>` : ''; }).join('');
  $('#lb-legend').innerHTML = rows.length ? `<span class="legend-txt">${size ? `Estimated rent for ${size} m²` : 'Median asking rent'} per month</span>${steps}<span class="legend-txt">· faded = low confidence</span>` : '';
  $('#lb-rent-table').innerHTML = rows.length ? `<thead><tr><th scope="col">Location</th><th scope="col" class="num">${size ? `Est. ${size} m²` : 'Median rent'}</th><th scope="col" class="num">Rent / m²</th><th scope="col" class="num">Typical range</th><th scope="col" class="num">Listings</th><th scope="col">Confidence</th></tr></thead><tbody>${
    rows.map(x => `<tr><th scope="row"><b>${esc(x.name)}</b>${x.parent ? `<span>${esc(x.parent)}</span>` : ''}</th><td class="num lb-cell">${both(x.value)}</td><td class="num">${x.medianPerSqm ? usd2(x.medianPerSqm) : '–'}</td><td class="num">${usd0(x.p25)} – ${usd0(x.p75)}</td><td class="num">${x.n}</td><td><span class="kind ${x.confidence === 'High' ? 'reported' : x.confidence === 'Medium' ? 'info' : 'warn'}">${x.confidence}</span></td></tr>`).join('')}</tbody>` : '';
  const st = lb.reStatus;
  $('#lb-rent-upd').textContent = st && st.collection && st.collection.last_success_collect ? `Updated ${when(st.collection.last_success_collect)}` : 'No data yet';
  $('#lb-rent-note').innerHTML = `Estimates use only listings actually collected: the median of comparable listings within ±${Math.round(((st && st.config) || {}).comparable_size_tolerance * 100 || 20)}% of the chosen size when at least ${((st && st.config) || {}).min_comparable_listings ?? 5} exist, otherwise size × the area's median rent per m². Advertised asking rents, not signed leases. Map © OpenStreetMap contributors.`;
}
const usd0 = x => x == null ? '–' : '$' + Math.round(x).toLocaleString('en-US');

// ---- Data sources (Real Estate – Lebanon providers): status written by the collector
const STATUS_KIND = { Connected: 'reported', 'Awaiting API Key': 'warn', 'Awaiting Authorization': 'warn', Disconnected: 'edu', 'Rate Limited': 'warn', 'API Error': 'warn', 'Partnership Required': 'info', 'API Not Available': '' };
const statusPill = s => `<span class="kind ${STATUS_KIND[s] ?? ''}">${esc(s || 'Unknown')}</span>`;
function lbSources() {
  const st = lb.reStatus, box = $('#lb-src');
  if (!st) { box.innerHTML = '<p class="fine pad-x">No provider status yet: it appears after the first run of the Real estate data workflow (it tests each connection first). Provider details are in <code>config/realestate-providers.json</code>.</p>'; return; }
  const c = st.collection || {}, t = st.totals || {}, P = st.providers || [];
  const connected = P.filter(p => p.status === 'Connected');
  const n = t.unique_listings || 0, conf = RE ? RE.confidence(n >= 200 ? 20 : n >= 60 ? 8 : n >= 15 ? 3 : 0) : '';
  const tile = (k, v) => `<div class="lb-avg"><small>${k}</small><b>${v}</b></div>`;
  $('#lb-src-sum').innerHTML = tile('Connected providers', `${connected.length} of ${P.length}`) + tile('Unique listings', n.toLocaleString('en-US')) +
    tile('Locations covered', (t.locations || 0).toLocaleString('en-US')) + tile('Last successful update', c.last_success_collect ? when(c.last_success_collect) : 'None yet') +
    tile('Reporting period', t.period ? `${longDay(t.period.from)} – ${longDay(t.period.to)}` : '–') + tile('Collection', `${c.frequency || 'weekly'} · budget $${(c.budget || {}).monthly_usd ?? 20}/month`) +
    tile('Data confidence', n ? conf : 'No data') + tile('Spent this month', `$${((c.budget || {}).spent_usd ?? 0).toFixed(2)}`);
  $('#lb-src-warn').innerHTML = c.stale ? `<p class="tm-warn"><svg class="ico"><use href="#i-alert"/></svg><span>Stale data: the last successful collection was ${when(c.last_success_collect)}. The latest attempt failed or was skipped, so the map shows the last good dataset.</span></p>` : '';
  const price = p => !p.pricing ? '–' : p.pricing.free_credits_per_month ? `${p.pricing.free_credits_per_month.toLocaleString('en-US')} free calls/month, then $${(p.pricing.per_call_usd * 1000).toFixed(0)}/1,000 calls` : `$${(p.pricing.per_record_usd * 1000).toFixed(2)}/1,000 listings + $${p.pricing.start_usd} a run`;
  box.innerHTML = `<table class="lb-table src-table-re"><thead><tr><th scope="col">Provider</th><th scope="col">Status</th><th scope="col">Enabled</th><th scope="col">Data-use authorization</th><th scope="col">GitHub Secret</th><th scope="col">Last connection</th><th scope="col">Last collection</th><th scope="col" class="num">Records</th><th scope="col">Usage this month</th><th scope="col">Pricing</th><th scope="col">Rate limits</th><th scope="col">Coverage</th><th scope="col">Auth · endpoint</th><th scope="col">Notes and errors</th></tr></thead><tbody>${
    P.map(p => `<tr><th scope="row"><b><a href="${esc(p.website)}" target="_blank" rel="noopener">${esc(p.name)}</a></b>${p.docs ? `<span><a href="${esc(p.docs)}" target="_blank" rel="noopener">API docs</a></span>` : ''}</th>
      <td>${statusPill(p.status)}</td><td>${p.enabled ? 'Yes' : 'No'}</td><td>${!p.secret ? '–' : p.data_use_authorized ? 'Granted' : 'Not yet'}</td>
      <td>${p.secret ? `<code>${esc(p.secret)}</code> ${p.secret_present ? '<span class="ok">set</span>' : '<span class="plabel">not set</span>'}` : '–'}</td>
      <td>${p.last_test ? `${when(p.last_test)}<span class="plabel"> · ${esc(p.last_test_result || '')}</span>` : '–'}</td>
      <td>${p.last_collection ? when(p.last_collection) : '–'}</td><td class="num">${p.records_last ?? '–'}${p.records_unique_total ? `<span class="plabel"> · ${p.records_unique_total} unique</span>` : ''}</td>
      <td>${p.usage ? `${p.usage.calls} calls · ${p.usage.records} rec · $${p.usage.cost_usd.toFixed(2)}` : '–'}</td><td>${esc(price(p))}</td><td>${esc(p.rate_limits || '–')}</td><td>${esc(p.coverage || '–')}</td>
      <td>${esc(p.auth || '–')}${p.endpoint ? `<span class="plabel"><code>${esc(p.endpoint)}</code></span>` : ''}</td>
      <td class="src-notes">${(p.errors || []).map(e => `<span class="err">${esc(e)}</span>`).join('')}<span class="plabel">${esc(p.authorization_note || '')}</span></td></tr>`).join('')}</tbody></table>`;
  $('#lb-src-upd').textContent = st.generated ? `Status checked ${when(st.generated)}` : '';
}

async function initRentMap() {
  ['#lb-r-type', '#lb-r-bed', '#lb-r-sqm'].forEach(s => $(s).addEventListener('change', drawRents));
  // the module path is relative to the page, not to js/
  try { RE = await import(new URL('scripts/realestate/lib.mjs', document.baseURI).href); } catch (e) { $('#lb-rent-note').textContent = 'The rent calculator could not load: ' + e.message; }
  lbSources();
  try {
    await loadLeaflet();
    const L = window.L;
    lb.map = L.map('lb-map', { scrollWheelZoom: false, minZoom: 7, maxZoom: 18, maxBounds: [[32.6, 34.6], [35.1, 37.1]] }).fitBounds([[33.05, 35.1], [34.69, 36.62]]);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { subdomains: 'abc', maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors' }).addTo(lb.map);
    lb.layer = L.layerGroup().addTo(lb.map);
    lb.map.on('zoomend', drawRents);
  } catch (e) {
    $('#lb-map').innerHTML = `<div class="tv-err"><svg class="ico"><use href="#i-alert"/></svg><span>${esc(e.message)}</span></div>`;
  }
  drawRents();
}

INIT.lebanon = async () => {
  $('#v-lebanon .jump').addEventListener('click', e => {
    const b = e.target.closest('[data-jump]'); if (!b) return;
    document.getElementById(b.dataset.jump).scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  });
  $('#v-lebanon').addEventListener('click', e => {
    const j = e.target.closest('[data-jump-to]'); if (j) { e.preventDefault(); document.getElementById(j.dataset.jumpTo).scrollIntoView(); }
    const rm = e.target.closest('[data-q-rm]');
    if (rm) { const l = store.get('mp-lb-quotes', []); l.splice(+rm.dataset.qRm, 1); store.set('mp-lb-quotes', l); lbQuotes(); }
  });
  ['#lb-g', '#lb-k'].forEach(s => $(s).addEventListener('input', lbCalc));
  $('#lb-k').addEventListener('change', lbCalc);
  $('#lb-qform').addEventListener('submit', e => {
    e.preventDefault();
    const shop = $('#lb-q-shop').value.trim().slice(0, 40), k = +$('#lb-q-k').value, usd = +$('#lb-q-price').value;
    const pur = KARATS.find(x => x[0] === k)[1], raw = lb.gold && !lb.gold.err ? lb.gold.price / OZ * pur : null;
    const err = !shop ? 'Add the shop name.' : !(usd > 0 && usd < 10000) ? 'Enter the price per gram in US dollars.'
      : raw && usd < raw * 0.8 ? `That is well below the gold value of ${k}K (${usd2(raw)}/g). Check it is per gram and in dollars.` : '';
    $('#lb-q-err').textContent = err;
    if (err) return;
    const l = store.get('mp-lb-quotes', []); l.push({ shop, k, usd, d: new Date().toISOString().slice(0, 10) }); store.set('mp-lb-quotes', l);
    $('#lb-q-price').value = ''; lbQuotes();
  });
  const [d, re, reStatus, reCfg] = await Promise.all([lbJson('lebanon.json'), lbJson('realestate/map.json'), lbJson('realestate/status.json'),
    fetch('config/realestate-providers.json').then(r => r.ok ? r.json() : null).catch(() => null)]);
  lb.data = d; lb.re = re; lb.reStatus = reStatus;
  if (lb.reStatus) lb.reStatus.config = reCfg ? reCfg.collection : null;
  lbRateBanner(); lbFuel();
  await Promise.all([lbMetals(), initRentMap()]);
  setInterval(() => { if (!$('#v-lebanon').hidden && !document.hidden) lbMetals(); }, 5 * 60e3);
};

// ---------------------------------------------------------------- settings
INIT.setup = () => {
  const s = settings();
  $('#td-key').value = s.tdKey; $('#acct').value = s.acct; $('#risk').value = s.risk;
  const keyState = () => {
    const has = !!settings().tdKey;
    $('#key-state').className = 'key-state' + (has ? ' on' : '');
    $('#key-state').textContent = has ? 'A key is saved in this browser.' : 'No key saved. Free sources still cover crypto, most large US stocks, gold and silver.';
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
  // Real Estate – Lebanon providers, from the collector's status file (keys live in GitHub Secrets, never here)
  lbJson('realestate/status.json').then(st => {
    const rows = st && st.providers ? st.providers.map(p => `<tr><td>${esc(p.name)}</td><td>${statusPill(p.status)}</td><td>${p.secret ? `<code>${esc(p.secret)}</code>${p.secret_present ? ' set' : ''}` : '–'}</td></tr>`).join('')
      : '<tr><td colspan="3" class="plabel">Status not available yet.</td></tr>';
    $('#re-src-rows').insertAdjacentHTML('beforeend', rows);
  });
  $('#re-src-rows').addEventListener('click', e => {
    const a = e.target.closest('[data-goto]'); if (!a) return;
    e.preventDefault(); location.hash = 'lebanon';
    setTimeout(() => { const t = document.getElementById(a.dataset.goto); if (t) t.scrollIntoView(); }, 400);
  });
  // jewellery pricing for the Lebanon tab
  const js = jewelSet();
  $('#j-making').value = js.making; $('#j-markup').value = js.markup; $('#j-buyback').value = js.buyback;
  const checkJewel = () => {
    const v = { making: +$('#j-making').value, markup: +$('#j-markup').value, buyback: +$('#j-buyback').value };
    const bad = { making: !($('#j-making').value !== '' && v.making >= 0 && v.making <= 100), markup: !($('#j-markup').value !== '' && v.markup >= 0 && v.markup <= 50), buyback: !($('#j-buyback').value !== '' && v.buyback >= 0 && v.buyback <= 50) };
    for (const k in bad) $('#j-' + k).setAttribute('aria-invalid', bad[k]);
    const p = $('#jewel-preview'), anyBad = Object.values(bad).some(Boolean);
    p.className = anyBad ? 'err' : 'fine';
    p.textContent = anyBad ? 'Making charge must be 0 to 100 $/g; markup and buyback 0% to 50%.'
      : `On ${usd2(100)} of gold value: you pay ${usd2(100 * (1 + v.markup / 100) + v.making)} per gram, the jeweller pays ${usd2(100 * (1 - v.buyback / 100))}.`;
    return anyBad ? null : v;
  };
  ['#j-making', '#j-markup', '#j-buyback'].forEach(s => $(s).addEventListener('input', checkJewel));
  checkJewel();
  const jewelSaved = t => { $('#jewel-ok').className = 'ok'; $('#jewel-ok').textContent = t; setTimeout(() => { $('#jewel-ok').textContent = ''; }, 2500); if (inited.has('lebanon')) lbJewel(); };
  $('#jewel-form').addEventListener('submit', e => {
    e.preventDefault();
    const v = checkJewel();
    if (!v) { $('#jewel-ok').className = 'err'; $('#jewel-ok').textContent = 'Not saved: fix the highlighted field.'; return; }
    store.set('mp-jewel', v); jewelSaved('Saved.');
  });
  $('#jewel-reset').addEventListener('click', () => {
    store.set('mp-jewel', JEWEL_DEF);
    $('#j-making').value = JEWEL_DEF.making; $('#j-markup').value = JEWEL_DEF.markup; $('#j-buyback').value = JEWEL_DEF.buyback;
    checkJewel(); jewelSaved('Back to the defaults.');
  });
  const refresh = () => { $('#wl-json').value = JSON.stringify(wl, null, 1); };
  refresh();
  const msg = (t, bad) => { $('#wl-msg').className = bad ? 'err' : 'ok'; $('#wl-msg').textContent = t; setTimeout(() => { $('#wl-msg').textContent = ''; }, 3000); };
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  $('#app-info').innerHTML = [['Version', APP_VERSION], ['Running as', standalone ? 'Installed app' : 'Browser tab'],
    ['Offline shell', 'serviceWorker' in navigator && location.protocol === 'https:' ? 'Available' : 'Not available on this connection'],
    ['Saved in this browser', 'Watchlist and its lists, table columns, scenarios, jewellery charges and shop quotes, settings, theme and a short-lived market data cache']]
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
    wl = v.map(x => ({ tv: x.tv.toUpperCase().slice(0, 40), name: String(x.name || '').slice(0, 60), g: String(x.g || '').trim().slice(0, 30) }));
    saveWl(); results.clear(); loadAll(); if (inited.has('watchlist')) drawQuotes(); msg(`Imported ${wl.length} assets.`);
  });
  $('#wl-reset').addEventListener('click', () => {
    if (!confirm('Reset your watchlist to the default list? Assets you added and your own lists will be removed.')) return;
    wl = DEFAULT_WL.map(w => Object.assign({}, w)); lists = []; tab = ''; saveWl(); saveLists(); store.set('mp-wl-tab', '');
    refresh(); results.clear(); loadAll(); if (inited.has('watchlist')) drawQuotes(); msg('Reset to the default list.');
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
