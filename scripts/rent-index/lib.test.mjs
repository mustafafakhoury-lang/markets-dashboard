import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as R from './lib.mjs';

const json = p => JSON.parse(readFileSync(new URL('../../' + p, import.meta.url), 'utf8'));
const homes = (n, rent, sqm) => Array.from({ length: n }, () => ({ rent, sqm }));

test('average and median come from each home\'s own rent per m²', () => {
  const p = R.profile([...homes(9, 1000, 100), { rent: 4000, sqm: 200 }]); // 9 × $10 and 1 × $20
  assert.equal(p.avg, 11); assert.equal(p.median, 10); assert.equal(p.n, 10);
});
test('fewer than 10 homes gives no price', () => {
  const p = R.profile(homes(9, 1000, 100), 100);
  assert.equal(p.avg, null); assert.equal(p.median, null); assert.equal(p.coverage, 'Insufficient');
});
test('similar-size homes set the rate only when there are enough of them', () => {
  const big = homes(20, 3000, 300); // $10
  assert.equal(R.profile([...big, ...homes(10, 1500, 100)], 100).avg, 15);
  const few = R.profile([...big, ...homes(9, 1500, 100)], 100);
  assert.equal(few.similar, false); assert.equal(few.used, 29);
});
test('coverage labels', () => assert.deepEqual([9, 10, 19, 20, 49, 50].map(R.coverage), ['Insufficient', 'Low', 'Low', 'Medium', 'Medium', 'High']));
test('change needs a snapshot near the requested age', () => {
  const h = [['2026-01-01', 10, 8, 50], ['2026-01-31', 11, 8, 50]];
  assert.equal(Math.round(R.change(h, 30, 'avg')), 10); assert.equal(R.change(h, 30, 'median'), 0);
  assert.equal(R.change(h, 90, 'avg'), null); assert.equal(R.change(h.slice(1), 30, 'avg'), null);
});
test('invalid ads are rejected and duplicates counted once', () => {
  const o = { type: 'apartment', rent: 1000, sqm: 100, agency: 'a', area: 'b', beds: 2, baths: 1 };
  assert.equal(R.invalid(o), '');
  assert.ok(R.invalid({ ...o, rent: 12000 })); assert.ok(R.invalid({ ...o, sqm: null })); assert.ok(R.invalid({ ...o, type: null }));
  assert.equal(R.dedupe([{ ...o, id: 1 }, { ...o, id: 2 }, { ...o, id: 3, rent: 1100 }]).length, 2);
});
test('the published data is complete and every area exists', () => {
  const d = json('data/rent-index/index.json'), places = R.gazetteer(json('config/lebanon-places.json').places), ids = new Set(places.map(p => p.id)), districts = new Set(places.map(p => p.district));
  assert.equal(ids.size, places.length);
  assert.ok(places.every(p => p.lat > 33 && p.lat < 34.75 && p.lon > 35 && p.lon < 36.7 && p.governorate));
  assert.ok(d.rows.length > 200);
  for (const [, place, district, rent, sqm] of d.rows) assert.ok((!place || ids.has(place)) && (!district || districts.has(district)) && rent / sqm >= R.LIMITS.rate[0] && rent / sqm <= R.LIMITS.rate[1]);
});
test('ambiguous or unknown area names stay unplaced', () => {
  const find = R.matcher(R.gazetteer(json('config/lebanon-places.json').places));
  assert.equal(find('El Biyada')?.district === 'Matn', false); assert.equal(find('Nowhere at all'), null);
  assert.deepEqual(find('Metn'), { place: 0, district: 'Matn' }); assert.equal(find('Hamra').district, 'Beirut');
});
