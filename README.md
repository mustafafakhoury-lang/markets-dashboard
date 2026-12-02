# Markets Pulse

A free, installable web app for following stocks, gold, silver and crypto:

- **Overview**: live ticker tape and prices, plus three **buy/sell pressure meters** (crypto, US stocks, gold & silver) computed from traded volume, and TradingView's indicator gauge.
- **Watchlist**: search by name or ticker (or type any TradingView symbol like `NASDAQ:TSLA`), sort assets into your own lists, and choose which columns and playbook signals the table shows. Saved in your browser; copy it between devices from Settings.
- **Signals**: an opening-range breakout scanner and a Time Machine (10,000 replays of the rest of the session), ported from the open-source [day-trader-skill](https://github.com/Jakeschincariol/day-trader-skill) (MIT); a Dow Jones section (chart, technical rating, the 30 stocks); Fed and China market signals: next FOMC date, US yields, dollar, VIX, Fed balance sheet, Shanghai, Shenzhen, Hang Seng, yuan, copper, gold, and a US + China economic calendar, with notes on how to read each.
- **News**: TradingView news feed by market or by watchlist asset.
- **Screener**: TradingView stock, crypto and forex screeners and heatmaps.
- **Playbooks**: how Minervini, Darvas, Livermore, Tudor Jones, Seykota, Druckenmiller, Simons, Buffett/Lynch and Burry/Tepper read the market, with simplified versions of their rules applied to your watchlist.

## Data sources (all free)

| What | Source | Key needed |
| --- | --- | --- |
| Prices, charts, news, calendar, screener | TradingView embeddable widgets | No |
| Crypto volume and signals | Binance public market data | No |
| Stocks, indices, gold and silver without a key (prices, signals, pressure, day-trade tools) | [Hyperliquid](https://hyperliquid.xyz) public API: its "xyz" perpetual markets that track US stocks, the S&P 500, Nasdaq 100, gold and silver | No |
| Stock, ETF, gold and silver exchange data (real volume, every US stock, longer history) | [Twelve Data](https://twelvedata.com/pricing) free plan | Optional, your own, entered in Settings, stored only in your browser and sent in a request header (never in a URL) |

No API keys are stored in this repository. With a key, Twelve Data is used first and Hyperliquid fills in when it fails. Hyperliquid prices track the real assets closely, but its markets trade around the clock and the volume is traded on Hyperliquid, not on the stock exchange; the app labels those rows.

## How the pressure meter works

- **Crypto**: Binance reports how much volume was bought by takers (buyers lifting the offer). Buy share = taker-buy volume ÷ total volume, summed over the 10 largest coins.
- **Stocks and metals**: free feeds do not split buyer- and seller-initiated volume, so each hourly bar's volume is split by where it closed in its range (close at the high = all buying, at the low = all selling). This is the idea behind Chaikin money flow.

## Day-trade tools

US stocks and ETFs only (the rules need the 9:30 AM to 4:00 PM New York session), long side only, and nothing places a trade. Without a key they use Hyperliquid (stocks it lists; it keeps about 17 days of 5-minute bars, so the Time Machine runs on ~11 sessions and warns that the odds are rough). With a Twelve Data key every US stock works and the Time Machine gets ~60 sessions; that free plan allows 8 requests a minute, so scanning the Dow 30 takes about 4 minutes. Weekends and NYSE holidays are skipped.

- **Scanner**: opening range = first 15 (or 30) minutes; a setup triggers on the first 5-minute bar that closes above the range high. Plan: stop at the range midpoint (rounded down to the cent), target at 1R, 2R or 3R.
- **Time Machine**: builds a pool of each past full session's 5-minute bars (as ratios to the previous close), replays the rest of the day 10,000 times with seed 19 (stop checked before target inside a bar), and re-runs the same rule on every past session. On the skill's TSLA test data it gives the same history (33 of 59 days, 13 target / 15 stop) and the same verdict; the replay odds differ by a few tenths of a percent because the random generator differs.

## Scenario simulator

Bull, Base and Bear cases for the next 1, 2 or 4 weeks for any stock, metal or crypto you add (saved in `mp-scenarios`). Rule-based estimates, not predictions or advice.

- **Ranges**: Base = price ± half a typical move over the window (60-day close-to-close volatility × √days). Bull is above it, Bear below; each target is the median replay in its zone and the range its middle half.
- **Odds**: 10,000 replays of the window drawn from the asset's last ~250 daily moves (seed 19), so the three always add up to 100%. The playbooks' trend bias and the 20-day buy/sell pressure then move at most 10 points between Bull and Bear; the untilted odds are shown under "How this was worked out".
- **Levels**: support and resistance are the nearest of the 20-day low/high, 50- and 200-day averages and 52-week low/high. Stop: just under support, or 2 × ATR below the price (Seykota) when support is further. Invalidation: a daily close beyond the opposite level.
- **Setups** (day-trader-skill's daily scan): 20-day closing-high breakout, bull flag, reclaimed 20-day average, oversold (RSI under 30), oversold bounce.
- **Triggers**: only scheduled events in the window, worded as conditions (trader-skill's news rule: report what is scheduled, never say what the price will do): the Fed (FOMC list), US CPI and jobs reports (BLS's official schedule, loaded to April 13, 2027), China CPI and PMI (their usual timing, marked approximate, until the 2027 NBS calendar is out) and, for stocks, earnings: Twelve Data's date with a key, otherwise estimated from the company's past earnings filings (8-K item 2.02) on SEC EDGAR.

## Lebanon tab

- **USD/LBP rate**: [ExchangeRate-API](https://www.exchangerate-api.com)'s free open endpoint (updated daily, attribution shown on the page). Every lira amount on the tab uses this rate, and the page shows it.
- **Gold and silver**: the site's live international spot price (Twelve Data with a key, otherwise Hyperliquid), per ounce and per gram, in USD and LBP. Zoughaib & Sons answers automated requests with a CAPTCHA and Boghos lists its products without prices, so no shop price is read automatically.
- **Jewellery price per gram** (18K, 21K, 24K): gold value = ounce price ÷ 31.1035 × purity (0.750 / 0.875 / 0.999). You pay = gold value × (1 + markup) + making charge per gram; you get back = gold value × (1 − buyback discount); spread = pay − get, also as a % of the price. Defaults $8/g, 5%, 4%, editable in Settings (saved as `mp-jewel`). A calculator gives the cost of buying and the amount from selling for any weight and karat. "My shop quotes" (saved as `mp-lb-quotes`) averages the per-gram prices you are actually quoted and compares them with the estimate.
- **Fuel**: the Ministry of Energy and Water's official price table (gasoline 95 and 98 and diesel per 20 litres, the 10 kg gas cylinder), with the decision number and date and the change from the previous schedule.
- **Updates**: `.github/workflows/lebanon-data.yml` runs `scripts/update-lebanon.mjs` every hour and commits `data/lebanon.json` only when a price or the rate changes (or every 6 hours to refresh the check time). If a source fails, the last good data is kept and the error is shown on the page. The page reads the file from the repository first, so a new schedule shows up without waiting for a Pages rebuild. Run it by hand from the Actions tab (Lebanon data → Run workflow).

### Rent map and Real Estate – Lebanon providers

The map shows **advertised asking rents** collected from listing providers, never invented numbers and never signed-lease prices.

**How it works**
- `config/realestate-providers.json`: the provider registry (all 11 providers: endpoint, docs, auth, GitHub Secret, coverage, verified pricing, rate limits, `enabled`, `data_use_authorized`) and the collection settings (`frequency` weekly or daily, `monthly_budget_usd` 20, `max_records_per_collection`, staleness and minimum-observation rules).
- `.github/workflows/realestate-data.yml` runs daily at 03:41 UTC. Every run tests each provider that has a secret (free for Apify; 1 API.SH credit); it **collects only when due** (weekly by default), the provider is enabled, its data use is authorized and the estimated cost fits the remaining monthly budget. Apify runs are started with a hard `maxTotalChargeUsd` cap. Run it by hand from Actions → Real estate data → Run workflow (tick *force* to collect now).
- `scripts/realestate/collect.mjs` starts the Apify actor run (`POST /v2/acts/{actor}/runs`), polls the run until it finishes, pages through its dataset (500 at a time) or pages API.SH search results (30 a page); then normalizes every record to one schema, converts LBP at the rate on the Lebanon tab and yearly rents to monthly, drops sales, commercial, daily or weekly rentals and implausible prices, removes duplicates (one OpenSooq listing collected through two APIs counts once; the same ad on two different sites counts once), places listings with OpenStreetMap Nominatim (cached, 1 request a second) and merges them with earlier runs, keeping each listing's price history and dropping listings unseen for 45 days. `scripts/realestate/lib.mjs` holds that logic and is shared with the page.
- Outputs in `data/realestate/`: `status.json` (per-provider status, last connection test, last collection, records, usage, errors), `map.json` (compact rows per location for the page: rent, size, bedrooms, type, furnishing; no URLs or sellers), `listings.json` (normalized listings with price history), `usage.json` (spend this month), `history/DATE.json` (location statistics per collection), `geocache.json`. If a collection fails, the last good data stays and the page shows a stale-data warning.
- The page groups listings by governorate, district, city or neighbourhood depending on zoom. With a size selected, each marker shows the median rent of comparable listings (within ±20% of that size) when at least 5 exist, otherwise size × the location's median rent per m². Locations with fewer than 3 real listings get no marker. Filters only recompute in the browser; they never call a paid API.

**Statuses**: Connected (a real connection test passed and data use is authorized), Awaiting API Key, Awaiting Authorization, Disconnected, Rate Limited, API Error, Partnership Required, API Not Available.

**Setting up the keys** (GitHub → the repository → Settings → Secrets and variables → Actions → New repository secret):
1. `APIFY_API_TOKEN`: sign in at [console.apify.com](https://console.apify.com), open Settings → API & Integrations, copy the personal API token. Already set in this repository.
2. `APISH_API_KEY` (optional, second OpenSooq source with 1,000 free calls a month): sign up at [app.api.sh/signup](https://app.api.sh/signup), confirm your email, create a key under API keys.
No other provider has an API that can be connected, so no other secret is referenced.

**Authorization**: OpenSooq publishes no official API and its Terms of Use restrict scraping; the Apify actors and API.SH collect its public listings. Collection stays off (`data_use_authorized: false`) until you set it to `true` for a provider in `config/realestate-providers.json`.

## Design system and themes

- All colours, spacing and radii are CSS custom properties at the top of `css/style.css` (dark tokens on `:root`, light tokens on `:root[data-theme=light]`). Green and red are reserved for market direction and always come with a sign, arrow or word.
- Appearance can be **Dark** (default), **Light** or **System**: header toggle or Settings. The choice is saved as `mp-theme` in localStorage and applied before first paint. TradingView widgets cannot switch theme live, so visible ones are recreated on change and hidden ones when next shown.

## Run locally

Any static server works, for example `python -m http.server 8000`, then open http://localhost:8000.

## Disclaimer

Not financial advice. This is an educational tool. Data can be delayed or wrong, and the playbook signals are simplified rules of thumb, not the traders' actual systems or recommendations to buy or sell.
