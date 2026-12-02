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

## Design system and themes

- All colours, spacing and radii are CSS custom properties at the top of `css/style.css` (dark tokens on `:root`, light tokens on `:root[data-theme=light]`). Green and red are reserved for market direction and always come with a sign, arrow or word.
- Appearance can be **Dark** (default), **Light** or **System**: header toggle or Settings. The choice is saved as `mp-theme` in localStorage and applied before first paint. TradingView widgets cannot switch theme live, so visible ones are recreated on change and hidden ones when next shown.

## Run locally

Any static server works, for example `python -m http.server 8000`, then open http://localhost:8000.

## Disclaimer

Not financial advice. This is an educational tool. Data can be delayed or wrong, and the playbook signals are simplified rules of thumb, not the traders' actual systems or recommendations to buy or sell.
