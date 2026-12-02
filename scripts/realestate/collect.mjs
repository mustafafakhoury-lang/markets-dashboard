// Real estate – Lebanon collector. Run by .github/workflows/realestate-data.yml (daily check, collects when due).
// Node 18+, no dependencies. Credentials come only from environment variables (GitHub Actions Secrets) and are
// never written to any file or log.
//
//   node scripts/realestate/collect.mjs            # tests connections; collects if due, authorized and within budget
//   FORCE=1 node scripts/realestate/collect.mjs    # collect now even if not due
//   ONLY=apify-opensooq-re node …                  # a single provider
//
// Outputs (data/realestate/): status.json (provider status, usage, errors), listings.json (normalized listings with
// price history), map.json (compact rows per location for the page), usage.json (monthly spend), history/DATE.json
// (location statistics snapshot), geocache.json (OpenStreetMap lookups).
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import * as R from './lib.mjs';

const ROOT = new URL('../../', import.meta.url);
const OUT = new URL('data/realestate/', ROOT);
const UA = 'MarketsPulse/1.0 (+https://github.com/mustafafakhoury-lang/markets-dashboard)';
const now = new Date(), NOW = now.toISOString(), DAY = NOW.slice(0, 10), MONTH = NOW.slice(0, 7);
const FORCE = process.env.FORCE === '1' || process.env.FORCE === 'true';
const ONLY = process.env.ONLY || '';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const read = (u, d) => readFile(u, 'utf8').then(JSON.parse).catch(() => d);
const write = (name, v) => writeFile(new URL(name, OUT), JSON.stringify(v, null, 1) + '\n');
const secrets = new Set();
const scrub = s => { let t = String(s && s.message || s); for (const k of secrets) if (k) t = t.split(k).join('***'); return t.slice(0, 300); };

const config = await read(new URL('config/realestate-providers.json', ROOT), null);
if (!config) throw new Error('config/realestate-providers.json is missing or invalid');
const C = config.collection;
await mkdir(new URL('history/', OUT), { recursive: true });
const prevStatus = await read(new URL('status.json', OUT), { providers: [] });
const prevListings = await read(new URL('listings.json', OUT), { listings: [] });
const geocache = await read(new URL('geocache.json', OUT), {});
let usage = await read(new URL('usage.json', OUT), {});
if (usage.month !== MONTH) usage = { month: MONTH, budget_usd: C.monthly_budget_usd, spent_usd: 0, providers: {}, runs: [] };
const lebanon = await read(new URL('data/lebanon.json', ROOT), {});
const usdLbp = lebanon.rate && lebanon.rate.usd_lbp;

const due = (() => {
  const last = prevStatus.collection && prevStatus.collection.last_attempt_collect;
  if (!last) return true;
  const every = C.frequency === 'daily' ? 864e5 : 7 * 864e5;
  return Date.now() - Date.parse(last) >= every - 3 * 36e5;
})();
const collectNow = FORCE || due;
console.log(`Real estate – Lebanon: frequency ${C.frequency}, ${collectNow ? (FORCE ? 'forced collection' : 'collection due') : 'not due, connection tests only'}; budget $${C.monthly_budget_usd}/month, spent $${usage.spent_usd.toFixed(2)} in ${MONTH}.`);

// ---------------------------------------------------------------- HTTP with retries (never logs headers)
async function http(url, opts = {}, tries = 3) {
  for (let i = 0; i < tries; i++) {
    let r;
    try { r = await fetch(url, Object.assign({ signal: AbortSignal.timeout(90e3) }, opts)); }
    catch (e) { if (i === tries - 1) throw new Error('network: ' + scrub(e)); await sleep(2000 * (i + 1)); continue; }
    if (r.status === 429 || r.status >= 500) {
      if (i === tries - 1) { const e = new Error(`HTTP ${r.status}`); e.status = r.status; throw e; }
      await sleep(Number(r.headers.get('retry-after')) * 1000 || 3000 * (i + 1)); continue;
    }
    const text = await r.text();
    let body; try { body = JSON.parse(text); } catch { body = text; }
    if (!r.ok) { const msg = body && body.error ? (body.error.message || body.error.type || JSON.stringify(body.error)) : body && body.message || `HTTP ${r.status}`; const e = new Error(`HTTP ${r.status}: ${scrub(msg)}`); e.status = r.status; throw e; }
    return body;
  }
}

// ---------------------------------------------------------------- adapters
const APIFY = 'https://api.apify.com/v2';
const adapters = {
  apify: {
    async test(token) {
      const me = await http(`${APIFY}/users/me`, { headers: { Authorization: `Bearer ${token}` } });
      let limits = null;
      try { limits = (await http(`${APIFY}/users/me/limits`, { headers: { Authorization: `Bearer ${token}` } })).data; } catch { /* optional */ }
      return { ok: true, account: me.data && me.data.username ? 'verified' : 'verified', plan: me.data && me.data.plan && me.data.plan.id || null,
        platform_usage_usd: limits && limits.current ? limits.current.monthlyUsageUsd : null, platform_limit_usd: limits && limits.limits ? limits.limits.maxMonthlyUsageUsd : null };
    },
    async collect(cfg, token, maxRecords, maxUsd) {
      const H = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };
      const input = Object.assign({}, cfg.input);
      for (const f of cfg.limit_fields || []) input[f] = maxRecords;
      const q = new URLSearchParams({ timeout: '1800', maxItems: String(maxRecords), maxTotalChargeUsd: maxUsd.toFixed(2) });
      const start = await http(`${APIFY}/acts/${cfg.actor}/runs?${q}`, { method: 'POST', headers: H, body: JSON.stringify(input) });
      let run = start.data;
      console.log(`  run started (${run.id}), up to ${maxRecords} records, charge cap $${maxUsd.toFixed(2)}`);
      const t0 = Date.now();
      while (['READY', 'RUNNING'].includes(run.status) && Date.now() - t0 < 35 * 60e3) {
        run = (await http(`${APIFY}/actor-runs/${run.id}?waitForFinish=60`, { headers: H })).data;
      }
      try { // the actor's own summary (row counts, stop reason); no listing or contact data
        const sum = await http(`${APIFY}/key-value-stores/${run.defaultKeyValueStoreId}/records/RUN_SUMMARY`, { headers: H }, 1);
        if (sum && typeof sum === 'object') { const { nextCursor, ...rest } = sum; console.log('  run summary: ' + JSON.stringify(rest).slice(0, 800)); }
      } catch { /* not every actor writes one */ }
      const items = [];
      for (let offset = 0; ; offset += 500) {
        const page = await http(`${APIFY}/datasets/${run.defaultDatasetId}/items?clean=true&format=json&offset=${offset}&limit=500`, { headers: H });
        if (!Array.isArray(page) || !page.length) break;
        items.push(...page);
        if (page.length < 500 || items.length >= maxRecords) break;
      }
      const charged = run.chargedEventCounts || {};
      const ev = (cfg.pricing || {});
      const cost = typeof run.usageTotalUsd === 'number' && run.usageTotalUsd > 0 ? run.usageTotalUsd
        : (charged['apify-actor-start'] || 1) * (ev.start_usd || 0) + items.length * (ev.per_record_usd || 0);
      const warn = run.status === 'SUCCEEDED' ? null : `run ended ${run.status}${items.length ? ` (kept ${items.length} records already collected)` : ''}`;
      return { items: items.slice(0, maxRecords), calls: 2 + Math.ceil(items.length / 500), cost, warn };
    },
  },
  apish: {
    async test(key) {
      const r = await http('https://api.api.sh/opensooq/v1/countries', { headers: { 'x-api-key': key } });
      return { ok: true, account: 'verified', credits_used: r.credits_used ?? 1 };
    },
    async collect(cfg, key, maxRecords) {
      const p = cfg.params, items = [];
      let calls = 0;
      for (const category of p.categories) {
        for (let page = 1; page <= p.max_pages && items.length < maxRecords; page++) {
          const q = new URLSearchParams({ country: p.country, category, sort: p.sort, options: p.options, lang: p.lang, page: String(page) });
          const r = await http(`https://api.api.sh/opensooq/v1/search?${q}`, { headers: { 'x-api-key': key } });
          calls++;
          items.push(...(r.listings || []));
          if (!r.next_page || !(r.listings || []).length) break;
          await sleep(300);
        }
      }
      return { items: items.slice(0, maxRecords), calls, cost: calls * (cfg.pricing.per_call_usd || 0), warn: null };
    },
  },
};

// ---------------------------------------------------------------- providers
const prevById = Object.fromEntries((prevStatus.providers || []).map(p => [p.id, p]));
const priority = Object.fromEntries(config.providers.map(p => [p.id, p.priority ?? 50]));
const statuses = [], fresh = [], rejects = {};
let budgetLeft = Math.max(0, C.monthly_budget_usd - usage.spent_usd);
let anyCollected = false, attempted = false; // only a real attempt starts the weekly clock

for (const cfg of config.providers) {
  const prev = prevById[cfg.id] || {};
  const token = cfg.secret ? process.env[cfg.secret] : null;
  if (token) secrets.add(token);
  const s = {
    id: cfg.id, status: null, enabled: !!cfg.enabled, data_use_authorized: !!cfg.data_use_authorized, secret_present: !!token,
    last_test: prev.last_test || null, last_test_result: prev.last_test_result || null, last_success: prev.last_success || null,
    last_collection: prev.last_collection || null, records_last: prev.records_last ?? null, records_unique_total: 0,
    account: prev.account || null, errors: [],
  };
  const run = { secretPresent: !!token, test: null };
  const adapter = cfg.adapter && adapters[cfg.adapter];
  if (adapter && token && (!ONLY || ONLY === cfg.id)) {
    try {
      const t = await adapter.test(token);
      run.test = { ok: true };
      s.last_test = NOW; s.last_test_result = 'ok'; s.last_success = NOW;
      s.account = { plan: t.plan || null, platform_usage_usd: t.platform_usage_usd ?? null, platform_limit_usd: t.platform_limit_usd ?? null };
      if (t.credits_used) { const u = usage.providers[cfg.id] = usage.providers[cfg.id] || { calls: 0, records: 0, cost_usd: 0 }; u.calls += 1; }
    } catch (e) {
      run.test = { ok: false, rateLimited: e.status === 429, error: scrub(e) };
      s.last_test = NOW; s.last_test_result = e.status === 401 || e.status === 403 ? 'rejected credentials' : scrub(e);
      s.errors.push(`Connection test failed: ${scrub(e)}`);
    }
  }
  s.status = R.providerStatus(cfg, run);
  if (adapter && s.status === 'Connected' && collectNow && (!ONLY || ONLY === cfg.id)) {
    const maxRecords = Math.min(C.max_records_per_collection, cfg.max_records || Infinity);
    const est = R.estimateCost(cfg, maxRecords);
    const free = cfg.pricing && cfg.pricing.free_credits_per_month ? Math.max(0, cfg.pricing.free_credits_per_month - ((usage.providers[cfg.id] || {}).calls || 0)) : 0;
    const payable = cfg.adapter === 'apish' ? Math.max(0, Math.ceil(maxRecords / 30) - free) * cfg.pricing.per_call_usd : est;
    if (payable > budgetLeft + 1e-9) {
      s.errors.push(`Skipped: this collection could cost about $${payable.toFixed(2)}, more than the $${budgetLeft.toFixed(2)} left of the $${C.monthly_budget_usd} monthly budget.`);
    } else {
      attempted = true;
      try {
        const cap = Math.max(0.05, Math.min(budgetLeft, est * 1.25 + 0.02));
        const got = await adapter.collect(cfg, token, maxRecords, cap);
        const spend = cfg.adapter === 'apish' ? Math.max(0, got.calls - free) * cfg.pricing.per_call_usd : got.cost;
        budgetLeft -= spend; usage.spent_usd = +(usage.spent_usd + spend).toFixed(4);
        const u = usage.providers[cfg.id] = usage.providers[cfg.id] || { calls: 0, records: 0, cost_usd: 0 };
        u.calls += got.calls; u.records += got.items.length; u.cost_usd = +(u.cost_usd + spend).toFixed(4);
        usage.runs.push({ at: NOW, provider: cfg.id, records: got.items.length, calls: got.calls, cost_usd: +spend.toFixed(4) });
        let ok = 0;
        // Diagnostics for the (public) Actions log: field names and listing fields only, never seller or contact data.
        if (got.items.length) {
          const keys = {};
          for (const it of got.items) for (const k of Object.keys(it)) keys[k] = (keys[k] || 0) + 1;
          console.log(`  fields seen: ${Object.entries(keys).map(([k, n]) => `${k}(${n})`).join(', ')}`);
          const safe = ['channel', 'price', 'priceAmount', 'currency', 'size', 'sizeUnit', 'numBedrooms', 'rentalPeriod', 'propertyType', 'category', 'subcategory', 'neighborhood', 'city', 'address', 'geo', 'furnished', 'postStatus', 'status', 'url'];
          for (const it of got.items.slice(0, 3)) console.log('  sample: ' + JSON.stringify(Object.fromEntries(safe.filter(k => k in it).map(k => [k, it[k]]))).slice(0, 600));
        }
        for (const raw of got.items) {
          const l = R.normalize(cfg.id, raw, { usdLbp, collectedAt: DAY });
          if (l.reject) { rejects[l.reject] = (rejects[l.reject] || 0) + 1; continue; }
          fresh.push(l); ok++;
        }
        console.log(`  rejected: ${JSON.stringify(rejects)}`);
        s.last_collection = NOW; s.records_last = got.items.length; s.valid_last = ok;
        if (got.warn) s.errors.push(got.warn);
        anyCollected = anyCollected || got.items.length > 0;
        console.log(`  ${cfg.id}: ${got.items.length} records, ${ok} valid rentals, ~$${spend.toFixed(3)}`);
      } catch (e) {
        s.status = e.status === 429 ? 'Rate Limited' : 'API Error';
        s.errors.push(`Collection failed: ${scrub(e)}`);
      }
    }
  }
  const u = usage.providers[cfg.id] || {};
  s.usage = { month: MONTH, calls: u.calls || 0, records: u.records || 0, cost_usd: u.cost_usd || 0 };
  statuses.push(s);
  console.log(`- ${cfg.name}: ${s.status}${s.errors.length ? ' — ' + s.errors.join('; ') : ''}`);
}

// ---------------------------------------------------------------- normalize, de-duplicate, geocode, merge
let listings = prevListings.listings || [], mergeInfo = null, geocoded = 0;
if (fresh.length) {
  const unique = R.dedupe(fresh, priority);
  // OpenStreetMap Nominatim: 1 request a second, identified, cached (https://operations.osmfoundation.org/policies/nominatim/)
  for (const l of unique) {
    const k = R.placeKey(l);
    if (!(k in geocache) && geocoded < 80) {
      for (const q of [[l.neighborhood, l.city].filter(Boolean).join(', '), l.city].filter(Boolean)) {
        const qs = new URLSearchParams({ q: `${q}, Lebanon`, format: 'jsonv2', addressdetails: '1', countrycodes: 'lb', limit: '1', 'accept-language': 'en' });
        try {
          const hits = await http(`https://nominatim.openstreetmap.org/search?${qs}`, { headers: { 'User-Agent': UA } }, 2);
          geocoded++; await sleep(1100);
          if (hits && hits[0]) { geocache[k] = Object.assign(R.placeFromNominatim(hits[0]), { query: q, matched: q === l.city && l.neighborhood ? 'city' : 'exact' }); break; }
        } catch (e) { console.warn('  geocode failed:', scrub(e)); break; }
      }
      if (!(k in geocache)) geocache[k] = null;
    }
    const g = geocache[k];
    if (g) {
      l.governorate = g.governorate; l.district = g.district;
      l.city = l.city || g.city;
      if (l.lat == null) { l.lat = g.lat; l.lon = g.lon; l.geo_precision = g.matched === 'exact' && l.neighborhood ? 'neighborhood' : 'city'; }
      else l.geo_precision = 'exact';
      if (g.matched === 'city') l.neighborhood_unmatched = true;
    }
  }
  mergeInfo = R.merge(listings, unique, { now: NOW, dropAfterDays: C.drop_listings_unseen_days });
  listings = mergeInfo.listings;
  console.log(`Fresh ${fresh.length} → ${unique.length} unique; +${mergeInfo.added} new, ${mergeInfo.updated} updated, ${mergeInfo.repriced} repriced, ${mergeInfo.expired} expired. Rejected: ${JSON.stringify(rejects)}`);
}
for (const s of statuses) s.records_unique_total = listings.filter(l => (l.providers || []).includes(s.id)).length;

const map = R.buildMap(listings, { providers: config.providers, generatedAt: NOW, minObs: C.min_observations_per_location });
const locations = Object.values(map.levels).reduce((n, a) => n + a.length, 0);
const lastSuccess = anyCollected ? NOW : (prevStatus.collection && prevStatus.collection.last_success_collect) || null;
const staleDays = lastSuccess ? (Date.now() - Date.parse(lastSuccess)) / 864e5 : null;

const status = {
  generated: NOW,
  category: config.category,
  collection: {
    frequency: C.frequency, due_now: collectNow, last_attempt_collect: attempted ? NOW : (prevStatus.collection || {}).last_attempt_collect || null,
    last_success_collect: lastSuccess, stale: listings.length > 0 && (staleDays == null || staleDays > C.stale_after_days),
    stale_after_days: C.stale_after_days,
    budget: { month: MONTH, monthly_usd: C.monthly_budget_usd, spent_usd: +usage.spent_usd.toFixed(2), remaining_usd: +Math.max(0, C.monthly_budget_usd - usage.spent_usd).toFixed(2) },
    max_records_per_collection: C.max_records_per_collection,
    last_rejects: fresh.length ? rejects : (prevStatus.collection || {}).last_rejects || null,
  },
  totals: { unique_listings: listings.length, mapped_listings: map.mapped_listings, locations, period: map.period },
  providers: config.providers.map(cfg => Object.assign({
    id: cfg.id, name: cfg.name, website: cfg.website, docs: cfg.docs, endpoint: cfg.endpoint, auth: cfg.auth, secret: cfg.secret,
    coverage: cfg.coverage, underlying_source: cfg.underlying_source || null, pricing: cfg.pricing, rate_limits: cfg.rate_limits,
    authorization_note: cfg.authorization_note,
  }, statuses.find(s => s.id === cfg.id))),
};

await write('status.json', status);
await write('usage.json', usage);
await write('geocache.json', geocache);
if (fresh.length) {
  await write('listings.json', { schema: R.SCHEMA_VERSION, updated: NOW, kind: 'advertised asking rents (not signed leases)', count: listings.length, listings });
  await write('map.json', map);
  const snap = {};
  for (const [lvl, arr] of Object.entries(map.levels)) snap[lvl] = arr.map(g => { const e = R.estimate(g.rows.map(r => ({ rent: r[0], sqm: r[1] || null }))); return { name: g.name, parent: g.parent, n: e.n, median_rent: e.median && Math.round(e.median), median_per_sqm: e.medianPerSqm && +e.medianPerSqm.toFixed(2), p25: e.p25 && Math.round(e.p25), p75: e.p75 && Math.round(e.p75) }; });
  await write(`history/${DAY}.json`, { date: DAY, unique_listings: listings.length, providers: map.providers.map(p => p.id), levels: snap });
}
console.log(`Status written: ${listings.length} unique listings, ${locations} locations, budget spent $${usage.spent_usd.toFixed(2)} of $${C.monthly_budget_usd}.`);
