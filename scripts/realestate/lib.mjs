// Real estate – Lebanon: shared, side-effect-free logic (runs in Node for the collector and in a browser for tests).
// Common listing schema, provider mappings, validation, de-duplication, history merge and the compact map file.

export const SCHEMA_VERSION = 1;

// ---------------------------------------------------------------- helpers
const num = v => {
  if (v == null || v === '') return null;
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  const s = String(v).replace(/[٠-٩]/g, d => d.charCodeAt(0) - 0x660).replace(/,/g, '');
  const m = s.match(/-?\d+(\.\d+)?/);
  return m ? Number(m[0]) : null;
};
const str = v => (v == null ? '' : String(v)).replace(/\s+/g, ' ').trim();
const lower = v => str(v).toLowerCase();
const isoDay = v => {
  if (!v) return null;
  const s = String(v);
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  const m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/); // 01-12-2026 (day first)
  if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  const t = Date.parse(s);
  return Number.isFinite(t) ? new Date(t).toISOString().slice(0, 10) : null;
};

// "150 m2", "150 م²", "150 sqm", "Surface: 150"
export function parseSize(...texts) {
  for (const t of texts.flat()) {
    if (t == null) continue;
    if (typeof t === 'number') return t;
    const s = String(t).replace(/,/g, '');
    const m = s.match(/(\d{2,5})(?:\.\d+)?\s*(?:m²|m2|sqm|sq\.?\s?m|square met|م²|م2|متر)/i) || s.match(/(?:area|surface|size|المساحة)\D{0,6}(\d{2,5})/i);
    if (m) return Number(m[1]);
  }
  return null;
}
// "3 Bedrooms", "3 BR", "Studio", "3 غرف"
export function parseBedrooms(...texts) {
  for (const t of texts.flat()) {
    if (t == null) continue;
    if (typeof t === 'number') return t;
    const s = String(t);
    if (/studio|ستوديو/i.test(s)) return 0;
    const m = s.match(/(\d{1,2})\s*(?:\+\s*)?(?:bed(?:room)?s?|br\b|bhk|غرف|غرفة)/i) || s.match(/^\s*(\d{1,2})\s*$/);
    if (m) return Number(m[1]);
  }
  return null;
}
export function parseBathrooms(...texts) {
  for (const t of texts.flat()) {
    if (t == null) continue;
    if (typeof t === 'number') return t;
    const m = String(t).match(/(\d{1,2})\s*(?:bath(?:room)?s?|حمام)/i) || String(t).match(/^\s*(\d{1,2})\s*$/);
    if (m) return Number(m[1]);
  }
  return null;
}
export function furnishing(...texts) {
  const s = texts.flat().map(lower).join(' ');
  if (/semi[- ]?furnished|نصف مفروش/.test(s)) return 'semi-furnished';
  if (/unfurnished|not furnished|غير مفروش/.test(s)) return 'unfurnished';
  if (/furnished|مفروش/.test(s)) return 'furnished';
  return null;
}
// Residential types only: anything commercial is dropped later.
export function propertyType(...texts) {
  const s = texts.flat().map(lower).join(' ');
  if (/shop|office|store|warehouse|commercial|showroom|restaurant|clinic|factory|land|plot|مكتب|محل|مستودع|أرض/.test(s)) return 'commercial';
  if (/shared room|rooms? for rent|hotel apartment|suites|غرف مشتركة/.test(s)) return 'room'; // not a whole home
  if (/villa|house|townhouse|duplex house|chalet|farm|فيلا|بيت|منزل|شاليه/.test(s)) return 'house';
  if (/apartment|flat|studio|duplex|penthouse|roof|شقة|شقق|ستوديو|دوبلكس/.test(s)) return 'apartment';
  return null;
}
export function rentalPeriod(...texts) {
  const s = texts.flat().map(lower).join(' ');
  if (/daily|per day|nightly|يومي/.test(s)) return 'daily';
  if (/weekly|per week|أسبوعي/.test(s)) return 'weekly';
  if (/year|annual|سنوي|installment/.test(s)) return 'yearly';
  if (/month|شهري/.test(s)) return 'monthly';
  return null;
}
// OpenSooq listing number from a URL or id, so the same listing collected through different APIs counts once.
export function opensooqId(...vals) {
  for (const v of vals) {
    if (v == null) continue;
    const s = String(v);
    const m = s.match(/opensooq\.com\/[^?#]*?(\d{7,})/) || (/^\d{7,}$/.test(s) ? [0, s] : null);
    if (m) return m[1];
  }
  return null;
}

// ---------------------------------------------------------------- provider mappings -> common schema
// Each returns a partial listing; normalize() validates it and fills the derived fields.
export const MAPPERS = {
  // lentic_clockss/opensooq-real-estate-scraper (fields per its README: priceAmount, currency, numBedrooms, size, sizeUnit,
  // neighborhood, address{locality}, geo{lat,lng}, furnished, rentalPeriod, url, channel)
  'apify-opensooq-re'(r) {
    const addr = r.address || {};
    const size = r.sizeUnit && !/m/i.test(r.sizeUnit) ? null : num(r.size);
    return {
      source_id: str(r.id || r.listingId || r.adId || opensooqId(r.url)),
      url: r.url || r.listingUrl,
      opensooq_id: opensooqId(r.url, r.id, r.listingId),
      title: r.title,
      price: num(r.priceAmount ?? r.price), currency: r.currency, price_text: r.price,
      period: rentalPeriod(r.rentalPeriod, r.price, r.title), channel: r.channel,
      sqm: size ?? parseSize(r.title, r.description),
      bedrooms: num(r.numBedrooms) ?? parseBedrooms(r.numBedrooms, r.title),
      bathrooms: num(r.numBathrooms ?? r.bathrooms),
      furnished: furnishing(r.furnished, r.title),
      type: propertyType(r.propertyType, r.category, r.subcategory, r.title),
      // this actor's address.locality is the neighbourhood; its city field (or address.region) is the town
      city: r.city || addr.region || addr.locality, neighborhood: r.neighborhood || addr.locality || null, region: addr.region || null,
      lat: num(r.geo && r.geo.lat), lon: num(r.geo && (r.geo.lng ?? r.geo.lon)),
      listed: isoDay(r.postedAt || r.insertedDate || r.publishedAt || r.datePosted || r.date),
      status: r.postStatus || r.status || 'active',
    };
  },
  // parsebird/opensooq-scraper (id, url, title, price, currency, city, neighborhood, category, specs[], insertedDate)
  'apify-opensooq-mkt'(r) {
    const specs = [].concat(r.specs || []).map(x => (typeof x === 'string' ? x : [x.label, x.value].filter(Boolean).join(': ')));
    return {
      source_id: str(r.id || opensooqId(r.url)), url: r.url, opensooq_id: opensooqId(r.url, r.id),
      title: r.title, price: num(r.price), currency: r.currency, price_text: r.price,
      period: rentalPeriod(r.title, r.subtitle, specs), channel: 'RENT',
      sqm: parseSize(specs, r.title, r.subtitle), bedrooms: parseBedrooms(specs, r.title), bathrooms: parseBathrooms(specs),
      furnished: furnishing(specs, r.title), type: propertyType(r.category, r.title, specs) || 'apartment',
      city: r.city, neighborhood: r.neighborhood, lat: null, lon: null,
      listed: isoDay(r.insertedDate || r.postedAt), status: 'active',
    };
  },
  // haketa/mourjan-scraper (listingId, title, listingType, propertyType, city, price, currency, paymentTerms, bedrooms,
  // bathrooms, area, furnished, listingUrl, date)
  'apify-mourjan'(r) {
    return {
      source_id: str(r.listingId || r.id), url: r.listingUrl || r.url, opensooq_id: null,
      title: r.title, price: num(r.price), currency: r.currency, price_text: r.price,
      period: rentalPeriod(r.paymentTerms, r.title), channel: /sale/i.test(r.listingType || '') ? 'BUY' : 'RENT',
      sqm: num(r.area) ?? parseSize(r.title, r.description), bedrooms: num(r.bedrooms) ?? parseBedrooms(r.bedrooms, r.title),
      bathrooms: num(r.bathrooms), furnished: furnishing(r.furnished, r.propertyType, r.title),
      type: propertyType(r.propertyType, r.category, r.title), city: r.city, neighborhood: r.neighborhood || r.area_name || null,
      lat: null, lon: null, listed: isoDay(r.date || r.postedAt), status: 'active',
    };
  },
  // API.SH /opensooq/v1/search (id, url, price, currency, city, neighborhood, subcategory, highlights, attributes,
  // key_facts, description_snippet, inserted_date, listing_status)
  'apish-opensooq'(r) {
    const facts = [].concat(r.highlights || [], r.key_facts || [], r.attributes || [], r.description_snippet || []);
    // For Lebanon, API.SH returns OpenSooq's lira figure: the dollar price × 15,002.5 (checked on 28 listings that
    // Apify reported in dollars, 2026-12-02), labelled "LBP" while the currency field says USD.
    let price = num(r.price), currency = r.currency;
    if (/LBP/i.test(r.price_label || '') && price >= 100000) { price = Math.round(price / 15002.5 * 100) / 100; currency = 'USD'; }
    return {
      source_id: str(r.id), url: r.url, opensooq_id: opensooqId(r.url, r.id),
      title: r.title, price, currency, price_text: r.price_label,
      period: rentalPeriod(r.price_label, r.title, facts), channel: 'RENT',
      sqm: parseSize(facts, r.title), bedrooms: parseBedrooms(facts, r.title), bathrooms: parseBathrooms(facts),
      furnished: furnishing(facts, r.title), type: propertyType(r.subcategory, r.category_path, r.title) || 'apartment',
      city: r.city, neighborhood: r.neighborhood, lat: null, lon: null,
      listed: isoDay(r.inserted_date), status: r.listing_status === 'deleted' ? 'removed' : 'active',
    };
  },
};

// ---------------------------------------------------------------- validation and USD per month
export const LIMITS = { rentMin: 100, rentMax: 25000, sqmMin: 15, sqmMax: 3000, perSqmMin: 0.5, perSqmMax: 120 };

export function toMonthlyUsd(price, currency, period, usdLbp) {
  if (!(price > 0)) return { usd: null, why: 'no price' };
  let cur = lower(currency).replace(/[^a-z$]/g, '') || 'usd';
  // Lebanese listings are priced in dollars, but scrapers often label them LBP (OpenSooq's country currency).
  // No real monthly rent is below 100,000 LBP (about $1), so a small "LBP" amount is a dollar amount.
  if ((cur === 'lbp' || cur === 'll' || cur === 'lp') && price < 100000) cur = 'usd';
  let usd;
  if (cur === 'usd' || cur === '$') usd = price;
  else if (cur === 'lbp' || cur === 'll' || cur === 'lp') { if (!(usdLbp > 0)) return { usd: null, why: 'no LBP rate' }; usd = price / usdLbp; }
  else return { usd: null, why: `currency ${currency}` };
  if (period === 'daily' || period === 'weekly') return { usd: null, why: `${period} rental` };
  // "Yearly" on Lebanese listings usually means a one-year lease with a monthly price ($1,200 for 130 m² in Achrafieh).
  // Only an amount too high to be a monthly rent (over $6,000) is treated as a yearly total and divided by 12.
  const yearly = period === 'yearly' && usd > 6000;
  if (yearly) usd /= 12;
  return { usd, why: null, yearly };
}

// raw provider record -> common schema listing, or {reject: reason}
export function normalize(providerId, raw, { usdLbp, collectedAt }) {
  const map = MAPPERS[providerId];
  if (!map) return { reject: 'no mapper' };
  let m;
  try { m = map(raw || {}); } catch (e) { return { reject: 'mapping error: ' + e.message }; }
  if (m.channel && /buy|sale/i.test(m.channel)) return { reject: 'for sale' };
  if (m.type === 'commercial') return { reject: 'commercial' };
  if (m.type === 'room') return { reject: 'room or hotel suite, not a home' };
  if (m.status && /sold|removed|deleted|expired/i.test(m.status)) return { reject: 'not active' };
  const { usd, why, yearly } = toMonthlyUsd(m.price, m.currency, m.period, usdLbp);
  if (usd == null) return { reject: why };
  if (usd < LIMITS.rentMin || usd > LIMITS.rentMax) return { reject: 'rent out of range' };
  let sqm = m.sqm > 0 ? m.sqm : null;
  if (sqm != null && (sqm < LIMITS.sqmMin || sqm > LIMITS.sqmMax)) sqm = null;
  const perSqm = sqm ? usd / sqm : null;
  if (perSqm != null && (perSqm < LIMITS.perSqmMin || perSqm > LIMITS.perSqmMax)) return { reject: 'rent per m² out of range' };
  const placeholder = s => !str(s) || /^(other|others|أخرى|اخرى)$/i.test(str(s));
  if (placeholder(m.neighborhood)) m.neighborhood = null;
  if (placeholder(m.city)) m.city = null;
  if (!m.city && !m.neighborhood) return { reject: 'no location' };
  const lat = m.lat >= 33 && m.lat <= 34.75 ? m.lat : null, lon = m.lon >= 35 && m.lon <= 36.7 ? m.lon : null;
  return {
    listing_id: m.opensooq_id ? `opensooq:${m.opensooq_id}` : `${providerId}:${m.source_id || m.url}`,
    provider: providerId,
    providers: [providerId],
    source: m.opensooq_id ? 'OpenSooq' : (providerId.includes('mourjan') ? 'Mourjan' : providerId),
    url: m.url || null,
    governorate: null, district: null, city: str(m.city) || null, neighborhood: str(m.neighborhood) || null,
    lat: lat != null && lon != null ? lat : null, lon: lat != null && lon != null ? lon : null,
    rent_usd: Math.round(usd * 100) / 100,
    price_original: m.price, currency_original: str(m.currency).toUpperCase() || 'USD',
    sqm, price_per_sqm: perSqm != null ? Math.round(perSqm * 100) / 100 : null,
    bedrooms: m.bedrooms != null && m.bedrooms >= 0 && m.bedrooms <= 12 ? m.bedrooms : null,
    bathrooms: m.bathrooms != null && m.bathrooms >= 0 && m.bathrooms <= 12 ? m.bathrooms : null,
    furnishing: m.furnished, type: m.type || 'apartment',
    rental_frequency: yearly ? 'yearly total (÷12)' : m.period === 'yearly' ? 'monthly (one-year lease)' : 'monthly',
    listing_date: m.listed, collected: collectedAt, first_seen: collectedAt, last_seen: collectedAt,
    status: 'active', price_history: [[collectedAt, Math.round(usd * 100) / 100]],
  };
}

// ---------------------------------------------------------------- de-duplication
// 1) same OpenSooq listing id from any provider; 2) the same ad posted on two different sites (same rent, size,
// bedrooms and place, different source). Within one site, different listing numbers are different ads (identical
// units in one building are common), so they are kept.
export function dedupe(listings, priority = {}) {
  const rank = p => priority[p] ?? 99;
  const byId = new Map();
  for (const l of listings) {
    const o = byId.get(l.listing_id);
    if (!o) { byId.set(l.listing_id, l); continue; }
    const keep = rank(l.provider) < rank(o.provider) ? l : o, drop = keep === l ? o : l;
    keep.providers = [...new Set([...keep.providers, ...drop.providers])];
    for (const k of ['sqm', 'bedrooms', 'bathrooms', 'furnishing', 'neighborhood', 'lat', 'lon', 'listing_date']) if (keep[k] == null && drop[k] != null) keep[k] = drop[k];
    if (keep.sqm && keep.price_per_sqm == null) keep.price_per_sqm = Math.round(keep.rent_usd / keep.sqm * 100) / 100;
    byId.set(l.listing_id, keep);
  }
  const out = [], seen = new Map();
  for (const l of byId.values()) {
    const fp = [Math.round(l.rent_usd), l.sqm || '', l.bedrooms ?? '', lower(l.city), lower(l.neighborhood)].join('|');
    const o = seen.get(fp);
    if (o && l.sqm && o.source !== l.source) { o.providers = [...new Set([...o.providers, ...l.providers])]; o.duplicates = (o.duplicates || 0) + 1; continue; }
    if (!o) seen.set(fp, l);
    out.push(l);
  }
  return out;
}

// ---------------------------------------------------------------- history: keep listings across runs, track price changes
export function merge(previous, fresh, { now, dropAfterDays = 45 }) {
  const day = now.slice(0, 10), byId = new Map(previous.map(l => [l.listing_id, l]));
  let added = 0, updated = 0, repriced = 0;
  for (const f of fresh) {
    const p = byId.get(f.listing_id);
    if (!p) { byId.set(f.listing_id, f); added++; continue; }
    const hist = p.price_history || [];
    if (!hist.length || Math.abs(hist[hist.length - 1][1] - f.rent_usd) >= 1) { hist.push([day, f.rent_usd]); repriced++; }
    // a source without a field (API.SH often has no size) must not erase what an earlier collection found
    const keep = Object.fromEntries(Object.entries(f).filter(([, v]) => v != null));
    Object.assign(p, keep, { first_seen: p.first_seen || f.first_seen, price_history: hist.slice(-24), providers: [...new Set([...(p.providers || []), ...f.providers])] });
    if (p.sqm) p.price_per_sqm = Math.round(p.rent_usd / p.sqm * 100) / 100;
    updated++;
  }
  const cutoff = Date.parse(day) - dropAfterDays * 864e5;
  let expired = 0;
  const out = [];
  for (const l of byId.values()) {
    if (Date.parse(l.last_seen) < cutoff) { expired++; continue; }
    l.status = l.last_seen === day ? 'active' : 'not seen in latest collection';
    out.push(l);
  }
  return { listings: out, added, updated, repriced, expired };
}

// ---------------------------------------------------------------- geography
// Location parts from an OpenStreetMap (Nominatim) address: Lebanese governorates are "state", districts "county".
export function placeFromNominatim(hit) {
  if (!hit) return null;
  const a = hit.address || {};
  const clean = s => s ? String(s).replace(/ (Governorate|District|Caza|Qada)$/i, '').trim() : null;
  return {
    lat: Number(hit.lat), lon: Number(hit.lon),
    governorate: clean(a.state || a.province),
    district: clean(a.county || a.state_district),
    city: a.city || a.town || a.village || a.municipality || a.suburb || null,
    neighborhood: a.neighbourhood || a.quarter || a.suburb || null,
  };
}
export const placeKey = l => [lower(l.neighborhood), lower(l.city)].join('|');

// ---------------------------------------------------------------- statistics
export const median = a => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
export const quantile = (a, q) => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y), i = (s.length - 1) * q, lo = Math.floor(i); return s[lo] + (s[Math.ceil(i)] - s[lo]) * (i - lo); };
export function confidence(n) { return n >= 20 ? 'High' : n >= 8 ? 'Medium' : n >= 3 ? 'Low' : 'Insufficient'; }

// Estimate for one location: comparable listings of similar size first, otherwise size × median rent per m².
export function estimate(rows, size, { tolerance = 0.2, minComparable = 5, minObs = 3 } = {}) {
  const rents = rows.map(r => r.rent);
  const perSqm = rows.filter(r => r.sqm).map(r => r.rent / r.sqm);
  const base = { n: rows.length, nSqm: perSqm.length, avg: rents.length ? rents.reduce((s, x) => s + x, 0) / rents.length : null,
    median: median(rents), p25: quantile(rents, 0.25), p75: quantile(rents, 0.75), medianPerSqm: median(perSqm) };
  if (!size) return Object.assign(base, { value: base.n >= minObs ? base.median : null, method: 'median asking rent', basis: base.n, confidence: confidence(base.n) });
  const comp = rows.filter(r => r.sqm && Math.abs(r.sqm - size) / size <= tolerance).map(r => r.rent);
  if (comp.length >= minComparable) return Object.assign(base, { value: median(comp), method: `median of ${comp.length} comparable listings (${Math.round(size * (1 - tolerance))}–${Math.round(size * (1 + tolerance))} m²)`, basis: comp.length, confidence: confidence(comp.length), comparable: comp.length });
  if (perSqm.length >= minObs) return Object.assign(base, { value: size * base.medianPerSqm, method: `${size} m² × median rent per m² (${perSqm.length} listings with a size)`, basis: perSqm.length, confidence: confidence(perSqm.length), comparable: comp.length });
  return Object.assign(base, { value: null, method: 'not enough listings with a size', basis: perSqm.length, confidence: 'Insufficient', comparable: comp.length });
}

// The compact file the page reads: one row per listing (no URLs, sellers or titles) grouped by location level.
export const TYPE_CODE = { apartment: 0, house: 1 };
export const FURN_CODE = { unfurnished: 0, 'semi-furnished': 1, furnished: 2 };
export function buildMap(listings, { providers, generatedAt, minObs = 3 }) {
  const prov = [...new Set(listings.flatMap(l => l.providers))];
  const levels = { governorate: new Map(), district: new Map(), city: new Map(), neighborhood: new Map() };
  const parentOf = { governorate: () => null, district: l => l.governorate, city: l => l.district || l.governorate, neighborhood: l => l.city };
  for (const l of listings) {
    if (l.lat == null || l.lon == null) continue;
    for (const lvl of Object.keys(levels)) {
      const name = l[lvl];
      if (!name) continue;
      const key = [lvl, l.governorate, lvl !== 'governorate' ? l.district : '', ['city', 'neighborhood'].includes(lvl) ? l.city : '', name].join('|');
      const g = levels[lvl].get(key) || { name, parent: parentOf[lvl](l), lats: [], lons: [], rows: [], providers: new Set(), last: '' };
      g.lats.push(l.lat); g.lons.push(l.lon);
      g.rows.push([l.rent_usd, l.sqm || 0, l.bedrooms ?? -1, TYPE_CODE[l.type] ?? 0, FURN_CODE[l.furnishing] ?? -1]);
      l.providers.forEach(p => g.providers.add(prov.indexOf(p)));
      if (l.last_seen > g.last) g.last = l.last_seen;
      levels[lvl].set(key, g);
    }
  }
  const out = {};
  for (const [lvl, m] of Object.entries(levels)) {
    out[lvl] = [...m.values()].filter(g => g.rows.length >= minObs).map(g => ({
      name: g.name, parent: g.parent, lat: +median(g.lats).toFixed(5), lon: +median(g.lons).toFixed(5),
      providers: [...g.providers], updated: g.last, rows: g.rows,
    })).sort((a, b) => b.rows.length - a.rows.length);
  }
  const dates = listings.map(l => l.listing_date || l.first_seen).filter(Boolean).sort();
  // One row per listing for the price-pin map. Positions are the listing's own coordinates when the source gives
  // them (exact) or its neighbourhood / town centre (approximate; the page spreads those pins slightly).
  const places = [];
  const placeIdx = s => { const k = s || ''; let i = places.indexOf(k); if (i < 0) { places.push(k); i = places.length - 1; } return i; };
  const pins = listings.filter(l => l.lat != null && l.lon != null && l.status === 'active').map(l => [
    +l.lat.toFixed(5), +l.lon.toFixed(5), Math.round(l.rent_usd), l.sqm || 0, l.bedrooms ?? -1, TYPE_CODE[l.type] ?? 0, FURN_CODE[l.furnishing] ?? -1,
    l.geo_precision === 'exact' ? 0 : l.geo_precision === 'neighborhood' ? 1 : 2,
    placeIdx([l.neighborhood, l.city].filter(Boolean).join(', ')), l.url || '', l.listing_date || l.first_seen || '', prov.indexOf(l.provider),
  ]);
  return {
    schema: SCHEMA_VERSION, generated: generatedAt, kind: 'advertised asking rents (not signed leases)',
    providers: prov.map(id => ({ id, name: (providers.find(p => p.id === id) || {}).name || id })),
    unique_listings: listings.length, mapped_listings: listings.filter(l => l.lat != null).length,
    period: dates.length ? { from: dates[0], to: dates[dates.length - 1] } : null,
    columns: ['rent_usd', 'sqm (0 = unknown)', 'bedrooms (-1 = unknown)', 'type (0 apartment, 1 house)', 'furnishing (-1 unknown, 0 no, 1 semi, 2 yes)'],
    levels: out,
    pin_columns: ['lat', 'lon', 'rent_usd', 'sqm', 'bedrooms', 'type', 'furnishing', 'precision (0 exact, 1 neighbourhood, 2 town)', 'place', 'url', 'listed', 'provider'],
    places, pins,
  };
}

// ---------------------------------------------------------------- provider status
export const STATUSES = ['Connected', 'Awaiting API Key', 'Awaiting Authorization', 'Disconnected', 'Rate Limited', 'API Error', 'Partnership Required', 'API Not Available'];
// cfg: registry entry; run: {secretPresent, test: {ok, rateLimited, error}} from this run.
export function providerStatus(cfg, run) {
  if (cfg.status_override) return cfg.status_override;
  if (!cfg.adapter) return 'API Not Available';
  if (!run.secretPresent) return 'Awaiting API Key';
  if (run.test && run.test.rateLimited) return 'Rate Limited';
  if (run.test && run.test.ok === false) return 'API Error';
  if (!cfg.data_use_authorized) return 'Awaiting Authorization';
  if (!cfg.enabled) return 'Disconnected';
  if (run.test && run.test.ok) return 'Connected';
  return 'Disconnected';
}
export function estimateCost(cfg, records) {
  const p = cfg.pricing || {};
  if (cfg.adapter === 'apish') return Math.ceil(records / 30) * (p.per_call_usd || 0);
  return (p.start_usd || 0) + records * (p.per_record_usd || 0);
}
