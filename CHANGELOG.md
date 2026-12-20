# Changelog

## 2.1.1 — 2026-12-20

- The places list is now `data/places.txt` (same comma-separated format), because CDNs do not compress files
  served as `text/csv`: a first visit downloads about 1.9 MB instead of 6.8 MB.
- The page has an icon, so browsers no longer request a missing `favicon.ico`.

## 2.1.0 — 2026-12-20

- Ready to host on Cloudflare: `npm run build:site` produces the deployable `site/` folder with strict security
  headers, and `wrangler.jsonc` deploys it as static files (see docs/DEPLOY.md).
- Fonts are now served with the page instead of from Google Fonts, so the page makes no outside requests at all.
- The place-list loading message no longer shows a total smaller than what has arrived when the file is
  served compressed.

## 2.0.1 — 2026-12-20

- Sun and Moon motional strength (chesta bala) now follow BPHS: the Sun's ayana bala and the Moon's paksha
  bala. Their Shadbala totals rise accordingly and differ from PyJHora, which gives both 0.

## 2.0.0 — 2026-12-20

First open-source release.

- Learn mode: seven guided steps on a sample chart, with a 27-term glossary.
- My chart mode: offline birthplace search (135,233 places), time zone and historical UTC offset, saved charts
  with rename and undoable delete.
- Three-frame agreement meter, delivery from house strength, wake-up years.
- Shadbala (six parts) and Bhavabala on Sripati house midpoints.
- Vimshottari maha- and antardashas.
- Birth-time sensitivity note.
- Settings: Lahiri, Raman or Krishnamurti ayanamsa; mean or true node.
