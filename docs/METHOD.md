# Method

What the page calculates, from which source, and where it deliberately differs from other software. Read this
before changing a calculation, and update it in the same pull request.

## Positions

- Tropical positions from compact orbital elements (Paul Schlyter). Against the Swiss Ephemeris on 400 random
  charts (1900–2060): median error under 1.2′, worst 6′ (the Moon).
- Ayanamsa: Lahiri by default; Raman and Krishnamurti in Settings.
- Rahu and Ketu: mean node, or a true node from a 19-term series fitted to the Swiss Ephemeris over 1800–2100
  (within 4′).
- A planet within 0°10′ of a sign edge is flagged; an ascendant within 1° of an edge gets a note.

## The chakra

- Twelve sidereal signs, Mesha at the left, counter-clockwise. Three rings of whole-sign houses: Lagna inside,
  Chandra in the middle, Surya outside (Parashara's order).
- Aspects: Parashara's full sign aspects (all planets the 7th; Mars 4th and 8th; Jupiter 5th and 9th; Saturn 3rd
  and 10th; Rahu and Ketu 5th, 7th and 9th unless switched off). Partial aspects are used only in strength.
- House scores (this project's weights, not the text's): benefic in the house +2 (−1 in 6/8/12), malefic −2
  (+1 in 3/6/11), each benefic aspect +1, each malefic aspect −1, plus the lord's placement.
- Agreement meter: frames scoring a house above zero (support) or below zero (pressure). 1 of 3 background,
  2 of 3 stronger, 3 of 3 strongest; a tie is "mixed". It counts agreement, not probability.

## Timing

- Sudarshana dasha: one house per year from the birth moment (years of 365.2425 days), 12 months a year,
  144 parts of about 2.5 days.
- Vimshottari: from the Moon's nakshatra; years of 365.256364 days; antardashas exactly proportional. Boundaries
  agree with PyJHora within 6 days over 120 years.

## Strength

Shadbala and Bhavabala follow B. V. Raman, *Graha and Bhava Balas*, and are checked against PyJHora on 41 charts.
The general rule: follow PyJHora where it differs from Raman, except where PyJHora's value falls outside the
method's own definition. Departures:

| Part | This project | PyJHora |
|---|---|---|
| Paksha bala | elongation folded at 180°, never negative | not folded; can go negative |
| Hora bala | weekday lord rules the first hora after sunrise, then Chaldean order | different hora count |
| Graha yuddha | only within 1° | closest pair at any distance |
| Dig bala | capped at 60 | can exceed 60 |
| Chesta bala (other planets) | kendra folded at 180°, true/mean average taken across 0° | neither |
| Ahargana | one continuous day count | differs for births before 1951 |
| Nathonnatha | from the nearest solar midnight | midnight can fall on the wrong side of 00:00 |
| Bhava drishti | benefic minus malefic on every house | malefic subtracted only for houses 1, 3 and 7 |
| Bhava adhipati | lord of the sign the bhava midpoint falls in | sign at the bhava's start |
| Chesta bala (Sun, Moon) | BPHS: the Sun's ayana bala and the Moon's paksha bala, before kala bala's doubling (0–60) | 0 for both |

Same as PyJHora: Bhavabala on Sripati house midpoints; moolatrikona counted for the whole sign in
the rasi chart. Mean planets for chesta come from modern elements, not the Surya Siddhanta, so Mercury can
differ by up to about 5 virupas.

Tolerances in the tests: positional and directional strength within 1 virupa, time-based within 1, aspect
within 3, motional within 5.

## Places and clock offsets

- GeoNames places of about 1,000 people or more, with a short list of former names added.
- Time zone from tz-lookup; the offset in force on the birth date from the browser's own time-zone history.
- During a clock-change gap or overlap the page asks which offset applied. Offsets before 1970 are marked
  uncertain; before standard time, the zone city's local mean time is used.
- Validation: years 1800–2100, latitudes within 66°.

## Words beside the pictures

- The one-line meanings of the houses under support or pressure (`MEANING` in `readings.js`) are this page's own
  paraphrase of the classical significations, worded as emphases and not as forecasts.
- Every planet line on the glance wheel has a worded reason with the same points; the reasons add up to the score.

## Sources

*Brihat Parashara Hora Shastra*, Sudarshana Chakra chapter (74 or 76 by edition), tr. R. Santhanam.
B. V. Raman, *Graha and Bhava Balas*. Paul Schlyter, *How to compute planetary positions*.
PyJHora, used only to check figures.

## The nine periods and the planets in the body

Period readings paraphrase BPHS (Santhanam numbering): governance 3.12-13 and 32.18-24, years 46.15, results chapter 47. The
page checks the lord's house from the Lagna, its sign and, for the Moon, whether it was waning. It does not check the company
and aspects the text also weighs, and says so. The questions for reflection are modern and labelled.

| Planet | Garuda Purana 2.32.117-119 | Yogini Hridaya 3.21-25 |
|---|---|---|
| Sun | nada centre | just below the heart |
| Moon | bindu centre | bindu, between the brows |
| Mars | eyes | eyes |
| Mercury | heart | just above the heart |
| Jupiter | Vishnu's place (belly in the Shaktananda Tarangini) | throat |
| Venus | the seed | heart |
| Saturn | navel | navel |
| Rahu | mouth | mouth |
| Ketu | base of the trunk (payu) | base of the trunk (payu) |

Neither text makes a planet the ruler of a chakra. Modern planet-to-chakra lists differ from one another, so none is used.
Purnananda's account of the six chakras was checked from verse 21 on only; it names no planet there beyond the Sun and Moon.
