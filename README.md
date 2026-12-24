# Sudarshana

![Krishna in a gold crown and peacock feather, a birth chart turning on his raised finger](images/social.jpg)

An offline, in-browser learning tool for the **Sudarshana Chakra** of Vedic astrology, as described in the
*Brihat Parashara Hora Shastra*. It reads one birth chart from three frames at once (from the ascendant, the
Moon and the Sun), steps through the twelve-year Sudarshana dasha, and shows planetary strength (Shadbala),
house strength (Bhavabala) and Vimshottari periods alongside.

It is built for beginners learning without a teacher: an eight-step guided lesson on a sample chart, a glossary
of 27 terms, and a "My chart" mode where you enter a birthplace by name instead of latitude and longitude.

> This is the classical system on its own terms. Astrology has no scientific support for predicting events.

## Features

- **Learn mode:** eight steps in short parts, one idea at a time, with the wheel always in view and a small task in
  each. Take them on the sample chart or on your own saved one; terms open a plain-language glossary.
- **Practice:** rounds of six questions drawn from the chart, each answered with the rule behind it.
- **Chart at a glance:** a wheel of twelve life areas coloured by how far the three frames agree. Tap one to see
  the planets that cause its score, drawn as lines and explained in words, with the rule behind each one a tap away.
- **Life in years:** 108 years at a glance, with the house, the planetary period and the years when both point the same way.
- **The nine planetary periods:** what Parashara says of each, checked against the chart, and where two older texts place the
  planets in the body.
- **Agreement against strength:** which areas are promised, and which have the strength to follow through.
- **Picture to save or print:** made in the browser, without name or birth details unless you add them.
- **Simple and detailed views:** the simple view keeps to the glance, the rings, the years and the map; the detailed view
  adds the 3D frames, the score table and the strengths.
- **Your chart in brief:** a plain-language summary beside the wheel: the clearest themes, the 2 of 3
  tendencies, the delivery notes and the house of the running Sudarshana year, each house number linked to its explanation.
- **My chart:** type a town or city (135,000 places, searched offline, including former names such as Bombay or
  Madras); the time zone and the UTC offset in force on the birth date are found for you, with a prompt when
  a clock change makes the time ambiguous. Charts are saved in your browser only.
- **Three-frame agreement:** for each house, how many of the Lagna, Chandra and Surya frames show support or pressure.
- **Strength:** Shadbala with all six parts and Bhavabala, beside the frame scores.
- **Timing:** Sudarshana years, months and parts; Vimshottari maha- and antardashas on the same age line.
- **Sensitivity:** a note when 15 minutes either way would change the chart.
- No server, no account, no tracking, no network calls once the page has loaded.

## Run it locally

You need [Node.js](https://nodejs.org/) 20 or later.

```bash
git clone https://github.com/CryptoYogiLLC/sudarshana.git
cd sudarshana
npm start
```

Then open <http://127.0.0.1:8000>. (Opening `index.html` straight from disk will not work: browsers refuse to load
the places file from a `file://` page.)

## Tests

```bash
npm test                              # unit tests, no install needed
npm install                           # once, for the browser check and the data build
npx playwright install chromium       # once
npm run check:ui                      # drives the page in a headless browser
npm run check:site                    # the same against the deployable build, with its security headers
```

## Project layout

| Path | What |
|---|---|
| `index.html` | The page: markup, styles and section text |
| `engine.js` | Planet positions, ayanamsa, houses, aspects, frame scores |
| `strength.js` | Shadbala and Bhavabala |
| `vimshottari.js` | Vimshottari periods |
| `readings.js` | Agreement meter, delivery, life in years, strength map, sensitivity |
| `places.js` | Offline place search, time zone and historical UTC offset |
| `learn.js` | Lessons, glossary and practice questions |
| `app.js` | The interface and saved charts |
| `data/places.txt`, `vendor/tz-lookup.js` | Generated data and a vendored library (see NOTICE) |
| `tests/`, `tools/` | Tests, fixtures, and the scripts that build data and reference values |
| `fonts/` | Marcellus and Poppins, served with the page (SIL Open Font License) |
| `docs/` | [Method](docs/METHOD.md), [architecture](docs/ARCHITECTURE.md) and [hosting your own copy](docs/DEPLOY.md) |

## Contributing

Contributions are welcome: corrections to the method, better explanations, translations, accessibility and tests.
Please read [CONTRIBUTING.md](CONTRIBUTING.md) first, and [docs/METHOD.md](docs/METHOD.md) before changing any
calculation.

## Licence and credits

Code: [MIT](LICENSE). Place data: GeoNames, CC BY 4.0. Time-zone lookup: tz-lookup, CC0. Fonts: SIL Open Font
License. Details in [NOTICE](NOTICE).

Sources: *Brihat Parashara Hora Shastra* (tr. R. Santhanam); *Garuda Purana* 2.32 and *Yogini Hridaya* 3 for the planets in
the body; B. V. Raman, *Graha and Bhava Balas*; Paul Schlyter,
*How to compute planetary positions*. Figures are checked against PyJHora. The idea and visual design follow two
short videos by iamanmoldewang explaining the chakra; this project has no connection to them.
