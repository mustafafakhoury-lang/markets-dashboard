# Qimto

**qimto.** Know what it's worth.

From global markets to local prices, Qimto brings the numbers that matter into one place: a free, installable web app for stocks, metals, currencies, commodities and crypto, plus Lebanon's local prices.

- **Overview**: a short introduction with the live reading of buying and selling pressure, a market snapshot (S&P 500, Nasdaq 100, gold, silver, crude oil, Bitcoin, euro and the Lebanese dollar rate, each with its 24-hour move, a 30-day sparkline and whether US exchanges are open), "Lebanon today" (dollar, gold and silver; fuel; median asking rent in the six areas with the most listings, the same formula as the rent map) and the latest news. A snapshot tile opens that asset's chart.
- **Global markets** (`#markets`): buy/sell pressure meters (crypto, US stocks, gold and silver), live prices with category tabs and a filter to choose which assets to see (saved in your browser), a price chart and buy or sell gauge for any asset, and what each data label means (Live, Reported, Estimated, Historical, Scheduled, Unavailable).
- **Signals**: the scenario simulator. Choose metals, stocks or crypto (one-tap picks or any symbol) and see Bull, Base and Bear cases for the next 1, 2 or 4 weeks, built with the rules of the [Day Trader](https://github.com/Jakeschincariol/day-trader-skill) and [Trader](https://github.com/jakeschincariol/trader-skill) skill packs (MIT).
- **Lebanon**: market overview, currency exchange, gold and silver, jewellery, fuel and real estate (details below).
- **Navigation**: each page has a section bar, and each section has its own address (`#markets/prices`, `#lebanon/rent`, `#lebanon/fuel`...), so links and the back button land on it. Search (Ctrl K, ⌘K or `/`) finds pages, sections, assets and rent areas, entirely in the browser.

## Data sources (all free)

| What | Source | Key needed |
| --- | --- | --- |
| Live prices, charts, buy or sell gauge | Public data of the sources below, refreshed every 15 seconds. The gauge counts the votes of 17 trend indicators (`Ind.rating`). Markets with no trades are left out | No |
| News | TradingView embeddable widget | No |
| Crypto volume and signals | Binance public market data; prices and signals fall back to OKX | No |
| Stocks, indices, metals, energy, currencies | Perpetual futures that track the real assets: [Hyperliquid](https://hyperliquid.xyz), then OKX, Bybit (currencies) and Binance futures. A source that does not answer within 7 seconds is skipped for the next one and tried last for 30 minutes, so the site works where one of them is blocked | No |

The site uses no API keys. These futures prices track the real assets closely, but the markets trade around the clock and the volume is traded there, not on the stock exchange; the app labels those rows. Prices can differ by a few tenths of a percent between sources.

## How the pressure meter works

- **Crypto**: Binance reports how much volume was bought by takers (buyers lifting the offer). Buy share = taker-buy volume ÷ total volume, summed over the 10 largest coins.
- **Stocks and metals**: free feeds do not split buyer- and seller-initiated volume, so each hourly bar's volume is split by where it closed in its range (close at the high = all buying, at the low = all selling). This is the idea behind Chaikin money flow.

## Scenario simulator

Bull, Base and Bear cases for the next 1, 2 or 4 weeks for any stock, metal or crypto you add (saved in `mp-scenarios`). Rule-based estimates, not predictions or advice.

- **Ranges**: Base = price ± half a typical move over the window (60-day close-to-close volatility × √days). Bull is above it, Bear below; each target is the median replay in its zone and the range its middle half.
- **Odds**: 10,000 replays of the window drawn from the asset's last ~250 daily moves (seed 19), so the three always add up to 100%. The trend bias and the 20-day buy/sell pressure then move at most 10 points between Bull and Bear; the untilted odds are shown under "How this was worked out".
- **Levels**: support and resistance are the nearest of the 20-day low/high, 50- and 200-day averages and 52-week low/high. Stop: just under support, or 2 × ATR below the price (Seykota) when support is further. Invalidation: a daily close beyond the opposite level.
- **Choosing assets**: Metals, Stocks and Crypto tabs with one-tap picks (Gold, Silver, Platinum, Palladium, Copper; S&P 500, Nasdaq 100 and large US stocks; Bitcoin, Ethereum and other large coins), plus any other symbol. The category and timeframe are remembered.
- **Position size**: trader-budget and trader-risk rule: units = risk per trade (Settings) ÷ (price − stop).
- **Setups** (day-trader-skill's daily scan): 20-day closing-high breakout, bull flag, reclaimed 20-day average, oversold (RSI under 30), oversold bounce.
- **Triggers**: only scheduled events in the window, worded as conditions (trader-skill's news rule: report what is scheduled, never say what the price will do): the Fed (FOMC list), US CPI and jobs reports (BLS's official schedule, loaded to April 13, 2027), China CPI and PMI (their usual timing, marked approximate, until the 2027 NBS calendar is out) and, for stocks, earnings: estimated from the company's past earnings filings (8-K item 2.02) on SEC EDGAR.

## Lebanon tab

- **USD/LBP rate**: the middle of the buy and sell price in Lebanon's market, from [lbprate.com](https://lbprate.com) (updated about twice a day). Banque du Liban's site refuses automated requests. Every lira amount on the tab uses this rate, and the page shows it.
- **Gold and silver**: the site's live international price (same sources as above), per ounce and per gram, in USD and LBP. Tiles above it answer the common questions (ounce, 10 g bar, gold lira, 1 kg silver bar, 18K and 21K jewellery per gram).
- **Coins and bars**: `BULLION` in `js/app.js`. Each item keeps a price a Lebanese seller asked and the metal's ounce price at that moment; today's estimate = that price × live ounce price ÷ reference ounce price. Zoughaib & Sons answers automated requests with a CAPTCHA, so its prices are entered by hand; the rest come from 961today. Update the pairs (and the date in `index.html`) when mark-ups change. Photos in `assets/images/products/` (WebP) are from Wikimedia Commons, credited on the page and recorded in `ASSET_LICENSES.md`.
- **Calculator**: gold or silver, purity, weight and the jeweller's commission ($ per gram, % or total).
- **Jewellery estimate per gram**: gold value × (1 + markup) + making charge. Defaults $8/g, 5%, and 4% buyback discount, editable in Settings (saved as `mp-jewel`).
- **Fuel**: the Ministry of Energy and Water's official price table (gasoline 95 and 98 and diesel per 20 litres, the 10 kg gas cylinder), with the decision number and date and the change from the previous schedule.
- **Updates**: `.github/workflows/lebanon-data.yml` runs `scripts/update-lebanon.mjs` every hour and commits `data/lebanon.json` only when a price or the rate changes (or every 6 hours to refresh the check time). If a source fails, the last good data is kept and the error is shown on the page. The page reads the file from the repository first, so a new schedule shows up without waiting for a Pages rebuild. Run it by hand from the Actions tab (Lebanon data → Run workflow).

### Rental price index

An area-based price index, not a property listing site: one price per town or neighbourhood, calculated from advertised asking rents. Individual ads are never shown.

- **Source**: [One Souq](https://onesouqlb.com/real-estate/prices)'s public rent list. `robots.txt` allows it and is re-checked on every run; requests are 2 seconds apart. Only numbers are stored (ad number, area, rent, size, bedrooms, type). No API key.
- **Refresh**: `.github/workflows/rent-index.yml` starts daily and `scripts/rent-index/collect.mjs` collects only when the last success is about 48 hours old (tick *force* in Actions to collect now). If a run fails or finds far fewer homes than usual, the last good data stays and the error is recorded. `source_reported` is the source's own date and never changes just because the job ran.
- **Formulas** (`scripts/rent-index/lib.mjs`, shared by the collector and the page): average = mean of each home's rent per m²; median = middle value; estimate = size × rate. Homes within 25% of the chosen size set the rate when there are at least 10. Fewer than 10 homes: "Insufficient data", no price.
- **Coverage labels**: High ≥ 50, Medium 20–49, Low 10–19 observations. Change them in `COVERAGE`, and in the explanation in `index.html`.
- **The map**: each area is drawn as its zone and shaded by its median rent: one violet, in five equal groups (quintiles); in light mode paler is lower, on the dark map brighter is higher. The hovered area gets a mint outline. Hovering over or tapping a zone shows its typical range, the middle half of its homes (25th to 75th percentile), monthly for the chosen size or per m². The range is not the cheapest and dearest ad, so no single ad shows through. Zooming out switches to districts, then governorates. There is no table; the site search finds an area and zooms to it.
- **Places**: `config/lebanon-places.json` (OpenStreetMap, rebuilt by hand with `scripts/rent-index/build-places.mjs`).
- **Zones**: `config/lebanon-zones.json` holds the OpenStreetMap boundary of each area in the index, plus every district and governorate (rebuild by hand with `scripts/rent-index/build-zones.mjs` when new areas appear). An area gets the OpenStreetMap boundary that contains its point and carries its name. Failing that, it takes the smallest official boundary around it that holds no other area and is no other area's zone (Downtown Beirut: the Nejmeh Square sector; Badaro: Park; Verdun: Ain El Tineh), and its card names that boundary. Areas with neither (for example Hazmieh, Jnah, Jounieh) show as a dot. Zones are never drawn by hand.
- **Tests**: `node --test scripts/rent-index/lib.test.mjs`
- **Not used**: Vivadoo and REFLB (their terms forbid reuse without permission), darna.me (blocks automated access), OpenSooq (terms restrict scraping, and only about 40 rentals).

## Brand, design system and themes

- **Brand**: Qimto | قيمتو. English wordmark `qimto.` (lower case, one colour), Arabic wordmark قيمتو, taglines "Know what it's worth." and "اعرف قيمتو". The symbol is a geometric Arabic ق: its body and its square and two dots take the brand colours: off-white with Tropical Mint on dark, ink with Electric Indigo on light (the header symbol is coloured by tokens; `favicon.svg` and the app icons were recoloured in v30 with their shapes unchanged; the other logo files keep their original colours). Domain and trademark clearance for the name have not been checked.
- **Logo files** (`assets/branding/`): `qimto-symbol` (with `-dark`, `-white`, `-black`), `qimto-combined` (symbol + `qimto.`, the header lockup, with the same four variants), `qimto-english`, `qimto-arabic` (wordmark), `qimto-arabic-light` and `-dark` (symbol, قيمتو and اعرف قيمتو), transparent PNGs of the main lockups, `favicon.svg` (follows the browser's light or dark mode), `favicon.ico`, `icon-192`, `icon-512`, `icon-maskable-512`, `apple-touch-icon`, `profile-800` (social profile picture) and `social-preview` (1200 × 630). "Dark" means for dark backgrounds. All text in the SVGs is converted to outlines, so they show the same everywhere. On the site the symbol is inline SVG coloured by `--logo-ink` and `--logo-acc`.
- **Layout system**: few boxes. Related figures share one panel split by hairlines (`.panel`), comparisons are tables (`.data-table` in `.table-panel`: pure metals, fuel), headline figures sit in plain stat cells (`.stats`: shop prices, rent index). Cards are kept for tools: filters, forms, the map, charts. Labels are sentence case with no eyebrows above headings and no decorative separators. Data-type labels (`.kind`) are a small shape and a word: filled for measured data (Live, Reported, Historical), outlined for worked-out or timetabled data (Estimated, Scheduled). There is no scroll animation. Motion: the header symbol assembles on page load (body, then the square, then each dot) and its dots hop each time prices refresh (every 15 seconds, only while the tab is visible); the theme switch, the delete fold and short colour changes. All of it is off with reduced motion. Live Arabic text uses an Arabic system face (Noto Sans Arabic, Segoe UI or Geeza Pro); the logo and Arabic tagline stay outlined SVG.
- **Tokens**: all colours, spacing and radii are CSS custom properties at the top of `css/style.css` (dark tokens on `:root`, light tokens on `:root[data-theme=light]`). The brand palette (v30) has three colours: Onyx Black #01010D for the page and navigation (about 65%), violet-black surfaces for panels and cards (about 20%), Electric Indigo #6331FB for the active tab, selected controls, the hero wash and, lighter (#9475FF), chart lines (about 10%), and Tropical Mint #88F9C0 for the main action, rising prices, focus and the logo dots (about 5%). Every value is written in OKLCH (the brand hexes converted exactly, with the hex beside it). On dark each raised layer is a little lighter (base 8.7%, card 18%, elevated 22%, raised 26%). Borders and dividers are alpha. Every text colour is at least 4.5:1 (WCAG AA) on every surface it sits on. Light mode is its own theme: lavender-white page #F7F6FC, white cards, ink text #161322, indigo accent, mint only as a button fill with dark text, and darker green and red (#15803D a step darker, #BE123C) for direction. Buttons: `.btn.primary` mint, `.btn.brand` indigo, `.btn` neutral. On dark, rising is mint and falling is rose (#FB7185). Direction colours are reserved for market direction and always come with a sign, arrow or word.
- **Type**: Geist (OFL), self-hosted as WOFF2 in `assets/fonts/`, so no request goes to Google Fonts. Tabular numbers for every figure. The Arabic logo text is outlined from Arial, the typeface of the supplied design. Other Arabic text uses the system font.
- **Imagery**: photographs as WebP in several widths (`srcset`, lazy loaded, width and height set) under `assets/images/` (`lebanon` for the Lebanon page, `products` for the coin and bar photos; `technology`, `precious-metals` and `property` are kept but no longer shown), each recorded in `ASSET_LICENSES.md`. Photos introduce sections and never sit behind figures. Property photos are illustrations, never listings. No stock illustration, no continuous animation; transitions are switched off with reduced motion.
- **AI features**: none yet, by design. The site shows only measured or clearly labelled estimated figures. An AI summary would be a future enhancement, and only with a reliable source, a label and a timestamp.
- Appearance can be **Dark** (default), **Light** or **System**: header toggle or Settings. The choice is saved as `mp-theme` in localStorage and applied before first paint. TradingView widgets cannot switch theme live, so visible ones are recreated on change and hidden ones when next shown. Switching spreads the new theme out from the control used, like ink (View Transitions API; an instant switch in browsers without it or with reduced motion).
- **Removing** a simulator asset or a live-price row folds it away and the rest of the list slides up to close the gap.

## Run locally

Any static server works, for example `python -m http.server 8000`, then open http://localhost:8000.

## Disclaimer

Not financial advice. This is an educational tool. Data can be delayed or wrong, and the playbook signals are simplified rules of thumb, not the traders' actual systems or recommendations to buy or sell.
