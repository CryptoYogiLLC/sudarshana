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

1. **Input** (`app.js`): birth date, time and place. `places.js` searches `data/places.csv` (fetched once, on
   first use, with progress), finds the zone with tz-lookup and the offset for that date with `Intl`.
2. **Chart** (`engine.js`): `chart({y, m, d, hour, tz, lat, lon}, {ayanamsa, node})` returns positions, the three
   frames, aspects and house scores.
3. **Strength** (`strength.js`): `shadbala(chart)` and `bhavabala(chart)`.
4. **Timing** (`vimshottari.js`, `readings.js`): Vimshottari periods; the Sudarshana year, month and part for an
   age; the agreement meter; wake-ups; sensitivity to the birth time.
5. **Render** (`app.js`): the wheel, tables, strength cards, period band, lessons and glossary.

## Storage

`localStorage["sudarshana.v2"]`: `{ v: 2, charts, current, opt: { moon, nodes, ayanamsa, node }, learn: { done, step } }`.
Nothing leaves the browser.

## Tests

- `tests/*.test.js` (node:test): positions against Swiss Ephemeris fixtures, strength and periods against PyJHora
  fixtures, places, readings.
- `tests/ui.check.js` (Playwright): serves the page on 127.0.0.1, blocks every other host, and drives both modes,
  the place picker, saving, the glossary, and the 400 px layout.
