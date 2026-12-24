# Changelog

## 2.9.0 — 2026-12-24

- **The body figure is redrawn** as a person seated in meditation on a lotus, clear of its labels, with a soft glow on the
  chosen planet.
- **The strength map names its houses**, shades the strong side, and gives the percentage for houses close to the line.
- **Calmer colours** for the planetary periods, a warm bronze for "two support", a natural night sky and softly gilded panels.
- Ring names on the wheel and in the 3D view no longer cover other labels. The year's explanation stays beside the life grid.
- On phones, the key to the discus comes after the title.

## 2.8.0 — 2026-12-24

- **English sign names** beside the Sanskrit on the wheel, in the panels and in the lessons: Mesh (Aries).
- **Meanings on the spot.** Dotted words in My chart and in the lessons open a short explanation beside the word. The glossary
  can be searched and gains benefic, malefic and retrograde.
- **A key to the wheel**: gold and pink edges, the retrograde mark, the circled 1s and the planets' short names.
- **A simpler birth form.** Latitude, longitude and UTC offset stay folded, since choosing a birthplace fills them in. They open
  when they are needed.
- **A bar that stays in view** in My chart: which chart, which section, Simple or Detailed, and the glossary.

## 2.7.1 — 2026-12-24

- **Fixed:** the score badges in a house's explanation covered the start of each reason.
- The second wheel now has a title and says how it relates to the first. The sample chart is described on its own terms.
- Lessons offer "Learn on" only once a chart is saved, so there is one "My chart" button for a new visitor.
- Smaller things: a way back from the detailed view, Save and Print always in view under a chart picture, a marker on the
  strength rows that open, and the quiz asks for a planet by its full name.

## 2.7.0 — 2026-12-24

- **An opening for the page.** A portrait of Krishna with the sample chart turning on his finger as the discus, its parts named, with a
  short introduction, what the three rings are, and two ways in. Links to a mode still go straight there.
- **Link previews, search and icons.** A shared link now shows a picture, title and description. Added browser and
  home-screen icons, a web app manifest, structured data, a sitemap and a "page not found" page.
- `worker.mjs` completes the addresses that previews need from the request, so a hosted copy needs no setup.

## 2.6.0 — 2026-12-24

- **The nine planetary periods.** For each planet: how long its period lasts, when it falls in this chart, what Parashara says
  it can bring when well or poorly placed, and which of those conditions this chart meets, with verse numbers.
- **Planets in the body.** Where the *Garuda Purana* and the *Yogini Hridaya* place the nine planets, on a figure. A note
  explains why the page does not assign planets to chakras: modern lists disagree and we found no older text that does.

## 2.5.0 — 2026-12-24

- **Life in years.** Every year from birth to age 107 in one picture, coloured by its house, with the planetary period
  underneath and a dot where the two clocks meet. Tap a year to read what it means and why.
- **Agreement against strength.** A map of the twelve houses: how far the three counts agree, against how strong the house
  is, with a plain explanation for each.
- **A picture to save or print.** The wheel and its reading as an image, dark or light. The name and birth details are left
  off unless you add them, and the running year is always left off. It is made on your device.

## 2.4.0 — 2026-12-22

- **Lessons, one idea at a time.** The eight steps are now told in short parts beside a wheel that stays in view, on a
  phone too. The rings appear one by one, and “Tell me more” keeps the detail a tap away.
- **Learn on your own chart.** With a chart saved, switch the lessons to it and the wording follows your placements.
- **Practice.** Rounds of six questions on reading the wheel, each explained, with a pointer to the step to look at again.
- The wheel names the chosen planet in English as well as Sanskrit.

## 2.3.0 — 2026-12-22

- **Chart at a glance:** a new wheel shows the twelve houses as areas of life, coloured by how far the three frames
  agree. Tapping one draws a line from each planet that affects it, and a panel says the same in words: what it
  means, how the frames agree, and each reason with its points. “why?” opens the rule behind a reason.
- **Simple and detailed views.** The page opens in the simple view, which leaves out the 3D frames, the score table
  and the strengths. One button brings them back, the choice is remembered, and links to those sections still work.
- The method, sources and credits fold away under one heading.
- A saved chart now comes before the birth form. Without one, the summary says plainly that it shows the sample.
- Scores in the table are easier to read on mid-strength colours.

## 2.2.0 — 2026-12-20

- **Your chart in brief:** a plain-language summary above the agreement table. It names the houses all three
  frames agree on, then the 2 of 3 tendencies, the delivery notes and the house of this year in the Sudarshana
  cycle. Each house number opens that house in the table.
- Learn mode has an eighth step, “Reading the chart as a whole”: the order to read the table in.
- Pull-request preview builds on Cloudflare work: `wrangler.jsonc` has the `previews` block that
  `wrangler preview` needs.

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
