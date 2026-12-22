/* Sudarshana Chakra engine.
   Astronomy: low-precision orbital elements after Paul Schlyter, "How to compute planetary positions"
   (about 1-2 arcminutes for Sun and planets, a few arcminutes for the Moon), mean lunar node,
   Lahiri ayanamsa, whole-sign houses. Jyotish rules after Brihat Parashara Hora Shastra. */
(function (root) {
  const R = Math.PI / 180, nrm = x => ((x % 360) + 360) % 360;
  const sin = x => Math.sin(x * R), cos = x => Math.cos(x * R), atan2 = (y, x) => nrm(Math.atan2(y, x) / R);

  function julian(y, m, d, hourUT) {
    if (m <= 2) { y -= 1; m += 12; }
    const A = Math.floor(y / 100), B = 2 - A + Math.floor(A / 4);
    return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + d + B - 1524.5 + hourUT / 24;
  }

  function kepler(M, e) {
    let E = M + (e / R) * sin(M) * (1 + e * cos(M));
    for (let k = 0; k < 8; k++) E = E - (E - (e / R) * sin(E) - M) / (1 - e * cos(E));
    return E;
  }

  // elements: N, i, w, a, e, M as functions of day number d
  const EL = {
    me: d => [48.3313 + 3.24587e-5 * d, 7.0047 + 5e-8 * d, 29.1241 + 1.01444e-5 * d, 0.387098, 0.205635 + 5.59e-10 * d, 168.6562 + 4.0923344368 * d],
    ve: d => [76.6799 + 2.4659e-5 * d, 3.3946 + 2.75e-8 * d, 54.891 + 1.38374e-5 * d, 0.72333, 0.006773 - 1.302e-9 * d, 48.0052 + 1.6021302244 * d],
    ma: d => [49.5574 + 2.11081e-5 * d, 1.8497 - 1.78e-8 * d, 286.5016 + 2.92961e-5 * d, 1.523688, 0.093405 + 2.516e-9 * d, 18.6021 + 0.5240207766 * d],
    ju: d => [100.4542 + 2.76854e-5 * d, 1.303 - 1.557e-7 * d, 273.8777 + 1.64505e-5 * d, 5.20256, 0.048498 + 4.469e-9 * d, 19.895 + 0.0830853001 * d],
    sa: d => [113.6634 + 2.3898e-5 * d, 2.4886 - 1.081e-7 * d, 339.3939 + 2.97661e-5 * d, 9.55475, 0.055546 - 9.499e-9 * d, 316.967 + 0.0334442282 * d],
  };

  function sun(d) {
    const w = 282.9404 + 4.70935e-5 * d, e = 0.016709 - 1.151e-9 * d, M = nrm(356.047 + 0.9856002585 * d);
    const E = kepler(M, e), xv = cos(E) - e, yv = Math.sqrt(1 - e * e) * sin(E);
    const v = atan2(yv, xv), r = Math.hypot(xv, yv), lon = nrm(v + w);
    return { lon, r, M, w, x: r * cos(lon), y: r * sin(lon) };
  }

  const NODE_TERMS = [[1,2,0,0,-2,-1.49777], [1,0,1,0,0,-0.15013], [1,2,0,0,0,-0.12262], [1,0,0,0,2,0.11760], [1,0,0,2,-2,-0.08043], [1,2,-1,0,-2,-0.06127], [1,2,0,-1,0,0.04902], [1,0,0,1,-2,0.04100], [1,0,0,1,0,0.03266], [1,2,1,0,-2,0.03222], [1,2,0,-1,-2,0.01803], [1,2,0,1,-2,-0.01504], [1,2,0,-2,0,0.01493], [1,2,-1,0,0,-0.00779], [1,2,0,1,0,-0.00442], [1,0,0,1,2,0.00437], [1,1,0,-1,0,-0.00383], [1,0,1,0,-2,-0.00318], [1,2,-1,-1,0,0.00310]];

  function moon(d, s) {
    const N = 125.1228 - 0.0529538083 * d, i = 5.1454, w = 318.0634 + 0.1643573223 * d, a = 60.2666, e = 0.0549;
    const M = nrm(115.3654 + 13.0649929509 * d), E = kepler(M, e);
    const xv = a * (cos(E) - e), yv = a * Math.sqrt(1 - e * e) * sin(E), v = atan2(yv, xv), r = Math.hypot(xv, yv);
    const x = r * (cos(N) * cos(v + w) - sin(N) * sin(v + w) * cos(i)), y = r * (sin(N) * cos(v + w) + cos(N) * sin(v + w) * cos(i));
    let lon = atan2(y, x);
    const Ls = s.M + s.w, Lm = M + w + N, D = Lm - Ls, F = Lm - N, Ms = s.M, Mm = M;
    lon += -1.274 * sin(Mm - 2 * D) + 0.658 * sin(2 * D) - 0.186 * sin(Ms) - 0.059 * sin(2 * Mm - 2 * D) - 0.057 * sin(Mm - 2 * D + Ms)
      + 0.053 * sin(Mm + 2 * D) + 0.046 * sin(2 * D - Ms) + 0.041 * sin(Mm - Ms) - 0.035 * sin(D) - 0.031 * sin(Mm + Ms)
      - 0.015 * sin(2 * F - 2 * D) + 0.011 * sin(Mm - 4 * D);
    // true (osculating) node: mean node plus periodic terms fitted to Swiss Ephemeris 1800-2100
    // (tools/fit_true_node.py; max error 3.4', median 1'). Each term: [sin?, D, Msun, Mmoon, F, degrees].
    let trueNode = N + 0.00248;
    for (const [, a, b, cc, e, k] of NODE_TERMS) trueNode += k * sin(a * D + b * Ms + cc * Mm + e * F);
    return { lon: nrm(lon), node: nrm(N), trueNode: nrm(trueNode) };
  }

  function planet(id, d, s) {
    const [N, i, w, a, e, M0] = EL[id](d), M = nrm(M0), E = kepler(M, e);
    const xv = a * (cos(E) - e), yv = a * Math.sqrt(1 - e * e) * sin(E), v = atan2(yv, xv), r = Math.hypot(xv, yv);
    let x = r * (cos(N) * cos(v + w) - sin(N) * sin(v + w) * cos(i)), y = r * (sin(N) * cos(v + w) + cos(N) * sin(v + w) * cos(i));
    if (id === 'ju' || id === 'sa') {
      const Mj = nrm(EL.ju(d)[5]), Mz = nrm(EL.sa(d)[5]);
      let dl = id === 'ju'
        ? -0.332 * sin(2 * Mj - 5 * Mz - 67.6) - 0.056 * sin(2 * Mj - 2 * Mz + 21) + 0.042 * sin(3 * Mj - 5 * Mz + 21) - 0.036 * sin(Mj - 2 * Mz)
          + 0.022 * cos(Mj - Mz) + 0.023 * sin(2 * Mj - 3 * Mz + 52) - 0.016 * sin(Mj - 5 * Mz - 69)
        : 0.812 * sin(2 * Mj - 5 * Mz - 67.6) - 0.229 * cos(2 * Mj - 4 * Mz - 2) + 0.119 * sin(Mj - 2 * Mz - 3) + 0.046 * sin(2 * Mj - 6 * Mz - 69)
          + 0.014 * sin(Mj - 3 * Mz + 32);
      const hl = atan2(y, x) + dl, rr = Math.hypot(x, y);
      x = rr * cos(hl); y = rr * sin(hl);
    }
    return atan2(y + s.y, x + s.x);
  }

  // Lahiri (mean); Raman and KP differ from Lahiri by a constant (Swiss Ephemeris values at J2000).
  const AYAN_OFFSET = { lahiri: 0, raman: -1.446301, kp: -0.096852 };
  function ayanamsa(jd, kind = 'lahiri') {
    const T = (jd - 2451545) / 36525;
    return 23.857092 + (AYAN_OFFSET[kind] || 0) + (5028.796195 * T + 1.1054348 * T * T) / 3600;
  }

  // mean tropical longitudes: the Sun's geocentric, each planet's heliocentric (N + w + M); used by chesta bala
  function meanLon(jd) {
    const d = jd - 2451543.5, out = { su: nrm(282.9404 + 4.70935e-5 * d + 356.047 + 0.9856002585 * d) };
    for (const k in EL) { const [N, , w, , , M] = EL[k](d); out[k] = nrm(N + w + M); }
    return out;
  }

  function tropical(jd, node = 'mean') {
    const d = jd - 2451543.5, s = sun(d), m = moon(d, s), ra = node === 'true' ? m.trueNode : m.node;
    return { su: s.lon, mo: m.lon, ma: planet('ma', d, s), me: planet('me', d, s), ju: planet('ju', d, s), ve: planet('ve', d, s), sa: planet('sa', d, s), ra, ke: nrm(ra + 180) };
  }

  function angles(jd, lat, lon) {
    const T = (jd - 2451545) / 36525;
    const lst = nrm(280.46061837 + 360.98564736629 * (jd - 2451545) + 0.000387933 * T * T + lon);
    const eps = 23.439291 - 0.0130042 * T;
    const asc = atan2(cos(lst), -(sin(lst) * cos(eps) + Math.tan(lat * R) * sin(eps)));
    const mc = atan2(sin(lst), cos(lst) * cos(eps));
    return { asc, mc };
  }

  const ORDER = ['su', 'mo', 'ma', 'me', 'ju', 've', 'sa', 'ra', 'ke'];

  // b: {y,m,d,hour (local, decimal), tz (hours east of UT), lat, lon}; opt: {ayanamsa, node}
  function chart(b, opt = {}) {
    const o = { ayanamsa: opt.ayanamsa || 'lahiri', node: opt.node || 'mean' };
    const jd = julian(b.y, b.m, b.d, b.hour - b.tz), ay = ayanamsa(jd, o.ayanamsa);
    const t0 = tropical(jd, o.node), tm = tropical(jd - 0.5, o.node), tp = tropical(jd + 0.5, o.node), an = angles(jd, b.lat, b.lon);
    const P = {};
    for (const k of ORDER) {
      const lon = nrm(t0[k] - ay), sp = ((tp[k] - tm[k] + 540) % 360) - 180;
      P[k] = { id: k, lon, sign: Math.floor(lon / 30), deg: lon % 30, speed: sp, retro: sp < 0 };
    }
    const asc = nrm(an.asc - ay), mc = nrm(an.mc - ay);
    return { jd, jdUT: jd, ayanamsa: ay, P, asc, mc, lagna: Math.floor(asc / 30), birth: b, opt: o };
  }

  /* ---------- Jyotish rules ---------- */
  const SIGNS = ['Mesh', 'Vrishabh', 'Mithun', 'Karka', 'Simha', 'Kanya', 'Tula', 'Vrishchik', 'Dhanu', 'Makara', 'Kumbh', 'Meen'];
  const SIGNS_EN = ['Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo', 'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces'];
  const LORD = ['ma', 've', 'me', 'mo', 'su', 'me', 've', 'ma', 'ju', 'sa', 'sa', 'ju'];
  const PL = {
    su: { n: 'Surya', en: 'Sun', ab: 'Su' }, mo: { n: 'Chandra', en: 'Moon', ab: 'Mo' }, ma: { n: 'Mangal', en: 'Mars', ab: 'Ma' },
    me: { n: 'Budha', en: 'Mercury', ab: 'Me' }, ju: { n: 'Guru', en: 'Jupiter', ab: 'Ju' }, ve: { n: 'Shukra', en: 'Venus', ab: 'Ve' },
    sa: { n: 'Shani', en: 'Saturn', ab: 'Sa' }, ra: { n: 'Rahu', en: 'Rahu', ab: 'Ra' }, ke: { n: 'Ketu', en: 'Ketu', ab: 'Ke' },
  };
  // exaltation degree (absolute longitude), moolatrikona sign + range
  const EXALT = { su: 10, mo: 33, ma: 298, me: 165, ju: 95, ve: 357, sa: 200 };
  const MT = { su: [4, 0, 20], mo: [1, 4, 30], ma: [0, 0, 12], me: [5, 16, 20], ju: [8, 0, 10], ve: [6, 0, 15], sa: [10, 0, 20] };
  const OWN = { su: [4], mo: [3], ma: [0, 7], me: [2, 5], ju: [8, 11], ve: [1, 6], sa: [9, 10] };
  const FRIEND = { su: ['mo', 'ma', 'ju'], mo: ['su', 'me'], ma: ['su', 'mo', 'ju'], me: ['su', 've'], ju: ['su', 'mo', 'ma'], ve: ['me', 'sa'], sa: ['me', 've'] };
  const ENEMY = { su: ['ve', 'sa'], mo: [], ma: ['me'], me: ['mo'], ju: ['me', 've'], ve: ['su', 'mo'], sa: ['su', 'mo', 'ma'] };
  // special (graha) aspects: houses counted from the planet, inclusive
  const ASPECTS = { su: [7], mo: [7], me: [7], ve: [7], ma: [4, 7, 8], ju: [5, 7, 9], sa: [3, 7, 10], ra: [5, 7, 9], ke: [5, 7, 9] };

  const house = (fromSign, sign) => ((sign - fromSign + 12) % 12) + 1;
  const signAt = (fromSign, h) => (fromSign + h - 1) % 12;

  function dignity(k, p) {
    if (!EXALT.hasOwnProperty(k)) return { key: 'node', label: 'Node (no classical dignity)' };
    const ex = Math.floor(EXALT[k] / 30), deb = (ex + 6) % 12, mt = MT[k];
    if (p.sign === ex) return { key: 'exalted', label: 'Exalted' };
    if (p.sign === deb) return { key: 'debilitated', label: 'Debilitated' };
    if (p.sign === mt[0] && p.deg >= mt[1] && p.deg < mt[2]) return { key: 'mt', label: 'Moolatrikona' };
    if (OWN[k].includes(p.sign)) return { key: 'own', label: 'Own sign' };
    const L = LORD[p.sign];
    if (FRIEND[k].includes(L)) return { key: 'friend', label: 'Friendly sign' };
    if (ENEMY[k].includes(L)) return { key: 'enemy', label: 'Enemy sign' };
    return { key: 'neutral', label: 'Neutral sign' };
  }

  // Benefic/malefic. Moon, opt.moon: 'ashtami' = benefic from Shukla Ashtami to Krishna Ashtami
  // (elongation 90..270 deg); 'waxing' = benefic while waxing (0..180). Mercury: benefic unless it shares
  // a sign with a malefic.
  function nature(c, opt = {}) {
    const P = c.P, el = nrm(P.mo.lon - P.su.lon), out = {};
    out.su = 'malefic'; out.ma = 'malefic'; out.sa = 'malefic'; out.ra = 'malefic'; out.ke = 'malefic';
    out.ju = 'benefic'; out.ve = 'benefic';
    out.mo = (opt.moon === 'waxing' ? el <= 180 : el >= 90 && el <= 270) ? 'benefic' : 'malefic';
    out.me = ['su', 'ma', 'sa', 'ra', 'ke'].some(k => P[k].sign === P.me.sign) || (out.mo === 'malefic' && P.mo.sign === P.me.sign) ? 'malefic' : 'benefic';
    return { map: out, elongation: el };
  }

  function aspectsOf(k, p, opt = {}) {
    const list = (k === 'ra' || k === 'ke') && opt.nodes === 'none' ? [] : ASPECTS[k];
    return list.map(h => ({ h, sign: signAt(p.sign, h) }));
  }

  function aspectedBy(c, sign, opt) {
    return ORDER.filter(k => aspectsOf(k, c.P[k], opt).some(a => a.sign === sign));
  }

  const KENDRA = [1, 4, 7, 10], TRIKONA = [1, 5, 9], DUSTHANA = [6, 8, 12], UPACHAYA = [3, 6, 10, 11];

  /* Score each house (1..12) counted from one reference sign. Transparent heuristic built from classical
     principles; the weights are this tool's, not Parashara's:
       benefic occupant +2 (but -1 in the 6th, 8th or 12th), malefic occupant -2 (but +1 in 3/6/11),
       benefic aspect +1, malefic aspect -1 (nodes' aspects counted at half), house lord placed in a
       kendra/trikona from the same reference +1, in 6/8/12 -1, lord exalted/own/moolatrikona +1, debilitated -1. */
  function scoreHouse(c, nat, ref, h, opt) {
    const s = signAt(ref, h), items = [];
    for (const k of ORDER) {
      if (c.P[k].sign !== s) continue;
      const ben = nat.map[k] === 'benefic';
      let v = ben ? (DUSTHANA.includes(h) ? -1 : 2) : ([3, 6, 11].includes(h) ? 1 : -2);
      items.push({ k, type: 'occupies', ben, why: `${PL[k].en} occupies (${nat.map[k]})`, v });
    }
    for (const k of aspectedBy(c, s, opt)) {
      if (c.P[k].sign === s) continue;
      const ben = nat.map[k] === 'benefic', w = (k === 'ra' || k === 'ke') ? 0.5 : 1;
      items.push({ k, type: 'aspects', ben, nth: house(c.P[k].sign, s), why: `${PL[k].en} aspects (${nat.map[k]})`, v: ben ? w : -w });
    }
    const L = LORD[s], lh = house(ref, c.P[L].sign), dg = dignity(L, c.P[L]);
    if (KENDRA.includes(lh) || TRIKONA.includes(lh)) items.push({ k: L, type: 'lord-place', lh, why: `Lord ${PL[L].en} in house ${lh} (kendra/trikona)`, v: 1 });
    else if (DUSTHANA.includes(lh)) items.push({ k: L, type: 'lord-place', lh, why: `Lord ${PL[L].en} in house ${lh} (dusthana)`, v: -1 });
    if (['exalted', 'own', 'mt'].includes(dg.key)) items.push({ k: L, type: 'lord-dignity', dignity: dg.key, why: `Lord ${PL[L].en} ${dg.label.toLowerCase()}`, v: 1 });
    if (dg.key === 'debilitated') items.push({ k: L, type: 'lord-dignity', dignity: dg.key, why: `Lord ${PL[L].en} debilitated`, v: -1 });
    return { sign: s, score: items.reduce((a, b) => a + b.v, 0), items };
  }

  function sudarshana(c, opt) {
    const nat = nature(c, opt);
    const refs = [{ key: 'lagna', name: 'Lagna', sign: c.lagna }, { key: 'chandra', name: 'Chandra', sign: c.P.mo.sign }, { key: 'surya', name: 'Surya', sign: c.P.su.sign }];
    const houses = [];
    for (let h = 1; h <= 12; h++) {
      const per = refs.map(r => scoreHouse(c, nat, r.sign, h, opt));
      const pos = per.filter(x => x.score > 0).length, neg = per.filter(x => x.score < 0).length;
      houses.push({ h, per, pos, neg, verdict: pos === 3 ? 'Supported in all three' : neg === 3 ? 'Afflicted in all three' : pos >= 2 ? 'Mostly supported' : neg >= 2 ? 'Mostly afflicted' : 'Mixed' });
    }
    return { nat, refs, houses };
  }

  /* Sudarshana Chakra Dasha: one house per year from birth, 12 months per year, 12 parts per month
     (about 2.5 days each). Years are counted as 365.2425-day solar years from the birth moment. */
  const YEAR = 365.2425;
  function dasha(c, jdNow) {
    const age = (jdNow - c.jd) / YEAR;
    if (age < 0) return null;
    const yi = Math.floor(age), f = age - yi, mi = Math.floor(f * 12), pi = Math.floor(f * 144) % 12;
    const yh = (yi % 12) + 1, mh = ((yi + mi) % 12) + 1, ph = ((yi + mi + pi) % 12) + 1;
    const start = c.jd + yi * YEAR, mStart = start + mi * YEAR / 12, pStart = mStart + pi * YEAR / 144;
    return { age, cycle: Math.floor(yi / 12) + 1, yearNo: yi + 1, yh, mh, ph, start, end: start + YEAR, mStart, mEnd: mStart + YEAR / 12, pStart, pEnd: pStart + YEAR / 144 };
  }

  /* Partial Shadbala, in virupas (60 = 1 rupa). Only components that need nothing beyond this chart. */
  const NAIS = { su: 60, mo: 51.43, ve: 42.86, ju: 34.29, me: 25.71, ma: 17.14, sa: 8.57 };
  function shadbalaPartial(c, opt) {
    const out = {}, el = nrm(c.P.mo.lon - c.P.su.lon), paksha = (el > 180 ? 360 - el : el) / 3, nat = nature(c, opt).map;
    const weak = { su: c.mc + 180, ma: c.mc + 180, ju: c.asc + 180, me: c.asc + 180, mo: c.mc, ve: c.mc, sa: c.asc };
    for (const k of ['su', 'mo', 'ma', 'me', 'ju', 've', 'sa']) {
      const p = c.P[k], deb = nrm(EXALT[k] + 180);
      let a = Math.abs(nrm(p.lon - deb)); if (a > 180) a = 360 - a;
      let g = Math.abs(nrm(p.lon - weak[k])); if (g > 180) g = 360 - g;
      out[k] = { uchcha: a / 3, dig: g / 3, naisargika: NAIS[k], paksha: (k === 'mo' || nat[k] === 'benefic') ? paksha : 60 - paksha };
    }
    return out;
  }

  function fmtDeg(x) { const d = Math.floor(x), m = Math.floor((x - d) * 60); return `${d}°${String(m).padStart(2, '0')}′`; }
  function jdToDate(jd) { return new Date((jd - 2440587.5) * 86400000); }
  function dateToJd(dt) { return dt.getTime() / 86400000 + 2440587.5; }

  const api = { meanLon, EXALT, MT, OWN, FRIEND, ENEMY, nrm, chart, julian, ayanamsa, tropical, angles, sudarshana, scoreHouse, nature, dasha, shadbalaPartial, dignity, aspectsOf, aspectedBy,
    house, signAt, fmtDeg, jdToDate, dateToJd, SIGNS, SIGNS_EN, LORD, PL, ORDER, ASPECTS, KENDRA, TRIKONA, DUSTHANA, UPACHAYA };
  if (typeof module !== 'undefined') module.exports = api; else root.Jy = api;
})(this);
