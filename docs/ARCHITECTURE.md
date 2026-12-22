# Architecture

A single static page. Scripts load in this order and attach to globals (`Jy`, `Places`, `LEARN`); each also
exports for Node so tests can `require` it.

```
engine.js ──► strength.js ──► vimshottari.js ──► readings.js
vendor/tz-lookup.js ──► places.js
learn.js
app.js  (reads all of the above, draws the page, stores charts)
```

## Data flow

1. **Input** (`app.js`): birth date, time and place. `places.js` searches `data/places.txt` (fetched once, on
   first use, with progress), finds the zone with tz-lookup and the offset for that date with `Intl`.
2. **Chart** (`engine.js`): `chart({y, m, d, hour, tz, lat, lon}, {ayanamsa, node})` returns positions, the three
   frames, aspects and house scores.
3. **Strength** (`strength.js`): `shadbala(chart)` and `bhavabala(chart)`.
4. **Timing** (`vimshottari.js`, `readings.js`): Vimshottari periods; the Sudarshana year, month and part for an
   age; the agreement meter; wake-ups; sensitivity to the birth time; the plain-language brief
   (`brief` groups the houses, `briefText` words them, marking house numbers as `[[h]]` for the page to link);
   `story` tells one house in words, with a title and an explanation for every point of its three scores.
5. **Render** (`app.js`): the wheel, tables, strength cards, period band, lessons and glossary.

## Lessons

Each lesson in `learn.js` is a list of parts. A part names its picture (`rings` or `theme`), sets it with `set`, and words
it with `text(facts)`; `facts()` works out what the text needs from any chart, so the same lesson runs on the sample
and on a saved chart. In Learn mode the page moves its two wheels and their panels into the lesson stage and back again
on leaving. `practice.round` draws questions from a chart with a seeded random source; `tests/learn.test.js` checks every
answer against the engine.

## Storage

`localStorage["sudarshana.v2"]`: `{ v: 2, charts, current, opt: { moon, nodes, ayanamsa, node }, view, learn: { done, step, own } }`.
Nothing leaves the browser.

## Deployable build

`tools/build_site.js` copies the page's files (HTML, scripts, `fonts/`, `vendor/`, `data/`) into `site/` and
writes `site/_headers`: a content security policy that allows only the site's own files (the one inline script
by its hash), plus caching for the data and fonts. `wrangler.jsonc` deploys `site/` to Cloudflare as static files.

## Tests

- `tests/*.test.js` (node:test): positions against Swiss Ephemeris fixtures, strength and periods against PyJHora
  fixtures, places, readings.
- `tests/ui.check.js` (Playwright): serves the page on 127.0.0.1, blocks every other host, and drives both modes,
  the place picker, saving, the glossary, and the 400 px layout. With `SITE=1` (`npm run check:site`) it builds
  `site/`, serves it with the `_headers` rules and a compressed places file, and runs the same checks, so a
  security-policy violation fails the build.
