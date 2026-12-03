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
const APP_VERSION = '12';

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

// ---------------------------------------------------------------- Signals: scenario simulator
// Bull / Base / Bear cases built with the rules of the Day Trader and Trader skill packs (see js/scenario.js).
// FOMC decision days feed the catalysts.
const FOMC = [
  ['2026-12-09', 'Dec 8–9, 2026', 'with projections'], ['2027-01-27', 'Jan 26–27, 2027', ''], ['2027-03-17', 'Mar 16–17, 2027', ''],
  ['2027-04-28', 'Apr 27–28, 2027', ''], ['2027-06-09', 'Jun 8–9, 2027', ''], ['2027-07-28', 'Jul 27–28, 2027', ''],
  ['2027-09-15', 'Sep 14–15, 2027', ''], ['2027-10-27', 'Oct 26–27, 2027', 'strategy only, no rate decision'], ['2027-11-17', 'Nov 16–17, 2027', ''],
];
// One-tap picks per asset class (all have a free data source: Hyperliquid for metals and stocks, Binance for crypto)
const SCN_CATS = [
  ['metal', 'Metals', 'i-metals', [['OANDA:XAUUSD', 'Gold'], ['OANDA:XAGUSD', 'Silver'], ['OANDA:XPTUSD', 'Platinum'], ['OANDA:XPDUSD', 'Palladium'], ['OANDA:XCUUSD', 'Copper']]],
  ['stock', 'Stocks', 'i-stocks', [['FOREXCOM:SPXUSD', 'S&P 500'], ['FOREXCOM:NSXUSD', 'Nasdaq 100'], ['NASDAQ:NVDA', 'Nvidia'], ['NASDAQ:AAPL', 'Apple'], ['NASDAQ:MSFT', 'Microsoft'],
    ['NASDAQ:TSLA', 'Tesla'], ['NASDAQ:AMZN', 'Amazon'], ['NASDAQ:META', 'Meta'], ['NASDAQ:GOOGL', 'Alphabet']]],
  ['crypto', 'Crypto', 'i-coins', [['BINANCE:BTCUSDT', 'Bitcoin'], ['BINANCE:ETHUSDT', 'Ethereum'], ['BINANCE:SOLUSDT', 'Solana'], ['BINANCE:XRPUSDT', 'XRP'], ['BINANCE:BNBUSDT', 'BNB'], ['BINANCE:DOGEUSDT', 'Dogecoin']]],
];
const SCN_DEFAULT = [['OANDA:XAUUSD', 'Gold'], ['OANDA:XAGUSD', 'Silver'], ['FOREXCOM:SPXUSD', 'S&P 500'], ['NASDAQ:NVDA', 'Nvidia'], ['BINANCE:BTCUSDT', 'Bitcoin'], ['BINANCE:ETHUSDT', 'Ethereum']];
const scnCat = tv => { const m = mapSymbol(tv); const k = Scn.kindOf(tv, m.src); return k === 'crypto' ? 'crypto' : k === 'metal' ? 'metal' : 'stock'; };
const SRC_NAME = { binance: 'Binance', td: 'Twelve Data', hl: 'Hyperliquid' };
const sgn = x => (x >= 0 ? '+' : '') + x.toFixed(1) + '%';
const shortDay = d => new Date(d + 'T12:00:00Z').toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' });
const units = (x, crypto) => crypto ? (x >= 1 ? x.toFixed(2) : x.toPrecision(2)) : x >= 10 ? Math.floor(x).toLocaleString('en-US') : x.toFixed(2);

function scnCard(w, i, r) {
  const head = s => `<header class="scn-head"><div><h3>${esc(label(w))}</h3><span class="meta">${esc(w.tv)}${s ? ` · ${SRC_NAME[s.src] || ''}` : ''}</span></div>
    ${s ? `<div class="scn-price"><b>${fmt(s.price)}</b><span>last price</span></div>` : ''}
    <button class="icon-btn" type="button" data-scn-rm="${i}" aria-label="Remove ${esc(label(w))} from the simulator" title="Remove"><svg class="ico"><use href="#i-x"/></svg></button></header>`;
  if (!r) return `<article class="card scn" aria-busy="true">${head()}<p class="fine"><span class="skel" style="width:12em"></span><span class="sr">Calculating…</span></p></article>`;
  if (r.err) return `<article class="card scn is-na">${head()}<p class="plabel">${r.err === 'nokey' ? 'No free data source for this asset. A free Twelve Data key in <a href="#setup">Settings</a> adds it.' : esc(/credit|limit|too many/i.test(r.err) ? 'Rate limit reached. Recalculate in a minute.' : r.err)}</p></article>`;
  const s = r.s, [bull, base, bear] = s.scenarios;
  const lead = [bull, base, bear].reduce((a, b) => (b.p > a.p ? b : a));
  const tf = `Next ${s.weeks === 1 ? 'week' : s.weeks + ' weeks'} (to ${shortDay(s.to)})`;
  const lvl = x => x ? `${fmt(x[0])} <span class="plabel">${x[1]}</span>` : '<span class="plabel">none nearby</span>';
  const tiltTxt = s.tilt ? `${Math.abs(s.tilt)} pts toward ${s.tilt > 0 ? 'Bull' : 'Bear'}` : 'none';
  // trader-budget / trader-risk: size so that a hit stop loses only the risk set in Settings
  const st = settings(), riskUsd = st.acct * st.risk / 100, perUnit = s.price - s.scenarios[0].levels.stop;
  const size = perUnit > 0 ? riskUsd / perUnit : null;
  const cards = s.scenarios.map(c => `<section class="scn-card ${c.key}${c === lead ? ' lead' : ''}" aria-label="${c.name} scenario, ${c.p}% probability">
      <div class="scn-top"><h4><span aria-hidden="true">${c.arrow}</span>${c.name}${c === lead ? '<em>Most likely</em>' : ''}</h4><b class="scn-p">${c.p}%</b></div>
      <p class="scn-target">${fmt(c.mid)} <span class="chg ${c.pct(c.mid) > 0 ? 'up' : c.pct(c.mid) < 0 ? 'down' : 'flat'}">${sgn(c.pct(c.mid))}</span></p>
      <p class="scn-range">Range ${fmt(c.lo)} – ${fmt(c.hi)} <span>(${sgn(c.pct(c.lo))} to ${sgn(c.pct(c.hi))})</span></p>
      <dl class="scn-dl">
        <dt>Trigger (any of)</dt><dd><ul class="scn-trig">${c.trigger.map(t => `<li${t.title ? ` title="${esc(t.title)}"` : ''}><span class="when">${t.when ? esc(t.when) + ' · ' : ''}${esc(t.tag)}</span>${esc(t.text)}</li>`).join('')}</ul></dd>
        <dt>Invalidated by</dt><dd>${esc(c.invalid)}</dd>
      </dl></section>`).join('');
  const rules = [
    ['Odds', '10,000 replays of its own daily moves', 'Time Machine method (Day Trader skill)'],
    ['Setup', s.setups.length ? s.setups.map(x => x[1]).join(', ') : 'none active', 'Chart Scanner daily setups (Day Trader skill)'],
    ['Stop', `${fmt(bull.levels.stop)}, ${bull.levels.stopWhy}`, 'Exit Planner / Seykota 2 × ATR'],
    ['Catalysts', s.events.length ? `${s.events.length} scheduled` : 'none scheduled', 'News Monitor rule: scheduled events only, no predictions (Trader skill)'],
    ['Tilt', tiltTxt, 'pressure meter and playbook trend bias, at most 10 points'],
  ];
  const evs = s.events.length ? s.events.map(e => `${shortDay(e.d)}: ${esc(e.label)}${e.approx ? ' (approximate)' : ''}`).join(' · ') : 'none in this window';
  const earn = s.kind === 'stock' ? (r.earn ? ` Earnings: next ${r.earn.estimated ? 'estimated around' : 'on'} ${shortDay(r.earn.next)} (${esc(r.earn.src)}${r.earn.last ? `, last ${shortDay(r.earn.last)}` : ''}).` : ' Earnings date: not found.') : '';
  return `<article class="card scn">${head(s)}
    <div class="scn-odds" role="img" aria-label="Bull ${bull.p}%, Base ${base.p}%, Bear ${bear.p}%">
      <i class="t" style="flex:${bull.p}"><span>▲ ${bull.p}%</span></i><i class="n" style="flex:${base.p}"><span>● ${base.p}%</span></i><i class="s" style="flex:${bear.p}"><span>▼ ${bear.p}%</span></i></div>
    <div class="scn-rules">${rules.map(([k, v, t]) => `<span class="scn-rule" title="${esc(t)}"><b>${k}</b>${esc(v)}</span>`).join('')}</div>
    <div class="scn-cards">${cards}</div>
    <div class="scn-levels">
      <div><small>Support</small>${lvl(bull.levels.support)}</div><div><small>Resistance</small>${lvl(bull.levels.resistance)}</div>
      <div><small>Stop</small>${fmt(bull.levels.stop)}</div>
      <div><small>Size for your risk</small>${size ? `${units(size, s.kind === 'crypto')} units <span class="plabel">risking $${Math.round(riskUsd).toLocaleString('en-US')} (${st.risk}% of $${Math.round(st.acct).toLocaleString('en-US')})</span>` : '–'}</div>
      <div><small>Timeframe</small>${tf}</div>
    </div>
    <details class="why"><summary><svg class="ico"><use href="#i-chevron"/></svg>How this was worked out</summary>
      <p>Base range = price ± half a typical ${s.days}-day move (daily close-to-close volatility ${s.volPct.toFixed(1)}% of the last 60 days × √${s.days}); ATR ${fmt(s.atr)} sets the stop. Counted in ${s.kind === 'crypto' ? 'days' : 'trading days'}. Odds from 10,000 replays of the next ${s.days} days drawn from the last ${s.rets} daily moves (seed 19): Bull ${s.raw[0]}%, Base ${s.raw[1]}%, Bear ${s.raw[2]}% before the signals tilt (${tiltTxt}; trend bias ${s.bias >= 0 ? '+' : ''}${s.bias.toFixed(2)}, 20-day buy pressure ${s.s20 != null ? Math.round(s.s20 * 100) + '%' : 'n/a'}). Targets are the median replay in each zone; ranges its middle half. Position size = your risk per trade ÷ (price − stop), from Settings.${s.volRatio ? ` Volume is ${s.volRatio.toFixed(1)}× its 50-day average.` : ''}</p>
      <p>Events in the window: ${evs}. US CPI and jobs dates are BLS's official schedule up to ${shortDay(Scn.US_DATA_UNTIL)}; China dates follow the usual timing until its 2027 calendar is out.${earn}</p>
    </details></article>`;
}

INIT.signals = () => {
  let list = store.get('mp-scenarios', null);
  if (!Array.isArray(list)) list = SCN_DEFAULT.map(([tv, name]) => ({ tv, name }));
  const save = () => store.set('mp-scenarios', list);
  const out = $('#scn-out'), status = $('#scn-status'), err = $('#scn-err'), inp = $('#scn-sym');
  let cat = store.get('mp-scn-cat', 'metal');
  if (!SCN_CATS.some(c => c[0] === cat)) cat = 'metal';
  let weeks = [1, 2, 4].includes(store.get('mp-scn-weeks', 2)) ? store.get('mp-scn-weeks', 2) : 2;
  const res = new Map(), shown = () => list.map((w, i) => [w, i]).filter(([w]) => scnCat(w.tv) === cat);
  const C = () => SCN_CATS.find(c => c[0] === cat);
  const drawTabs = () => {
    $('#scn-cats').innerHTML = SCN_CATS.map(([k, n, ico]) => `<button type="button" role="tab" aria-selected="${k === cat}" data-cat="${k}"><svg class="ico"><use href="#${ico}"/></svg>${n}<span class="count">${list.filter(w => scnCat(w.tv) === k).length}</span></button>`).join('');
    $('#scn-picks').innerHTML = `<span class="scn-picks-lbl">Tap to add or remove</span>` + C()[3].map(([tv, n]) => `<button type="button" class="scn-pick" aria-pressed="${list.some(w => w.tv === tv)}" data-pick="${tv}" data-name="${esc(n)}">${esc(n)}</button>`).join('');
    inp.placeholder = cat === 'metal' ? 'Other metal, e.g. AMEX:GLD' : cat === 'crypto' ? 'Other coin, e.g. BINANCE:ADAUSDT or ADA' : 'Other stock, e.g. NYSE:JPM or TSLA';
    $('#scn-list').innerHTML = CATALOG.filter(p => scnCat(p[0]) === cat).map(p => `<option value="${esc(p[0])}">${esc(p[1])}</option>`).join('');
    $$('#scn-weeks button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.w === weeks));
  };
  const draw = () => {
    drawTabs();
    const items = shown();
    out.innerHTML = items.length ? items.map(([w, i]) => scnCard(w, i, res.get(w.tv))).join('')
      : `<div class="card empty scn-empty"><b>No ${C()[1].toLowerCase()} selected</b>Tap one of the picks above, or add another symbol.</div>`;
  };
  const one = async w => {
    try {
      const { bars, map } = await Data.daily(w.tv);
      const a = analyse(bars, settings());
      const kind = Scn.kindOf(w.tv, map.src);
      const earn = kind === 'stock' && DT.isUS(w.tv) ? await Data.earnings(w.tv.split(':').pop()).catch(() => null) : null;
      const s = Scn.build({ tv: w.tv, bars, src: map.src, a, weeks, fomc: FOMC.map(f => [f[0], f[1]]), earn });
      s.src = map.src;
      return { s, earn };
    } catch (e) { return { err: e.code || e.message }; }
  };
  let run = 0;
  const calc = async only => {
    const me = only ? run : ++run; // adding one asset never cancels a full run
    const todo = only ? list.filter(w => w.tv === only) : list;
    todo.forEach(w => res.delete(w.tv));
    draw();
    if (!list.length) { status.textContent = ''; return; }
    status.textContent = `Calculating ${todo.length} asset${todo.length === 1 ? '' : 's'}…`;
    await Promise.all(todo.map(async w => { const r = await one(w); if (me !== run && !only) return; res.set(w.tv, r); draw(); }));
    if (me !== run && !only) return;
    status.textContent = `Last updated ${hhmm(Date.now())} · next ${weeks === 1 ? 'week' : weeks + ' weeks'}`;
  };
  const add = (raw, name) => {
    let v = raw.trim().toUpperCase().replace(/\s+/g, '');
    if (v && !v.includes(':')) v = cat === 'crypto' ? `BINANCE:${v.replace(/USDT$/, '')}USDT` : (CATALOG.find(p => p[0].split(':')[1] === v) || [`NASDAQ:${v}`])[0];
    if (!/^[A-Z0-9_]+:[A-Z0-9_.!\-/]+$/.test(v)) { err.textContent = 'Enter a symbol, like NVDA, BTC or OANDA:XAUUSD.'; return; }
    if (list.some(w => w.tv === v)) { err.textContent = `${label({ tv: v, name })} is already in the simulator.`; return; }
    err.textContent = '';
    const known = CATALOG.find(p => p[0] === v) || wl.find(w => w.tv === v);
    list.push({ tv: v, name: name || (known ? (known[1] || known.name || '') : '') });
    save(); inp.value = '';
    const c2 = scnCat(v);
    if (c2 !== cat) { cat = c2; store.set('mp-scn-cat', cat); }
    calc(v);
  };
  const remove = tv => { list = list.filter(w => w.tv !== tv); save(); res.delete(tv); draw(); };
  $('#scn-cats').addEventListener('click', e => { const b = e.target.closest('[data-cat]'); if (!b) return; cat = b.dataset.cat; store.set('mp-scn-cat', cat); draw(); });
  $('#scn-cats').addEventListener('keydown', e => {
    if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
    const i = SCN_CATS.findIndex(c => c[0] === cat), j = (i + (e.key === 'ArrowRight' ? 1 : SCN_CATS.length - 1)) % SCN_CATS.length;
    cat = SCN_CATS[j][0]; store.set('mp-scn-cat', cat); draw(); $(`#scn-cats [data-cat="${cat}"]`).focus();
  });
  $('#scn-picks').addEventListener('click', e => {
    const b = e.target.closest('[data-pick]'); if (!b) return;
    if (list.some(w => w.tv === b.dataset.pick)) remove(b.dataset.pick); else add(b.dataset.pick, b.dataset.name);
  });
  $('#scn-form').addEventListener('submit', e => { e.preventDefault(); add(inp.value); });
  out.addEventListener('click', e => { const rm = e.target.closest('[data-scn-rm]'); if (rm) remove(list[+rm.dataset.scnRm].tv); });
  $('#scn-weeks').addEventListener('click', e => { const b = e.target.closest('[data-w]'); if (!b || +b.dataset.w === weeks) return; weeks = +b.dataset.w; store.set('mp-scn-weeks', weeks); calc(); });
  $('#scn-recalc').addEventListener('click', () => calc());
  calc();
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
const lb = { data: null, gold: null, silver: null, at: 0, map: null, layer: null };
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

function loadLeaflet() {
  if (window.L) return Promise.resolve();
  return new Promise((res, rej) => {
    const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.css'; document.head.appendChild(l);
    const s = document.createElement('script'); s.src = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.js';
    s.onload = res; s.onerror = () => rej(new Error('The map library could not load. Your network or an ad blocker may be blocking it.'));
    document.head.appendChild(s);
  });
}
// ---- rental price index: one price per area, never one marker per property. Observations, history and the place list
// are loaded once; every filter change only recalculates in the browser (scripts/rent-index/lib.mjs has the formulas).
const usd0 = x => x == null ? '–' : '$' + Math.round(x).toLocaleString('en-US');
const ri = { lib: null, data: null, hist: {}, places: [], place: new Map(), gov: new Map(), sort: 'month', dir: -1, marks: new Map(), pop: false };
const riLevel = z => z < 9 ? 'g' : z < 11 ? 'd' : 'p';
function riState() {
  const size = +$('#lb-r-size').value, on = id => $(`#${id} [aria-pressed=true]`).dataset.v;
  return { size: size >= 20 && size <= 800 ? size : null, type: $('#lb-r-type').value, bed: $('#lb-r-bed').value, max: +$('#lb-r-max').value || Infinity, method: on('lb-r-method'), show: on('lb-r-show') };
}
// Areas of one level (p place, d district, g governorate) under the current filters. A region is calculated from its
// own homes, not from its neighbourhoods' averages.
function riAreas(level, s) {
  const groups = new Map();
  for (const [, place, district, rent, sqm, beds, type] of ri.data.rows) {
    if ((s.type !== '' && type !== +s.type) || (s.bed !== '' && (s.bed === '4' ? beds < 4 : beds !== +s.bed))) continue;
    const id = level === 'p' ? place : level === 'd' ? district : ri.gov.get(district);
    if (id) groups.set(id, [...(groups.get(id) || []), { rent, sqm, beds, type }]);
  }
  return [...groups].map(([id, rows]) => riArea(level, id, rows, s)).filter(a => a.value == null || a.month <= s.max);
}
function riArea(level, id, rows, s) {
  const p = level === 'p' ? ri.place.get(id) : ri.centre.get(level + id), x = ri.lib.profile(rows, s.size), key = `${level}:${id}`;
  const rate = x[s.method], month = rate == null || !s.size ? null : rate * s.size;
  return Object.assign(x, { key, rows, name: p.name, district: level === 'p' ? p.district : level === 'd' ? ri.gov.get(id) : '', governorate: p.governorate, lat: p.lat, lon: p.lon, rate, month,
    value: s.show === 'sqm' ? rate : month, d30: ri.lib.change(ri.hist[key], 30, s.method), d90: ri.lib.change(ri.hist[key], 90, s.method) });
}
const riShow = (x, s) => s.show === 'sqm' ? usd2(x) : usd0(x);
const riPct = x => x == null ? '<span class="plabel">not enough history yet</span>' : `<span class="chg ${x > 0 ? 'up' : x < 0 ? 'down' : 'flat'}">${sgn(x)}</span>`;
const riKind = { High: 'reported', Medium: 'info', Low: 'warn', Insufficient: '' };

function riPopup(a, s) {
  const word = s.method === 'avg' ? 'average' : 'median', src = `<a href="${esc(ri.data.source_url)}" target="_blank" rel="noopener">${esc(ri.data.source)}</a>`;
  const head = `<div class="rent-pop"><b>${esc(a.name)}</b><span>${esc([a.district, a.governorate].filter((x, i, l) => x && x !== a.name && l.indexOf(x) === i).join(', '))}</span>`;
  if (a.avg == null) {
    const region = riAreas('d', Object.assign({}, s, { max: Infinity })).find(d => d.key === 'd:' + a.district);
    return `${head}<dl><dt>Status</dt><dd><b>Insufficient data</b></dd><dt>Observations</dt><dd>${a.n} (at least ${ri.lib.COVERAGE.low} needed)</dd></dl>${region && region.avg != null ? `<small>For reference, the whole ${esc(a.district)} district: ${usd2(region.rate)}/m² ${word}, from ${region.n} homes.</small>` : ''}</div>`;
  }
  const row = (k, v) => `<dt>${k}</dt><dd>${v}</dd>`;
  // the same rate split by type and bedrooms, where a group has enough homes of its own
  const split = [['Apartments', x => x.type === 0], ['Houses', x => x.type === 1], ['1 bedroom', x => x.beds === 1], ['2 bedrooms', x => x.beds === 2], ['3 bedrooms', x => x.beds === 3], ['4+ bedrooms', x => x.beds >= 4]]
    .map(([n, f]) => [n, ri.lib.profile(a.rows.filter(f))]).filter(([, g]) => g.avg != null && g.n < a.n).map(([n, g]) => row(n, `${usd2(g[s.method])}/m² (${g.n})`)).join('');
  return `${head}<dl>${s.size ? row(`Estimate, ${s.size} m²`, `<b>${usd0(a.month)}</b>/month`) : ''}${row('Average', `${usd2(a.avg)}/m²`)}${row('Median', `${usd2(a.median)}/m²`)}
    ${row('Typical range', `${usd2(a.lo)} – ${usd2(a.hi)}/m²`)}${row('Observations', `${a.n}${a.similar ? ` (${a.used} of similar size set the rate)` : ''}`)}${split}${row('30-day change', riPct(a.d30))}${row('90-day change', riPct(a.d90))}
    ${row('Sample coverage', a.coverage)}${row('Source', src)}${row('Updated', when(ri.data.last_success))}</dl><small>Advertised asking rents, not signed contracts. ${s.size ? `Estimate = ${s.size} m² × ${word} rent per m².` : ''}</small></div>`;
}

function drawRents() {
  const s = riState();
  $('#lb-r-size').setAttribute('aria-invalid', !s.size);
  if (!ri.data) return;
  riTiles(s); riMap(s); riTable(s);
}
function riTiles(s) {
  const rows = ri.data.rows.filter(r => (s.type === '' || r[6] === +s.type) && (s.bed === '' || (s.bed === '4' ? r[5] >= 4 : r[5] === +s.bed)));
  const lb0 = ri.lib.profile(rows.map(r => ({ rent: r[3], sqm: r[4] }))), priced = riAreas('p', Object.assign({}, s, { max: Infinity })).filter(a => a.avg != null);
  const top = priced.slice().sort((a, b) => b.n - a.n)[0], d = ri.data;
  const tile = (k, v, t = '') => `<div class="lb-avg"><small>${k}</small><b>${v}</b>${t ? `<span>${t}</span>` : ''}</div>`;
  $('#lb-ri-tiles').innerHTML = tile('Areas with a price', priced.length, `of ${ri.places.length.toLocaleString('en-US')} places in Lebanon`) + tile('Governorates with data', `${riAreas('g', Object.assign({}, s, { max: Infinity })).filter(a => a.avg != null).length} of ${new Set(ri.places.map(p => p.governorate)).size}`) +
    tile('Rental observations', rows.length.toLocaleString('en-US'), 'duplicates removed') + tile('Average, all observations', lb0.avg ? `${usd2(lb0.avg)}/m²` : '–') + tile('Median, all observations', lb0.median ? `${usd2(lb0.median)}/m²` : '–') +
    tile('Data sources', '1', esc(d.source)) + tile('Last refresh', when(d.last_success), d.source_reported ? `source dated ${longDay(d.source_reported)}` : '') + tile('Next refresh', when(d.next_refresh), 'about every 48 hours');
  const share = top && rows.length ? Math.round(top.n / rows.length * 100) : 0;
  $('#lb-ri-skew').textContent = share >= 30 ? `${share}% of the observations are in ${top.name}, so the two "all observations" figures mostly reflect ${top.name}, not Lebanon as a whole. Compare areas instead.` : '';
  const late = Date.now() - Date.parse(d.last_success) > 4 * 864e5;
  $('#lb-ri-warn').innerHTML = d.error || late ? `<p class="tm-warn"><svg class="ico"><use href="#i-alert"/></svg><span>The latest refresh did not succeed${d.error ? ` (${esc(d.error)})` : ''}. These are the last validated prices, from ${when(d.last_success)}.</span></p>` : '';
}
function riMap(s) {
  const L = window.L;
  if (!lb.map || !L || !ri.data) return;
  const z = lb.map.getZoom(), level = riLevel(z), areas = riAreas(level, s), box = lb.map.getBounds().pad(0.1), taken = [];
  lb.layer.clearLayers(); ri.marks.clear();
  const add = (a, html, extra) => ri.marks.set(a.key, L.marker([a.lat, a.lon], Object.assign({ icon: L.divIcon({ className: 'rent-pin-wrap', iconSize: null, html }) }, extra)).bindPopup(() => riPopup(a, riState()), { minWidth: 260, maxWidth: 320 }).addTo(lb.layer));
  // best-covered areas first; a label that would overlap another becomes a dot until you zoom in
  for (const a of areas.filter(a => a.value != null).sort((a, b) => b.n - a.n)) {
    if (!box.contains([a.lat, a.lon])) continue;
    const text = riShow(a.value, s), w = Math.max(a.name.length * 5.6, text.length * 8.5) / 2 + 12, p = lb.map.latLngToContainerPoint([a.lat, a.lon]);
    const free = !taken.some(t => Math.abs(t.x - p.x) < t.w + w && Math.abs(t.y - p.y) < 40);
    if (free) taken.push({ x: p.x, y: p.y, w });
    add(a, free ? `<div class="rent-pill area${a.coverage === 'Low' ? ' approx' : ''}"><b>${text}</b><span>${esc(a.name)}</span></div>` : '<div class="rent-dot"></div>', { title: `${a.name}: ${text}`, riseOnHover: true, zIndexOffset: 500 });
  }
  if (level === 'p') {
    const known = new Map(areas.map(a => [a.key, a]));
    for (const p of ri.places) {
      const k = 'p:' + p.id, a = known.get(k);
      if ((a ? a.avg != null : z < 13) || !box.contains([p.lat, p.lon])) continue;
      add(a || riArea('p', p.id, [], s), '<div class="rent-dot none"></div>', { title: `${p.name}: insufficient data`, keyboard: false });
    }
  }
  $('#lb-map-key').hidden = false;
  const n = areas.filter(a => a.value != null).length;
  $('#lb-map-msg').hidden = n > 0;
  $('#lb-map-msg').innerHTML = s.size ? '<b>No area has enough data</b>Try a wider filter, or zoom out for districts.' : '<b>Enter a size</b>Use a size between 20 and 800 m².';
  $('#lb-map-count').hidden = false;
  $('#lb-map-count').textContent = `${n} ${level === 'p' ? 'area' : level === 'd' ? 'district' : 'governorate'}${n === 1 ? '' : 's'} · ${s.method === 'avg' ? 'average' : 'median'} ${s.show === 'sqm' ? 'rent per m²' : s.size ? `rent for ${s.size} m²` : ''}`;
}
const RI_COLS = [['name', 'Location'], ['district', 'District'], ['avg', 'Average / m²'], ['median', 'Median / m²'], ['month', 'Estimate'], ['lo', 'Typical range / m²'], ['n', 'Observations'], ['d30', '30-day change'], ['coverage', 'Coverage'], ['upd', 'Updated']];
function riTable(s) {
  const q = $('#lb-r-find').value.trim().toLowerCase(), areas = riAreas('p', s), have = new Set(areas.map(a => a.key));
  let rows = areas;
  if (q) {
    const hit = p => [p.name, p.district, p.governorate, ...(p.also || [])].some(x => x && x.toLowerCase().includes(q));
    rows = areas.filter(a => hit(ri.place.get(+a.key.slice(2)))).concat(s.max === Infinity ? ri.places.filter(p => hit(p) && !have.has('p:' + p.id)).slice(0, 60).map(p => riArea('p', p.id, [], s)) : []);
  }
  const col = ri.sort === 'coverage' || ri.sort === 'upd' ? 'n' : ri.sort;
  rows.sort((a, b) => (a.avg == null) - (b.avg == null) || (a[col] == null) - (b[col] == null) || (typeof a[col] === 'string' ? a[col].localeCompare(b[col]) : a[col] - b[col]) * ri.dir || b.n - a.n);
  $('#lb-rent-table').innerHTML = `<thead><tr>${RI_COLS.map(([k, n], i) => `<th scope="col"${i > 1 && i < 8 ? ' class="num"' : ''} aria-sort="${ri.sort === k ? (ri.dir > 0 ? 'ascending' : 'descending') : 'none'}"><button type="button" data-sort="${k}">${k === 'month' && s.size ? `${s.size} m² / month` : n}</button></th>`).join('')}</tr></thead><tbody>${
    rows.map(a => `<tr${a.avg == null ? ' class="ri-none"' : ''}><th scope="row"><button type="button" class="ri-go" data-area="${a.key}">${esc(a.name)}</button></th><td>${esc(a.district)}</td>${a.avg == null
      ? `<td colspan="4" class="plabel">Insufficient data</td>` : `<td class="num">${usd2(a.avg)}</td><td class="num">${usd2(a.median)}</td><td class="num"><b>${usd0(a.month)}</b></td><td class="num">${usd2(a.lo)} – ${usd2(a.hi)}</td>`}
      <td class="num">${a.n}</td><td class="num">${a.d30 == null ? '–' : riPct(a.d30)}</td><td><span class="kind ${riKind[a.coverage]}">${a.coverage}</span></td><td>${a.n ? new Date(ri.data.last_success).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : '–'}</td></tr>`).join('')
      || `<tr><td colspan="10" class="empty"><b>No location found</b>Check the spelling or widen the filters.</td></tr>`}</tbody>`;
}

async function initRentMap() {
  const local = u => fetch(u).then(r => r.ok ? r.json() : null).catch(() => null);
  try {
    const [lib, data, hist, osm] = await Promise.all([import(new URL('scripts/rent-index/lib.mjs', document.baseURI).href), lbJson('rent-index/index.json'), lbJson('rent-index/history.json'), local('config/lebanon-places.json')]);
    if (!data || !osm) throw new Error('The rent data could not be loaded. Check your connection and reload.');
    Object.assign(ri, { lib, data, hist: hist || {}, places: lib.gazetteer(osm.places), centre: new Map() });
    for (const p of ri.places) { ri.place.set(p.id, p); ri.gov.set(p.district, p.governorate); }
    // a region's marker sits at the middle of its own places
    for (const [lvl, f] of [['d', 'district'], ['g', 'governorate']]) for (const name of new Set(ri.places.map(p => p[f]))) {
      const l = ri.places.filter(p => p[f] === name);
      ri.centre.set(lvl + name, { name, governorate: l[0].governorate, lat: lib.mean(l.map(p => p.lat)), lon: lib.mean(l.map(p => p.lon)) });
    }
  } catch (e) { $('#lb-map-msg').hidden = false; $('#lb-map-msg').textContent = e.message; }
  ['#lb-r-type', '#lb-r-bed', '#lb-r-max'].forEach(q => $(q).addEventListener('change', drawRents));
  $('#lb-r-size').addEventListener('input', drawRents);
  $('#lb-rent-f').addEventListener('submit', e => e.preventDefault());
  $('#lb-r-find').addEventListener('input', () => ri.data && riTable(riState()));
  ['#lb-r-method', '#lb-r-show'].forEach(q => $(q).addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    $$('button', $(q)).forEach(x => x.setAttribute('aria-pressed', x === b)); drawRents();
  }));
  $('#lb-rent-table').addEventListener('click', e => {
    const sort = e.target.closest('[data-sort]');
    if (sort) { const k = sort.dataset.sort; ri.dir = ri.sort === k ? -ri.dir : ['name', 'district'].includes(k) ? 1 : -1; ri.sort = k; riTable(riState()); $(`#lb-rent-table [data-sort="${k}"]`).focus(); return; }
    const go = e.target.closest('tr') && $('[data-area]', e.target.closest('tr')); if (!go || !lb.map) return;
    const p = ri.place.get(+go.dataset.area.slice(2));
    lb.map.closePopup(); lb.map.setView([p.lat, p.lon], 14, { animate: false }); riMap(riState());
    $('#lb-map').scrollIntoView({ block: 'center' });
    const m = ri.marks.get(go.dataset.area); if (m) m.openPopup();
  });
  try {
    await loadLeaflet();
    const L = window.L;
    lb.map = L.map('lb-map', { scrollWheelZoom: true, minZoom: 8, maxZoom: 18, maxBounds: [[32.6, 34.6], [35.1, 37.1]] }).setView([33.885, 35.55], 12);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { subdomains: 'abc', maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors' }).addTo(lb.map);
    lb.layer = L.layerGroup().addTo(lb.map);
    // an opened popup pans the map; redrawing then would close it, so the redraw waits until it is closed
    const redraw = () => { if (!ri.pop) riMap(riState()); };
    lb.map.on('moveend', redraw).on('zoomstart', () => lb.map.closePopup()).on('popupopen', () => { ri.pop = true; }).on('popupclose', () => { ri.pop = false; setTimeout(redraw, 0); });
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
  lb.data = await lbJson('lebanon.json');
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
