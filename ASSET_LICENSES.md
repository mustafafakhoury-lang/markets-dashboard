# Asset licences

Every image and font the site ships, with its source and licence. Add a row whenever an asset is added or replaced. Do not add an asset whose licence is unknown.

**How the stock photographs were identified:** the owner downloaded them on 2026-12-05. The source site, photographer and photo ID below come from the original download filenames (`<photographer>-<id>-unsplash.jpg` and `pexels-<photographer>-<id>.jpg`). The licence is the one those sites apply to every free download. The owner confirmed on 2026-12-05 that each photo is offered under that free licence.

## Stock photographs (in `assets/images/`)

Each photo was cropped and resized to WebP at the widths listed. The originals are not in the repository.

| File (widths) | Shows | Photographer | Source | Licence |
| --- | --- | --- | --- | --- |
| `technology/abstract-glass-strands-{720,1440}.webp` | Abstract render, glass strands and spheres | Santhosh Kanthala | [Pexels 40636520](https://www.pexels.com/photo/40636520/) | [Pexels License](https://www.pexels.com/license/) |
| `precious-metals/gold-bars-close-up-{640,1280}.webp` | Gold bars, close-up | Jingming Pan | [Unsplash iYsrkq5qq0Q](https://unsplash.com/photos/iYsrkq5qq0Q) | [Unsplash License](https://unsplash.com/license) |
| `precious-metals/gold-bars-and-coins-{640,1280,1920}.webp` | Gold bars and bullion coins | Zlataky.cz | [Unsplash S6cWf7TIk9U](https://unsplash.com/photos/S6cWf7TIk9U) | [Unsplash License](https://unsplash.com/license) |
| `precious-metals/silver-bars-and-rounds-{640,1280}.webp` | Silver bars and rounds | Scottsdale Mint | [Unsplash Y40F09ajloY](https://unsplash.com/photos/Y40F09ajloY) | [Unsplash License](https://unsplash.com/license) |
| `lebanon/beirut-downtown-street-{640,1280,1920}.webp` | Street in downtown Beirut (no longer shown since v33; kept) | Yl Lew | [Pexels 36340594](https://www.pexels.com/photo/36340594/) | [Pexels License](https://www.pexels.com/license/) |
| `lebanon/beirut-skyline-flag-{640,1280,1920}.webp` | Beirut towers under a Lebanese flag (cropped) | Ali Marouni | [Pexels 29677953](https://www.pexels.com/photo/29677953/) | [Pexels License](https://www.pexels.com/license/) |
| `property/residential-tower-night-{480,960}.webp` | Residential tower at night, black and white (cropped). Location not stated by the source | Christian Harb | [Unsplash BE3tH7hXHvE](https://unsplash.com/photos/BE3tH7hXHvE) | [Unsplash License](https://unsplash.com/license) |

Notes:
- Neither licence requires credit, but credit is given here as good practice.
- Some photos show brand names or logos on products: Argor-Heraeus, Krugerrand, Vienna Philharmonic and Scottsdale. They appear only as editorial illustration and imply no endorsement. The licences do not cover trademarks.
- The street and skyline photos are used as illustrations. The site never presents them as property listings, and the skyline photo carries a caption saying so.
- Not used: `pexels-herve-piglowski-1457017-5486415.jpg`, a Beirut street with blast-damaged buildings. Its tone does not suit an entry point to rents and prices.

## Product photographs (in `assets/images/products/`)

From Wikimedia Commons, converted to WebP and otherwise unchanged. The same credits appear under Coins and bars on the Lebanon page.

| File | Original | Author | Licence |
| --- | --- | --- | --- |
| `valcambi-gold-bar.webp` | [Four_nines_fine_gold.jpeg](https://commons.wikimedia.org/wiki/File:Four_nines_fine_gold.jpeg) | Nbarth | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/). The WebP copy is shared under the same licence |
| `silver-bar.webp` | [Silver_Bar_01.jpg](https://commons.wikimedia.org/wiki/File:Silver_Bar_01.jpg) | Armin Kübelbeck | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/). The WebP copy is shared under the same licence |
| `gold-ingots.webp` | [Gold_Ingots_on_white_background.jpg](https://commons.wikimedia.org/wiki/File:Gold_Ingots_on_white_background.jpg) | Szaaman | Public domain |
| `gold-half-sovereign.webp` | [1914_Sydney_Half_Sovereign_-_George_V.jpg](https://commons.wikimedia.org/wiki/File:1914_Sydney_Half_Sovereign_-_George_V.jpg) | Karora | Public domain |

## Section artwork (in `assets/images/backgrounds/`)

The owner supplied these on 2026-12-19 as the "Qimto Background Pack": original AI-generated artwork made for Qimto, in the brand colours, owned by the owner and used here with the owner's permission. They are decorative illustrations, not documentary photographs of real places or market data. Each comes as WebP at 1672 × 941 and a `-mobile` version at 960 × 540 (the same artwork, smaller); the original PNGs stay with the owner.

| File | Shows | Used on | Licence |
| --- | --- | --- | --- |
| `overview{,-mobile}.webp` | Abstract indigo and mint light waves | Overview introduction | Owner's own artwork, all rights reserved |
| `global-markets{,-mobile}.webp` | Office towers at night in violet fog (illustration) | Global Markets heading | Owner's own artwork, all rights reserved |
| `signals-insights{,-mobile}.webp` | Globe with connected points | Signals & Insights heading | Owner's own artwork, all rights reserved |
| `lebanon{,-mobile}.webp` | Seafront city at night (illustration) | Lebanon hero | Owner's own artwork, all rights reserved |
| `gold-silver{,-mobile}.webp` | Gold and silver bars beside violet glass | Gold and silver heading | Owner's own artwork, all rights reserved |

## Brand graphics (made for this project)

Everything in `assets/branding/` comes from the Qimto | قيمتو identity the owner supplied on 2026-12-05: the ق symbol, the English and Arabic wordmarks and the Arabic tagline.

| What | How it was made |
| --- | --- |
| ق symbol (`qimto-symbol*`, the icons, `favicon.*`, `profile-800.png`) | Redrawn as vector geometry from the supplied design (arcs, rectangles and circles), in its colours |
| English wordmark `qimto.` (`qimto-english*`, `qimto-combined*`) | Outlines traced from a 1,000 px render of Geist SemiBold (OFL, see Fonts below). The OFL allows logos made from the font |
| Arabic wordmark قيمتو and tagline اعرف قيمتو (`qimto-arabic*`, inline on the site) | The supplied design sets them in **Arial Bold** and **Arial** (Monotype, shipped with Windows). Their outlines were converted to paths unchanged, so the logo does not depend on the visitor's fonts. The owner confirmed on 2026-12-05 that this use of Arial in the logo is licensed |
| `social-preview.png` | Social sharing card, 1200 × 630, built from the files above |

## Fonts (in `assets/fonts/`)

| File | Font | Licence |
| --- | --- | --- |
| `geist-latin.woff2`, `geist-latin-ext.woff2` | Geist (variable, weights 400–700) by the Geist Project Authors (Vercel), latin and latin-ext subsets as served by Google Fonts | SIL Open Font License 1.1, full text in `assets/fonts/OFL.txt` |

Other Arabic text on the site (such as لبنان) uses the visitor's system Arabic font. No Arabic webfont is shipped.

## Third-party content loaded at run time (not stored here)

- Map tiles: © OpenStreetMap contributors (ODbL), credited on the map.
- Rent-map zones (`config/lebanon-zones.json`) and the place list (`config/lebanon-places.json`): OpenStreetMap boundaries and places, © OpenStreetMap contributors (ODbL), simplified. The map credits OpenStreetMap.
- Map library: Leaflet 1.9.4 (BSD-2-Clause), from cdnjs.
- News and indicator widgets: TradingView embeds, under TradingView's widget terms.
