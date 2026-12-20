# Contributing

Thank you for helping. This project is a teaching tool, so clarity and correctness matter more than features.

## Ground rules

- **No build step, no framework, no network.** The page is plain HTML and browser JavaScript and must work offline
  once loaded. Do not add calls to outside services, analytics or fonts from a CDN.
- **No secrets.** Nothing in this project needs a key or a password. A pull request that adds one will be closed.
- **Calculations change only with tests.** Write a failing test first, then the change. Explain the source
  (text, chapter, verse or author) in the pull request and update [docs/METHOD.md](docs/METHOD.md).
- **Keep the reading honest.** Wording should describe what the classical method says, not promise outcomes.

## Setup

```bash
npm install
npx playwright install chromium
npm test && npm run check:ui     # CHROMIUM_PATH=/path/to/chrome to use a browser you already have
npm start                          # http://127.0.0.1:8000
```

## Reference values (optional)

`tests/fixtures/` holds reference values from PyJHora and the Swiss Ephemeris. To regenerate them you need
Python 3.11+:

```bash
bash tools/oracle_setup.sh         # creates tools/venv (git-ignored); AGPL tools, never committed
tools/venv/bin/python tools/make_strength_fixtures.py
```

Do not copy code from PyJHora or the Swiss Ephemeris into this repository: they are AGPL-licensed and this
project is MIT. Use them only to produce numbers to test against.

## Rebuilding the places file

```bash
npm run build:places               # rewrites data/places.csv and vendor/tz-lookup.js
```

Add former or alternative names to the `ALIASES` table in `tools/build_places.js`.

## Pull requests

- One topic per pull request; describe what a user will see differently.
- `npm test`, `npm run check:ui` and `npm run check:paths` must pass; CI runs them on every pull request.
- Screens should still work at 400 px wide.
- By contributing you agree your work is released under the MIT License.

Please follow the [Code of Conduct](CODE_OF_CONDUCT.md).
