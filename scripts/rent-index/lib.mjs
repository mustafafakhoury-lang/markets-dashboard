// Lebanon rental price index: parsing, validation and statistics. No side effects: used by the collector (Node)
// and by the page (browser), so the map, the table and the stored history always share the same formulas.

// Sample-size labels (how much data, not a statistical guarantee). Fewer than LOW observations: no price is shown.
export const COVERAGE = { high: 50, medium: 20, low: 10 };
export const SIMILAR = 0.25; // "similar size" = within 25% of the chosen size
export const LIMITS = { rent: [100, 25000], sqm: { apartment: [20, 800], house: [60, 1500] }, rate: [2, 35] };
const DAY = 864e5;

// ---------------------------------------------------------------- One Souq rent list -> observations
const text = s => (s || '').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&#0?39;/g, "'").replace(/\s+/g, ' ').trim();
export function parseCards(html) {
  return [...html.matchAll(/<a class="re-card" href="[^"]*\/listing\/(\d+)[^"]*">([\s\S]*?)<\/a>/g)].map(([, id, h]) => {
    const part = c => text((h.match(new RegExp(`class="re-${c}">([\\s\\S]*?)</div>`)) || [])[1]);
    const facts = part('facts'), price = part('price').match(/^\$([\d,.]+)\/month/);
    const num = re => { const m = facts.match(re); return m ? Number(m[1].replace(/,/g, '')) : null; };
    return {
      id: Number(id), area: part('loc'), agency: part('ag'), rent: price ? Number(price[1].replace(/,/g, '')) : null,
      sqm: num(/([\d,.]+) m²/), beds: num(/(\d+) bd/), baths: num(/(\d+) ba/),
      type: /^Apartment/.test(facts) ? 'apartment' : /^Villa/.test(facts) ? 'house' : null,
    };
  });
}
// Returns the reason an ad cannot be used, or '' when it is valid.
export function invalid(o) {
  const out = (x, [lo, hi]) => !(x >= lo && x <= hi);
  if (!o.type) return 'not an apartment or house';
  if (!o.rent) return 'no price';
  if (!o.sqm) return 'no size';
  if (out(o.rent, LIMITS.rent)) return 'implausible rent';
  if (out(o.sqm, LIMITS.sqm[o.type])) return 'implausible size';
  return out(o.rent / o.sqm, LIMITS.rate) ? 'implausible rent per m² (often a yearly rent or a typing error)' : '';
}
// The same home advertised twice under different numbers by one agency.
export function dedupe(list) {
  const seen = new Set();
  return list.filter(o => { const k = [o.agency, o.area, o.type, o.rent, o.sqm, o.beds, o.baths].join('|'); return !seen.has(k) && seen.add(k); });
}

// ---------------------------------------------------------------- area names -> places
// Reviewed by hand: [name shown, OpenStreetMap name, district, ...other spellings used by the source]
const ALIAS = [
  ['Hamra', 'El Hamra', 'Beirut', 'Bliss'], ['Raouche', 'Raoucheh', 'Beirut'], ['Koraytem', 'Qoreitem', 'Beirut'], ['Sioufi', 'Syoufi', 'Beirut'], ['Adlieh', 'Adliyeh', 'Beirut'],
  ['Zalka', 'Zalqa', 'Matn'], ['Sin El Fil', 'Sinn El Fil', 'Matn'], ['Broummana', 'Broumana', 'Matn'], ['Mtayleb', 'Mtaileb', 'Matn'], ['Naccache', 'Naqqach', 'Matn', 'Naqqache'],
  ['Kornet Chehwan', 'Qornet Shahwane', 'Matn'], ['Dora', 'Al Daoura', 'Matn'], ['Mazraat Yachouh', 'Mazraat Yachou', 'Matn'], ['Zikrit', 'Zakrit', 'Matn'], ['Aoukar', 'Mazraet Deir Aoukar', 'Matn', 'Aaoukar'],
  ['Monteverde', 'Montiverdi', 'Matn'], ['Bharsaf', 'Bhersaf', 'Matn'], ['Douar', 'Duwar', 'Matn'], ['Mar Roukoz', 'Deir Mar Roukoz', 'Matn'], ['Bikfaya', 'Bikfaya', 'Matn', 'Bikfaiya'],
  ['Baouchriyeh', 'Sadd El Baouchriyeh', 'Matn'], ['Jbeil (Byblos)', 'Byblos', 'Jbeil'], ['Hadath', 'Hadath', 'Baabda'], ['Choueifat', 'Shoueifat', 'Aley'], ['Bchamoun', 'Beshamoun', 'Aley'],
  ['Saida (Sidon)', 'Sidon', 'Sidon'], ['Chtaura', 'Chtoura', 'Zahlé'],
];
// Neighbourhoods without an OpenStreetMap place of their own, anchored to a named OpenStreetMap feature inside them.
export const EXTRA = [
  ['Downtown Beirut', 33.89665, 35.50456, 'Beirut', 'Down Town'], ['Clemenceau', 33.8981, 35.4889, 'Beirut'], ['Sodeco', 33.8868, 35.5084, 'Beirut'], ['Geitawi', 33.8941, 35.5309, 'Beirut'],
  ['Ain El Mreisseh', 33.901, 35.487, 'Beirut'], ['Sursock', 33.8938, 35.5164, 'Beirut'], ['Rabweh', 33.9106, 35.6213, 'Matn'], ['Horsh Tabet', 33.8724, 35.5402, 'Matn', 'Horch Tabet'],
  ['Beit Misk', 33.91, 35.6472, 'Matn'], ['Furn El Chebbak', 33.87226, 35.52317, 'Baabda'],
].map(([name, lat, lon, district, ...also], i) => ({ id: i + 1, name, kind: 'neighbourhood', lat, lon, district, governorate: district === 'Beirut' ? 'Beirut' : 'Mount Lebanon', also }));
// Labels that name a whole district, not a town
const DISTRICT = { Beirut: 'Beirut', Metn: 'Matn', Keserwan: 'Keserwan', 'Baabda District': 'Baabda', 'Aley District': 'Aley', 'Jbeil District': 'Jbeil', 'Batroun District': 'Batroun', Chouf: 'Chouf', Koura: 'Koura' };
const key = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\b(el|al)\b/g, '').replace(/[^a-z]/g, '');

// OpenStreetMap places + the extra neighbourhoods, under the names people here use.
export function gazetteer(osm) {
  const shown = new Map(ALIAS.map(a => [a[1] + '|' + a[2], a]));
  return EXTRA.concat(osm.map(p => { const a = shown.get(p.name + '|' + p.district); return a ? Object.assign({}, p, { name: a[0], also: [a[1], ...a.slice(3)] }) : p; }));
}
// label -> {place, district}; place 0 when the label is a whole district; null when it cannot be placed with certainty.
export function matcher(places) {
  const by = new Map();
  for (const p of places) for (const n of [p.name, ...(p.also || [])]) by.set(key(n), [...(by.get(key(n)) || []), p]);
  const reviewed = new Set([...ALIAS.map(a => a[0] + '|' + a[2]), ...EXTRA.map(e => e.name + '|' + e.district)]);
  return label => {
    if (DISTRICT[label]) return { place: 0, district: DISTRICT[label] };
    let c = by.get(key(label)) || [];
    const sure = c.filter(p => reviewed.has(p.name + '|' + p.district));
    if (sure.length) c = sure;
    // one suburb mapped twice is fine; two different towns sharing a name stay unplaced
    return c.length && new Set(c.map(p => p.district)).size === 1 ? { place: c[0].id, district: c[0].district } : null;
  };
}

// ---------------------------------------------------------------- statistics
export const mean = a => a.length ? a.reduce((s, x) => s + x, 0) / a.length : null;
export const quantile = (a, q) => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y), i = (s.length - 1) * q, lo = Math.floor(i); return s[lo] + (s[Math.ceil(i)] - s[lo]) * (i - lo); };
export const coverage = n => n >= COVERAGE.high ? 'High' : n >= COVERAGE.medium ? 'Medium' : n >= COVERAGE.low ? 'Low' : 'Insufficient';

// rows: [{rent, sqm}]. Average and median are taken over each home's own rent per m². With a size, homes of similar
// size set the rate when there are enough of them; otherwise every home in the area does.
export function profile(rows, size) {
  const rate = r => r.rent / r.sqm;
  const near = size ? rows.filter(r => Math.abs(r.sqm - size) <= size * SIMILAR) : [];
  const similar = near.length >= COVERAGE.low;
  const rates = (similar ? near : rows).map(rate);
  const p = { n: rows.length, used: rates.length, similar, coverage: coverage(rows.length) };
  if (rows.length < COVERAGE.low) return Object.assign(p, { avg: null, median: null, lo: null, hi: null });
  return Object.assign(p, { avg: mean(rates), median: quantile(rates, 0.5), lo: quantile(rates, 0.25), hi: quantile(rates, 0.75) });
}

// history: [[date, avg, median, n], ...] oldest first. Change against the snapshot nearest to `days` ago, when one exists.
export function change(history, days, method) {
  if (!history || history.length < 2) return null;
  const now = history[history.length - 1], col = method === 'avg' ? 1 : 2, age = h => (Date.parse(now[0]) - Date.parse(h[0])) / DAY;
  const old = history.filter(h => Math.abs(age(h) - days) <= days * 0.2).sort((a, b) => Math.abs(age(a) - days) - Math.abs(age(b) - days))[0];
  return old ? (now[col] / old[col] - 1) * 100 : null;
}
