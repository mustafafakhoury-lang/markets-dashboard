{
'use strict';
const { store, settings, mapSymbol } = Data;
const { analyse, fmt, buyShare } = Ind;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const dark = () => { const t = document.documentElement.dataset.theme; return t ? t === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches; };
const hhmm = t =>new Date(t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
const APP_VERSION = '21';
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------------------------------------------------------------- assets
// Suggestions for the "add a symbol" boxes: [TradingView symbol, name, type, extra search words]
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
const label = w => w.name || w.tv.split(':').pop();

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
const THEME_COLOR = { dark: '#0B111B', light: '#FAFAF8' };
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
const VIEWS = ['overview', 'markets', 'signals', 'news', 'lebanon', 'setup'];
const SUBS = {
  markets: { pressure: 's-mk-pressure', prices: 's-mk-prices', chart: 's-mk-chart', labels: 's-mk-labels' },
  lebanon: { top: 'v-lebanon', rate: 's-lb-rate', gold: 's-lb-metals', bars: 's-lb-bars', jewellery: 's-lb-calc', calc: 's-lb-calc', fuel: 's-lb-fuel', rent: 's-lb-rent' },
};
const inited = new Set();
const INIT = {};
let current = '';
function route() {
  const [h, sub] = location.hash.slice(1).split('/'), id = VIEWS.includes(h) ? h : 'overview', changed = id !== current;
  current = id;
  if (changed) {
    for (const v of VIEWS) $('#v-' + v).hidden = v !== id;
    $$('[data-tab]').forEach(a => { if (a.dataset.tab === id) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  }
  if (!inited.has(id)) { inited.add(id); INIT[id] && INIT[id](); }
  if (changed) {
    redrawStale();
    if (id === 'lebanon') { if (lb.map) setTimeout(() => lb.map.invalidateSize(), 0); if (lb.gold) lbPrices(); }
  }
  const target = sub && sub !== 'top' && SUBS[id] && document.getElementById(SUBS[id][sub]);
  if (target) {
    target.scrollIntoView({ behavior: changed || calm() ? 'auto' : 'smooth' });
    // content above may still be loading on a first visit: settle once it has
    if (changed) setTimeout(() => target.scrollIntoView(), 900);
  } else if (changed || sub === 'top') window.scrollTo({ top: 0, behavior: changed || calm() ? 'auto' : 'smooth' });
}
const go = h => { if (location.hash === h) route(); else location.hash = h; };
addEventListener('hashchange', route);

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
  const timeNote = `Updated ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}.`;
  // crypto: real taker buy vs sell volume
  try {
    const all = await Promise.all(COINS.map(c => Data.hourly(c + 'USDT').catch(() => null)));
    const ok = all.filter(Boolean);
    if (!ok.length) throw new Error('Binance unreachable');
    meterState.crypto = setMeter('m-crypto', windowsFrom(ok, [['1 hour', 1], ['4 hours', 4], ['24 hours', 24, true]]),
      `Share of spot volume where buyers took the offer, across ${ok.length} large coins on Binance. ${timeNote}`, 'reported');
  } catch {
    const okx = (await Promise.all(COINS.map(c => Data.candles(`BINANCE:${c}USDT`, '1h', 24).catch(() => null)))).filter(Boolean);
    meterState.crypto = okx.length
      ? setMeter('m-crypto', windowsFrom(okx, [['1 hour', 1], ['4 hours', 4], ['24 hours', 24, true]]), `Binance could not be reached, so this is close location on hourly bars of ${okx.length} large coins on OKX. ${timeNote}`, 'estimated')
      : setMeter('m-crypto', [], 'Could not reach a crypto data source. Check your connection.');
  }
  // stocks and metals: futures markets that track them
  const hlSet = async ids => (await Promise.all(ids.map(s => Data.candles(s, '1h', 24).catch(() => null)))).filter(Boolean);
  const HL_WIN = [['1 hour', 1], ['4 hours', 4], ['24 hours', 24, true]];
  const HL_NOTE = 'futures markets that trade around the clock and track the real prices; the volume is traded there, not on the exchange.';
  {
    const hl = await hlSet(['FOREXCOM:SPXUSD', 'FOREXCOM:NSXUSD']);
    meterState.stocks = hl.length
      ? setMeter('m-stocks', windowsFrom(hl, HL_WIN), `Close location on hourly bars of the S&P 500 and Nasdaq 100 in ${HL_NOTE} ${timeNote}`, 'estimated')
      : setMeter('m-stocks', [], 'Could not reach the stock data source. Check your connection.');
  }
  {
    const hl = await hlSet(['OANDA:XAUUSD', 'OANDA:XAGUSD']);
    if (hl.length) meterState.metals = setMeter('m-metals', windowsFrom(hl, HL_WIN), `Close location on hourly bars of gold and silver in ${HL_NOTE} ${timeNote}`, 'estimated');
    else {
      try {
        const paxg = await Data.hourly('PAXGUSDT');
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

// ---------------------------------------------------------------- live quotes: one poll feeds the tape and the price table
const TAPE = ['FOREXCOM:SPXUSD', 'FOREXCOM:NSXUSD', 'OANDA:XAUUSD', 'OANDA:XAGUSD', 'OANDA:WTICOUSD', 'BINANCE:BTCUSDT', 'BINANCE:ETHUSDT', 'FX:EURUSD'];
const quotes = {}; // symbol -> {p: price, chg: 24-hour change in %}, or null when there is no free source
let quotesAt = 0, quotesBad = false;
const pct = x => x == null || !isFinite(x) ? '<span class="plabel">–</span>' : `<span class="chg ${x > 0 ? 'up' : x < 0 ? 'down' : 'flat'}">${(x > 0 ? '+' : '') + x.toFixed(2)}%</span>`;
async function loadQuotes() {
  const r = await Data.quotes([...new Set(TAPE.concat(mktOn() ? picks : []))]);
  Object.assign(quotes, r.prices);
  quotesBad = r.failed;
  if (!r.failed) quotesAt = Date.now();
  $('#tape').innerHTML = TAPE.filter(s => quotes[s]).map(s => `<span><b>${esc(assetName(s))}</b>${fmt(quotes[s].p)}${pct(quotes[s].chg)}</span>`).join('');
  if (mkt) drawPrices();
  drawSnap();
}

// ---------------------------------------------------------------- Overview: live prices
// The filter form decides which assets the price table shows. picks = exchange:ticker symbols, saved as mp-prices.
const PRICE_GROUPS = [
  ['Indices', [['FOREXCOM:SPXUSD', 'S&P 500'], ['FOREXCOM:NSXUSD', 'Nasdaq 100'], ['OANDA:JP225USD', 'Japan 225']]],
  ['Stocks', [['NASDAQ:NVDA', 'Nvidia'], ['NASDAQ:AAPL', 'Apple'], ['NASDAQ:MSFT', 'Microsoft'], ['NASDAQ:AMZN', 'Amazon'], ['NASDAQ:GOOGL', 'Alphabet'], ['NASDAQ:META', 'Meta'], ['NASDAQ:TSLA', 'Tesla'], ['NASDAQ:NFLX', 'Netflix']]],
  ['Metals', [['OANDA:XAUUSD', 'Gold'], ['OANDA:XAGUSD', 'Silver'], ['OANDA:XPTUSD', 'Platinum'], ['OANDA:XPDUSD', 'Palladium'], ['OANDA:XCUUSD', 'Copper']]],
  ['Energy', [['OANDA:WTICOUSD', 'US crude oil'], ['OANDA:BCOUSD', 'Brent oil'], ['OANDA:NATGASUSD', 'Natural gas']]],
  ['Crypto', [['BINANCE:BTCUSDT', 'Bitcoin'], ['BINANCE:ETHUSDT', 'Ethereum'], ['BINANCE:SOLUSDT', 'Solana'], ['BINANCE:XRPUSDT', 'XRP'], ['BINANCE:BNBUSDT', 'BNB']]],
  ['Currencies', [['FX:EURUSD', 'Euro / Dollar'], ['FX:GBPUSD', 'Pound / Dollar'], ['FX:USDJPY', 'Dollar / Yen']]],
];
const PRICE_ALL = PRICE_GROUPS.flatMap(g => g[1]);
const PRICE_DEFAULT = ['FOREXCOM:SPXUSD', 'FOREXCOM:NSXUSD', 'NASDAQ:NVDA', 'NASDAQ:AAPL', 'OANDA:XAUUSD', 'OANDA:XAGUSD', 'OANDA:WTICOUSD', 'BINANCE:BTCUSDT'];
const PRICE_GONE = ['FOREXCOM:DJI', 'SSE:000001', 'HSI:HSI', 'CAPITALCOM:DXY', 'FX:USDCNH']; // offered before, no free source
const assetName = s => (PRICE_ALL.concat(CATALOG).find(x => x[0] === s) || [0, s.split(':').pop()])[1];
// first visit after the watchlist was retired: start from the assets saved there
const savedPicks = store.get('mp-prices', null) || (store.get('mp-watchlist', null) || []).map(w => w.tv);
let picks = Array.isArray(savedPicks) && (savedPicks.length || store.get('mp-prices', null)) ? savedPicks.filter(s => typeof s === 'string' && !PRICE_GONE.includes(s)) : PRICE_DEFAULT.slice();
const priceGroups = () => {
  const own = picks.filter(s => !PRICE_ALL.some(x => x[0] === s)).map(s => [s, assetName(s)]);
  return own.length ? PRICE_GROUPS.concat([['Added by you', own]]) : PRICE_GROUPS;
};
// Suggestions without a free data source are left out of the "add" lists.
const noData = new Set();
const noDataReady = Data.uncovered(CATALOG.map(p => p[0])).then(l => l.forEach(s => noData.add(s)));
function drawPriceForm() {
  const groups = priceGroups(), sel = $('#as-pick'), cur = sel.value;
  $('#px-groups').innerHTML = groups.map(([g, items]) => {
    const all = items.every(x => picks.includes(x[0]));
    return `<fieldset><legend>${g}<button type="button" class="px-all" data-group="${g}" aria-label="${all ? 'Clear' : 'Select all'} ${g}">${all ? 'Clear' : 'All'}</button></legend>
      <div>${items.map(([s, n]) => `<button type="button" class="scn-pick" data-px="${esc(s)}" aria-pressed="${picks.includes(s)}">${esc(n)}</button>`).join('')}</div></fieldset>`;
  }).join('');
  $('#px-count').textContent = `${picks.length} shown`;
  drawPxCats();
  sel.innerHTML = groups.map(([g, items]) => `<optgroup label="${g}">${items.map(([s, n]) => `<option value="${esc(s)}">${esc(n)}</option>`).join('')}</optgroup>`).join('');
  if (groups.some(g => g[1].some(x => x[0] === cur))) sel.value = cur;
  else if (cur) drawAsset(); // the asset on the chart was removed
}
const past = {}; // symbol -> [close 7 days ago, close 30 days ago]
async function loadPast() {
  await Promise.all(picks.map(async s => {
    try { const { bars } = await Data.daily(s); past[s] = [7, 30].map(n => bars.length > n ? bars[bars.length - 1 - n].c : null); } catch { past[s] = [null, null]; }
  }));
  drawPrices();
}
function drawPrices() {
  const t = $('#px-table'), focus = document.activeElement && document.activeElement.dataset.asset, cur = $('#as-pick').value;
  $('#px-upd').textContent = !quotesAt && !quotesBad ? 'Loading…' : quotesBad ? `Some prices could not update${quotesAt ? `; last full update ${hhmm(quotesAt)}` : ''}` : `Updated ${new Date(quotesAt).toLocaleTimeString()}`;
  t.tBodies[0].innerHTML = priceGroups().map(([g, items]) => [g, items.filter(x => picks.includes(x[0]))]).filter(g => g[1].length && (!pxCat || g[0] === pxCat)).map(([g, items]) => `<tr class="px-g"><th colspan="5" scope="colgroup">${g}</th></tr>` + items.map(([s, n]) => {
    const q = quotes[s], m = past[s] || [], move = c => q && c ? (q.p / c - 1) * 100 : null;
    return `<tr data-row="${esc(s)}"${s === cur ? ' class="on"' : ''}><td><button type="button" data-asset="${esc(s)}" aria-label="${esc(n)}: show chart and gauge">${esc(n)}</button></td>` +
      (q === null ? '<td colspan="4" class="num plabel">No free price for this asset</td></tr>' : `<td class="num"><b>${q ? fmt(q.p) : '–'}</b></td><td class="num">${pct(q && q.chg)}</td><td class="num">${pct(move(m[0]))}</td><td class="num px-30">${pct(move(m[1]))}</td></tr>`);
  }).join('')).join('') || (pxCat ? `<tr><td colspan="5" class="empty"><b>Nothing chosen in ${esc(pxCat)}</b>Add some under “Choose what to see”, or show all categories.</td></tr>` : '<tr><td colspan="5" class="empty"><b>Nothing selected</b>Pick what you want to see in the filter.</td></tr>');
  if (focus) { const b = $(`#px-table [data-asset="${focus}"]`); if (b) b.focus(); }
  const q = quotes[cur]; $('#as-price').innerHTML = q ? `<b>${fmt(q.p)}</b>${pct(q.chg)}<small>24 hours</small>` : '';
}
let pxCat = '';
function drawPxCats() {
  const names = priceGroups().map(g => g[0]);
  if (pxCat && !names.includes(pxCat)) pxCat = '';
  $('#px-cats').innerHTML = [['', 'All']].concat(names.map(n => [n, n])).map(([k, n]) => `<button type="button" data-cat="${esc(k)}" aria-pressed="${k === pxCat}">${esc(n)}</button>`).join('');
}
function setPicks(next, focus) {
  picks = next; store.set('mp-prices', picks);
  drawPriceForm(); drawPrices();
  if (focus && $(focus)) $(focus).focus();
  loadQuotes(); loadPast();
}
function initPrices() {
  $('#px').open = innerWidth > 1024;
  noDataReady.then(() => { $('#px-list').innerHTML = CATALOG.filter(p => !noData.has(p[0])).map(p => `<option value="${esc(p[1])}">${esc(p[0].split(':')[1])}</option>`).join(''); });
  drawPriceForm(); drawPrices(); loadPast();
  setInterval(() => { if (!document.hidden && mktOn()) loadPast(); }, 30 * 60e3);
  $('#px-groups').addEventListener('click', e => {
    const one = e.target.closest('[data-px]'), all = e.target.closest('[data-group]');
    if (one) { const s = one.dataset.px; setPicks(picks.includes(s) ? picks.filter(x => x !== s) : picks.concat(s), `[data-px="${s}"]`); }
    if (all) {
      const ids = priceGroups().find(g => g[0] === all.dataset.group)[1].map(x => x[0]), rest = picks.filter(s => !ids.includes(s));
      setPicks(ids.every(s => picks.includes(s)) ? rest : rest.concat(ids), `[data-group="${all.dataset.group}"]`);
    }
  });
  $('#px-reset').addEventListener('click', () => setPicks(PRICE_DEFAULT.slice()));
  $('#px-form').addEventListener('submit', async e => {
    e.preventDefault();
    const text = $('#px-sym').value.trim(), up = text.toUpperCase().replace(/\s+/g, ''), err = $('#px-err');
    if (!up) { err.textContent = 'Type a name or ticker, like Netflix or ADA.'; return; }
    const hit = PRICE_ALL.concat(CATALOG).find(x => x[0] === up || x[0].split(':')[1] === up || x[1].toLowerCase() === text.toLowerCase());
    const tries = hit ? [hit[0]] : up.includes(':') ? [up] : [`NASDAQ:${up}`, `BINANCE:${up}USDT`];
    err.textContent = 'Checking…';
    const r = await Data.quotes(tries), s = tries.find(x => r.prices[x]);
    err.textContent = s ? picks.includes(s) ? `${assetName(s)} is already shown.` : '' : r.failed ? 'Could not check that right now. Try again.' : `There is no free price for “${text}”.`;
    if (err.textContent) return;
    $('#px-sym').value = ''; setPicks(picks.concat(s));
  });
  $('#px-table').addEventListener('click', e => {
    const tr = e.target.closest('[data-row]'); if (!tr) return;
    $('#as-pick').value = tr.dataset.row; drawAsset();
    $('#as-card').scrollIntoView({ block: 'nearest' });
  });
}

// ---------------------------------------------------------------- Overview: chart and buy/sell gauge of one asset
const RANGES = { '1D': ['5m', 288], '1W': ['1h', 168], '1M': ['4h', 180], '3M': ['1d', 90], '1Y': ['1d', 365] };
const asRange = () => $('#as-range [aria-pressed=true]').dataset.v, asFrame = () => $('#as-frame [aria-pressed=true]').dataset.v;
let chartBars = null;
function drawAsset() { drawPrices(); loadChart(); loadGauge(); }
async function loadChart() {
  const s = $('#as-pick').value, range = asRange(), box = $('#as-chart'), mine = () => s === $('#as-pick').value && range === asRange();
  chartBars = null; box.innerHTML = '<p class="as-msg">Loading chart…</p>'; $('#as-move').innerHTML = '';
  try {
    const bars = await Data.candles(s, ...RANGES[range]);
    if (mine()) { chartBars = bars; drawChart(); }
  } catch { if (mine()) box.innerHTML = '<p class="as-msg">The chart could not load. Check your connection.</p>'; }
}
function drawChart() {
  const bars = chartBars, box = $('#as-chart'), W = box.clientWidth, H = box.clientHeight;
  if (!bars || bars.length < 2 || !W) return;
  const range = asRange(), name = assetName($('#as-pick').value), cs = bars.map(b => b.c), lo = Math.min(...cs), hi = Math.max(...cs), pad = (hi - lo || hi * 0.01) * 0.08;
  const R = 66, T = 10, B = 26, x = i => i / (bars.length - 1) * (W - R - 6) + 3, y = v => T + (hi + pad - v) / (hi - lo + 2 * pad || 1) * (H - T - B);
  const when = (t, full) => new Date(t).toLocaleString(undefined, range === '1D' ? { hour: '2-digit', minute: '2-digit' } : full && range !== '3M' && range !== '1Y' ? { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' } : range === '1Y' ? { month: 'short', year: full ? 'numeric' : undefined, day: full ? 'numeric' : undefined } : { month: 'short', day: 'numeric' });
  const line = cs.map((c, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(c).toFixed(1)}`).join(''), n = bars.length - 1, move = (cs[n] / cs[0] - 1) * 100;
  const grid = [0, 1, 2, 3].map(k => lo + (hi - lo) * k / 3), ticks = W < 480 ? [0.1, 0.5, 0.9] : [0.06, 0.28, 0.5, 0.72, 0.94];
  $('#as-move').innerHTML = `${pct(move)} <span class="meta">over ${{ '1D': '1 day', '1W': '1 week', '1M': '1 month', '3M': '3 months', '1Y': '1 year' }[range]}</span>`;
  box.innerHTML = `<svg width="${W}" height="${H}" tabindex="0" role="img" aria-label="${esc(name)}: from ${fmt(cs[0])} to ${fmt(cs[n])}, lowest ${fmt(lo)}, highest ${fmt(hi)}. Use the arrow keys to read each point.">
    ${grid.map(v => `<line class="g" x1="0" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text x="${W - R + 8}" y="${y(v) + 4}">${fmt(v)}</text>`).join('')}
    ${ticks.map(f => { const i = Math.round(f * n); return `<text x="${x(i)}" y="${H - 6}" text-anchor="middle">${when(bars[i].t)}</text>`; }).join('')}
    <path class="a" d="${line}L${x(n)} ${H - B}L${x(0)} ${H - B}Z"/><path class="l" d="${line}"/><circle class="d" cx="${x(n)}" cy="${y(cs[n])}" r="4"/>
    <g class="h" visibility="hidden"><line y1="${T}" y2="${H - B}"/><circle r="5"/></g></svg><div class="as-tip" hidden></div>`;
  const svg = $('svg', box), h = $('.h', svg), tip = $('.as-tip', box);
  let at = n;
  const show = i => {
    at = Math.max(0, Math.min(n, i)); const px = x(at);
    h.setAttribute('visibility', 'visible'); $('line', h).setAttribute('x1', px); $('line', h).setAttribute('x2', px); $('circle', h).setAttribute('cx', px); $('circle', h).setAttribute('cy', y(cs[at]));
    tip.hidden = false; tip.innerHTML = `<b>${fmt(cs[at])}</b><span>${when(bars[at].t, true)}</span>`;
    tip.style.left = Math.min(Math.max(px - tip.offsetWidth / 2, 0), W - tip.offsetWidth) + 'px';
  };
  const hide = () => { h.setAttribute('visibility', 'hidden'); tip.hidden = true; };
  svg.addEventListener('pointermove', e => show(Math.round((e.clientX - svg.getBoundingClientRect().left - 3) / (W - R - 6) * n)));
  svg.addEventListener('pointerleave', hide); svg.addEventListener('blur', hide);
  svg.addEventListener('keydown', e => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) { e.preventDefault(); show(at + d * (e.shiftKey ? 10 : 1)); } });
}
async function loadGauge() {
  const s = $('#as-pick').value, frame = asFrame(), box = $('#as-gauge'), mine = () => s === $('#as-pick').value && frame === asFrame();
  box.innerHTML = '<p class="as-msg">Reading indicators…</p>';
  let r = null;
  try { r = Ind.rating(await Data.candles(s, frame, 300)); } catch { /* shown below */ }
  if (!mine()) return;
  if (!r) { box.innerHTML = '<p class="as-msg">Not enough data for the gauge.</p>'; return; }
  const pt = (deg, rad) => { const a = Math.PI * (1 - deg / 180); return `${(110 + rad * Math.cos(a)).toFixed(1)} ${(108 - rad * Math.sin(a)).toFixed(1)}`; };
  // each verdict gets an equal slice; the needle sits inside the slice of its own verdict
  const cuts = [-1, -0.5, -0.1, 0.1, 0.5, 1], k = r.level, f = (r.score - cuts[k]) / (cuts[k + 1] - cuts[k]), deg = (k + Math.min(Math.max(f, 0.08), 0.92)) * 36;
  box.innerHTML = `<svg viewBox="0 0 220 118" aria-hidden="true">${['s2', 's1', 'n', 'b1', 'b2'].map((c, i) => `<path class="${c}${i === k ? ' on' : ''}" d="M${pt(i * 36 + 1.5, 92)}A92 92 0 0 1 ${pt((i + 1) * 36 - 1.5, 92)}"/>`).join('')}
    <path class="ndl" d="M110 108L${pt(deg, 70)}"/><circle cx="110" cy="108" r="6"/></svg>
    <p class="as-word ${k > 2 ? 'up' : k < 2 ? 'down' : 'flat'}">${k > 2 ? '▲ ' : k < 2 ? '▼ ' : '● '}${r.word}</p>
    <dl><div><dt>Sell</dt><dd>${r.sell}</dd></div><div><dt>Neutral</dt><dd>${r.neutral}</dd></div><div><dt>Buy</dt><dd>${r.buy}</dd></div></dl>`;
}
function initAsset() {
  $('#as-pick').addEventListener('change', drawAsset);
  for (const [id, load] of [['#as-range', loadChart], ['#as-frame', loadGauge]]) $(id).addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    $$('button', $(id)).forEach(x => x.setAttribute('aria-pressed', x === b)); load();
  });
  let w = 0;
  new ResizeObserver(() => { const now = $('#as-chart').clientWidth; if (now && now !== w) { w = now; drawChart(); } }).observe($('#as-chart'));
  drawAsset();
}

// ---------------------------------------------------------------- Overview: market snapshot
const SNAP = [['FOREXCOM:SPXUSD', 'S&P 500'], ['FOREXCOM:NSXUSD', 'Nasdaq 100'], ['OANDA:XAUUSD', 'Gold'], ['OANDA:XAGUSD', 'Silver'], ['OANDA:WTICOUSD', 'US crude oil'], ['BINANCE:BTCUSDT', 'Bitcoin'], ['FX:EURUSD', 'Euro / Dollar']];
const snapBars = {}; // symbol -> last 30 daily closes, or null when they could not load
async function loadSnapBars() {
  await Promise.all(SNAP.map(async ([s]) => { try { const { bars } = await Data.daily(s); snapBars[s] = bars.slice(-30).map(b => b.c); } catch { snapBars[s] = null; } }));
  drawSnap();
}
function spark(cs, cls = '') {
  if (!cs || cs.length < 2) return '';
  const lo = Math.min(...cs), hi = Math.max(...cs), x = i => (i / (cs.length - 1) * 116 + 2).toFixed(1), y = v => (34 - (v - lo) / (hi - lo || 1) * 30).toFixed(1);
  return `<svg class="spark ${cls}" viewBox="0 0 120 36" preserveAspectRatio="none" aria-hidden="true"><path d="${cs.map((c, i) => (i ? 'L' : 'M') + x(i) + ' ' + y(c)).join('')}"/><circle cx="${x(cs.length - 1)}" cy="${y(cs[cs.length - 1])}" r="2.4"/></svg>`;
}
// New York Stock Exchange regular hours, 9:30 to 16:00 New York time, with its published 2026-2027 holidays and early closes.
const NYSE_OFF = { 2026: ['01-01', '01-19', '02-16', '04-03', '05-25', '06-19', '07-03', '09-07', '11-26', '12-25'], 2027: ['01-01', '01-18', '02-15', '03-26', '05-31', '06-18', '07-05', '09-06', '11-25', '12-24'] };
const NYSE_HALF = ['2026-11-27', '2026-12-24', '2027-11-26'];
function usMarket(now = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(now).map(x => [x.type, x.value]));
  const off = NYSE_OFF[p.year];
  if (!off) return null; // no calendar loaded for this year: say nothing rather than guess
  const md = `${p.month}-${p.day}`, mins = +p.hour * 60 + +p.minute, close = NYSE_HALF.includes(`${p.year}-${md}`) ? 780 : 960;
  return { open: !['Sat', 'Sun'].includes(p.weekday) && !off.includes(md) && mins >= 570 && mins < close };
}
function drawSnap() {
  if (!inited.has('overview')) return;
  const focus = document.activeElement && document.activeElement.dataset.sym, wait = '<span class="skel" style="width:5em"></span>';
  const tiles = SNAP.map(([s, n]) => {
    const q = quotes[s], cs = snapBars[s];
    const say = q ? `${n}: ${fmt(q.p)}${q.chg != null ? `, ${q.chg >= 0 ? 'up' : 'down'} ${Math.abs(q.chg).toFixed(2)}% in 24 hours` : ''}. Show its chart` : `${n}: no price yet`;
    return `<button type="button" class="snap-t" data-sym="${esc(s)}" aria-label="${esc(say)}"><span class="snap-n">${esc(n)}</span>
      <b class="snap-p">${q ? fmt(q.p) : q === null ? '<span class="plabel">Unavailable</span>' : wait}</b><span class="snap-c">${q ? pct(q.chg) : ''}${q ? '<small>24 h</small>' : ''}</span>${spark(cs)}</button>`;
  });
  const r = lbRate(), rd = lb.data && lb.data.rate;
  tiles.push(`<a class="snap-t snap-lb" href="#lebanon/rate"><span class="snap-n">1 US dollar in Lebanon</span><b class="snap-p">${r ? `${r.toLocaleString('en-US')} <small>LBP</small>` : lb.data === null && !lb.at ? wait : '<span class="plabel">Unavailable</span>'}</b>
    <span class="snap-c"><span class="kind sched">Scheduled</span></span><span class="snap-src">${rd ? `${esc(rd.source)}, ${longDay(rd.as_of)}` : ''}</span></a>`);
  $('#snap').innerHTML = tiles.join('');
  if (focus) { const b = $(`#snap [data-sym="${focus}"]`); if (b) b.focus(); }
  $('#snap-upd').textContent = quotesAt ? `Live · updated ${new Date(quotesAt).toLocaleTimeString()}` : quotesBad ? 'Prices could not update. Retrying…' : 'Loading prices…';
  const m = usMarket();
  $('#snap-status').innerHTML = (m ? `<span class="mstat${m.open ? ' on' : ''}">US stock exchanges ${m.open ? 'open' : 'closed'}</span>` : '') + '<span class="mstat on">Crypto trades 24/7</span>';
  const sp = snapBars['FOREXCOM:SPXUSD'], gd = snapBars['OANDA:XAUUSD'];
  $('#ex-spark').innerHTML = spark(sp || gd, 'wide');
  $('#ex-spark-cap').textContent = sp ? 'S&P 500, last 30 days' : gd ? 'Gold, last 30 days' : 'Stocks, metals, crypto and currencies';
}
function initSnap() {
  drawSnap(); loadSnapBars();
  setInterval(() => { if (!$('#v-overview').hidden && !document.hidden) loadSnapBars(); }, 30 * 60e3);
  $('#snap').addEventListener('click', e => {
    const b = e.target.closest('[data-sym]'); if (!b) return;
    $('#as-pick').value = b.dataset.sym; drawAsset(); go('#markets/chart');
  });
}

// ---------------------------------------------------------------- Overview: Lebanon summary (same data as the Lebanon tab)
function drawLocal() {
  drawSnap();
  const r = lbRate(), f = lb.data && lb.data.fuel, wait = '<span class="skel" style="width:6em"></span>';
  const row = (k, v, sub = '') => `<div><dt>${k}</dt><dd><b>${v}</b>${sub ? `<span>${sub}</span>` : ''}</dd></div>`;
  const usd = (k, x) => row(k, usd2(x), r ? lbpFmt(x * r) : '');
  const metal = (m, rows) => !m ? row(rows[0][0], wait) : m.err ? row(rows[0][0].split(',')[0], 'Unavailable') : rows.map(([k, x]) => usd(k, m.price * x)).join('');
  const rate = row('1 US dollar', r ? lbpFmt(r) : lb.data === null && !lb.at ? wait : 'Unavailable');
  $('#ov-metals').innerHTML = rate + metal(lb.gold, [['Gold, ounce', 1], ...KARATS.slice().reverse().map(([k, p]) => [`Gold ${k}K, gram`, p / OZ])]) + metal(lb.silver, [['Silver, ounce', 1]]);
  $('#ov-fuel').innerHTML = f ? f.items.map(x => row(`${esc(x.name)}<small>${esc(x.unit)}</small>`, `${x.lbp.toLocaleString('en-US')} LBP`, r ? usd2(x.lbp / r) : '')).join('') : row('Fuel', lb.at ? 'Unavailable' : wait);
  $('#ov-fuel-note').textContent = f ? `Official ministry prices, ${longDay(f.items[0].date)}` : '';
  if (!ri.data) { $('#ov-rent').innerHTML = row('Rent', ri.failed ? 'Unavailable' : wait); return; }
  const top = riAreas('p', { size: 120, type: '', bed: '', max: Infinity, method: 'avg', show: 'month' }).filter(a => a.avg != null).sort((a, b) => b.n - a.n).slice(0, 6);
  $('#ov-rent').innerHTML = top.sort((a, b) => b.month - a.month).map(a => row(esc(a.name), `${usd0(a.month)}<em>/month</em>`, `${a.n} homes`)).join('');
}

// The meters, price list and chart live on Global Markets; the Overview's headline and snapshot use the same data.
let mkt = false;
const mktOn = () => !$('#v-overview').hidden || !$('#v-markets').hidden;
function startMarkets() {
  if (mkt) return;
  mkt = true;
  loadMeters();
  setInterval(() => { if (mktOn() && !document.hidden) loadMeters(); }, 60e3);
  initPrices(); initAsset();
  $('#px-cats').addEventListener('click', e => {
    const b = e.target.closest('[data-cat]'); if (!b) return;
    pxCat = b.dataset.cat; drawPxCats(); drawPrices();
    const f = $$('#px-cats [data-cat]').find(x => x.dataset.cat === pxCat); if (f) f.focus();
  });
}
INIT.overview = () => {
  startMarkets(); initSnap();
  tv('tv-news-mini', 'timeline', { feedMode: 'all_symbols', displayMode: 'compact' });
  drawLocal(); loadLb();
  loadRents().catch(() => { ri.failed = true; }).then(drawLocal);
};
INIT.markets = startMarkets;

// ---------------------------------------------------------------- Signals: scenario simulator
// Bull / Base / Bear cases built with the rules of the Day Trader and Trader skill packs (see js/scenario.js).
// FOMC decision days feed the catalysts.
const FOMC = [
  ['2026-12-09', 'Dec 8–9, 2026', 'with projections'], ['2027-01-27', 'Jan 26–27, 2027', ''], ['2027-03-17', 'Mar 16–17, 2027', ''],
  ['2027-04-28', 'Apr 27–28, 2027', ''], ['2027-06-09', 'Jun 8–9, 2027', ''], ['2027-07-28', 'Jul 27–28, 2027', ''],
  ['2027-09-15', 'Sep 14–15, 2027', ''], ['2027-10-27', 'Oct 26–27, 2027', 'strategy only, no rate decision'], ['2027-11-17', 'Nov 16–17, 2027', ''],
];
// One-tap picks per asset class (all have a free data source, see js/data.js)
const SCN_CATS = [
  ['metal', 'Metals', 'i-metals', [['OANDA:XAUUSD', 'Gold'], ['OANDA:XAGUSD', 'Silver'], ['OANDA:XPTUSD', 'Platinum'], ['OANDA:XPDUSD', 'Palladium'], ['OANDA:XCUUSD', 'Copper']]],
  ['stock', 'Stocks', 'i-stocks', [['FOREXCOM:SPXUSD', 'S&P 500'], ['FOREXCOM:NSXUSD', 'Nasdaq 100'], ['NASDAQ:NVDA', 'Nvidia'], ['NASDAQ:AAPL', 'Apple'], ['NASDAQ:MSFT', 'Microsoft'],
    ['NASDAQ:TSLA', 'Tesla'], ['NASDAQ:AMZN', 'Amazon'], ['NASDAQ:META', 'Meta'], ['NASDAQ:GOOGL', 'Alphabet']]],
  ['crypto', 'Crypto', 'i-coins', [['BINANCE:BTCUSDT', 'Bitcoin'], ['BINANCE:ETHUSDT', 'Ethereum'], ['BINANCE:SOLUSDT', 'Solana'], ['BINANCE:XRPUSDT', 'XRP'], ['BINANCE:BNBUSDT', 'BNB'], ['BINANCE:DOGEUSDT', 'Dogecoin']]],
];
const SCN_DEFAULT = [['OANDA:XAUUSD', 'Gold'], ['OANDA:XAGUSD', 'Silver'], ['FOREXCOM:SPXUSD', 'S&P 500'], ['NASDAQ:NVDA', 'Nvidia'], ['BINANCE:BTCUSDT', 'Bitcoin'], ['BINANCE:ETHUSDT', 'Ethereum']];
const scnCat = tv => { const m = mapSymbol(tv); const k = Scn.kindOf(tv, m.src); return k === 'crypto' ? 'crypto' : k === 'metal' ? 'metal' : 'stock'; };
const SRC_NAME = { binance: 'Binance', hl: 'Hyperliquid', okx: 'OKX', bybit: 'Bybit', bf: 'Binance' };
const sgn = x => (x >= 0 ? '+' : '') + x.toFixed(1) + '%';
const shortDay = d => new Date(d + 'T12:00:00Z').toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' });
const units = (x, crypto) => crypto ? (x >= 1 ? x.toFixed(2) : x.toPrecision(2)) : x >= 10 ? Math.floor(x).toLocaleString('en-US') : x.toFixed(2);

function scnCard(w, i, r) {
  const head = s => `<header class="scn-head"><div><h3>${esc(label(w))}</h3><span class="meta">${esc(w.tv)}${s ? ` · ${SRC_NAME[s.src] || ''}` : ''}</span></div>
    ${s ? `<div class="scn-price"><b>${fmt(s.price)}</b><span>last price</span></div>` : ''}
    <button class="icon-btn" type="button" data-scn-rm="${i}" aria-label="Remove ${esc(label(w))} from the simulator" title="Remove"><svg class="ico"><use href="#i-x"/></svg></button></header>`;
  if (!r) return `<article class="card scn" aria-busy="true">${head()}<p class="fine"><span class="skel" style="width:12em"></span><span class="sr">Calculating…</span></p></article>`;
  if (r.err) return `<article class="card scn is-na">${head()}<p class="plabel">${r.err === 'nosource' ? 'There is no free data for this asset, so it has no scenarios.' : esc(/credit|limit|too many/i.test(r.err) ? 'Rate limit reached. Recalculate in a minute.' : r.err)}</p></article>`;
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
    ['Tilt', tiltTxt, 'pressure meter and trend bias, at most 10 points'],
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
    $('#scn-list').innerHTML = CATALOG.filter(p => scnCat(p[0]) === cat && !noData.has(p[0])).map(p => `<option value="${esc(p[0])}">${esc(p[1])}</option>`).join('');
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
      const type = mapSymbol(w.tv).src, kind = Scn.kindOf(w.tv, type);
      const earn = kind === 'stock' && DT.isUS(w.tv) ? await Data.earnings(w.tv.split(':').pop()).catch(() => null) : null;
      const s = Scn.build({ tv: w.tv, bars, src: type, a, weeks, fomc: FOMC.map(f => [f[0], f[1]]), earn });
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
    const known = CATALOG.find(p => p[0] === v);
    list.push({ tv: v, name: name || (known ? known[1] : '') });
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
  noDataReady.then(drawTabs);
  calc();
};


// ---------------------------------------------------------------- news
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
    .concat(picks.slice(0, 10).map(s => [assetName(s), { feedMode: 'symbol', symbol: s }, 'My prices']));
  chips('#news-chips', items, it => tv('tv-news', 'timeline', Object.assign({ displayMode: 'regular' }, it[1])));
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
    ? `<span class="tile-ico"><svg class="ico"><use href="#i-globe"/></svg></span><div><small>Dollar rate in Lebanon, used on this page</small><b>1 USD = ${r.usd_lbp.toLocaleString('en-US')} LBP</b>${r.buy ? `<small>Middle of the market price: buy ${r.buy.toLocaleString('en-US')}, sell ${r.sell.toLocaleString('en-US')}</small>` : ''}</div>
       <span class="meta">Source: <a href="${esc(r.url)}" target="_blank" rel="noopener">${esc(r.source)}</a> · as of ${longDay(r.as_of)}${lb.data.errors && lb.data.errors.rate ? ' · the last check failed' : ''}</span>`
    : '<span class="tile-ico"><svg class="ico"><use href="#i-alert"/></svg></span><div><b>Exchange rate unavailable</b><small>Lira amounts are hidden until the rate loads.</small></div>';
}

async function lbMetals() {
  const box = $('#lb-metals');
  const get = async tv => { try { const { bars, map } = await Data.daily(tv); const b = bars[bars.length - 1], p = bars[bars.length - 2]; return { price: b.c, chg: p ? (b.c / p.c - 1) * 100 : null, src: map.src }; } catch (e) { return { err: e.code || e.message }; } };
  const [g, s] = await Promise.all([get('OANDA:XAUUSD'), get('OANDA:XAGUSD')]);
  lb.gold = g; lb.silver = s; lb.at = Date.now();
  const card = (name, m) => m.err ? `<article class="card lb-card is-na"><h3>${name}</h3><p class="plabel">No price available right now (${esc(m.err === 'nosource' ? 'no data source' : m.err)}).</p></article>`
    : `<article class="card lb-card"><header class="lb-card-head"><h3>${name}</h3><span class="chg ${m.chg > 0 ? 'up' : m.chg < 0 ? 'down' : 'flat'}">${m.chg == null ? '' : (m.chg > 0 ? '+' : '') + m.chg.toFixed(2) + '% today'}</span></header>
       <div class="lb-two"><div class="lb-val"><small>Per ounce</small>${both(m.price)}</div><div class="lb-val"><small>Per gram (pure)</small>${both(m.price / OZ)}</div></div>
       <p class="meta">International spot price via ${SRC_NAME[m.src] || m.src}</p></article>`;
  box.innerHTML = card('Gold', g) + card('Silver', s);
  $('#lb-metals-upd').textContent = `Updated ${hhmm(lb.at)}`;
  $('#lb-metals-note').textContent = 'International prices for pure metal. Shops add a mark-up; see Coins and bars below.';
  lbPrices(); drawLocal();
}
// Shared by the Overview and the Lebanon tab, loaded once.
let lbReady;
const loadLb = () => lbReady = lbReady || (async () => {
  lb.data = await lbJson('lebanon.json');
  lbRateBanner(); lbFuel(); drawLocal();
  await lbMetals();
  setInterval(() => { if (!($('#v-lebanon').hidden && $('#v-overview').hidden) && !document.hidden) lbMetals(); }, 5 * 60e3);
})();

// Coins and bars. Each has a price a Lebanese seller asked (usd) while the metal's ounce price was ref, so the price today
// is usd x live ounce price / ref. To refresh the mark-ups, replace usd and ref together (and the date in index.html).
// [category, name, weight, fine grams, usd, ref, source, photo]
const Z = 'Zoughaib & Sons', T = '961today', BL_CATS = [['', 'All'], ['swiss', 'Gold bars: Swiss and Valcambi'], ['local', 'Gold bars: local'], ['coin', 'Gold coins'], ['silver', 'Silver bars']];
const PHOTO = { valcambi: 'valcambi-gold-bar', ingots: 'gold-ingots', lira: 'gold-half-sovereign', silver: 'silver-bar' };
const BULLION = [
  ...[['1 g', 1, 157.26], ['2.5 g', 2.5, 372.16], ['5 g', 5, 723.32], ['10 g', 10, 1425.64], ['20 g', 20, 2831.27], ['1 ounce', OZ, 4391.1], ['50 g', 50, 7063.18]].map(([w, g, usd]) => ['swiss', 'Swiss gold bar', w, g, usd, 4331.58, T, 'valcambi']),
  ...[['100 g', 100, 12198], ['250 g', 250, 30367], ['500 g', 500, 60734], ['1 kg', 1000, 121067]].map(([w, g, usd]) => ['swiss', 'Valcambi gold bar', w, g, usd, 3750.9, Z, 'valcambi']),
  ...[['1 g', 1, 147.67], ['2.5 g', 2.5, 358.02], ['5 g', 5, 707.03], ['10 g', 10, 1405.06], ['1 ounce', OZ, 4336.87], ['1 kg', 995, 138592.24]].map(([w, g, usd]) => ['local', 'Local gold bar', w, g, usd, 4317.36, T, 'ingots']),
  ['coin', 'Gold lira (George V)', '8 g, 21K', 7, 860, 3750.9, Z, 'lira'], ['coin', 'Half gold lira', '4 g, 21K', 3.5, 433, 3750.9, Z, 'lira'], ['coin', 'Quarter gold lira', '2 g, 21K', 1.75, 220, 3750.9, Z, 'lira'],
  ['coin', 'Rashadi gold lira', '7.2 g, 21K', 6.3, 748.66, 3661.5, T, ''],
  ['silver', 'Metalor silver bar', '1 kg', 1000, 1674, 46.5, Z, 'silver'], ['silver', 'Valcambi silver bar', '1 kg', 1000, 2150.4, 64.54, T, 'silver'],
  ...[['1 ounce', OZ, 71.53], ['250 g', 250, 568.74], ['500 g', 500, 1117.47], ['1 kg', 1000, 2114.94]].map(([w, g, usd]) => ['silver', 'Local silver bar', w, g, usd, 64.54, T, 'silver']),
];
const blMetal = b => b[0] === 'silver' ? lb.silver : lb.gold;
const blPrice = b => { const m = blMetal(b); return m && !m.err ? b[4] * m.price / b[5] : null; };
let blCat = '';
function lbBullion() {
  $('#bl-cats').innerHTML = BL_CATS.map(([k, n]) => `<button type="button" data-cat="${k}" aria-selected="${k === blCat}" aria-pressed="${k === blCat}">${n}</button>`).join('');
  $('#bl-list').innerHTML = BULLION.filter(b => !blCat || b[0] === blCat).map(b => {
    const p = blPrice(b), value = p && b[3] * blMetal(b).price / OZ;
    return `<article class="card bl-item"><div class="bl-pic">${b[7] ? `<img class="p-${b[7]}" src="assets/images/products/${PHOTO[b[7]]}.webp" alt="" loading="lazy" decoding="async">` : '<svg class="ico"><use href="#i-coins"/></svg>'}<b>${b[2]}</b></div>
      <h3>${esc(b[1])}</h3><div class="lb-val">${p ? both(p) : '<b>–</b><span>No live price right now</span>'}</div>
      <p class="meta">${p ? `${((p / value - 1) * 100).toFixed(1)}% above metal value<br>` : ''}Mark-up: ${esc(b[6])}</p></article>`;
  }).join('');
}
// The questions most visitors come with, answered first.
function lbGlance() {
  const find = (n, w) => BULLION.find(b => b[1] === n && b[2].startsWith(w)), g = lb.gold && !lb.gold.err ? lb.gold.price : null, s = jewelSet();
  const tile = (k, v, t) => `<div class="lb-avg"><small>${k}</small><b>${v ? usd2(v) : '–'}</b><span>${v && lbRate() ? lbpFmt(v * lbRate()) : ''}</span><em>${t}</em></div>`;
  const jewel = k => tile(`${k}K jewellery, per gram`, g && jewelPrice(g, KARATS.find(x => x[0] === k)[1]).sell, `Estimate with ${s.markup}% + ${usd2(s.making)}/g typical charges`);
  $('#lb-glance').innerHTML = tile('Gold ounce', g, 'Live metal price') + tile('10 g gold bar', blPrice(find('Swiss gold bar', '10 g')), 'Estimated shop price') + tile('Gold lira', blPrice(find('Gold lira (George V)', '8 g')), 'Estimated shop price') +
    tile('1 kg silver bar', blPrice(find('Metalor silver bar', '1 kg')), 'Estimated shop price') + jewel(18) + jewel(21);
}
function lbPrices() { lbGlance(); lbBullion(); lbCalc(); }

const PURITY = { gold: KARATS.map(([k, p]) => [p, `${k}K`]), silver: [[0.999, '999 (pure)'], [0.925, '925 (sterling)'], [0.8, '800']] };
function lbPurity() { $('#lb-k').innerHTML = PURITY[$('#lb-m').value].map(([p, n]) => `<option value="${p}">${n}</option>`).join(''); lbCalc(); }
function lbCalc() {
  const out = $('#lb-calc-out'), name = $('#lb-m').value, m = lb[name], grams = +$('#lb-g').value, c = +$('#lb-c').value, unit = $('#lb-cu').value;
  if (!m) { out.innerHTML = ''; return; }
  if (m.err) { out.innerHTML = `<p class="plabel">No live ${name} price right now.</p>`; return; }
  if (!(grams > 0 && grams <= 100000)) { out.innerHTML = '<p class="err">Enter a weight in grams, more than 0.</p>'; return; }
  if (!(c >= 0)) { out.innerHTML = '<p class="err">The commission cannot be negative.</p>'; return; }
  const value = m.price / OZ * $('#lb-k').value * grams, fee = unit === 'g' ? c * grams : unit === 'p' ? value * c / 100 : c, cut = jewelSet().buyback;
  const box = (k, x) => `<div class="lb-val"><small>${k}</small>${both(x)}</div>`;
  out.innerHTML = `<div class="lb-two lb-four">${box('Metal value', value)}${box('Commission', fee)}${box('You would pay', value + fee)}${box('You would get if you sell', value * (1 - cut / 100))}</div>
    <p class="fine">Live ${name} price. Selling assumes the shop takes ${cut}% off the metal value; change it in <a href="#setup">Settings</a>.</p>`;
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
  riTiles(s); riMap(s); riTable(s); riSel(s);
}
function riSelect(key) { ri.sel = key; riSel(riState()); }
function riSel(s) {
  const box = $('#lb-ri-sel'); if (!ri.data) return;
  const bed = s.bed === '' ? 'any bedrooms' : `${s.bed === '4' ? '4+' : s.bed} bedroom${s.bed === '1' ? '' : 's'}`;
  const filters = [s.size ? `${s.size} m²` : 'no size set', s.type === '' ? 'any property' : s.type === '0' ? 'apartments' : 'houses and villas', bed, s.max === Infinity ? 'any rent' : `up to ${usd0(s.max)}/month`, s.method === 'avg' ? 'average' : 'median'].join(' · ');
  let main = '<p class="ri-sel-hint">Pick an area on the map or in the table below to see its rent here.</p>';
  if (ri.sel) {
    const [lvl, id] = [ri.sel[0], ri.sel.slice(2)], a = riAreas(lvl, s).find(x => x.key === ri.sel) || riArea(lvl, lvl === 'p' ? +id : id, [], s);
    const where = [a.district, a.governorate].filter((x, i, l) => x && x !== a.name && l.indexOf(x) === i).join(', ');
    const cell = (k, v, sub = '') => `<div><dt>${k}</dt><dd>${v}${sub ? `<small>${sub}</small>` : ''}</dd></div>`;
    main = `<div class="ri-sel-name"><small>Selected location</small><b>${esc(a.name)}</b>${where ? `<span>${esc(where)}</span>` : ''}</div>` + (a.avg == null
      ? `<dl class="ri-sel-nums">${cell('Status', 'Insufficient data', `${a.n} observation${a.n === 1 ? '' : 's'}; at least ${ri.lib.COVERAGE.low} needed`)}</dl>`
      : `<dl class="ri-sel-nums">${s.size ? cell(`Rent, ${s.size} m²`, `${usd0(a.month)}<em>/month</em>`, s.method === 'avg' ? 'average' : 'median') : ''}${cell('Per m²', usd2(a.rate), s.method === 'avg' ? `average · median ${usd2(a.median)}` : `median · average ${usd2(a.avg)}`)}${cell('Observations', a.n, `${a.coverage} coverage`)}${cell('Updated', new Date(ri.data.last_success).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }), 'last refresh')}</dl>`);
  }
  box.innerHTML = `${main}<p class="ri-sel-foot"><span>Showing: ${filters}</span><span>Asking rents from ads, not signed contracts. Fewer than ${ri.lib.COVERAGE.low} homes: no price.</span></p>`;
}
// Centre the map on an area and open its marker (from the table or the search)
function riGo(key) {
  ri.sel = key;
  if (!lb.map || !ri.data) { riSel(riState()); return; }
  const p = ri.place.get(+key.slice(2)); if (!p) return;
  lb.map.closePopup(); lb.map.setView([p.lat, p.lon], 14, { animate: false }); riMap(riState());
  $('#lb-map').scrollIntoView({ block: 'center' });
  const m = ri.marks.get(key); if (m) m.openPopup();
  riSel(riState());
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
  const add = (a, html, extra) => ri.marks.set(a.key, L.marker([a.lat, a.lon], Object.assign({ icon: L.divIcon({ className: 'rent-pin-wrap', iconSize: null, html }) }, extra)).bindPopup(() => riPopup(a, riState()), { minWidth: 260, maxWidth: 320 }).on('popupopen', () => riSelect(a.key)).addTo(lb.layer));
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

let riReady;
const loadRents = () => riReady = riReady || (async () => {
const local = u => fetch(u).then(r => r.ok ? r.json() : null).catch(() => null);
  const [lib, data, hist, osm] = await Promise.all([import(new URL('scripts/rent-index/lib.mjs', document.baseURI).href), lbJson('rent-index/index.json'), lbJson('rent-index/history.json'), local('config/lebanon-places.json')]);
  if (!data || !osm) throw new Error('The rent data could not be loaded. Check your connection and reload.');
  Object.assign(ri, { lib, data, hist: hist || {}, places: lib.gazetteer(osm.places), centre: new Map() });
  for (const p of ri.places) { ri.place.set(p.id, p); ri.gov.set(p.district, p.governorate); }
  // a region's marker sits at the middle of its own places
  for (const [lvl, f] of [['d', 'district'], ['g', 'governorate']]) for (const name of new Set(ri.places.map(p => p[f]))) {
    const l = ri.places.filter(p => p[f] === name);
    ri.centre.set(lvl + name, { name, governorate: l[0].governorate, lat: lib.mean(l.map(p => p.lat)), lon: lib.mean(l.map(p => p.lon)) });
  }
})();
async function initRentMap() {
  try { await loadRents(); }
  catch (e) { $('#lb-map-msg').hidden = false; $('#lb-map-msg').textContent = e.message; }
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
    const area = e.target.closest('tr') && $('[data-area]', e.target.closest('tr')); if (area) riGo(area.dataset.area);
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
  $('#bl-cats').addEventListener('click', e => {
    const b = e.target.closest('[data-cat]'); if (!b) return;
    blCat = b.dataset.cat; lbBullion(); $('#bl-list').scrollLeft = 0; $(`#bl-cats [data-cat="${blCat}"]`).focus();
  });
  $('.bl-nav').addEventListener('click', e => { const b = e.target.closest('[data-go]'), l = $('#bl-list'); if (b) l.scrollBy({ left: b.dataset.go * l.clientWidth * 0.8, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); });
  lbPurity();
  $('#lb-m').addEventListener('change', lbPurity);
  $('#lb-calc').addEventListener('input', lbCalc);
  $('#lb-calc').addEventListener('submit', e => e.preventDefault());
  await Promise.all([loadLb(), initRentMap()]);
};

// ---------------------------------------------------------------- settings
INIT.setup = () => {
  const s = settings();
  $('#acct').value = s.acct; $('#risk').value = s.risk;
  // risk inputs: empty falls back to the defaults, out-of-range values are flagged before saving
  const money = x => x.toLocaleString(undefined, { maximumFractionDigits: 0 });
  const checkRisk = () => {
    const acct = $('#acct').value === '' ? 10000 : +$('#acct').value, risk = $('#risk').value === '' ? 1 : +$('#risk').value;
    const badA = !(acct >= 100), badR = !(risk >= 0.1 && risk <= 5);
    $('#acct').setAttribute('aria-invalid', badA); $('#risk').setAttribute('aria-invalid', badR);
    const p = $('#risk-preview');
    p.className = badA || badR ? 'err' : 'fine';
    p.textContent = badA ? 'Account size must be at least 100.' : badR ? 'Risk per trade must be between 0.1% and 5%.'
      : `Each trade risks about ${money(acct * risk / 100)} (${risk}% of ${money(acct)}). The scenario simulator sizes positions from this and each scenario's stop.`;
    return !(badA || badR);
  };
  $('#acct').addEventListener('input', checkRisk); $('#risk').addEventListener('input', checkRisk);
  checkRisk();
  $('#set-form').addEventListener('submit', e => {
    e.preventDefault();
    if (!checkRisk()) { $('#risk-ok').className = 'err'; $('#risk-ok').textContent = 'Not saved: fix the highlighted field.'; return; }
    const n = { acct: Math.max(100, +$('#acct').value || 10000), risk: Math.min(5, Math.max(0.1, +$('#risk').value || 1)) };
    store.set('mp-settings', n);
    $('#risk-ok').className = 'ok'; $('#risk-ok').textContent = 'Saved.';
    setTimeout(() => { $('#risk-ok').textContent = ''; }, 2500);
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
  const jewelSaved = t => { $('#jewel-ok').className = 'ok'; $('#jewel-ok').textContent = t; setTimeout(() => { $('#jewel-ok').textContent = ''; }, 2500); if (inited.has('lebanon')) lbPrices(); };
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
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  $('#app-info').innerHTML = [['Version', APP_VERSION], ['Running as', standalone ? 'Installed app' : 'Browser tab'],
    ['Offline shell', 'serviceWorker' in navigator && location.protocol === 'https:' ? 'Available' : 'Not available on this connection'],
    ['Saved in this browser', 'Chosen live prices, scenarios, jewellery charges, settings, theme and a short-lived market data cache']]
    .map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('');
};

// ---------------------------------------------------------------- quick search (Ctrl K, ⌘K or /)
const QK_PAGES = [
  ['Overview', '#overview', 'Page', 'home snapshot start'], ['Global markets', '#markets', 'Page', 'world stocks indices'],
  ['Buy and sell pressure', '#markets/pressure', 'Global markets', 'buyers sellers volume meter'], ['Live prices', '#markets/prices', 'Global markets', 'quotes list watchlist'],
  ['Chart and buy or sell gauge', '#markets/chart', 'Global markets', 'graph history indicators rating'], ['Reading the labels', '#markets/labels', 'Global markets', 'live estimated historical help glossary'],
  ['Signals & insights', '#signals', 'Page', 'scenario simulator bull bear forecast odds'], ['News', '#news', 'Page', 'headlines'],
  ['Lebanon', '#lebanon', 'Page', 'local beirut'], ['Dollar rate in Lebanon', '#lebanon/rate', 'Lebanon', 'usd lbp lira exchange currency'],
  ['Gold and silver in Lebanon', '#lebanon/gold', 'Lebanon', 'ounce gram karat 18k 21k 24k'], ['Coins and bars', '#lebanon/bars', 'Lebanon', 'valcambi lira bullion'],
  ['Jewellery calculator', '#lebanon/jewellery', 'Lebanon', 'jewelry commission making charge'], ['Fuel prices', '#lebanon/fuel', 'Lebanon', 'gasoline benzine diesel gas cylinder petrol'],
  ['Real estate and rentals', '#lebanon/rent', 'Lebanon', 'rent apartment house property map square metre'], ['Settings', '#setup', 'Page', 'theme dark light risk jewellery install'],
];
let qkHits = [], qkAt = 0;
function qkFind(text) {
  const q = text.trim().toLowerCase();
  const pages = QK_PAGES.map(([n, h, k, w]) => ({ n, k, hay: `${n} ${k} ${w}`.toLowerCase(), run: () => go(h) }));
  const own = PRICE_ALL.concat(picks.filter(s => !PRICE_ALL.some(x => x[0] === s)).map(s => [s, assetName(s)]));
  const chart = s => () => { startMarkets(); $('#as-pick').value = s; drawAsset(); go('#markets/chart'); };
  const assets = own.map(([s, n]) => ({ n, k: 'Chart', hay: `${n} ${s}`.toLowerCase(), run: chart(s) }))
    .concat(CATALOG.filter(c => !noData.has(c[0]) && !own.some(x => x[0] === c[0])).map(c => ({ n: c[1], k: 'Add to Live prices', hay: `${c[1]} ${c[0]} ${c[3] || ''}`.toLowerCase(), run: () => { startMarkets(); setPicks(picks.concat(c[0])); chart(c[0])(); } })));
  const areas = ri.data ? riAreas('p', riState()).filter(a => a.avg != null).map(a => ({ n: a.name, k: `Rent · ${a.district || 'Lebanon'}`, hay: `${a.name} ${a.district} rent`.toLowerCase(), run: () => { go('#lebanon/rent'); setTimeout(() => riGo(a.key), 50); } })) : [];
  if (!q) return pages.slice(0, 9);
  const score = x => x.hay.startsWith(q) ? 0 : x.hay.includes(' ' + q) ? 1 : x.hay.includes(q) ? 2 : 9;
  return pages.concat(assets, areas).map(x => [score(x), x]).filter(([v]) => v < 9).sort((a, b) => a[0] - b[0]).slice(0, 9).map(x => x[1]);
}
function qkDraw() {
  qkHits = qkFind($('#qk-q').value); qkAt = Math.min(qkAt, Math.max(qkHits.length - 1, 0));
  $('#qk-list').innerHTML = qkHits.map((x, i) => `<li role="option" id="qk-${i}" aria-selected="${i === qkAt}" data-i="${i}"><span>${esc(x.n)}</span><small>${esc(x.k)}</small></li>`).join('')
    || '<li class="qk-none" role="presentation">Nothing found. Try a section, an asset or a town.</li>';
  $('#qk-q').setAttribute('aria-activedescendant', qkHits.length ? 'qk-' + qkAt : '');
}
function qkOpen() { const d = $('#qk'); if (d.open) return; $('#qk-q').value = ''; qkAt = 0; qkDraw(); d.showModal(); $('#qk-q').focus(); }
function qkRun(i) { const x = qkHits[i]; if (!x) return; $('#qk').close(); x.run(); }
$('#qk-open').addEventListener('click', qkOpen);
$('#qk-q').addEventListener('input', () => { qkAt = 0; qkDraw(); });
$('#qk-q').addEventListener('keydown', e => {
  const d = { ArrowDown: 1, ArrowUp: -1 }[e.key];
  if (d && qkHits.length) { e.preventDefault(); qkAt = (qkAt + d + qkHits.length) % qkHits.length; qkDraw(); $('#qk-' + qkAt).scrollIntoView({ block: 'nearest' }); }
});
$('#qk-form').addEventListener('submit', e => { e.preventDefault(); qkRun(qkAt); });
$('#qk-list').addEventListener('click', e => { const li = e.target.closest('[data-i]'); if (li) qkRun(+li.dataset.i); });
$('#qk').addEventListener('click', e => { if (e.target === $('#qk')) $('#qk').close(); }); // click outside the box
addEventListener('keydown', e => {
  const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName) || document.activeElement.isContentEditable;
  if ((e.key === 'k' && (e.ctrlKey || e.metaKey)) || (e.key === '/' && !typing)) { e.preventDefault(); qkOpen(); }
});
if (/Mac|iPhone|iPad/.test(navigator.platform)) $('#qk-open kbd').textContent = '⌘K';

// ---------------------------------------------------------------- section navigation: highlight the section in view
for (const nav of $$('.subnav')) {
  const view = nav.closest('.view').id.slice(2), links = new Map();
  for (const a of $$('a[data-sub]', nav)) { const el = document.getElementById(SUBS[view][a.dataset.sub]); if (el) links.set(a.dataset.sub === 'top' ? $('.lb-hero', el) || el : el, a); }
  const mark = a => { for (const l of links.values()) l.toggleAttribute('aria-current', l === a); if (a) nav.scrollTo({ left: a.offsetLeft - nav.clientWidth / 2 + a.offsetWidth / 2, behavior: calm() ? 'auto' : 'smooth' }); };
  const seen = new Set(), io = new IntersectionObserver(es => {
    for (const e of es) if (e.isIntersecting) seen.add(e.target); else seen.delete(e.target);
    const first = [...links.keys()].find(el => seen.has(el));
    if (first && !links.get(first).hasAttribute('aria-current')) mark(links.get(first));
  }, { rootMargin: '-130px 0px -55% 0px' });
  for (const el of links.keys()) io.observe(el);
}

// ---------------------------------------------------------------- photographs fade in once loaded (no motion when reduced)
document.documentElement.classList.add('js');
for (const i of $$('img.ph')) { if (i.complete) i.classList.add('in'); else { i.addEventListener('load', () => i.classList.add('in'), { once: true }); i.addEventListener('error', () => i.classList.add('in'), { once: true }); } }

// ---------------------------------------------------------------- start
route();
loadQuotes();
setInterval(() => { if (!document.hidden) loadQuotes(); }, 15e3);
document.addEventListener('visibilitychange', () => { if (!document.hidden) loadQuotes(); });
status();
setInterval(status, 60e3);
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
}
