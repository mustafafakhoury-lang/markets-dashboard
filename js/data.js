// Free market data: Binance (crypto) and Hyperliquid (stocks, indices, metals). No API keys: every visitor gets the same data.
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

  // Map a TradingView symbol to a data source we can query from the browser.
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

  // ---- Binance ---------------------------------------------------------------
  let binanceBase = 0;
  async function binanceKlines(symbol, interval, limit) {
    let lastErr;
    for (let k = 0; k < BINANCE.length; k++) {
      const i = (binanceBase + k) % BINANCE.length;
      try {
        const r = await fetch(`${BINANCE[i]}/api/v3/klines?symbol=${encodeURIComponent(symbol)}&interval=${interval}&limit=${limit}`);
        if (!r.ok) throw new Error(`Binance ${r.status} for ${symbol}`);
        const a = await r.json();
        binanceBase = i;
        // [openTime, o, h, l, c, v, closeTime, quoteVol, trades, takerBuyBase, takerBuyQuote, _]
        return a.map(x => ({ t: x[0], o: +x[1], h: +x[2], l: +x[3], c: +x[4], v: +x[5], tb: +x[9], qv: +x[7], tbq: +x[10] }));
      } catch (e) { lastErr = e; }
    }
    throw lastErr;
  }

  // ---- Hyperliquid (free, no key) ---------------------------------------------
  // Its "xyz" market lists perpetual futures that track US stocks, indices, metals and FX. Prices follow
  // the real assets closely, but the volume is traded on Hyperliquid, not on the stock exchange,
  // and the contracts trade around the clock. 5-minute history is about 17 days.
  const HL = 'https://api.hyperliquid.xyz/info';
  const US_EX = ['', 'NASDAQ', 'NYSE', 'AMEX', 'ARCA', 'NYSEARCA', 'BATS', 'CBOE'];
  const HL_ALIAS = { XAUUSD: 'GOLD', XAGUSD: 'SILVER', XPTUSD: 'PLATINUM', XPDUSD: 'PALLADIUM', XCUUSD: 'COPPER', WTICOUSD: 'CL', BCOUSD: 'BRENTOIL', NATGASUSD: 'NATGAS', JP225USD: 'JP225', COPPER: 'COPPER',
    DXY: 'DXY', SPX: 'SP500', SPXUSD: 'SP500', US500: 'SP500', NDX: 'XYZ100', NSXUSD: 'XYZ100', NAS100: 'XYZ100', VIX: 'VIX',
    EURUSD: 'EUR', GBPUSD: 'GBP', USDJPY: 'JPY' };
  async function hlPost(body) {
    const r = await fetch(HL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    if (!r.ok) throw new Error(`Hyperliquid ${r.status}`);
    return r.json();
  }
  // Every market that is really trading: name -> {p: price, chg: 24-hour change in %}. Some listed markets have no
  // trades and a frozen price, so they are left out.
  async function hlMarkets() {
    const [m, ctx] = await hlPost({ type: 'metaAndAssetCtxs', dex: 'xyz' }), out = new Map();
    m.universe.forEach((u, i) => {
      const c = ctx[i], p = +c.markPx, prev = +c.prevDayPx;
      if (!u.isDelisted && p > 0 && +c.dayNtlVlm > 0) out.set(u.name.replace(/^xyz:/, ''), { p, chg: prev > 0 ? (p / prev - 1) * 100 : null });
    });
    return out;
  }
  let hlNames = null;
  const hlUniverse = () => hlNames = hlNames || (async () => {
    let names = cached('hl-live', 36e5);
    if (!names) { names = [...(await hlMarkets()).keys()]; putCache('hl-live', names); }
    return new Set(names);
  })().catch(e => { hlNames = null; throw e; });
  // TradingView symbol -> Hyperliquid coin ('xyz:AAPL'), or null when it has no market for it.
  // Stocks match by exact ticker on US exchanges only; metals, indices and FX through HL_ALIAS.
  // Hyperliquid names that are commodities, indices or currencies, so a stock with the same ticker
  // (NYSE:GOLD is Gold.com, NYSE:CL is Colgate) is never matched to them.
  const HL_NOT_STOCK = new Set(['GOLD', 'SILVER', 'COPPER', 'CL', 'NATGAS', 'URANIUM', 'ALUMINIUM', 'PLATINUM', 'PALLADIUM', 'DXY', 'VIX',
    'SP500', 'XYZ100', 'JPY', 'EUR', 'GBP', 'KRW', 'CORN', 'WHEAT', 'BRENTOIL', 'TTF', 'HO', 'JP225', 'KR200', 'NIFTY', 'IBOV', 'H100', 'VOL', 'DRAM']);
  async function hlCoin(tv) {
    const [ex, tk] = tv.includes(':') ? tv.toUpperCase().split(':') : ['', tv.toUpperCase()];
    const name = US_EX.includes(ex) ? (HL_NOT_STOCK.has(tk) ? null : tk) : HL_ALIAS[tk];
    if (!name) return null;
    const u = await hlUniverse().catch(() => null);
    return u && u.has(name) ? 'xyz:' + name : null;
  }
  const HL_MS = { '5m': 3e5, '1h': 36e5, '4h': 144e5, '1d': 864e5 };
  async function hlCandles(coin, interval, n) {
    const end = Date.now();
    const a = await hlPost({ type: 'candleSnapshot', req: { coin, interval, startTime: end - (n + 2) * HL_MS[interval], endTime: end } });
    if (!Array.isArray(a) || !a.length) throw new Error('No Hyperliquid data for ' + coin.replace('xyz:', ''));
    return a.map(x => ({ t: x.t, o: +x.o, h: +x.h, l: +x.l, c: +x.c, v: +x.v })).slice(-n);
  }

  // ---- public API ------------------------------------------------------------
  async function daily(tv) {
    const m = mapSymbol(tv);
    if (m.src === 'binance') {
      const key = `d:binance:${m.id}`;
      const hit = cached(key, 5 * 60e3);
      if (hit) return { bars: hit, map: m };
      const bars = await binanceKlines(m.id, '1d', 320);
      putCache(key, bars);
      return { bars, map: m };
    }
    const coin = await hlCoin(tv);
    if (!coin) throw Object.assign(new Error('No free data source'), { code: 'nosource' });
    const map = { src: 'hl', id: coin };
    const key = `d:hl:${coin}`;
    const hit = cached(key, 15 * 60e3);
    if (hit) return { bars: hit, map };
    const bars = await hlCandles(coin, '1d', 320);
    putCache(key, bars);
    return { bars, map };
  }

  // m: {src: 'binance'|'hl', id}
  async function hourly(m, n = 24) {
    const key = `h:${m.src}:${m.id}:${n}`;
    const hit = cached(key, 2 * 60e3);
    if (hit) return hit;
    const bars = m.src === 'binance' ? await binanceKlines(m.id, '1h', n) : await hlCandles(m.id, '1h', n);
    putCache(key, bars);
    return bars;
  }

  // Prices now: {prices: {symbol: {p, chg}}, failed}. null = no free source; a source that does not answer sets failed
  // and leaves its symbols out, so the caller keeps (and dates) the last ones.
  async function quotes(list) {
    const prices = {}; let failed = false;
    const hl = list.some(s => mapSymbol(s).src === 'hl') ? hlMarkets().catch(() => null) : null;
    await Promise.all(list.map(async s => {
      const m = mapSymbol(s);
      try {
        if (m.src === 'hl') {
          const all = await hl; if (!all) throw new Error();
          const coin = await hlCoin(s);
          prices[s] = coin && all.get(coin.slice(4)) || null;
          return;
        }
        let r;
        for (const base of BINANCE) { r = await fetch(`${base}/api/v3/ticker/24hr?symbol=${encodeURIComponent(m.id)}`).catch(() => null); if (r && (r.ok || r.status === 400)) break; }
        if (!r || !r.ok && r.status !== 400) throw new Error();
        const j = await r.json();
        prices[s] = r.ok && +j.lastPrice > 0 ? { p: +j.lastPrice, chg: +j.priceChangePercent } : null;
      } catch { failed = true; }
    }));
    return { prices, failed };
  }
  // Bars for the chart and the gauge, kept in memory for a minute.
  const mem = new Map();
  async function candles(tv, interval, n) {
    const key = [tv, interval, n].join(), hit = mem.get(key);
    if (hit && Date.now() - hit.t < 60e3) return hit.d;
    const m = mapSymbol(tv), coin = m.src === 'hl' ? await hlCoin(tv) : null;
    if (m.src === 'hl' && !coin) throw new Error('No free data source');
    const d = coin ? await hlCandles(coin, interval, n) : await binanceKlines(m.id, interval, n);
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
  g.Data = { store, settings, mapSymbol, daily, hourly, candles, quotes, hlCoin, earnings };
})(window);
