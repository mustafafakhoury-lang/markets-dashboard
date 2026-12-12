// Builds config/lebanon-zones.json: the real OpenStreetMap outline (© OpenStreetMap contributors, ODbL) of every area in
// the rent index, and of every district and governorate. An area gets an outline only when an OpenStreetMap boundary
// both contains the area's point and carries its name; otherwise it stays a point on the map. Nothing is drawn by hand.
// Run by hand when new areas appear in data/rent-index/index.json: node scripts/rent-index/build-zones.mjs
import { readFile, writeFile } from 'node:fs/promises';
import { gazetteer } from './lib.mjs';

const ROOT = new URL('../../', import.meta.url);
const APIS = ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter'];
const UA = 'MarketsPulse/1.0 (+https://github.com/mustafafakhoury-lang/markets-dashboard)';
async function overpass(q, tries = 9) {
  for (let i = 1; ; i++) {
    const r = await fetch(APIS[(i - 1) % APIS.length], { method: 'POST', headers: { 'User-Agent': UA, 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ data: `[out:json][timeout:240];${q}` }) }).catch(() => null);
    const t = r && r.ok ? await r.text().catch(() => '') : '';
    if (t.startsWith('{')) return JSON.parse(t).elements;
    if (i === tries) throw new Error(`Overpass did not answer (HTTP ${r ? r.status : 'network error'})`);
    await new Promise(ok => setTimeout(ok, 5000 * i)); // busy: try the next mirror
  }
}
const en = t => t['name:en'] || t.int_name || t['name:fr'] || t.name;
const short = s => s.replace(/ (Governorate|District)$/, '');
// names compared without accents, articles or spacing: "Furn Ech-Chebbak" = "Furn El Chebbak"
const ART = new Set(['el', 'al', 'ech', 'esh', 'ed', 'er', 'es', 'et', 'ez', 'ash', 'ad', 'ar', 'as', 'at', 'az', 'secteur', 'quartier']);
const norm = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().split(/[^a-z]+/).filter(w => w && !ART.has(w)).join('');
function lev(a, b) {
  const d = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) { let p = d[0]; d[0] = i; for (let j = 1; j <= b.length; j++) { const t = d[j]; d[j] = Math.min(d[j] + 1, d[j - 1] + 1, p + (a[i - 1] === b[j - 1] ? 0 : 1)); p = t; } }
  return d[b.length];
}
const like = (a, b) => a.length >= 4 && b.length >= 4 && (a === b || (Math.min(a.length, b.length) >= 6 && (a.startsWith(b) || b.startsWith(a))) || lev(a, b) <= Math.max(1, Math.floor(Math.min(a.length, b.length) / 4)));

// ---- geometry: relation members -> polygons [[outer, ...holes]] of [lat, lon]
const same = (a, b) => a[0] === b[0] && a[1] === b[1];
function join(ways) {
  const left = ways.map(w => w.slice()), out = [];
  while (left.length) {
    let r = left.shift();
    while (!same(r[0], r[r.length - 1])) {
      const i = left.findIndex(w => same(w[0], r[r.length - 1]) || same(w[w.length - 1], r[r.length - 1]));
      if (i < 0) break;
      let w = left.splice(i, 1)[0]; if (!same(w[0], r[r.length - 1])) w = w.reverse();
      r = r.concat(w.slice(1));
    }
    if (same(r[0], r[r.length - 1]) && r.length > 3) out.push(r);
  }
  return out;
}
const inRing = (r, [y, x]) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][0] > y) !== (r[j][0] > y) && x < (r[j][1] - r[i][1]) * (y - r[i][0]) / (r[j][0] - r[i][0]) + r[i][1]) c = !c; return c; };
const inPoly = (polys, pt) => polys.some(([o, ...h]) => inRing(o, pt) && !h.some(x => inRing(x, pt)));
const ringArea = r => Math.abs(r.reduce((s, p, i) => { const q = r[(i + 1) % r.length]; return s + p[1] * q[0] - q[1] * p[0]; }, 0) / 2);
const area = polys => polys.reduce((s, [o, ...h]) => s + ringArea(o) - h.reduce((t, x) => t + ringArea(x), 0), 0);
function polygons(rel) {
  const geo = role => rel.members.filter(m => m.type === 'way' && m.geometry && (role === 'inner' ? m.role === 'inner' : m.role !== 'inner')).map(m => m.geometry.map(g => [g.lat, g.lon]));
  const outers = join(geo('outer')), inners = join(geo('inner'));
  return outers.map(o => [o, ...inners.filter(i => inRing(o, i[0]))]);
}
function simplify(pts, eps) {
  if (pts.length < 4) return pts;
  const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop(); let md = 0, mi = -1;
    const [ay, ax] = pts[a], [by, bx] = pts[b], dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy) || 1e-12;
    for (let i = a + 1; i < b; i++) { const d = Math.abs(dy * pts[i][1] - dx * pts[i][0] + bx * ay - by * ax) / L; if (d > md) { md = d; mi = i; } }
    if (md > eps) { keep[mi] = 1; stack.push([a, mi], [mi, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}
// a closed ring starts and ends on the same point: simplify its two halves, split at the point farthest from the start
function simplifyRing(r, eps) {
  let k = 0, fd = -1; r.forEach((p, i) => { const d = Math.hypot(p[0] - r[0][0], p[1] - r[0][1]); if (d > fd) { fd = d; k = i; } });
  return [...simplify(r.slice(0, k + 1), eps).slice(0, -1), ...simplify(r.slice(k), eps)];
}
const pack = (polys, eps, dp) => polys.map(rings => rings.map(r => simplifyRing(r, eps).map(([y, x]) => [+y.toFixed(dp), +x.toFixed(dp)])).filter(r => r.length >= 4)).filter(p => p.length);

// ---- areas in the rent index
const read = async f => JSON.parse(await readFile(new URL(f, ROOT), 'utf8'));
const [osm, index] = await Promise.all([read('config/lebanon-places.json'), read('data/rent-index/index.json')]);
const places = gazetteer(osm.places), byId = new Map(places.map(p => [p.id, p]));
const used = [...new Set(index.rows.map(r => r[1]).filter(Boolean))].map(id => byId.get(id)).filter(Boolean);
const lat = used.map(p => p.lat), lon = used.map(p => p.lon), pad = 0.05;
const bbox = [Math.min(...lat) - pad, Math.min(...lon) - pad, Math.max(...lat) + pad, Math.max(...lon) + pad].map(v => v.toFixed(3)).join(',');

const LB = 'area["ISO3166-1"="LB"][admin_level=2]->.lb;';
const regions = await overpass(`${LB}rel(area.lb)[boundary=administrative][admin_level~"^(4|5)$"];out geom;`);
await new Promise(r => setTimeout(r, 5000));
const local = await overpass(`(rel[boundary=administrative][admin_level~"^(6|7|8|9|10)$"](${bbox});rel[place~"^(city|town|village|suburb|neighbourhood|quarter)$"](${bbox}););out geom;`);

const cands = local.map(r => ({ label: en(r.tags), names: [r.tags['name:en'], r.tags.name, r.tags.int_name, r.tags['name:fr'], r.tags.alt_name, r.tags.official_name].filter(Boolean).flatMap(n => [n, ...n.split(/,| and /)]).map(norm), polys: polygons(r) }))
  .filter(c => c.polys.length).map(c => Object.assign(c, { area: area(c.polys) }));
const zones = {}, missing = [];
for (const p of used) {
  const keys = [p.name, ...(p.also || [])].map(norm);
  const hit = cands.filter(c => inPoly(c.polys, [p.lat, p.lon]) && c.names.some(n => keys.some(k => like(n, k)))).sort((a, b) => b.area - a.area)[0]; // same name at two levels (a quarter and its sector): the whole quarter
  if (hit) { zones[p.id] = pack(hit.polys, 0.00012, 5); hit.taken = true; } else missing.push(p);
}
// An area with no boundary of its own takes the smallest official boundary around it, but only one that holds no other
// area of the index and is not already another area's zone. The page names that boundary, so the outline is never
// passed off as the area's own limits.
const via = {}, dots = [];
for (const p of missing) {
  const host = cands.filter(c => !c.taken && inPoly(c.polys, [p.lat, p.lon])).sort((a, b) => a.area - b.area)[0];
  if (host && !used.some(o => o !== p && inPoly(host.polys, [o.lat, o.lon]))) { zones[p.id] = pack(host.polys, 0.00012, 5); via[p.id] = host.label; host.taken = true; }
  else dots.push(p.name);
}
const region = lvl => Object.fromEntries(regions.filter(r => r.tags.admin_level === lvl).map(r => [short(en(r.tags)), pack(polygons(r), lvl === '4' ? 0.0015 : 0.0008, 4)]));
const gov = region('4'), dist = region('5');
if (gov.Beirut && !dist.Beirut) dist.Beirut = gov.Beirut; // Beirut is a governorate with no districts below it

const out = { source: 'OpenStreetMap contributors (ODbL)', built: new Date().toISOString().slice(0, 10), about: 'Area outlines for the rent map. p: place id -> polygons, via: place id -> name of the official boundary used when the area has none of its own, d: district, g: governorate. Each polygon is [outer ring, ...holes] of [lat, lon].', p: zones, via, d: dist, g: gov };
await writeFile(new URL('config/lebanon-zones.json', ROOT), JSON.stringify(out) + '\n');
console.log(`${Object.keys(zones).length} of ${used.length} areas outlined (${Object.keys(via).length} by the boundary around them); districts ${Object.keys(dist).length}, governorates ${Object.keys(gov).length}.`);
if (Object.keys(via).length) console.log('Boundary around them:', Object.entries(via).map(([id, n]) => `${byId.get(+id).name} -> ${n}`).join(', '));
if (dots.length) console.log('No boundary (shown as dots):', dots.join(', '));
