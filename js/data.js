// Free market data, no API keys. Crypto: Binance, then OKX. Stocks, indices, metals, energy and currencies: Hyperliquid,
// then OKX, Bybit and Binance futures, so the site keeps working where one of them is blocked.
(function (g) {
  'use strict';
  const BINANCE = ['https://data-api.binance.vision', 'https://api.binance.com'];
  const CRYPTO_EX = ['BINANCE', 'BYBIT', 'COINBASE', 'KRAKEN', 'OKX', 'BITSTAMP', 'CRYPTO', 'BITFINEX', 'KUCOIN', 'GEMINI', 'CRYPTOCAP', 'MEXC', 'BITGET'];

  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage unavailable */ } },
    del(k) { try { localStorage.removeItem(k); } catch { /* ignore */ } },
  };

  function settings() { return Object.assign({ acct: 10000, risk: 1 }, store.get('mp-settings', {})); }

  // An API key could be saved here before; it is no longer used, so it is removed from the browser.
  const old = store.get('mp-settings', null);
  if (old && 'tdKey' in old) { delete old.tdKey; store.set('mp-settings', old); }

  // Map a TradingView symbol to its kind of source: a Binance coin, or one of SOURCES for everything else.
  function mapSymbol(tv) {
    const [ex, tk0] = tv.includes(':') ? tv.toUpperCase().split(':') : ['', tv.toUpperCase()];
    const tk = tk0.replace(/\.P$/, '');
    if (/^PAXG/.test(tk)) return { src: 'binance', id: 'PAXGUSDT' };
    if (CRYPTO_EX.includes(ex) || /USDT$|USDC$/.test(tk)) {
      const base = tk.replace(/(USDT|USDC|BUSD|USD|PERP)+$/, '');
      return { src: 'binance', id: base + 'USDT' };
    }
    return { src: 'hl', id: tk };
  }

  // ---- cache -----------------------------------------------------------------
  function cached(key, ttlMs) {
    const c = store.get('mp-c:' + key);
    return c && Date.now() - c.t < ttlMs ? c.d : null;
  }
  function putCache(key, d) {
    store.set('mp-c:' + key, { t: Date.now(), d });
  }
  function pruneCache() {
    try {
      const old = Date.now() - 864e5;
      for (let i = localStorage.length - 1; i >= 0; i--) {
        const k = localStorage.key(i);
        if (k && k.startsWith('mp-c:')) { const v = store.get(k); if (!v || v.t < old) localStorage.removeItem(k); }
      }
    } catch { /* ignore */ }
  }

  // ---- sources ----------------------------------------------------------------
  // Some networks and countries block some of these, so every request has a time limit and a backup.
  async function getJson(url, opt) {
    const r = await fetch(url, Object.assign({ signal: AbortSignal.timeout(7000) }, opt));
    if (!r.ok) throw Object.assign(new Error(`${new URL(url).hostname} answered ${r.status}`), { status: r.status });
    return r.json();
  }
  const MS = { '5m': 3e5, '1h': 36e5, '4h': 144e5, '1d': 864e5 };
  const move = (p, prev) => prev > 0 ? (p / prev - 1) * 100 : null;

  // [openTime, o, h, l, c, v, closeTime, quoteVol, trades, takerBuyBase, takerBuyQuote, _]
  const binanceBars = a => a.map(x => ({ t: x[0], o: +x[1], h: +x[2], l: +x[3], c: +x[4], v: +x[5], tb: +x[9], qv: +x[7], tbq: +x[10] }));
  let binanceBase = 0;
  async function binanceGet(path) {
    if (cached('down:binance', 12e4)) throw new Error('Binance did not answer'); // go straight to the backup for 2 minutes
    let lastErr;
    for (let k = 0; k < BINANCE.length; k++) {
      const i = (binanceBase + k) % BINANCE.length;
      try { const j = await getJson(BINANCE[i] + path); binanceBase = i; return j; } catch (e) { lastErr = e; if (e.status === 400) throw e; } // 400: no such coin
    }
    putCache('down:binance', 1);
    throw lastErr;
  }
  const binanceKlines = async (symbol, interval, limit) => binanceBars(await binanceGet(`/api/v3/klines?symbol=${encodeURIComponent(symbol)}&interval=${interval}&limit=${limit}`));

  const OKX = 'https://www.okx.com/api/v5';
  async function okxGet(path) {
    const j = await getJson(OKX + path);
    if (j.code !== '0' || !j.data.length) throw new Error('OKX has no data');
    return j.data;
  }
  async function okxCandles(id, interval, n) {
    const a = await okxGet(`/market/candles?instId=${encodeURIComponent(id)}&bar=${{ '5m': '5m', '1h': '1H', '4h': '4H', '1d': '1Dutc' }[interval]}&limit=${Math.min(n, 300)}`);
    return a.reverse().map(x => ({ t: +x[0], o: +x[1], h: +x[2], l: +x[3], c: +x[4], v: +x[6] }));
  }

  // Stocks, indices, metals, energy and currencies: perpetual futures that follow the real assets closely. They trade
  // around the clock and the volume is traded there, not on the stock exchange.
  // markets(): name -> {id, p: price, chg: 24-hour change in %}, under one set of names for every source. Coins are left
  // out, so a stock is never matched to a coin with the same ticker; so are markets with no trades and a frozen price.
  const HL = 'https://api.hyperliquid.xyz/info';
  const hlPost = body => getJson(HL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const OKX_NAME = { US500: 'SP500', US100: 'XYZ100', JP225: 'JP225', XAU: 'GOLD', XAG: 'SILVER', XPT: 'PLATINUM', XPD: 'PALLADIUM', XCU: 'COPPER', CL: 'CL', BZ: 'BRENTOIL', NG: 'NATGAS' };
  const BF_NAME = { XAU: 'GOLD', XAG: 'SILVER', XPT: 'PLATINUM', XPD: 'PALLADIUM', COPPER: 'COPPER', CL: 'CL', BZ: 'BRENTOIL', NATGAS: 'NATGAS' };
  const BYBIT_NAME = { EURUSDUSDT: 'EUR', GBPUSDUSDT: 'GBP', USDJPYUSDT: 'JPY' };
  // which listed markets are stocks or commodities hardly changes: {id: name}, kept for a day
  async function listing(key, load) {
    let m = cached(key, 864e5);
    if (!m) { m = Object.fromEntries((await load()).filter(x => x[1])); putCache(key, m); }
    return m;
  }
  const SOURCES = {
    hl: {
      async markets() {
        const [m, ctx] = await hlPost({ type: 'metaAndAssetCtxs', dex: 'xyz' }), out = new Map();
        m.universe.forEach((u, i) => {
          const p = +ctx[i].markPx;
          if (!u.isDelisted && p > 0 && +ctx[i].dayNtlVlm > 0) out.set(u.name.replace(/^xyz:/, ''), { id: u.name, p, chg: move(p, +ctx[i].prevDayPx) });
        });
        return out;
      },
      async candles(id, interval, n) {
        const end = Date.now();
        const a = await hlPost({ type: 'candleSnapshot', req: { coin: id, interval, startTime: end - (n + 2) * MS[interval], endTime: end } });
        return a.map(x => ({ t: x.t, o: +x.o, h: +x.h, l: +x.l, c: +x.c, v: +x.v })).slice(-n);
      },
    },
    okx: {
      async markets() {
        const [names, all] = await Promise.all([
          listing('okx-names', async () => (await okxGet('/public/instruments?instType=SWAP')).map(x => [x.instId, x.instId.endsWith('-USDT-SWAP') && x.state === 'live' && (t => x.instCategory === '3' ? OKX_NAME[t] || t : x.instCategory === '4' ? OKX_NAME[t] : null)(x.instId.split('-')[0])])),
          okxGet('/market/tickers?instType=SWAP')]);
        return new Map(all.filter(x => names[x.instId] && +x.last > 0 && +x.volCcy24h > 0).map(x => [names[x.instId], { id: x.instId, p: +x.last, chg: move(+x.last, +x.open24h) }]));
      },
      candles: okxCandles,
    },
    bybit: { // currencies only
      async markets() {
        const all = await Promise.all(Object.keys(BYBIT_NAME).map(s => getJson(`https://api.bybit.com/v5/market/tickers?category=linear&symbol=${s}`)));
        return new Map(all.flatMap(r => r.result.list).filter(x => +x.lastPrice > 0).map(x => [BYBIT_NAME[x.symbol], { id: x.symbol, p: +x.lastPrice, chg: move(+x.lastPrice, +x.prevPrice24h) }]));
      },
      async candles(id, interval, n) {
        const j = await getJson(`https://api.bybit.com/v5/market/kline?category=linear&symbol=${id}&interval=${{ '5m': 5, '1h': 60, '4h': 240, '1d': 'D' }[interval]}&limit=${n}`);
        return j.result.list.reverse().map(x => ({ t: +x[0], o: +x[1], h: +x[2], l: +x[3], c: +x[4], v: +x[5] }));
      },
    },
    bf: { // Binance futures
      async markets() {
        const [names, all] = await Promise.all([
          listing('bf-names', async () => (await getJson('https://fapi.binance.com/fapi/v1/exchangeInfo')).symbols.map(x => [x.symbol, x.status === 'TRADING' && x.quoteAsset === 'USDT' && (x.underlyingType === 'EQUITY' ? x.baseAsset : x.underlyingType === 'COMMODITY' ? BF_NAME[x.baseAsset] : null)])),
          getJson('https://fapi.binance.com/fapi/v1/ticker/24hr')]);
        return new Map(all.filter(x => names[x.symbol] && +x.lastPrice > 0 && +x.volume > 0).map(x => [names[x.symbol], { id: x.symbol, p: +x.lastPrice, chg: +x.priceChangePercent }]));
      },
      async candles(id, interval, n) { // without the taker split, so the pressure is estimated the same way for every source
        return binanceBars(await getJson(`https://fapi.binance.com/fapi/v1/klines?symbol=${id}&interval=${interval}&limit=${n}`)).map(({ t, o, h, l, c, v }) => ({ t, o, h, l, c, v }));
      },
    },
  };

  // TradingView symbol -> common name. Stocks match by exact ticker on US exchanges only; the rest through ALIAS.
  // Names that are commodities, indices or currencies are never matched to a stock with the same ticker
  // (NYSE:GOLD is Gold.com, NYSE:CL is Colgate).
  const US_EX = ['', 'NASDAQ', 'NYSE', 'AMEX', 'ARCA', 'NYSEARCA', 'BATS', 'CBOE'];
  const ALIAS = { XAUUSD: 'GOLD', XAGUSD: 'SILVER', XPTUSD: 'PLATINUM', XPDUSD: 'PALLADIUM', XCUUSD: 'COPPER', WTICOUSD: 'CL', BCOUSD: 'BRENTOIL', NATGASUSD: 'NATGAS', JP225USD: 'JP225', COPPER: 'COPPER',
    DXY: 'DXY', SPX: 'SP500', SPXUSD: 'SP500', US500: 'SP500', NDX: 'XYZ100', NSXUSD: 'XYZ100', NAS100: 'XYZ100', VIX: 'VIX',
    EURUSD: 'EUR', GBPUSD: 'GBP', USDJPY: 'JPY' };
  const NOT_STOCK = new Set(['GOLD', 'SILVER', 'COPPER', 'CL', 'NATGAS', 'URANIUM', 'ALUMINIUM', 'PLATINUM', 'PALLADIUM', 'DXY', 'VIX',
    'SP500', 'XYZ100', 'JPY', 'EUR', 'GBP', 'KRW', 'CORN', 'WHEAT', 'BRENTOIL', 'TTF', 'HO', 'JP225', 'KR200', 'NIFTY', 'IBOV', 'H100', 'VOL', 'DRAM']);
  function nameOf(tv) {
    const [ex, tk] = tv.includes(':') ? tv.toUpperCase().split(':') : ['', tv.toUpperCase()];
    return US_EX.includes(ex) ? (NOT_STOCK.has(tk) ? null : tk.replace('.', '')) : ALIAS[tk];
  }

  // One request per source at a time, shared by everyone who asks. A source that does not answer is left alone for a
  // minute and tried last for the next half hour, also after a reload.
  const book = {};
  function markets(src, maxAge) {
    const b = book[src];
    if (b && Date.now() - b.t < (b.bad ? 6e4 : maxAge)) return b.p;
    const now = book[src] = { t: Date.now(), p: SOURCES[src].markets() };
    now.p.then(() => store.del('mp-c:down:' + src), () => { now.bad = true; putCache('down:' + src, 1); });
    return now.p;
  }
  addEventListener('online', () => { store.del('mp-c:down:binance'); for (const k in book) if (book[k].bad) delete book[k]; });
  // Runs use(source, market) on the first source that has the asset and answers.
  async function firstSource(tv, maxAge, use) {
    const name = nameOf(tv), down = s => cached('down:' + s, 18e5) ? 1 : 0; let failed = false;
    if (name) for (const src of Object.keys(SOURCES).sort((a, b) => down(a) - down(b))) {
      try { const m = (await markets(src, maxAge)).get(name); if (m) return await use(src, m); } catch { failed = true; }
    }
    throw failed ? new Error('The price sources could not be reached. Check your connection and try again.') : Object.assign(new Error('No free data source'), { code: 'nosource' });
  }
  // {bars, map: {src, id}} of any asset
  async function load(tv, interval, n) {
    const m = mapSymbol(tv);
    if (m.src !== 'binance') return firstSource(tv, 36e5, async (src, x) => {
      const bars = await SOURCES[src].candles(x.id, interval, n);
      if (!bars.length) throw new Error('No data');
      return { bars, map: { src, id: x.id } };
    });
    try { return { bars: await binanceKlines(m.id, interval, n), map: m }; } catch (e) {
      const id = m.id.replace(/USDT$/, '-USDT');
      try { return { bars: await okxCandles(id, interval, n), map: { src: 'okx', id } }; } catch { throw e.status === 400 ? Object.assign(e, { code: 'nosource' }) : e; }
    }
  }

  // ---- public API ------------------------------------------------------------
  async function daily(tv) {
    const key = 'd2:' + tv, hit = cached(key, mapSymbol(tv).src === 'binance' ? 5 * 60e3 : 15 * 60e3);
    if (hit) return hit;
    const d = await load(tv, '1d', 320);
    putCache(key, d);
    return d;
  }

  // Binance coins only: hourly bars with the reported taker volume
  async function hourly(id, n = 24) {
    const key = `h:${id}:${n}`, hit = cached(key, 2 * 60e3);
    if (hit) return hit;
    const bars = await binanceKlines(id, '1h', n);
    putCache(key, bars);
    return bars;
  }

  // Prices now: {prices: {symbol: {p, chg}}, failed}. null = no free source; a source that does not answer sets failed
  // and leaves its symbols out, so the caller keeps (and dates) the last ones.
  async function quotes(list) {
    const prices = {}; let failed = false;
    await Promise.all(list.map(async s => {
      const m = mapSymbol(s);
      try {
        if (m.src !== 'binance') { prices[s] = await firstSource(s, 1e4, async (src, x) => ({ p: x.p, chg: x.chg })); return; }
        try {
          const j = await binanceGet(`/api/v3/ticker/24hr?symbol=${encodeURIComponent(m.id)}`);
          prices[s] = +j.lastPrice > 0 ? { p: +j.lastPrice, chg: +j.priceChangePercent } : null;
        } catch (e) {
          if (e.status === 400) { prices[s] = null; return; }
          const [x] = await okxGet(`/market/ticker?instId=${m.id.replace(/USDT$/, '-USDT')}`);
          prices[s] = { p: +x.last, chg: move(+x.last, +x.open24h) };
        }
      } catch (e) { if (e.code === 'nosource') prices[s] = null; else failed = true; }
    }));
    return { prices, failed };
  }
  // The symbols of a list that no free source has, checked once a day. Empty while a source cannot be reached.
  async function uncovered(list) {
    const hit = cached('uncovered', 864e5);
    if (hit) return hit;
    let sure = true;
    const out = (await Promise.all(list.filter(s => mapSymbol(s).src !== 'binance').map(s => firstSource(s, 36e5, async () => null).catch(e => { if (e.code === 'nosource') return s; sure = false; return null; })))).filter(Boolean);
    if (sure) putCache('uncovered', out);
    return out;
  }
  // Bars for the chart and the gauge, kept in memory for a minute.
  const mem = new Map();
  async function candles(tv, interval, n) {
    const key = [tv, interval, n].join(), hit = mem.get(key);
    if (hit && Date.now() - hit.t < 60e3) return hit.d;
    const d = (await load(tv, interval, n)).bars;
    mem.set(key, { t: Date.now(), d });
    return d;
  }

  // Earnings dates of a US stock: {last, next, estimated, src} or null, from the company's own earnings-release
  // filings (8-K item 2.02) on SEC EDGAR. The next date is worked out from the gap between past reports.
  const DAY = 864e5, iso = t => new Date(t).toISOString().slice(0, 10);
  function nextFrom(dates) {
    const ds = [...new Set(dates)].sort().reverse().slice(0, 5);
    if (!ds.length) return null;
    const gaps = ds.slice(1).map((d, i) => (Date.parse(ds[i]) - Date.parse(d)) / DAY).filter(x => x > 50 && x < 130);
    const gap = gaps.length ? gaps.reduce((a, b) => a + b, 0) / gaps.length : 91;
    let n = Date.parse(ds[0]) + gap * DAY;
    while (n < Date.now() - 3 * DAY) n += gap * DAY;
    return { last: ds[0], next: iso(n), estimated: true };
  }
  async function earnings(ticker) {
    const key = 'earn:' + ticker;
    const hit = cached(key, 12 * 36e5);
    if (hit !== null) return hit.v;
    let out = null;
    let failed = false;
    if (!out) {
      try {
        const s = await (await fetch(`https://efts.sec.gov/LATEST/search-index?keysTyped=${encodeURIComponent(ticker)}`)).json();
        const hitE = (s.hits && s.hits.hits || []).find(h => new RegExp(`\\(${ticker.replace('.', '[.-]')}\\b`, 'i').test(h._source.entity));
        if (hitE) {
          const sub = await (await fetch(`https://data.sec.gov/submissions/CIK${String(hitE._id).padStart(10, '0')}.json`)).json();
          const f = sub.filings.recent, dates = [];
          for (let i = 0; i < f.form.length; i++) if (f.form[i] === '8-K' && /2\.02/.test(f.items[i] || '')) dates.push(f.filingDate[i]);
          const n = nextFrom(dates);
          if (n) out = Object.assign(n, { src: 'SEC filings' });
        }
      } catch { failed = true; } // network or SEC refused: try again next time
    }
    if (out || !failed) putCache(key, { v: out });
    return out;
  }

  pruneCache();
  g.Data = { store, settings, mapSymbol, daily, hourly, candles, quotes, uncovered, earnings };
})(window);
