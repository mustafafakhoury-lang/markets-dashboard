// Free market data: Binance public API (crypto, no key) and Twelve Data (stocks, ETFs, metals; user's own key).
(function (g) {
  'use strict';
  const BINANCE = ['https://data-api.binance.vision', 'https://api.binance.com'];
  const CRYPTO_EX = ['BINANCE', 'BYBIT', 'COINBASE', 'KRAKEN', 'OKX', 'BITSTAMP', 'CRYPTO', 'BITFINEX', 'KUCOIN', 'GEMINI', 'CRYPTOCAP', 'MEXC', 'BITGET'];
  const FX_EX = ['FX', 'OANDA', 'FX_IDC', 'FOREXCOM', 'FXCM', 'PEPPERSTONE', 'SAXO', 'TVC', 'CAPITALCOM'];

  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage unavailable */ } },
    del(k) { try { localStorage.removeItem(k); } catch { /* ignore */ } },
  };

  function settings() { return Object.assign({ tdKey: '', acct: 10000, risk: 1 }, store.get('mp-settings', {})); }

  // Map a TradingView symbol to a data source we can query from the browser.
  function mapSymbol(tv) {
    const [ex, tk0] = tv.includes(':') ? tv.toUpperCase().split(':') : ['', tv.toUpperCase()];
    const tk = tk0.replace(/\.P$/, '');
    if (/^(XAUUSD|GOLD)$/.test(tk)) return { src: 'td', id: 'XAU/USD', metal: true };
    if (/^(XAGUSD|SILVER)$/.test(tk)) return { src: 'td', id: 'XAG/USD', metal: true };
    if (/^PAXG/.test(tk)) return { src: 'binance', id: 'PAXGUSDT' };
    if (CRYPTO_EX.includes(ex) || /USDT$|USDC$/.test(tk)) {
      const base = tk.replace(/(USDT|USDC|BUSD|USD|PERP)+$/, '');
      return { src: 'binance', id: base + 'USDT' };
    }
    if (FX_EX.includes(ex) && /^[A-Z]{6}$/.test(tk)) return { src: 'td', id: tk.slice(0, 3) + '/' + tk.slice(3) };
    return { src: 'td', id: tk };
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

  // ---- Twelve Data (rate limited to 8 calls per minute on the free plan) -----
  let tdChain = Promise.resolve();
  let tdLast = 0;
  function tdQueue(fn) {
    const run = tdChain.then(async () => {
      const wait = Math.max(0, tdLast + 7600 - Date.now());
      if (wait) await new Promise(r => setTimeout(r, wait));
      tdLast = Date.now();
      return fn();
    });
    tdChain = run.catch(() => {});
    return run;
  }
  // Raw values oldest first; datetime is the exchange's wall clock ("2026-12-01 09:30:00").
  async function tdValues(symbol, interval, size) {
    const key = settings().tdKey;
    if (!key) throw Object.assign(new Error('No Twelve Data key'), { code: 'nokey' });
    return tdQueue(async () => {
      // The key goes in a header, so it never appears in a URL, the browser history or server logs.
      const u = `https://api.twelvedata.com/time_series?symbol=${encodeURIComponent(symbol)}&interval=${interval}&outputsize=${size}`;
      const r = await fetch(u, { headers: { Authorization: 'apikey ' + key } });
      const j = await r.json();
      if (j.status === 'error' || !j.values) throw new Error(j.message || 'Twelve Data error');
      return j.values.slice().reverse();
    });
  }
  async function tdSeries(symbol, interval, size) {
    return (await tdValues(symbol, interval, size)).map(v => ({
      t: Date.parse(v.datetime), o: +v.open, h: +v.high, l: +v.low, c: +v.close, v: v.volume != null ? +v.volume : 0,
    }));
  }

  // ---- Hyperliquid (free, no key) ---------------------------------------------
  // Its "xyz" market lists perpetual futures that track US stocks, indices, metals and FX. Prices follow
  // the real assets closely, but the volume is traded on Hyperliquid, not on the stock exchange,
  // and the contracts trade around the clock. 5-minute history is about 17 days.
  const HL = 'https://api.hyperliquid.xyz/info';
  const US_EX = ['', 'NASDAQ', 'NYSE', 'AMEX', 'ARCA', 'NYSEARCA', 'BATS', 'CBOE'];
  const HL_ALIAS = { XAUUSD: 'GOLD', XAGUSD: 'SILVER', XPTUSD: 'PLATINUM', XPDUSD: 'PALLADIUM', XCUUSD: 'COPPER', COPPER: 'COPPER',
    DXY: 'DXY', SPX: 'SP500', SPXUSD: 'SP500', US500: 'SP500', NDX: 'XYZ100', NSXUSD: 'XYZ100', NAS100: 'XYZ100', VIX: 'VIX',
    EURUSD: 'EUR', GBPUSD: 'GBP', USDJPY: 'JPY' };
  async function hlPost(body) {
    const r = await fetch(HL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    if (!r.ok) throw new Error(`Hyperliquid ${r.status}`);
    return r.json();
  }
  let hlNames = null;
  async function hlUniverse() {
    if (hlNames) return hlNames;
    let names = cached('hl-uni', 864e5);
    if (!names) {
      const m = await hlPost({ type: 'meta', dex: 'xyz' });
      names = m.universe.filter(u => !u.isDelisted).map(u => u.name.replace(/^xyz:/, ''));
      putCache('hl-uni', names);
    }
    return (hlNames = new Set(names));
  }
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
  const HL_MS = { '5m': 3e5, '1h': 36e5, '1d': 864e5 };
  async function hlCandles(coin, interval, n) {
    const end = Date.now();
    const a = await hlPost({ type: 'candleSnapshot', req: { coin, interval, startTime: end - (n + 2) * HL_MS[interval], endTime: end } });
    if (!Array.isArray(a) || !a.length) throw new Error('No Hyperliquid data for ' + coin.replace('xyz:', ''));
    return a.map(x => ({ t: x.t, o: +x.o, h: +x.h, l: +x.l, c: +x.c, v: +x.v })).slice(-n);
  }

  // ---- public API ------------------------------------------------------------
  // Stocks, ETFs, metals and FX: the user's Twelve Data key when there is one (real exchange volume, longer
  // history), otherwise Hyperliquid. If Twelve Data fails (rate limit, unknown symbol) Hyperliquid fills in.
  const nokey = () => Object.assign(new Error('No Twelve Data key'), { code: 'nokey' });
  async function viaHl(tv, err) {
    const coin = await hlCoin(tv);
    if (!coin) throw err;
    return coin;
  }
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
    if (settings().tdKey) {
      const key = `d:td:${m.id}`;
      const hit = cached(key, 30 * 60e3);
      if (hit) return { bars: hit, map: m };
      try { const bars = await tdSeries(m.id, '1day', 320); putCache(key, bars); return { bars, map: m }; }
      catch (e) { var tdErr = e; }
    }
    const coin = await viaHl(tv, tdErr || nokey());
    const map = { src: 'hl', id: coin };
    const key = `d:hl:${coin}`;
    const hit = cached(key, 15 * 60e3);
    if (hit) return { bars: hit, map };
    const bars = await hlCandles(coin, '1d', 320);
    putCache(key, bars);
    return { bars, map };
  }

  // m: {src: 'binance'|'td'|'hl', id}
  async function hourly(m, n = 24) {
    const key = `h:${m.src}:${m.id}:${n}`;
    const hit = cached(key, m.src === 'td' ? 15 * 60e3 : 2 * 60e3);
    if (hit) return hit;
    const bars = m.src === 'binance' ? await binanceKlines(m.id, '1h', n) : m.src === 'hl' ? await hlCandles(m.id, '1h', n) : await tdSeries(m.id, '1h', n);
    putCache(key, bars);
    return bars;
  }

  // 5-minute bars of a US stock in New York time, for the day-trade tools. Kept in memory only:
  // 60 days of them is too large for localStorage. The array's .src says which source answered.
  const NY = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
  const nyParts = t => { const p = {}; for (const x of NY.formatToParts(t)) p[x.type] = x.value; return { d: `${p.year}-${p.month}-${p.day}`, m: (+p.hour % 24) * 60 + +p.minute }; };
  const mem = new Map();
  async function bars5(ticker, size) {
    const key = ticker + ':' + size;
    const hit = mem.get(key);
    if (hit && Date.now() - hit.t < 2 * 60e3) return hit.d;
    let d, tdErr;
    if (settings().tdKey) {
      try {
        d = (await tdValues(ticker, '5min', size)).map(v => ({
          d: v.datetime.slice(0, 10), m: +v.datetime.slice(11, 13) * 60 + +v.datetime.slice(14, 16),
          o: +v.open, h: +v.high, l: +v.low, c: +v.close, v: v.volume != null ? +v.volume : 0,
        }));
        d.src = 'td';
      } catch (e) { tdErr = e; }
    }
    if (!d) {
      const coin = await viaHl(ticker, tdErr || nokey());
      // the free history is ~5000 bars (24/7); a scan needs the last session, which can be 4 days back over a holiday weekend
      d = (await hlCandles(coin, '5m', size >= 1000 ? 5000 : 1500)).map(b => Object.assign(nyParts(b.t), { o: b.o, h: b.h, l: b.l, c: b.c, v: b.v }));
      d.src = 'hl';
    }
    mem.set(key, { t: Date.now(), d });
    return d;
  }

  // Twelve Data's symbol search is free and needs no key, so the user's key is never sent with it.
  async function search(q) {
    const r = await fetch(`https://api.twelvedata.com/symbol_search?symbol=${encodeURIComponent(q)}&outputsize=30`);
    const j = await r.json();
    if (j.status === 'error' || !Array.isArray(j.data)) throw new Error(j.message || 'Search failed');
    return j.data;
  }

  // Earnings dates of a US stock: {last, next, estimated, src} or null.
  // With a key, Twelve Data's earnings list; without one (or if that fails), the company's own
  // earnings-release filings (8-K item 2.02) on SEC EDGAR. A next date worked out from the gap
  // between past reports is marked estimated.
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
    const k = settings().tdKey;
    if (k) {
      try {
        const r = await tdQueue(() => fetch(`https://api.twelvedata.com/earnings?symbol=${encodeURIComponent(ticker)}`, { headers: { Authorization: 'apikey ' + k } }).then(x => x.json()));
        const list = (r.earnings || []).map(e => e.date).filter(Boolean);
        const today = iso(Date.now()), future = list.filter(d => d >= today).sort();
        if (future.length) out = { last: list.filter(d => d < today).sort().pop() || null, next: future[0], estimated: false, src: 'Twelve Data' };
        else if (list.length) out = Object.assign(nextFrom(list), { src: 'Twelve Data history' });
      } catch { /* fall back to SEC */ }
    }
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
  g.Data = { store, settings, mapSymbol, daily, hourly, bars5, search, hlCoin, earnings };
})(window);
