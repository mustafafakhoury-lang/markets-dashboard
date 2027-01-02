// My Qimto money model: every figure must reconcile with the records behind it.
// Prices here are a fixed test series, not market data.
import test from 'node:test';
import assert from 'node:assert/strict';
import '../../js/my-model.js';
const M = globalThis.MyModel;

const TODAY = '2027-01-02';
function fixture() {
  const base = { 'FOREXCOM:SPXUSD': 6000, 'NASDAQ:NVDA': 120, 'BINANCE:BTCUSDT': 60000, 'OANDA:XAUUSD': 2600, 'OANDA:XAGUSD': 30, 'NASDAQ:AAPL': 200, 'BINANCE:ETHUSDT': 3000 };
  const prices = {};
  for (const [tv, p0] of Object.entries(base)) {
    const s = []; let p = p0;
    for (let t = Date.parse('2025-12-01T00:00:00Z'); t <= Date.parse(TODAY + 'T00:00:00Z'); t += M.DAY) { p *= 1 + Math.sin(t / 5e8) * 0.004 + 0.0006; s.push([t, p]); }
    prices[tv] = { s, live: p * 1.001 };
  }
  return prices;
}
const P = fixture();
const near = (a, b, msg) => assert.ok(Math.abs(a - b) < 0.01, `${msg}: ${a} vs ${b}`);

test('demo covers the last twelve months and this one', () => {
  const s = M.demo(TODAY, P);
  assert.equal(s.start, '2026-01-01');
  const ms = M.months(s, TODAY);
  assert.equal(ms.length, 13);
  assert.ok(ms.slice(0, 12).every(m => m.income >= 5000 && m.expense > 1500), 'every full month has salary and spending');
  assert.ok(s.txs.every(t => t.date <= TODAY), 'no record in the future');
});

test('the demo is the same on every run', () => {
  assert.deepEqual(M.demo(TODAY, P).txs.map(t => [t.date, t.amount]), M.demo(TODAY, P).txs.map(t => [t.date, t.amount]));
});

test('balances are the opening balance plus every transaction', () => {
  const s = M.demo(TODAY, P), b = M.balances(s);
  for (const a of s.accounts) {
    let x = a.opening;
    for (const t of s.txs) { if (t.account === a.id) x += (t.type === 'income' || t.type === 'sell') ? t.amount : -t.amount; if (t.type === 'transfer' && t.to === a.id) x += t.amount; }
    near(b[a.id], x, a.name);
  }
  assert.ok(b.chk > 0, 'the everyday account is not overdrawn');
});

test('a purchase waits for the first real price instead of guessing one', () => {
  const late = Object.assign({}, P), s0 = P['FOREXCOM:SPXUSD'].s;
  late['FOREXCOM:SPXUSD'] = { s: s0.filter(x => x[0] >= Date.parse('2026-03-18')), live: P['FOREXCOM:SPXUSD'].live };
  const s = M.demo(TODAY, late), buys = s.txs.filter(t => t.asset === 'FOREXCOM:SPXUSD');
  assert.ok(buys.length > 0 && buys.every(t => t.date >= '2026-03-18'), 'no purchase before the first price');
  for (const t of buys) near(t.price, M.priceAt(late, 'FOREXCOM:SPXUSD', t.date, '9999-12-31'), 'bought at that day\'s close');
  const h = M.history(s, late, TODAY);
  assert.ok(h.every(x => !x.gap), 'no day of history is missing a price');
  near(h[h.length - 1].nw, M.position(s, late, TODAY, TODAY).netWorth, 'still reconciles');
});

test('money cannot leave a cash account that does not hold it; a card can', () => {
  const s = M.demo(TODAY, P), b = M.balances(s);
  assert.ok(M.addTx(s, { type: 'expense', date: TODAY, account: 'wal', amount: b.wal + 1, category: 'food' }).error);
  assert.ok(M.addTx(s, { type: 'expense', date: TODAY, account: 'card', amount: b.wal + 1, category: 'food' }).tx);
});

test('no cash account goes below zero on any day', () => {
  const s = M.demo(TODAY, P), days = [...new Set(s.txs.map(t => t.date))];
  for (const d of days) { const b = M.balances(s, d); for (const id of ['chk', 'sav', 'brk', 'wal']) assert.ok(b[id] >= 0, `${id} on ${d}: ${b[id]}`); }
});

test('net worth is assets minus liabilities, and matches the last day of history', () => {
  const s = M.demo(TODAY, P), pos = M.position(s, P, TODAY, TODAY);
  near(pos.netWorth, pos.assets - pos.liabilities, 'net worth');
  const h = M.history(s, P, TODAY);
  near(h[h.length - 1].nw, pos.netWorth, 'history ends at today');
  near(h[h.length - 1].inv, pos.invest, 'investments');
  near(h[h.length - 1].bro, pos.brokerCash, 'brokerage cash');
  assert.equal(s.goals.reduce((t, g) => t + g.monthly, 0), s.plan.save, 'goal amounts add up to the monthly saving');
  near(h[h.length - 1].paid, pos.cost, 'paid in');
});

test('goals hold exactly what is in the savings account', () => {
  const s = M.demo(TODAY, P);
  near(M.unallocated(s).sav, 0, 'unallocated savings');
});

test('a $50 expense lowers the balance, raises spending and lowers what is left to spend', () => {
  const s = M.demo(TODAY, P), b0 = M.balances(s).chk, a0 = M.available(s, TODAY), f0 = M.flows(s, a0.period.start, TODAY);
  const r = M.addTx(s, { type: 'expense', date: TODAY, account: 'chk', amount: 50, category: 'food', payee: 'Test' });
  assert.ok(!r.error);
  const a1 = M.available(s, TODAY), f1 = M.flows(s, a1.period.start, TODAY);
  near(M.balances(s).chk, b0 - 50, 'balance');
  near(f1.expense, f0.expense + 50, 'spending');
  near(f1.byCat.food, (f0.byCat.food || 0) + 50, 'food category');
  near(a1.left, a0.left - 50, 'available to spend');
});

test('buying an ounce of gold moves money into a holding; it is not spending', () => {
  const s = M.demo(TODAY, P), pos0 = M.position(s, P, TODAY, TODAY), a0 = M.available(s, TODAY);
  const price = P['OANDA:XAUUSD'].live;
  const r = M.addTx(s, { type: 'buy', date: TODAY, account: 'sav', asset: 'OANDA:XAUUSD', qty: 1, amount: price, price, category: 'invest' });
  assert.ok(!r.error, r.error);
  const pos1 = M.position(s, P, TODAY, TODAY), a1 = M.available(s, TODAY);
  near(pos1.accounts.sav, pos0.accounts.sav - price, 'funding account');
  near(pos1.invest, pos0.invest + price, 'investments at the current gold price');
  near(pos1.netWorth, pos0.netWorth, 'net worth unchanged at purchase price');
  near(a1.spent, a0.spent, 'not counted as spending');
  assert.ok(pos1.items.some(i => i.id === 'OANDA:XAUUSD' && i.cls === 'gold'));
});

test('a sale cannot exceed the holding', () => {
  const s = M.demo(TODAY, P), held = M.holdings(s)['NASDAQ:NVDA'].qty;
  const r = M.addTx(s, { type: 'sell', date: TODAY, account: 'brk', asset: 'NASDAQ:NVDA', qty: held * 2, amount: 10 });
  assert.ok(r.error);
});

test('physical gold is valued from its fine metal content', () => {
  const s = M.demo(TODAY, P);
  const u = M.unitValue(s, P, 'phys:lira', TODAY, TODAY);
  near(u, P['OANDA:XAUUSD'].live * 8 * 0.875 / M.OZ, 'gold lira');
});

test('items without a price are left out of the totals, not guessed', () => {
  const s = M.demo(TODAY, P), noGold = Object.assign({}, P); delete noGold['OANDA:XAUUSD'];
  const pos = M.position(s, noGold, TODAY, TODAY);
  assert.ok(pos.unpriced.some(u => u.id === 'phys:lira'));
  assert.ok(!pos.items.some(i => i.cls === 'gold'));
});

test('pay period and days to payday', () => {
  const p = M.payPeriod('2027-01-02', 25);
  assert.deepEqual([p.start, p.end, p.next, p.daysLeft], ['2026-12-25', '2027-01-24', '2027-01-25', 23]);
  assert.equal(M.payPeriod('2027-01-25', 25).start, '2027-01-25');
  assert.equal(M.payPeriod('2027-02-10', 31).start, '2027-01-31');
});

test('a larger plan lowers what is left to spend by the difference, without changing records', () => {
  const s = M.demo(TODAY, P), n = s.txs.length, a = M.available(s, TODAY), b = M.available(s, TODAY, { invest: s.plan.invest + 250 });
  near(b.left, a.left - 250, 'preview');
  assert.equal(s.txs.length, n);
});

test('projection: contributions with no return add up, and returns compound', () => {
  const flat = M.project({ start: 1000, monthly: 250, years: 10, rate: 0, inflation: 0 });
  near(flat[10].value, 1000 + 250 * 120, 'no return');
  const grow = M.project({ start: 0, monthly: 100, years: 1, rate: 12, inflation: 0 });
  near(grow[1].value, 100 * (Math.pow(1.01, 12) - 1) / 0.01, 'monthly compounding');
});

test('goal completion date follows the monthly contribution', () => {
  const g = { target: 3000, saved: 1200 };
  assert.equal(M.goalDate(g, 100, '2027-01-02').months, 18);
  assert.equal(M.goalDate(g, 300, '2027-01-02').months, 6);
  assert.equal(M.goalDate(g, 300, '2027-01-02').date, '2027-07-01');
});
