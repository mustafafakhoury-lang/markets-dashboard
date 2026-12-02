# Markets Pulse

A free, installable web app for following stocks, gold, silver and crypto:

- **Overview**: live ticker tape and prices, plus three **buy/sell pressure meters** (crypto, US stocks, gold & silver) computed from traded volume, and TradingView's indicator gauge.
- **Watchlist**: add any TradingView symbol (`NASDAQ:TSLA`, `OANDA:XAUUSD`, `BINANCE:SOLUSDT` …). Saved in your browser; copy it between devices from Settings.
- **Signals**: Fed and China market signals: next FOMC date, US yields, dollar, VIX, Fed balance sheet, Shanghai, Shenzhen, Hang Seng, yuan, copper, gold, and a US + China economic calendar, with notes on how to read each.
- **News**: TradingView news feed by market or by watchlist asset.
- **Screener**: TradingView stock, crypto and forex screeners and heatmaps.
- **Playbooks**: how Minervini, Darvas, Livermore, Tudor Jones, Seykota, Druckenmiller, Simons, Buffett/Lynch and Burry/Tepper read the market, with simplified versions of their rules applied to your watchlist.

## Data sources (all free)

| What | Source | Key needed |
| --- | --- | --- |
| Prices, charts, news, calendar, screener | TradingView embeddable widgets | No |
| Crypto volume and signals | Binance public market data | No |
| Stock, ETF, gold and silver volume and signals | [Twelve Data](https://twelvedata.com/pricing) free plan | Yes, your own, entered in Settings and stored only in your browser |

No API keys are stored in this repository.

## How the pressure meter works

- **Crypto**: Binance reports how much volume was bought by takers (buyers lifting the offer). Buy share = taker-buy volume ÷ total volume, summed over the 10 largest coins.
- **Stocks and metals**: free feeds do not split buyer- and seller-initiated volume, so each hourly bar's volume is split by where it closed in its range (close at the high = all buying, at the low = all selling). This is the idea behind Chaikin money flow.

## Design system and themes

- All colours, spacing and radii are CSS custom properties at the top of `css/style.css` (dark tokens on `:root`, light tokens on `:root[data-theme=light]`). Green and red are reserved for market direction and always come with a sign, arrow or word.
- Appearance can be **Dark** (default), **Light** or **System**: header toggle or Settings. The choice is saved as `mp-theme` in localStorage and applied before first paint. TradingView widgets cannot switch theme live, so visible ones are recreated on change and hidden ones when next shown.

## Run locally

Any static server works, for example `python -m http.server 8000`, then open http://localhost:8000.

## Disclaimer

Not financial advice. This is an educational tool. Data can be delayed or wrong, and the playbook signals are simplified rules of thumb, not the traders' actual systems or recommendations to buy or sell.
