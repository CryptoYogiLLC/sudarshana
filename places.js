/* Birthplace lookup over an offline gazetteer (GeoNames via all-the-cities, CC BY 4.0) and time zones
   (tz-lookup, CC0; offsets from the browser's own time-zone history through Intl). Nothing leaves the browser. */
(function (root) {
  const tzlookup = typeof module !== 'undefined' ? require('./vendor/tz-lookup.js') : root.tzlookup;
  const fold = s => String(s).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
  // search key: diacritics folded, punctuation to spaces, "saint" written "st"
  const key = s => fold(s).replace(/[.'’]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim().replace(/\bsaint\b/g, 'st');

  function splitCsv(line) {
    const out = []; let cur = '', inQ = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (inQ) { if (ch === '"') { if (line[i + 1] === '"') { cur += '"'; i++; } else inQ = false; } else cur += ch; }
      else if (ch === '"') inQ = true; else if (ch === ',') { out.push(cur); cur = ''; } else cur += ch;
    }
    out.push(cur); return out;
  }
  function parse(text) {
    const lines = text.split('\n'), out = [];
    for (let i = 1; i < lines.length; i++) {
      if (!lines[i]) continue;
      const [name, ascii, alt, cc, admin, lat, lon, pop] = splitCsv(lines[i]);
      const p = { name, ascii, alt: alt ? alt.split('|') : [], cc, admin, lat: +lat, lon: +lon, pop: +pop };
      Object.defineProperty(p, 'k', { value: [key(ascii), ...p.alt.map(key)] }); // not enumerable: keeps the record's shape
      out.push(p);
    }
    return out;
  }

  // exact match (name or alternate), prefix, substring; each step down costs a factor of about 30 in population,
  // so a city of 600,000 whose name starts with the query outranks towns of 20,000 with exactly that name
  function search(list, query, limit = 8) {
    const q = key(query || ''); if (!q) return [];
    const hits = [];
    for (const p of list) {
      const k = p.k; let rank = -1;
      if (k.includes(q)) rank = 0;
      else if (k.some(a => a.startsWith(q))) rank = 1;
      else if (q.length >= 3 && k[0].includes(q)) rank = 2;
      if (rank >= 0) hits.push([rank * 1.5 - Math.log10(p.pop + 1), p]);
    }
    hits.sort((a, b) => a[0] - b[0]);
    return hits.slice(0, limit).map(h => h[1]);
  }

  const zoneAt = (lat, lon) => tzlookup(lat, lon);

  const fmts = {};
  function offsetAt(zone, ms) { // hours east of UT at the instant ms
    const f = fmts[zone] || (fmts[zone] = new Intl.DateTimeFormat('en-US', { timeZone: zone, timeZoneName: 'longOffset' }));
    const part = f.formatToParts(new Date(ms)).find(x => x.type === 'timeZoneName').value; // "GMT+05:30", "GMT"
    const m = /GMT([+-])(\d{1,2}):?(\d{2})?:?(\d{2})?/.exec(part); if (!m) return 0;
    return (m[1] === '-' ? -1 : 1) * (+m[2] + (+(m[3] || 0)) / 60 + (+(m[4] || 0)) / 3600);
  }
  // Local wall time -> offset. Candidate offsets are those in force a day either side; a candidate is valid when the
  // instant it implies really has that offset. None valid: the clocks skipped this time (gap). Two: it happened twice.
  function offsetFor(zone, y, m, d, hh, mi) {
    const local = Date.UTC(y, m - 1, d, hh, mi), H = 3600e3;
    const cands = [...new Set([-24, 0, 24].map(k => offsetAt(zone, local + k * H)))];
    const valid = cands.filter(o => Math.abs(offsetAt(zone, local - o * H) - o) < 1e-9);
    const base = { uncertain: y < 1970, source: `time-zone history for ${zone}` };
    if (valid.length === 1) return { offset: valid[0], status: 'ok', alternatives: [], ...base };
    if (valid.length > 1) return { offset: Math.max(...valid), status: 'overlap', alternatives: valid.slice(), ...base };
    const before = offsetAt(zone, local - 24 * H);
    return { offset: before, status: 'gap', alternatives: cands.slice(), ...base };
  }

  const api = { parse, search, fold, key, zoneAt, offsetAt, offsetFor };
  if (typeof module !== 'undefined') module.exports = api; else root.Places = api;
})(this);
