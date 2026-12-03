// Fetches Lebanon's official fuel prices and the USD/LBP rate, and writes data/lebanon.json for the Lebanon tab.
// Run by .github/workflows/lebanon-data.yml (hourly). Node 18+, no dependencies.
//
// Sources (robots.txt checked 2026-12-02):
// - Ministry of Energy and Water, "أسعار مبيع المحروقات" (type 1) and "أسعار مبيع الغاز" (type 5):
//   the same request the ministry's own price page makes (ajax/pricesCtrl.php, not disallowed by robots.txt).
// - lbprate.com, the dollar's price in Lebanon's market, updated about twice a day (home page only, allowed by robots.txt,
//   checked 2026-12-03). Banque du Liban's own site refuses automated requests.
// The file is rewritten only when a price or the rate changes, or every 6 hours so "last checked" stays honest.
// A failed source keeps its previous data and records the error; numbers are never invented.
import { readFile, writeFile, mkdir } from 'node:fs/promises';

const OUT = new URL('../data/lebanon.json', import.meta.url);
const MOEW = 'https://www.energyandwater.gov.lb/ajax/pricesCtrl.php';
const UA = 'MarketsPulse/1.0 (+https://github.com/mustafafakhoury-lang/markets-dashboard)';
const HEARTBEAT = 6 * 3600e3;
const MONTHS = { 'كانون ثاني': 1, 'كانون الثاني': 1, 'شباط': 2, 'آذار': 3, 'اذار': 3, 'نيسان': 4, 'أيار': 5, 'ايار': 5, 'حزيران': 6,
  'تموز': 7, 'آب': 8, 'اب': 8, 'أيلول': 9, 'ايلول': 9, 'تشرين أول': 10, 'تشرين الأول': 10, 'تشرين اول': 10,
  'تشرين ثاني': 11, 'تشرين الثاني': 11, 'كانون أول': 12, 'كانون الأول': 12, 'كانون اول': 12 };

const num = s => { const n = Number(String(s).replace(/[^\d]/g, '')); return Number.isFinite(n) && n > 0 ? n : null; };
const clean = s => s.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
function arDate(s) { // "الثلاثاء, 01 كانون أول 2026" -> "2026-12-01"
  const m = s.match(/(\d{1,2})\s+(.+?)\s+(\d{4})/);
  if (!m) return null;
  const mo = MONTHS[m[2].trim()];
  return mo ? `${m[3]}-${String(mo).padStart(2, '0')}-${m[1].padStart(2, '0')}` : null;
}

async function moewTable(type) {
  const r = await fetch(MOEW, { method: 'POST', headers: { 'User-Agent': UA, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ action: 'RenderPrices', priceTypeId: String(type), page: '0', fromDate: '', toDate: '' }) });
  if (!r.ok) throw new Error(`Ministry answered HTTP ${r.status}`);
  const j = JSON.parse((await r.text()).replace(/^﻿/, ''));
  const head = [...j.html.matchAll(/<th[^>]*>([\s\S]*?)<\/th>/g)].map(m => clean(m[1]));
  const rows = [...j.html.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)].map(m => [...m[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map(c => clean(c[1]))).filter(r => r.length);
  if (!head.length || !rows.length) throw new Error('Ministry table was empty or changed shape');
  return { head, rows };
}

// Columns are found by their Arabic header so a reordered table is still read correctly.
function pick(table, header) {
  const i = table.head.findIndex(h => h.includes(header));
  if (i < 0) throw new Error(`Column "${header}" not found`);
  const dateI = table.head.findIndex(h => h.includes('تاريخ')), decI = table.head.findIndex(h => h.includes('قرار'));
  const rows = table.rows.filter(r => num(r[i]));
  if (!rows.length) throw new Error(`No price in column "${header}"`);
  const [now, prev] = rows;
  return { lbp: num(now[i]), date: arDate(now[dateI] || ''), decision: (now[decI] || '').trim() || null, prev: prev ? num(prev[i]) : null, prevDate: prev ? arDate(prev[dateI] || '') : null };
}

async function fuel() {
  const t1 = await moewTable(1);
  const t5 = await moewTable(5);
  return {
    source: 'Ministry of Energy and Water, Lebanon',
    url: 'https://www.energyandwater.gov.lb/ar/prices?type=1',
    items: [
      Object.assign({ key: 'gas95', name: 'Gasoline 95 octane', unit: '20 litres' }, pick(t1, 'أوكتان 95')),
      Object.assign({ key: 'gas98', name: 'Gasoline 98 octane', unit: '20 litres' }, pick(t1, 'أوكتان 98')),
      Object.assign({ key: 'diesel', name: 'Diesel (vehicles)', unit: '20 litres' }, pick(t1, 'ديزل')),
      Object.assign({ key: 'lpg', name: 'Gas cylinder 10 kg', unit: 'cylinder', url: 'https://www.energyandwater.gov.lb/ar/prices?type=5' }, pick(t5, 'قارورة غاز')),
    ],
  };
}

// The newest row of the site's own table: date, price to buy a dollar, price to sell one. The rate is the middle of the two.
async function rate() {
  const r = await fetch('https://lbprate.com/', { headers: { 'User-Agent': UA } });
  if (!r.ok) throw new Error(`lbprate.com answered HTTP ${r.status}`);
  const m = (await r.text()).match(/<td>\s*\w{3} (\w+ \d{1,2}, \d{4}),[^<]*<\/td>\s*<td>\s*([\d,]+) LBP\s*<\/td>\s*<td>\s*([\d,]+) LBP/);
  const day = m && Date.parse(m[1] + ' UTC'), buy = m && num(m[2]), sell = m && num(m[3]);
  if (!day || !buy || !sell || sell > buy || buy > sell * 1.1) throw new Error('lbprate.com returned no usable rate');
  return { usd_lbp: (buy + sell) / 2, buy, sell, as_of: new Date(day).toISOString().slice(0, 10), source: 'lbprate.com', url: 'https://lbprate.com' };
}

const prev = await readFile(OUT, 'utf8').then(JSON.parse).catch(() => ({}));
const out = { checked: new Date().toISOString(), rate: prev.rate || null, fuel: prev.fuel || null, errors: {} };
for (const [k, fn] of [['fuel', fuel], ['rate', rate]]) {
  try { out[k] = await fn(); } catch (e) { out.errors[k] = String(e.message || e); console.warn(`${k}: ${out.errors[k]} (keeping previous data)`); }
}
if (!Object.keys(out.errors).length) delete out.errors;

const same = JSON.stringify({ ...prev, checked: 0 }) === JSON.stringify({ ...out, checked: 0 });
if (same && prev.checked && Date.now() - Date.parse(prev.checked) < HEARTBEAT) {
  console.log('No change; file left as is.');
} else {
  await mkdir(new URL('../data/', import.meta.url), { recursive: true });
  await writeFile(OUT, JSON.stringify(out, null, 1) + '\n');
  console.log(same ? 'No price change; refreshed the check time.' : 'Wrote new data.', JSON.stringify({ rate: out.rate && out.rate.usd_lbp, fuel: out.fuel && out.fuel.items.map(i => [i.key, i.lbp, i.date]) }));
}
if (!out.fuel || !out.rate) process.exitCode = 1; // nothing usable at all: make the failed run visible
