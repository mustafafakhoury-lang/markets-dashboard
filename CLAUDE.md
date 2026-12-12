# Qimto (formerly Markets Pulse)

Static site (vanilla HTML, CSS and JS, no build step) served by GitHub Pages. Details: `README.md`.

## Lebanon rental prices: what this is

**This is an area-based rental market intelligence platform, not a property listing platform.** Permanent rules:

- One market profile and at most one map marker per area. Never show individual ads, photos, agent contacts or booking buttons.
- Area zones are OpenStreetMap boundaries only (`config/lebanon-zones.json`, built by `scripts/rent-index/build-zones.mjs`): the area's own, or else the smallest official boundary around it that holds no other area, named on the page. Otherwise the area stays a dot; never draw or guess a boundary.
- Individual ads are background observations, used only to calculate area statistics.
- Never invent a rent, a coordinate, a history or a source. Too few observations means "Insufficient data".
- Never label a median as an average. Call the rents advertised asking rents, not signed contracts.
- Regional figures are calculated from the underlying homes, never from neighbourhood medians.
- Map and indicators use the same formulas (`scripts/rent-index/lib.mjs`) and the same filter state. Filters never make network requests.
- Only use sources whose terms and `robots.txt` allow it. No paid APIs. Vivadoo, REFLB, darna.me and OpenSooq are excluded (reasons in `README.md`).
- A failed refresh keeps the last good data, and a run never changes the source's own reporting date.

## Working here

- Do not commit or push without the owner's approval.
- Never put API keys or personal details in code, data files, URLs or requests.
- Brand: Qimto | قيمتو. The ق symbol plus the wordmark `qimto.`, taglines "Know what it's worth." and "اعرف قيمتو". Logo files are in `assets/branding/`: use them as they are, and never swap the outlined lettering for live text in another font. Tokens are at the top of `css/style.css`. No fake AI features, no invented insights. localStorage keys keep their `mp-` prefix so saved settings survive.
- Assets live in `assets/` (`branding/`, `fonts/`, `images/<topic>/`). Every image or font added needs a row in `ASSET_LICENSES.md` with a known licence. Never add one whose licence is unknown.
- When shipped files change, bump `CACHE` in `sw.js` and `APP_VERSION` in `js/app.js` together.
- Tests: `node --test scripts/rent-index/lib.test.mjs`
