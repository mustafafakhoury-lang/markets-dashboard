// Builds config/lebanon-places.json: every named city, town, village and neighbourhood in Lebanon with its real
// coordinates, district and governorate, from OpenStreetMap (© OpenStreetMap contributors, ODbL).
// Run by hand when the place list needs refreshing: node scripts/rent-index/build-places.mjs
import { writeFile } from 'node:fs/promises';

const APIS = ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'];
const UA = 'MarketsPulse/1.0 (+https://github.com/mustafafakhoury-lang/markets-dashboard)';
const LB = 'area["ISO3166-1"="LB"][admin_level=2]->.lb;';
async function overpass(q, tries = 9) {
  for (let i = 1; ; i++) {
    const r = await fetch(APIS[(i - 1) % APIS.length], { method: 'POST', headers: { 'User-Agent': UA, 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ data: `[out:json][timeout:170];${LB}${q}` }) });
    if (r.ok) return (await r.json()).elements;
    if (i === tries || (r.status < 500 && r.status !== 429)) throw new Error(`Overpass answered HTTP ${r.status}`);
    await new Promise(ok => setTimeout(ok, 5000 * i)); // busy: try the next mirror
  }
}
const en = t => t['name:en'] || t.int_name || t['name:fr'] || t.name;
const short = s => s.replace(/ (Governorate|District)$/, '');

const nodes = await overpass('node(area.lb)[place~"^(city|town|village|suburb|neighbourhood|quarter|hamlet)$"][name];out body;');
await new Promise(r => setTimeout(r, 5000));
const rels = await overpass('rel(area.lb)[boundary=administrative][admin_level~"^(4|5)$"];out geom;');

// Even-odd point-in-polygon over a boundary's way segments (their order does not matter).
const areas = rels.map(r => ({
  name: short(en(r.tags)), level: r.tags.admin_level,
  segs: r.members.filter(m => m.type === 'way' && m.geometry).flatMap(m => m.geometry.slice(1).map((p, i) => [m.geometry[i].lon, m.geometry[i].lat, p.lon, p.lat])),
}));
const inside = (a, x, y) => { let c = false; for (const [x1, y1, x2, y2] of a.segs) if ((y1 > y) !== (y2 > y) && x < (x2 - x1) * (y - y1) / (y2 - y1) + x1) c = !c; return c; };
const find = (lvl, n) => (areas.find(a => a.level === lvl && inside(a, n.lon, n.lat)) || {}).name || null;

const places = nodes.map(n => {
  const gov = find('4', n);
  return { id: n.id, name: en(n.tags), kind: n.tags.place, lat: +n.lat.toFixed(5), lon: +n.lon.toFixed(5), district: find('5', n) || (gov === 'Beirut' ? 'Beirut' : null), governorate: gov };
}).filter(p => p.governorate).sort((a, b) => a.governorate.localeCompare(b.governorate) || (a.district || '').localeCompare(b.district || '') || a.name.localeCompare(b.name));
await writeFile(new URL('../../config/lebanon-places.json', import.meta.url),
  `{"source":"OpenStreetMap contributors (ODbL)","built":"${new Date().toISOString().slice(0, 10)}","places":[\n${places.map(p => JSON.stringify(p)).join(',\n')}\n]}\n`);
console.log(`${places.length} places written; ${nodes.length - places.length} outside a governorate boundary; ${places.filter(p => !p.district).length} without a district.`);
