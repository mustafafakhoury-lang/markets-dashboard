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
      const u = `https://api.twelvedata.com/time_series?symbol=${encodeURIComponent(symbol)}&interval=${interval}&outputsize=${size}&apikey=${encodeURIComponent(key)}`;
      const r = await fetch(u);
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

  // ---- public API ------------------------------------------------------------
  async function daily(tv) {
    const m = mapSymbol(tv);
    const key = `d:${m.src}:${m.id}`;
    const hit = cached(key, m.src === 'binance' ? 5 * 60e3 : 30 * 60e3);
    if (hit) return { bars: hit, map: m };
    const bars = m.src === 'binance' ? await binanceKlines(m.id, '1d', 320) : await tdSeries(m.id, '1day', 320);
    putCache(key, bars);
    return { bars, map: m };
  }

  async function hourly(m, n = 24) {
    const key = `h:${m.src}:${m.id}:${n}`;
    const hit = cached(key, m.src === 'binance' ? 2 * 60e3 : 15 * 60e3);
    if (hit) return hit;
    const bars = m.src === 'binance' ? await binanceKlines(m.id, '1h', n) : await tdSeries(m.id, '1h', n);
    putCache(key, bars);
    return bars;
  }

  // 5-minute bars of a US stock in New York time, for the day-trade tools. Kept in memory only:
  // 60 days of them is too large for localStorage.
  const mem = new Map();
  async function bars5(ticker, size) {
    const key = ticker + ':' + size;
    const hit = mem.get(key);
    if (hit && Date.now() - hit.t < 2 * 60e3) return hit.d;
    const d = (await tdValues(ticker, '5min', size)).map(v => ({
      d: v.datetime.slice(0, 10), m: +v.datetime.slice(11, 13) * 60 + +v.datetime.slice(14, 16),
      o: +v.open, h: +v.high, l: +v.low, c: +v.close, v: v.volume != null ? +v.volume : 0,
    }));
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

  pruneCache();
  g.Data = { store, settings, mapSymbol, daily, hourly, bars5, search };
})(window);
