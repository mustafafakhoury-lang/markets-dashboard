// Refreshes the Lebanon rental price index (data/rent-index/). Run by .github/workflows/rent-index.yml: the job starts
// every day, and this script only collects when the last successful refresh is about 48 hours old.
//   node scripts/rent-index/collect.mjs           FORCE=1: collect now    PAGES=dir: read saved pages instead of the site
//
// Source: One Souq's public list of rental ads (robots.txt allows it and is re-checked on every run; one request every
// two seconds, about 60 pages). Only numbers are kept: rent, size, bedrooms, type and area. No links, photos or contacts.
// If a run fails or returns far less than usual, the last good data stays untouched and the error is recorded.
import { readFile, writeFile, mkdir, readdir } from 'node:fs/promises';
import * as R from './lib.mjs';

const ROOT = new URL('../../', import.meta.url), OUT = new URL('data/rent-index/', ROOT);
const SITE = 'https://onesouqlb.com', LIST = '/real-estate/rent', INDEX = '/real-estate/prices';
const UA = 'MarketsPulseBot/1.0 (+https://github.com/mustafafakhoury-lang/markets-dashboard)';
const HOUR = 36e5, KEEP_DAYS = 90, EVERY = 48 * HOUR, SLACK = 6 * HOUR; // slack: scheduled jobs never start on the minute
const now = new Date(), NOW = now.toISOString(), TODAY = NOW.slice(0, 10);
const read = (u, d) => readFile(u, 'utf8').then(JSON.parse).catch(() => d);
const sleep = ms => new Promise(r => setTimeout(r, ms));

const prev = await read(new URL('index.json', OUT), { rows: [] });
if (!process.env.FORCE && prev.last_success && now - Date.parse(prev.last_success) < EVERY - SLACK) {
  console.log(`Not due: last refreshed ${prev.last_success}, next from ${prev.next_refresh}.`);
  process.exit(0);
}

async function get(path) {
  for (let i = 1; ; i++) {
    const r = await fetch(SITE + path, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(60e3) }).catch(e => ({ ok: false, status: e.message }));
    if (r.ok) return r.text();
    if (i === 3 || r.status === 403 || r.status === 404) throw new Error(`${path} answered ${r.status}`);
    await sleep(15e3 * i);
  }
}
async function pages() {
  if (process.env.PAGES) {
    const dir = process.env.PAGES;
    return Promise.all((await readdir(dir)).map(f => readFile(`${dir}/${f}`, 'utf8')));
  }
  const blocked = [...(await get('/robots.txt')).matchAll(/^disallow:\s*(\S+)/gim)].map(m => m[1]).find(p => LIST.startsWith(p) || INDEX.startsWith(p));
  if (blocked) throw new Error(`robots.txt now disallows ${blocked}`);
  const out = [];
  for (let p = 1; p <= 200; p++) {
    const html = await get(LIST + (p > 1 ? `?page=${p}` : ''));
    if (!R.parseCards(html).length) break;
    out.push(html);
    await sleep(2000);
  }
  return out;
}

const save = async (name, v) => writeFile(new URL(name, OUT), v);
// One row per line, so the file stays small and each refresh shows a readable diff.
const write = d => save('index.json', JSON.stringify(Object.assign({}, d, { rows: 0 }), null, 1).replace('"rows": 0', `"rows": [\n${d.rows.map(r => JSON.stringify(r)).join(',\n')}\n ]`) + '\n');
await mkdir(OUT, { recursive: true });

try {
  const ads = [...new Map((await pages()).flatMap(R.parseCards).map(o => [o.id, o])).values()];
  const rejected = {};
  const valid = ads.filter(o => { const why = R.invalid(o); if (why) rejected[why] = (rejected[why] || 0) + 1; return !why; });
  const homes = R.dedupe(valid);
  const usual = prev.collection ? prev.collection.homes : 0;
  if (homes.length < Math.max(200, usual / 2)) throw new Error(`only ${homes.length} valid homes (usually ${usual || 'over 1,000'}): the page layout may have changed`);

  // The date the source itself gives its data; a run never invents a newer one.
  const reported = process.env.PAGES ? null : ((await get(INDEX)).match(/"temporalCoverage":"(\d{4}-\d{2}-\d{2})"/) || [])[1];

  const places = R.gazetteer((await read(new URL('config/lebanon-places.json', ROOT))).places), find = R.matcher(places), unplaced = {};
  const old = new Map(prev.rows.map(r => [r[0], r]));
  for (const o of homes) {
    const at = find(o.area);
    if (!at) unplaced[o.area] = (unplaced[o.area] || 0) + 1;
    old.set(o.id, [o.id, at ? at.place : 0, at ? at.district : '', o.rent, o.sqm, o.beds ?? -1, o.type === 'house' ? 1 : 0, (old.get(o.id) || [])[7] || TODAY, TODAY]);
  }
  // an ad now rejected, or a duplicate of another, must not linger from an earlier run
  const keep = new Set(homes.map(o => o.id)), seen = new Set(ads.map(o => o.id)), oldest = new Date(now - KEEP_DAYS * 24 * HOUR).toISOString().slice(0, 10);
  const rows = [...old.values()].filter(r => r[8] >= oldest && (keep.has(r[0]) || !seen.has(r[0]))).sort((a, b) => a[0] - b[0]);

  await write({
    about: 'Advertised monthly asking rents in Lebanon, used only to calculate area-level statistics. Not signed contracts.',
    source: 'One Souq', source_url: SITE + INDEX, source_reported: reported || prev.source_reported || null,
    last_success: NOW, last_attempt: NOW, next_refresh: new Date(+now + EVERY).toISOString(), error: null,
    collection: { ads: ads.length, homes: homes.length, duplicates: valid.length - homes.length, rejected, unplaced },
    columns: ['ad id', 'place id (0 = district only or unplaced)', 'district', 'rent USD/month', 'm²', 'bedrooms (-1 unknown)', 'type (0 apartment, 1 house)', 'first seen', 'last seen'],
    rows,
  });

  // History: one snapshot per refresh for every place, district, governorate and the country with enough homes.
  const hist = await read(new URL('history.json', OUT), {}), gov = new Map(places.map(p => [p.district, p.governorate])), groups = new Map();
  for (const r of rows) for (const k of ['lb', r[2] && 'g:' + gov.get(r[2]), r[2] && 'd:' + r[2], r[1] && 'p:' + r[1]].filter(Boolean)) groups.set(k, [...(groups.get(k) || []), { rent: r[3], sqm: r[4] }]);
  for (const [k, g] of groups) {
    const s = R.profile(g);
    if (s.avg != null) hist[k] = [...(hist[k] || []).filter(h => h[0] !== TODAY), [TODAY, +s.avg.toFixed(2), +s.median.toFixed(2), s.n]].slice(-200);
  }
  await save('history.json', `{\n${Object.entries(hist).map(([k, v]) => `${JSON.stringify(k)}:${JSON.stringify(v)}`).join(',\n')}\n}\n`);
  console.log(`Refreshed: ${ads.length} ads, ${homes.length} valid homes, ${rows.length} observations kept, ${[...groups].filter(([k, g]) => k[0] === 'p' && g.length >= R.COVERAGE.low).length} places priced. Rejected ${JSON.stringify(rejected)}. Unplaced ${JSON.stringify(unplaced)}`);
} catch (e) {
  console.error('Refresh failed, keeping the last good data:', e.message);
  if (prev.last_success) await write(Object.assign(prev, { last_attempt: NOW, error: e.message }));
  process.exitCode = 1;
}
