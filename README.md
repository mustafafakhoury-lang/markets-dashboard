# Markets Pulse

A free, installable web app for following stocks, gold, silver and crypto:

- **Overview**: live ticker tape and prices, plus three **buy/sell pressure meters** (crypto, US stocks, gold & silver) computed from traded volume, and TradingView's indicator gauge.
- **Watchlist**: search by name or ticker (or type any TradingView symbol like `NASDAQ:TSLA`), sort assets into your own lists, and choose which columns and playbook signals the table shows. Saved in your browser; copy it between devices from Settings.
- **Signals**: the scenario simulator. Choose metals, stocks or crypto (one-tap picks or any symbol) and see Bull, Base and Bear cases for the next 1, 2 or 4 weeks, built with the rules of the [Day Trader](https://github.com/Jakeschincariol/day-trader-skill) and [Trader](https://github.com/jakeschincariol/trader-skill) skill packs (MIT).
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

## Scenario simulator

Bull, Base and Bear cases for the next 1, 2 or 4 weeks for any stock, metal or crypto you add (saved in `mp-scenarios`). Rule-based estimates, not predictions or advice.

- **Ranges**: Base = price ± half a typical move over the window (60-day close-to-close volatility × √days). Bull is above it, Bear below; each target is the median replay in its zone and the range its middle half.
- **Odds**: 10,000 replays of the window drawn from the asset's last ~250 daily moves (seed 19), so the three always add up to 100%. The playbooks' trend bias and the 20-day buy/sell pressure then move at most 10 points between Bull and Bear; the untilted odds are shown under "How this was worked out".
- **Levels**: support and resistance are the nearest of the 20-day low/high, 50- and 200-day averages and 52-week low/high. Stop: just under support, or 2 × ATR below the price (Seykota) when support is further. Invalidation: a daily close beyond the opposite level.
- **Choosing assets**: Metals, Stocks and Crypto tabs with one-tap picks (Gold, Silver, Platinum, Palladium, Copper; S&P 500, Nasdaq 100 and large US stocks; Bitcoin, Ethereum and other large coins), plus any other symbol. The category and timeframe are remembered.
- **Position size**: trader-budget and trader-risk rule: units = risk per trade (Settings) ÷ (price − stop).
- **Setups** (day-trader-skill's daily scan): 20-day closing-high breakout, bull flag, reclaimed 20-day average, oversold (RSI under 30), oversold bounce.
- **Triggers**: only scheduled events in the window, worded as conditions (trader-skill's news rule: report what is scheduled, never say what the price will do): the Fed (FOMC list), US CPI and jobs reports (BLS's official schedule, loaded to April 13, 2027), China CPI and PMI (their usual timing, marked approximate, until the 2027 NBS calendar is out) and, for stocks, earnings: Twelve Data's date with a key, otherwise estimated from the company's past earnings filings (8-K item 2.02) on SEC EDGAR.

## Lebanon tab

- **USD/LBP rate**: [ExchangeRate-API](https://www.exchangerate-api.com)'s free open endpoint (updated daily, attribution shown on the page). Every lira amount on the tab uses this rate, and the page shows it.
- **Gold and silver**: the site's live international spot price (Twelve Data with a key, otherwise Hyperliquid), per ounce and per gram, in USD and LBP. Zoughaib & Sons answers automated requests with a CAPTCHA and Boghos lists its products without prices, so no shop price is read automatically.
- **Jewellery price per gram** (18K, 21K, 24K): gold value = ounce price ÷ 31.1035 × purity (0.750 / 0.875 / 0.999). You pay = gold value × (1 + markup) + making charge per gram; you get back = gold value × (1 − buyback discount); spread = pay − get, also as a % of the price. Defaults $8/g, 5%, 4%, editable in Settings (saved as `mp-jewel`). A calculator gives the cost of buying and the amount from selling for any weight and karat. "My shop quotes" (saved as `mp-lb-quotes`) averages the per-gram prices you are actually quoted and compares them with the estimate.
- **Fuel**: the Ministry of Energy and Water's official price table (gasoline 95 and 98 and diesel per 20 litres, the 10 kg gas cylinder), with the decision number and date and the change from the previous schedule.
- **Updates**: `.github/workflows/lebanon-data.yml` runs `scripts/update-lebanon.mjs` every hour and commits `data/lebanon.json` only when a price or the rate changes (or every 6 hours to refresh the check time). If a source fails, the last good data is kept and the error is shown on the page. The page reads the file from the repository first, so a new schedule shows up without waiting for a Pages rebuild. Run it by hand from the Actions tab (Lebanon data → Run workflow).

### Rental price index

An area-based price index, not a property listing site: one price per town or neighbourhood, calculated from advertised asking rents. Individual ads are never shown.

- **Source**: [One Souq](https://onesouqlb.com/real-estate/prices)'s public rent list. `robots.txt` allows it and is re-checked on every run; requests are 2 seconds apart. Only numbers are stored (ad number, area, rent, size, bedrooms, type). No API key.
- **Refresh**: `.github/workflows/rent-index.yml` starts daily and `scripts/rent-index/collect.mjs` collects only when the last success is about 48 hours old (tick *force* in Actions to collect now). If a run fails or finds far fewer homes than usual, the last good data stays and the error is recorded. `source_reported` is the source's own date and never changes just because the job ran.
- **Formulas** (`scripts/rent-index/lib.mjs`, shared by the collector and the page): average = mean of each home's rent per m²; median = middle value; estimate = size × rate. Homes within 25% of the chosen size set the rate when there are at least 10. Fewer than 10 homes: "Insufficient data", no price.
- **Coverage labels**: High ≥ 50, Medium 20–49, Low 10–19 observations. Change them in `COVERAGE`, and in the explanation in `index.html`.
- **Places**: `config/lebanon-places.json` (OpenStreetMap, rebuilt by hand with `scripts/rent-index/build-places.mjs`).
- **Tests**: `node --test scripts/rent-index/lib.test.mjs`
- **Not used**: Vivadoo and REFLB (their terms forbid reuse without permission), darna.me (blocks automated access), OpenSooq (terms restrict scraping, and only about 40 rentals).

## Design system and themes

- All colours, spacing and radii are CSS custom properties at the top of `css/style.css` (dark tokens on `:root`, light tokens on `:root[data-theme=light]`). Green and red are reserved for market direction and always come with a sign, arrow or word.
- Appearance can be **Dark** (default), **Light** or **System**: header toggle or Settings. The choice is saved as `mp-theme` in localStorage and applied before first paint. TradingView widgets cannot switch theme live, so visible ones are recreated on change and hidden ones when next shown.

## Run locally

Any static server works, for example `python -m http.server 8000`, then open http://localhost:8000.

## Disclaimer

Not financial advice. This is an educational tool. Data can be delayed or wrong, and the playbook signals are simplified rules of thumb, not the traders' actual systems or recommendations to buy or sell.
