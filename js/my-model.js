// My Qimto: the money model. Plain functions and no page code, so `node --test` can check that every figure reconciles.
// Money is in US dollars (an amount typed in another currency is converted at entry and keeps its original).
// Balances are never stored: an account's balance is its opening balance plus its transactions, and a holding is the
// sum of its purchases and sales, so a figure cannot drift from the records behind it.
(function (g) {
  'use strict';
  const DAY = 864e5, OZ = 31.1035;
  const iso = t => new Date(t).toISOString().slice(0, 10);
  const dayT = d => Date.parse(d + 'T12:00:00Z');
  const addDays = (d, n) => iso(dayT(d) + n * DAY);
  const r2 = x => Math.round(x * 100) / 100;
  const sum = a => a.reduce((s, x) => s + x, 0);
  const dim = (y, m) => new Date(Date.UTC(y, m + 1, 0)).getUTCDate(); // days in month m (0-11)
  const mkDate = (y, m, d) => iso(Date.UTC(y, m, Math.min(d, dim(y, m)), 12));

  const CATS = { housing: 'Housing', utilities: 'Utilities', food: 'Food', transport: 'Transport', shopping: 'Shopping', entertainment: 'Entertainment', health: 'Health', other: 'Other' };
  const INCOME_CATS = { salary: 'Salary', freelance: 'Freelance', other: 'Other income' };
  const CLASSES = [['stocks', 'Stocks'], ['etf', 'ETFs and index funds'], ['gold', 'Gold'], ['silver', 'Silver'], ['crypto', 'Crypto'], ['realestate', 'Real estate'], ['cash', 'Cash'], ['other', 'Other']];
  const ACCOUNT_TYPES = { checking: 'Everyday', savings: 'Savings', brokerage: 'Brokerage', cash: 'Cash', credit: 'Credit card', loan: 'Loan' };
  const LIABILITY = t => t === 'credit' || t === 'loan';

  // Instruments the site already prices (js/data.js). Index funds are valued at their index level.
  const MARKET = {
    'FOREXCOM:SPXUSD': ['S&P 500 index fund', 'etf', 'unit'], 'FOREXCOM:NSXUSD': ['Nasdaq 100 index fund', 'etf', 'unit'],
    'NASDAQ:NVDA': ['Nvidia', 'stocks', 'share'], 'NASDAQ:AAPL': ['Apple', 'stocks', 'share'], 'NASDAQ:MSFT': ['Microsoft', 'stocks', 'share'],
    'NASDAQ:AMZN': ['Amazon', 'stocks', 'share'], 'NASDAQ:GOOGL': ['Alphabet', 'stocks', 'share'], 'NASDAQ:META': ['Meta', 'stocks', 'share'],
    'NASDAQ:TSLA': ['Tesla', 'stocks', 'share'], 'NASDAQ:NFLX': ['Netflix', 'stocks', 'share'],
    'OANDA:XAUUSD': ['Gold, ounce', 'gold', 'oz'], 'OANDA:XAGUSD': ['Silver, ounce', 'silver', 'oz'],
    'OANDA:XPTUSD': ['Platinum, ounce', 'other', 'oz'], 'OANDA:XPDUSD': ['Palladium, ounce', 'other', 'oz'],
    'BINANCE:BTCUSDT': ['Bitcoin', 'crypto', 'BTC'], 'BINANCE:ETHUSDT': ['Ethereum', 'crypto', 'ETH'], 'BINANCE:SOLUSDT': ['Solana', 'crypto', 'SOL'],
    'BINANCE:XRPUSDT': ['XRP', 'crypto', 'XRP'], 'BINANCE:BNBUSDT': ['BNB', 'crypto', 'BNB'],
  };
  const SPOT = { gold: 'OANDA:XAUUSD', silver: 'OANDA:XAGUSD' };

  // The asset behind a holding id: a market instrument, a physical metal item (valued from the spot price of its
  // fine metal) or an item you value yourself.
  function asset(state, id) {
    if (MARKET[id]) { const [name, cls, unit] = MARKET[id]; return { id, name, cls, unit, tv: id, factor: 1 }; }
    const a = state.assets && state.assets[id];
    if (!a) return { id, name: id, cls: 'other', unit: 'unit', tv: null, factor: 1 };
    if (a.metal) return Object.assign({ cls: a.metal, unit: 'item', tv: SPOT[a.metal], factor: a.grams * a.purity / OZ }, a, { id });
    return Object.assign({ cls: 'other', unit: 'item', tv: null, factor: 1 }, a, { id });
  }

  // ---- prices: {tv: {s: [[t, close]...] oldest first, live}} ---------------------------------------------
  function priceAt(prices, tv, date, today) {
    const p = prices && prices[tv]; if (!p) return null;
    if (date >= today && p.live > 0) return p.live;
    const s = p.s || [], end = dayT(date) + DAY / 2; // daily bars are stamped with their opening time: those that open before the day ends
    let lo = 0, hi = s.length - 1, best = null;
    while (lo <= hi) { const m = (lo + hi) >> 1; if (s[m][0] < end) { best = s[m][1]; lo = m + 1; } else hi = m - 1; }
    return best;
  }
  function unitValue(state, prices, id, date, today) {
    const a = asset(state, id);
    if (a.manual) return a.value; // your own estimate (real estate, other)
    const p = a.tv ? priceAt(prices, a.tv, date, today) : null;
    return p == null ? null : p * a.factor;
  }

  // ---- ledger ------------------------------------------------------------------------------------------
  const byDate = (a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : (a.seq || 0) - (b.seq || 0);
  // What a transaction does to each account: {accountId: change}
  function effects(t) {
    const e = {};
    const add = (k, v) => { if (k) e[k] = (e[k] || 0) + v; };
    if (t.type === 'income' || t.type === 'sell') add(t.account, t.amount);
    else if (t.type === 'expense' || t.type === 'buy') add(t.account, -t.amount);
    else if (t.type === 'transfer') { add(t.account, -t.amount); add(t.to, t.amount); }
    return e;
  }
  function balances(state, upto) {
    const b = {}; for (const a of state.accounts) b[a.id] = a.opening;
    for (const t of state.txs) if (!upto || t.date <= upto) for (const [k, v] of Object.entries(effects(t))) b[k] = (b[k] || 0) + v;
    for (const k in b) b[k] = r2(b[k]);
    return b;
  }
  // Average-cost holdings: {id: {qty, cost, realized}}
  function holdings(state, upto) {
    const h = {};
    for (const t of state.txs.slice().sort(byDate)) {
      if (upto && t.date > upto) continue;
      if (t.type !== 'buy' && t.type !== 'sell') continue;
      const x = h[t.asset] || (h[t.asset] = { qty: 0, cost: 0, realized: 0 });
      if (t.type === 'buy') { x.qty += t.qty; x.cost += t.amount; }
      else { const avg = x.qty > 0 ? x.cost / x.qty : 0, q = Math.min(t.qty, x.qty); x.cost -= avg * q; x.qty -= q; x.realized += t.amount - avg * q; }
    }
    for (const k in h) { if (h[k].qty < 1e-12) { h[k].qty = 0; h[k].cost = 0; } }
    return h;
  }

  // Everything you own and owe on a date. Items without a price are listed in `unpriced` and left out of the totals.
  function position(state, prices, date, today) {
    const bal = balances(state, date), hs = holdings(state, date), out = { date, accounts: bal, items: [], unpriced: [] };
    let invest = 0, cost = 0;
    for (const [id, x] of Object.entries(hs)) {
      if (!x.qty) continue;
      const a = asset(state, id), u = unitValue(state, prices, id, date, today);
      if (u == null) { out.unpriced.push({ id, name: a.name, qty: x.qty, cost: x.cost }); continue; }
      const value = x.qty * u;
      out.items.push({ id, name: a.name, cls: a.cls, unit: a.unit, qty: x.qty, cost: x.cost, value, gain: value - x.cost, realized: x.realized, asset: a });
      invest += value; cost += x.cost;
    }
    const accs = state.accounts.map(a => ({ a, b: bal[a.id] || 0 }));
    const cashAssets = sum(accs.filter(x => !LIABILITY(x.a.type) && x.b > 0).map(x => x.b));
    const overdrawn = sum(accs.filter(x => !LIABILITY(x.a.type) && x.b < 0).map(x => -x.b));
    const owed = sum(accs.filter(x => LIABILITY(x.a.type)).map(x => -x.b)); // positive number owed
    const brokerCash = sum(accs.filter(x => x.a.type === 'brokerage').map(x => Math.max(0, x.b)));
    Object.assign(out, {
      invest, cost, gain: invest - cost, brokerCash, cash: cashAssets,
      assets: cashAssets + invest, liabilities: owed + overdrawn,
      netWorth: cashAssets + invest - owed - overdrawn,
      savings: sum(accs.filter(x => x.a.type === 'savings').map(x => x.b)),
    });
    return out;
  }

  // Daily history from the first record to today: net worth, investments at market value, what was paid in, savings,
  // and cash waiting in brokerage accounts (part of the portfolio, as on a brokerage statement).
  function history(state, prices, today) {
    const start = state.start, days = [], txs = state.txs.slice().sort(byDate);
    const bal = {}; for (const a of state.accounts) bal[a.id] = a.opening;
    const h = {}; let i = 0;
    for (let d = start; d <= today; d = addDays(d, 1)) {
      for (; i < txs.length && txs[i].date <= d; i++) {
        const t = txs[i];
        for (const [k, v] of Object.entries(effects(t))) bal[k] = (bal[k] || 0) + v;
        if (t.type === 'buy' || t.type === 'sell') {
          const x = h[t.asset] || (h[t.asset] = { qty: 0, cost: 0 });
          if (t.type === 'buy') { x.qty += t.qty; x.cost += t.amount; }
          else { const avg = x.qty ? x.cost / x.qty : 0, q = Math.min(t.qty, x.qty); x.cost -= avg * q; x.qty -= q; }
        }
      }
      let inv = 0, paid = 0, gap = false;
      for (const [id, x] of Object.entries(h)) {
        if (x.qty <= 1e-12) continue;
        const u = unitValue(state, prices, id, d, today);
        if (u == null) { gap = true; continue; }
        inv += x.qty * u; paid += x.cost;
      }
      let cash = 0, owed = 0, sav = 0, bro = 0;
      for (const a of state.accounts) {
        const b = bal[a.id] || 0;
        if (LIABILITY(a.type)) owed -= b; else cash += b;
        if (a.type === 'savings') sav += b;
        if (a.type === 'brokerage') bro += Math.max(0, b);
      }
      days.push({ d, nw: cash + inv - owed, inv, paid, sav, bro, gap });
    }
    return days;
  }

  // ---- periods -----------------------------------------------------------------------------------------
  // The pay period that holds `today`: from the last payday to the day before the next one.
  function payPeriod(today, payday) {
    const y = +today.slice(0, 4), m = +today.slice(5, 7) - 1, d = +today.slice(8, 10);
    const thisPay = mkDate(y, m, payday);
    const start = today >= thisPay ? thisPay : mkDate(m ? y : y - 1, m ? m - 1 : 11, payday);
    const sy = +start.slice(0, 4), sm = +start.slice(5, 7) - 1;
    const next = mkDate(sm === 11 ? sy + 1 : sy, (sm + 1) % 12, payday);
    return { start, end: addDays(next, -1), next, daysLeft: Math.round((dayT(next) - dayT(today)) / DAY), today, d };
  }
  function prevPeriod(p, payday) { return payPeriod(addDays(p.start, -1), payday); }
  const inRange = (t, a, b) => t.date >= a && t.date <= b;
  function flows(state, from, to) {
    const out = { income: 0, expense: 0, byCat: {}, byIncome: {}, txs: [] };
    for (const t of state.txs) {
      if (!inRange(t, from, to)) continue;
      if (t.type === 'income') { out.income += t.amount; out.byIncome[t.category] = (out.byIncome[t.category] || 0) + t.amount; out.txs.push(t); }
      if (t.type === 'expense') { out.expense += t.amount; out.byCat[t.category] = (out.byCat[t.category] || 0) + t.amount; out.txs.push(t); }
    }
    return out;
  }
  // Calendar months from the first record: [{m:'2026-01', income, expense, byCat}]
  function months(state, today) {
    const out = [];
    for (let m = state.start.slice(0, 7); m <= today.slice(0, 7);) {
      const y = +m.slice(0, 4), mo = +m.slice(5, 7) - 1, f = flows(state, m + '-01', mkDate(y, mo, 31));
      out.push(Object.assign({ m }, f));
      m = mo === 11 ? `${y + 1}-01` : `${y}-${String(mo + 2).padStart(2, '0')}`;
    }
    return out;
  }

  // Recurring items due after today and before the next payday that have not been recorded yet
  function upcoming(state, today, until) {
    const out = [];
    for (let d = addDays(today, 1); d <= until; d = addDays(d, 1)) {
      const y = +d.slice(0, 4), m = +d.slice(5, 7) - 1;
      for (const r of state.recurring) {
        if (r.kind === 'income') continue;
        if (mkDate(y, m, r.day) !== d) continue;
        if (state.txs.some(t => t.rec === r.id && t.date.slice(0, 7) === d.slice(0, 7))) continue;
        out.push(Object.assign({ date: d }, r));
      }
    }
    return out;
  }

  // Available to spend until the next payday: what came in this period, less what was spent, the bills still to come,
  // the planned savings and investments, and the cash reserve. A plan can be tried out without changing any record.
  function available(state, today, plan) {
    plan = Object.assign({}, state.plan, plan || {});
    const p = payPeriod(today, plan.payday), f = flows(state, p.start, today);
    const bills = upcoming(state, today, p.end);
    const billsLeft = sum(bills.map(b => b.amount));
    // recurring transfers already made this period (a loan payment) are committed money too
    const postedTransfers = sum(state.txs.filter(t => t.type === 'transfer' && t.rec && state.recurring.some(r => r.id === t.rec && r.kind === 'transfer') && inRange(t, p.start, today)).map(t => t.amount));
    const committed = billsLeft + postedTransfers + plan.save + plan.invest + plan.reserve;
    const left = f.income - f.expense - committed;
    return { period: p, plan, income: f.income, spent: f.expense, bills, billsLeft, postedTransfers, committed, left, perDay: p.daysLeft > 0 ? left / p.daysLeft : left };
  }

  // ---- goals and projections ---------------------------------------------------------------------------
  function goalDate(g, monthly, today) {
    const need = g.target - g.saved;
    if (need <= 0) return { months: 0, date: today, done: true };
    if (!(monthly > 0)) return { months: Infinity, date: null };
    const n = Math.ceil(need / monthly), y = +today.slice(0, 4), m = +today.slice(5, 7) - 1 + n;
    return { months: n, date: mkDate(y + Math.floor(m / 12), m % 12, 1) };
  }
  // Monthly contributions into a starting value, compounded monthly. Hypothetical: returns are never guaranteed.
  function project({ start = 0, monthly = 0, years = 10, rate = 6, inflation = 3 }) {
    const rows = [{ y: 0, paid: start, value: start, real: start }];
    let v = start, paid = start;
    const r = rate / 100 / 12;
    for (let m = 1; m <= years * 12; m++) {
      v = v * (1 + r) + monthly; paid += monthly;
      if (m % 12 === 0) rows.push({ y: m / 12, paid, value: v, real: v / Math.pow(1 + inflation / 100, m / 12) });
    }
    return rows;
  }

  // ---- insights: plain rules over your own records, each with the figures behind it --------------------
  function insights(state, prices, today) {
    const out = [], ms = months(state, today).slice(0, -1).slice(-3), pos = position(state, prices, today, today);
    const avgExp = ms.length ? sum(ms.map(m => m.expense)) / ms.length : 0, avgInc = ms.length ? sum(ms.map(m => m.income)) / ms.length : 0;
    if (avgInc > 0) {
      const rate = (avgInc - avgExp) / avgInc * 100;
      out.push({ id: 'rate', tone: rate >= 20 ? 'good' : 'warn', title: `You kept ${rate.toFixed(0)}% of your income`, body: `Average of the last ${ms.length} full months: income ${m0(avgInc)}, spending ${m0(avgExp)}.`, n: rate });
    }
    if (avgExp > 0) {
      const cover = pos.savings / avgExp;
      out.push({ id: 'emergency', tone: cover >= 6 ? 'good' : 'warn', title: `Savings cover ${cover.toFixed(1)} months of spending`, body: cover >= 6 ? 'Six months or more is the usual emergency fund target.' : `Six months would be ${m0(avgExp * 6)}, ${m0(avgExp * 6 - pos.savings)} more than your savings.`, n: cover });
      const chk = state.accounts.filter(a => a.type === 'checking').reduce((s, a) => s + Math.max(0, pos.accounts[a.id] || 0), 0);
      if (chk > avgExp * 2) out.push({ id: 'idle', tone: 'info', title: `${m0(chk - avgExp * 2)} more than two months of spending is in your everyday account`, body: 'Money you will not need soon could go to a savings goal or an investment.', n: chk });
    }
    const p = payPeriod(today, state.plan.payday), f = flows(state, p.start, today);
    for (const [c, lim] of Object.entries(state.budgets)) if (lim > 0 && (f.byCat[c] || 0) > lim) out.push({ id: 'over-' + c, tone: 'bad', title: `${CATS[c]} is over budget`, body: `${m0(f.byCat[c])} spent of ${m0(lim)} this pay period.` });
    const subs = state.recurring.filter(r => r.kind === 'subscription');
    if (subs.length) out.push({ id: 'subs', tone: 'info', title: `Subscriptions cost ${m0(sum(subs.map(s => s.amount)))} a month`, body: `${subs.length} subscriptions: ${subs.map(s => s.name).join(', ')}.` });
    const card = state.accounts.filter(a => a.type === 'credit').reduce((s, a) => s + Math.max(0, -(pos.accounts[a.id] || 0)), 0);
    if (card > 0) out.push({ id: 'card', tone: 'info', title: `${m0(card)} is on your credit card`, body: 'Paying it in full each month avoids interest.' });
    return out;
  }
  const m0 = x => '$' + Math.round(x).toLocaleString('en-US');

  // ---- changes -----------------------------------------------------------------------------------------
  let seqN = 1e6;
  const uid = p => p + Math.random().toString(36).slice(2, 9);
  function validTx(state, t, pos) {
    if (!(t.amount > 0) || !isFinite(t.amount)) return 'Enter an amount above zero.';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(t.date || '')) return 'Choose a date.';
    if (!state.accounts.some(a => a.id === t.account)) return 'Choose an account.';
    if (t.type === 'transfer' && (!state.accounts.some(a => a.id === t.to) || t.to === t.account)) return 'Choose two different accounts.';
    if ((t.type === 'buy' || t.type === 'sell') && !(t.qty > 0)) return 'Enter a quantity above zero.';
    // money cannot leave a cash account that does not hold it (a card or a loan can grow)
    const from = state.accounts.find(a => a.id === t.account);
    if ((t.type === 'expense' || t.type === 'buy' || t.type === 'transfer') && !LIABILITY(from.type)) {
      const left = balances(state)[t.account];
      if (t.amount > left + 0.005) return `${from.name} holds ${m0(Math.max(0, left))}. Choose another account or a smaller amount.`;
    }
    if (t.type === 'sell') { const held = (holdings(state)[t.asset] || {}).qty || 0; if (t.qty > held + 1e-9) return `You hold ${+held.toFixed(8)}; you cannot sell more than that.`; }
    return null;
  }
  function addTx(state, t) {
    const err = validTx(state, t); if (err) return { error: err };
    const tx = Object.assign({ id: uid('t'), seq: seqN++ }, t, { amount: r2(t.amount) });
    state.txs.push(tx);
    return { tx };
  }
  function removeTx(state, id) { const i = state.txs.findIndex(t => t.id === id); return i < 0 ? null : state.txs.splice(i, 1)[0]; }
  // Put money towards a goal: a transfer into the goal's account, and the goal's share of that account grows
  function fundGoal(state, goalId, amount, from, date) {
    const g = state.goals.find(x => x.id === goalId); if (!g) return { error: 'Goal not found.' };
    const r = from === g.account ? { tx: null } : addTx(state, { type: 'transfer', account: from, to: g.account, amount, date, category: 'savings', payee: `To ${g.name}` });
    if (r.error) return r;
    g.saved = r2(g.saved + amount);
    return r;
  }
  // Goals can only hold what is in their accounts
  function unallocated(state) {
    const b = balances(state), out = {};
    for (const a of state.accounts.filter(x => x.type === 'savings')) out[a.id] = r2((b[a.id] || 0) - sum(state.goals.filter(x => x.account === a.id).map(x => x.saved)));
    return out;
  }

  // ---- the demo: fictional records over the last twelve months and this one ----------------------------
  // Deterministic (the same records every time for the same day), priced with real closing prices where the site
  // has them. A purchase dated before an instrument's first available price waits, as cash, until the first day that
  // has one, and one that never gets a price is left out, so no price is ever invented.
  function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function demo(today, prices) {
    const R = rng(19), between = (a, b) => r2(a + R() * (b - a));
    const y = +today.slice(0, 4), m = +today.slice(5, 7) - 1;
    const start = mkDate(y - 1, m, 1); // the first day of the same month last year
    const state = {
      demo: true, start, profile: { name: '', currency: 'USD' },
      accounts: [
        { id: 'chk', name: 'Everyday account', type: 'checking', opening: 3400 },
        { id: 'sav', name: 'Savings account', type: 'savings', opening: 8000 },
        { id: 'brk', name: 'Brokerage account', type: 'brokerage', opening: 17800 },
        { id: 'wal', name: 'Cash wallet', type: 'cash', opening: 150 },
        { id: 'card', name: 'Credit card', type: 'credit', opening: -420 },
        { id: 'loan', name: 'Car loan', type: 'loan', opening: -9000 },
      ],
      txs: [], assets: {
        'phys:lira': { name: 'Gold lira (8 g, 21K)', metal: 'gold', grams: 8, purity: 0.875, form: 'coin' },
        'phys:bar1oz': { name: 'Gold bar, 1 ounce (24K)', metal: 'gold', grams: OZ, purity: 0.999, form: 'bar' },
        'phys:ring': { name: '18K ring (6 g)', metal: 'gold', grams: 6, purity: 0.75, form: 'jewellery' },
        'phys:ag1oz': { name: 'Silver bar, 1 ounce', metal: 'silver', grams: OZ, purity: 0.999, form: 'bar' },
      },
      budgets: { housing: 1200, utilities: 200, food: 600, transport: 300, shopping: 250, entertainment: 120, health: 100, other: 150 },
      recurring: [
        { id: 'rent', name: 'Rent', amount: 1200, day: 1, category: 'housing', account: 'chk', kind: 'bill' },
        { id: 'gym', name: 'Gym', amount: 40, day: 3, category: 'health', account: 'card', kind: 'subscription' },
        { id: 'power', name: 'Electricity and generator', amount: 90, day: 5, category: 'utilities', account: 'chk', kind: 'bill' },
        { id: 'net', name: 'Internet', amount: 45, day: 8, category: 'utilities', account: 'chk', kind: 'bill' },
        { id: 'loan', name: 'Car loan payment', amount: 250, day: 10, category: 'loan', account: 'chk', to: 'loan', kind: 'transfer' },
        { id: 'loanint', name: 'Car loan interest', amount: 40, day: 10, category: 'other', account: 'chk', kind: 'bill' },
        { id: 'phone', name: 'Phone', amount: 30, day: 12, category: 'utilities', account: 'chk', kind: 'bill' },
        { id: 'netflix', name: 'Netflix', amount: 15.49, day: 14, category: 'entertainment', account: 'card', kind: 'subscription' },
        { id: 'spotify', name: 'Spotify', amount: 10.99, day: 18, category: 'entertainment', account: 'card', kind: 'subscription' },
        { id: 'cloud', name: 'Cloud storage', amount: 2.99, day: 20, category: 'other', account: 'card', kind: 'subscription' },
        { id: 'salary', name: 'Salary', amount: 5000, day: 25, category: 'salary', account: 'chk', kind: 'income' },
      ],
      plan: { payday: 25, save: 1000, invest: 900, reserve: 150 },
      goals: [], watch: ['OANDA:XAUUSD', 'OANDA:XAGUSD', 'NASDAQ:MSFT', 'BINANCE:ETHUSDT'], alerts: [],
    };
    const T = (o) => { state.txs.push(Object.assign({ id: 'd' + state.txs.length, seq: state.txs.length }, o, { amount: r2(o.amount) })); };
    const price = (tv, d) => priceAt(prices, tv, d, '9999-12-31'); // closing prices only, never today's live price
    const pending = [];
    const buy = (assetId, amount, d, account, payee) => {
      const a = asset(state, assetId), p = price(a.tv, d);
      if (!(p > 0)) { pending.push([assetId, amount, account, payee]); return; } // no price yet: the money waits
      const unit = p * a.factor, qty = a.metal ? Math.max(1, Math.round(amount / unit)) : amount / unit;
      const cost = a.metal ? qty * unit * (a.form === 'jewellery' ? 1.18 : a.form === 'coin' ? 1.06 : 1.03) : amount; // shops add a premium to physical metal
      T({ type: 'buy', date: d, account, asset: assetId, qty, amount: cost, price: unit, payee: payee || a.name, category: 'invest' });
    };
    const bal = (acc, d) => balances(state, d)[acc];
    const cardBal = d => bal('card', d);
    // the wallet only pays when it holds the cash; otherwise the card does
    const wallet = (amount, d) => bal('wal', d) >= amount ? 'wal' : 'card';
    // investments already owned when the records begin, bought on the first day with the brokerage balance
    for (const [tv, amt] of [['FOREXCOM:SPXUSD', 8000], ['FOREXCOM:NSXUSD', 3000], ['NASDAQ:NVDA', 2500], ['NASDAQ:AAPL', 1800], ['BINANCE:BTCUSDT', 2500]]) buy(tv, amt, start, 'brk', 'Opening position');
    const oneOff = { 3: [12, 'transport', 340, 'Car service'], 7: [8, 'entertainment', 1150, 'Summer trip'], 8: [23, 'health', 260, 'Dentist'], 10: [6, 'shopping', 890, 'Laptop'] };
    let mi = 0;
    for (let d = start; d <= today; d = addDays(d, 1)) {
      const dd = +d.slice(8, 10), mm = +d.slice(5, 7) - 1, yy = +d.slice(0, 4), dow = new Date(dayT(d)).getUTCDay();
      if (dd === 1 && d !== start) mi++;
      for (const x of pending.splice(0)) buy(x[0], x[1], d, x[2], x[3]);
      for (const r of state.recurring) {
        if (mkDate(yy, mm, r.day) !== d) continue;
        const amount = r.id === 'power' ? between(64, 118) : r.amount;
        if (r.kind === 'income') T({ type: 'income', date: d, account: r.account, amount, category: r.category, payee: 'Employer', rec: r.id });
        else if (r.kind === 'transfer') T({ type: 'transfer', date: d, account: r.account, to: r.to, amount, category: r.category, payee: r.name, rec: r.id });
        else T({ type: 'expense', date: d, account: r.account, amount, category: r.category, payee: r.name, rec: r.id });
      }
      if (dd === 15 && cardBal(addDays(d, -1)) < 0) T({ type: 'transfer', date: d, account: 'chk', to: 'card', amount: -cardBal(addDays(d, -1)), category: 'card', payee: 'Credit card payment' });
      if (dd === 26) { T({ type: 'transfer', date: d, account: 'chk', to: 'sav', amount: state.plan.save, category: 'savings', payee: 'Monthly saving' }); T({ type: 'transfer', date: d, account: 'chk', to: 'brk', amount: state.plan.invest, category: 'invest', payee: 'Monthly investing' }); }
      if (dd === 27) { buy('FOREXCOM:SPXUSD', 500, d, 'brk'); buy('FOREXCOM:NSXUSD', 150, d, 'brk'); buy('NASDAQ:NVDA', 150, d, 'brk'); buy('BINANCE:BTCUSDT', 100, d, 'brk'); }
      if (oneOff[mi] && oneOff[mi][0] === dd) { const [, c, a, p] = oneOff[mi]; T({ type: 'expense', date: d, account: 'card', amount: a, category: c, payee: p }); }
      if (dd === 12 && [2, 5, 7, 10].includes(mi)) T({ type: 'income', date: d, account: 'chk', amount: between(550, 900), category: 'freelance', payee: 'Design project' });
      if (dd % 6 === 2) T({ type: 'expense', date: d, account: R() < 0.6 ? 'chk' : 'card', amount: between(55, 95), category: 'food', payee: ['Spinneys', 'Carrefour', 'Charcutier Aoun', 'TSC'][Math.floor(R() * 4)] });
      if (dow === 5 || (dow === 2 && R() < 0.5)) { const a = between(14, 38); T({ type: 'expense', date: d, account: R() < 0.3 ? wallet(a, d) : 'card', amount: a, category: 'food', payee: ['Café Younes', 'Barbar', 'Tawlet', 'Classic Burger'][Math.floor(R() * 4)] }); }
      if (dow === 1) T({ type: 'expense', date: d, account: 'chk', amount: between(30, 48), category: 'transport', payee: 'Fuel' });
      if (R() < 0.22) T({ type: 'expense', date: d, account: 'card', amount: between(5, 14), category: 'transport', payee: 'Taxi' });
      if (R() < 0.08) T({ type: 'expense', date: d, account: 'card', amount: between(20, 140), category: 'shopping', payee: ['ABC Verdun', 'Virgin Megastore', 'Aïshti', 'Online order'][Math.floor(R() * 4)] });
      if (R() < 0.05) T({ type: 'expense', date: d, account: 'card', amount: between(12, 45), category: 'entertainment', payee: ['Cinema', 'Concert tickets', 'Bowling'][Math.floor(R() * 3)] });
      if (dd === 9) T({ type: 'expense', date: d, account: 'chk', amount: between(10, 40), category: 'health', payee: 'Pharmacy' });
      if (R() < 0.03) { const a = between(10, 60); T({ type: 'expense', date: d, account: wallet(a, d), amount: a, category: 'other', payee: 'Gift' }); }
      if (dd === 20) T({ type: 'transfer', date: d, account: 'chk', to: 'wal', amount: 100, category: 'cash', payee: 'Cash withdrawal' });
      if (mi === 2 && dd === 11) buy('phys:lira', 700, d, 'chk', 'Gold lira from a jeweller');
      if (mi === 4 && dd === 16) buy('phys:ag1oz', 40, d, 'chk', 'Silver bar');
      if (mi === 6 && dd === 18) buy('phys:bar1oz', 3000, d, 'sav', 'Gold bar');
      if (mi === 8 && dd === 21) buy('phys:ring', 700, d, 'card', 'Ring');
      if (mi === 9 && dd === 20) { const x = holdings(state, d)['BINANCE:BTCUSDT']; const p = price('BINANCE:BTCUSDT', d); if (x && x.qty && p) T({ type: 'sell', date: d, account: 'brk', asset: 'BINANCE:BTCUSDT', qty: x.qty * 0.2, amount: x.qty * 0.2 * p, price: p, payee: 'Bitcoin', category: 'invest' }); }
    }
    // goals share the savings account exactly
    const S = balances(state).sav, travel = Math.min(1200, Math.round(S * 0.12)), home = Math.round(S * 0.25);
    state.goals = [
      { id: 'g1', name: 'Emergency fund', target: 15000, saved: r2(S - travel - home), monthly: 300, account: 'sav', icon: 'shield' },
      { id: 'g2', name: 'New home', target: 40000, saved: home, monthly: 500, account: 'sav', icon: 'home', date: mkDate(y + 6, m + 3, 1) },
      { id: 'g3', name: 'Travel', target: 2400, saved: travel, monthly: 200, account: 'sav', icon: 'plane', date: mkDate(y, m + 7, 1) },
    ];
    const g0 = price('OANDA:XAUUSD', today);
    if (g0) state.alerts.push({ id: 'a1', tv: 'OANDA:XAUUSD', dir: 'above', price: Math.round(g0 * 1.03 / 10) * 10, on: true });
    return state;
  }

  g.MyModel = { DAY, OZ, iso, addDays, mkDate, r2, CATS, INCOME_CATS, CLASSES, ACCOUNT_TYPES, LIABILITY, MARKET, SPOT, asset, priceAt, unitValue, effects, balances, holdings, position, history, payPeriod, prevPeriod, flows, months, upcoming, available, goalDate, project, insights, validTx, addTx, removeTx, fundGoal, unallocated, demo };
})(typeof window !== 'undefined' ? window : globalThis);
