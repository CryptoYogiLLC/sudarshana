/* Vimshottari dasha: 120-year cycle of nine lords from the Moon's nakshatra (13°20′ each, lords cycling from Ketu).
   The balance at birth is the unelapsed fraction of the birth nakshatra times its lord's years. */
(function (root) {
  const J = typeof module !== 'undefined' ? require('./engine.js') : root.Jy;
  const LORDS = ['ke', 've', 'su', 'mo', 'ma', 'ra', 'ju', 'sa', 'me'];
  const YEARS = { ke: 7, ve: 20, su: 6, mo: 10, ma: 7, ra: 18, ju: 16, sa: 19, me: 17 };
  const YEAR_DAYS = 365.256364;           // sidereal year, as PyJHora's default
  const NAK = 360 / 27;

  function periods(c, opt = {}) {
    const levels = opt.levels || 2, moon = J.nrm(c.P.mo.lon), n = Math.floor(moon / NAK), frac = (moon - n * NAK) / NAK;
    const first = n % 9, lord0 = LORDS[first];
    const start0 = c.jd - frac * YEARS[lord0] * YEAR_DAYS;
    const maha = []; let t = start0;
    for (let i = 0; i < 9; i++) {
      const lord = LORDS[(first + i) % 9], len = YEARS[lord] * YEAR_DAYS, m = { lord, start: t, end: t + len };
      if (levels >= 2) {
        m.antar = []; let u = t;
        for (let j = 0; j < 9; j++) { const al = LORDS[(first + i + j) % 9], alen = len * YEARS[al] / 120; m.antar.push({ lord: al, start: u, end: u + alen }); u += alen; }
        m.antar[8].end = m.end;
      }
      maha.push(m); t += len;
    }
    return { balance: { lord: lord0, years: (1 - frac) * YEARS[lord0] }, maha };
  }

  function at(p, jd) {
    const m = p.maha.find(x => x.start <= jd && jd < x.end); if (!m) return null;
    const a = m.antar ? m.antar.find(x => x.start <= jd && jd < x.end) : null;
    return { maha: m.lord, antar: a ? a.lord : null };
  }

  const api = { LORDS, YEARS, YEAR_DAYS, periods, at };
  if (typeof module !== 'undefined') module.exports = api; else root.Jy = Object.assign(root.Jy || {}, { vim: api });
})(this);
