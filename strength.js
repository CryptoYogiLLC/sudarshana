/* Shadbala and Bhavabala after B. V. Raman, "Graha and Bhava Balas". All values in virupas (60 = 1 rupa).
   Conventions checked against PyJHora (Lahiri, mean node) in tests/strength.test.js. */
(function (root) {
  const J = typeof module !== 'undefined' ? require('./engine.js') : root.Jy;
  const R = Math.PI / 180, nrm = J.nrm, K7 = ['su', 'mo', 'ma', 'me', 'ju', 've', 'sa'];
  const sin = x => Math.sin(x * R), cos = x => Math.cos(x * R);
  const arc = (a, b) => { const x = Math.abs(nrm(a - b)); return x > 180 ? 360 - x : x; };
  const per = f => Object.fromEntries(K7.map(k => [k, f(k)]));
  const pack = parts => per(k => { const p = {}; for (const n in parts) p[n] = parts[n][k]; return { total: Object.values(p).reduce((a, b) => a + b, 0), parts: p }; });

  /* ---------- sunrise and sunset: Sun's centre at the geometric horizon, no refraction ---------- */
  function sunAlt(jd, lat, lon) {
    const T = (jd - 2451545) / 36525, lam = J.tropical(jd).su, eps = 23.439291 - 0.0130042 * T;
    const ra = Math.atan2(cos(eps) * sin(lam), cos(lam)) / R, dec = Math.asin(sin(eps) * sin(lam)) / R;
    const gmst = nrm(280.46061837 + 360.98564736629 * (jd - 2451545) + 0.000387933 * T * T);
    const H = gmst + lon - ra;
    return Math.asin(sin(lat) * sin(dec) + cos(lat) * cos(dec) * cos(H)) / R;
  }
  function crossing(t0, lat, lon, rising) {
    const step = 10 / 1440;
    let a = t0, fa = sunAlt(a, lat, lon);
    for (let i = 0; i < 144; i++) {
      const b = a + step, fb = sunAlt(b, lat, lon);
      if (rising ? fa < 0 && fb >= 0 : fa > 0 && fb <= 0) {
        let lo = a, hi = b;
        for (let k = 0; k < 30; k++) { const m = (lo + hi) / 2, fm = sunAlt(m, lat, lon); if (rising ? fm < 0 : fm > 0) lo = m; else hi = m; }
        return (lo + hi) / 2;
      }
      a = b; fa = fb;
    }
    return null; // polar day or night
  }
  // First sunrise and first sunset after local midnight of the civil date containing jdUT.
  function sunTimes(jdUT, lat, lon, tz) {
    const midnight = Math.floor(jdUT + tz / 24 + 0.5) - 0.5 - tz / 24;
    return { sunrise: crossing(midnight, lat, lon, true), sunset: crossing(midnight, lat, lon, false), midnight };
  }

  /* ---------- varga signs ---------- */
  function varga(lon, n) {
    lon = nrm(lon); const s = Math.floor(lon / 30), d = lon % 30, odd = s % 2 === 0;
    switch (n) {
      case 1: return s;
      case 2: return (odd ? d < 15 : d >= 15) ? 4 : 3;
      case 3: return (s + 4 * Math.floor(d / 10)) % 12;
      case 7: return (s + (odd ? 0 : 6) + Math.floor(d / (30 / 7))) % 12;
      case 9: return Math.floor(lon / (10 / 3)) % 12;
      case 12: return (s + Math.floor(d / 2.5)) % 12;
      case 30: return odd ? (d < 5 ? 0 : d < 10 ? 10 : d < 18 ? 8 : d < 25 ? 2 : 6) : (d < 5 ? 1 : d < 12 ? 5 : d < 20 ? 11 : d < 25 ? 9 : 7);
    }
    throw new Error('varga ' + n);
  }

  /* ---------- input ---------- */
  function input(c) {
    const b = c.birth, lon = {}; for (const k of J.ORDER) lon[k] = c.P[k].lon;
    const t = sunTimes(c.jd, b.lat, b.lon, b.tz), prev = sunTimes(c.jd - 1, b.lat, b.lon, b.tz), next = sunTimes(c.jd + 1, b.lat, b.lon, b.tz);
    const localDay = Math.floor(c.jd + b.tz / 24 + 0.5);            // JDN of the civil date
    const hinduDay = t.sunrise !== null && c.jd < t.sunrise ? localDay - 1 : localDay;
    return { c, lon, asc: c.asc, mc: c.mc, lat: b.lat, geoLon: b.lon, tz: b.tz, jd: c.jd, sunrise: t.sunrise, sunset: t.sunset,
      prevSunset: prev.sunset, nextSunrise: next.sunrise, prevSunrise: prev.sunrise, weekdayAtSunrise: (hinduDay + 1) % 7 /* 0 = Sunday */ };
  }

  /* ---------- sthana bala ---------- */
  const NAT_REL = (a, b) => J.FRIEND[a].includes(b) ? 1 : J.ENEMY[a].includes(b) ? -1 : 0;
  function compound(inp, a, b) {
    const h = ((Math.floor(inp.lon[b] / 30) - Math.floor(inp.lon[a] / 30) + 12) % 12) + 1;
    const temp = [2, 3, 4, 10, 11, 12].includes(h) ? 1 : -1;
    return NAT_REL(a, b) + temp; // 2 great friend, 1 friend, 0 neutral, -1 enemy, -2 great enemy
  }
  const VARGA_PTS = { mt: 45, own: 30, 2: 22.5, 1: 15, 0: 7.5, '-1': 3.75, '-2': 1.875 };
  function saptavargaja(inp) {
    return per(k => [1, 2, 3, 7, 9, 12, 30].reduce((sum, n) => {
      // Moolatrikona counted for the whole sign in the rasi chart only (PyJHora's convention; Raman uses the degree range).
      const s = varga(inp.lon[k], n);
      if (n === 1 && s === J.MT[k][0]) return sum + VARGA_PTS.mt;
      if (J.OWN[k].includes(s)) return sum + VARGA_PTS.own;
      return sum + VARGA_PTS[compound(inp, k, J.LORD[s])];
    }, 0));
  }
  function sthana(inp) {
    const lag = Math.floor(inp.asc / 30);
    return pack({
      uchcha: per(k => arc(inp.lon[k], J.EXALT[k] + 180) / 3),
      saptavargaja: saptavargaja(inp),
      ojayugma: per(k => {
        const fem = k === 'mo' || k === 've', s1 = Math.floor(inp.lon[k] / 30), s9 = varga(inp.lon[k], 9);
        return ((s1 % 2 === 1) === fem ? 15 : 0) + ((s9 % 2 === 1) === fem ? 15 : 0);
      }),
      kendra: per(k => { const h = ((Math.floor(inp.lon[k] / 30) - lag + 12) % 12) + 1; return [1, 4, 7, 10].includes(h) ? 60 : [2, 5, 8, 11].includes(h) ? 30 : 15; }),
      drekkana: per(k => { const dk = Math.floor((inp.lon[k] % 30) / 10), want = ['su', 'ma', 'ju'].includes(k) ? 0 : ['me', 'sa'].includes(k) ? 1 : 2; return dk === want ? 15 : 0; }),
    });
  }

  /* ---------- dig and naisargika ---------- */
  function dig(inp) {
    const weak = { su: inp.mc + 180, ma: inp.mc + 180, ju: inp.asc + 180, me: inp.asc + 180, mo: inp.mc, ve: inp.mc, sa: inp.asc };
    return pack({ dig: per(k => arc(inp.lon[k], weak[k]) / 3) });
  }
  const NAIS = { su: 60, mo: 51.43, ve: 42.86, ju: 34.29, me: 25.71, ma: 17.14, sa: 8.57 };
  function naisargika() { return pack({ naisargika: per(k => NAIS[k]) }); }

  /* ---------- kala bala ---------- */
  const localHours = (jd, tz) => { const x = (jd + tz / 24 + 0.5) % 1; return x * 24; };
  // Benefic/malefic for paksha bala: Jupiter and Venus benefic; Moon benefic in the bright half (elongation < 180);
  // Mercury benefic alone or with more benefics, malefic with more malefics, a tie decided by the nearest planet.
  function pakshaNature(inp) {
    const el = nrm(inp.lon.mo - inp.lon.su), ben = new Set(['ju', 've']), mal = new Set(['su', 'ma', 'sa']);
    (el < 180 ? ben : mal).add('mo');
    const ms = Math.floor(inp.lon.me / 30), with_ = K7.filter(k => k !== 'me' && Math.floor(inp.lon[k] / 30) === ms);
    const nb = with_.filter(k => ben.has(k)).length, nm = with_.filter(k => mal.has(k)).length;
    if (nb === nm && nb > 0) { const near = with_.sort((a, b) => arc(inp.lon[a], inp.lon.me) - arc(inp.lon[b], inp.lon.me))[0]; (ben.has(near) ? ben : mal).add('me'); }
    else (nm > nb ? mal : ben).add('me');
    return ben;
  }
  // Ahargana: a continuous count of civil days, anchored so that 31 Dec 1951 is day 174 (Raman's base).
  const BASE_JDN = 2434012; // JDN of 1951-12-31
  const ahargana = (jd, tz) => Math.floor(jd + tz / 24 + 0.5) - BASE_JDN + 174;
  const mod7 = x => ((x % 7) + 7) % 7;
  const FROM_TUESDAY = ['ma', 'me', 'ju', 've', 'sa', 'su', 'mo'];
  const WEEKDAY_LORD = ['su', 'mo', 'ma', 'me', 'ju', 've', 'sa'];
  const HORA_ORDER = ['sa', 'ju', 'ma', 'su', 've', 'me', 'mo'];
  const KRANTI = [0, 362 / 60, 703 / 60, 1002 / 60, 1238 / 60, 1388 / 60, 1440 / 60]; // declination at bhuja 0, 15, ... 90
  function kranti(bhuja) { // Lagrange interpolation through Raman's kranti table
    let s = 0;
    for (let i = 0; i < 7; i++) { let t = KRANTI[i]; for (let j = 0; j < 7; j++) if (j !== i) t *= (bhuja - 15 * j) / (15 * i - 15 * j); s += t; }
    return s;
  }
  const DISC = { ma: 9.4, me: 6.6, ju: 190.4, ve: 16.6, sa: 158 };

  function kala(inp) {
    const tz = inp.tz, tob = localHours(inp.jd, tz), sr = localHours(inp.sunrise, tz), ss = localHours(inp.sunset, tz);
    const before = inp.jd < inp.sunrise, after = inp.jd >= inp.sunset;
    const z = () => per(() => 0);
    // nathonnatha: hours from the nearest solar midnight (midpoint of a sunset and the next sunrise), 5 virupas an hour
    const m1 = (inp.prevSunset + inp.sunrise) / 2, m2 = (inp.sunset + inp.nextSunrise) / 2;
    const unnata = Math.min(60, Math.min(Math.abs(inp.jd - m1), Math.abs(inp.jd - m2)) * 24 * 5);
    const nath = per(k => k === 'me' ? 60 : ['su', 'ju', 've'].includes(k) ? unnata : 60 - unnata);
    // paksha
    let el = nrm(inp.lon.mo - inp.lon.su); if (el > 180) el = 360 - el;
    const ben = pakshaNature(inp), pk = el / 3;
    const paksha = per(k => (ben.has(k) ? pk : 60 - pk) * (k === 'mo' ? 2 : 1));
    // tribhaga
    const tri = z(); tri.ju = 60;
    if (!before && !after) { const third = (inp.sunset - inp.sunrise) / 3, i = Math.floor((inp.jd - inp.sunrise) / third); tri[['me', 'su', 'sa'][Math.min(i, 2)]] = 60; }
    else { const s0 = before ? inp.prevSunset : inp.sunset, s1 = before ? inp.sunrise : inp.nextSunrise, i = Math.floor((inp.jd - s0) / ((s1 - s0) / 3)); tri[['mo', 've', 'ma'][Math.min(i, 2)]] = 60; }
    // abda, masa, vara from the ahargana; hora from hours since sunrise
    const ah = ahargana(inp.jd, tz);
    const abda = z(); abda[FROM_TUESDAY[mod7(Math.floor(ah / 360) * 3 + 1)]] = 15;
    const masa = z(); masa[FROM_TUESDAY[mod7(Math.floor(ah / 30) * 2 + 1)]] = 30;
    const vara = z(); vara[WEEKDAY_LORD[inp.weekdayAtSunrise]] = 45;
    const hora = z(); { const start = before ? inp.prevSunrise : inp.sunrise, n = Math.floor((inp.jd - start) * 24); hora[HORA_ORDER[(HORA_ORDER.indexOf(WEEKDAY_LORD[inp.weekdayAtSunrise]) + n) % 7]] = 60; }
    // ayana: Raman's kranti table on the tropical longitude
    const ayana = per(k => {
      const t = nrm(inp.lon[k] + inp.c.ayanamsa), north = t < 180;
      const b = t <= 90 ? t : t <= 180 ? 180 - t : t <= 270 ? t - 180 : 360 - t;
      const sign = k === 'me' ? 1 : north ? (['su', 'ma', 'ju', 've'].includes(k) ? 1 : -1) : (['mo', 'sa'].includes(k) ? 1 : -1);
      return (24 + sign * kranti(b)) * 1.25 * (k === 'su' ? 2 : 1);
    });
    const parts = { nathonnatha: nath, paksha, tribhaga: tri, abda, masa, vara, hora, ayana, yuddha: z() };
    // yuddha: two of Mars..Saturn within 1 degree; difference of their strengths over the difference of disc diameters
    const war = ['ma', 'me', 'ju', 've', 'sa'], pairs = [];
    for (let i = 0; i < 5; i++) for (let j = i + 1; j < 5; j++) { const d = arc(inp.lon[war[i]], inp.lon[war[j]]); if (d < 1) pairs.push([d, war[i], war[j]]); }
    if (pairs.length) {
      const [, a, b] = pairs.sort((x, y) => x[0] - y[0])[0], st = sthana(inp), dg = dig(inp);
      const sum = k => st[k].total + dg[k].total + nath[k] + paksha[k] + tri[k] + hora[k];
      const yb = Math.abs(sum(a) - sum(b)) / Math.abs(DISC[a] - DISC[b]);
      parts.yuddha[a] = yb; parts.yuddha[b] = -yb;
    }
    return pack(parts);
  }

  /* ---------- chesta bala ---------- */
  // Chesta kendra = sighrochcha - (mean + true longitude) / 2, folded to 0..180, divided by 3.
  // Mars, Jupiter, Saturn: sighrochcha is the Sun's mean longitude. Mercury, Venus: the planet's own heliocentric
  // mean longitude is the sighrochcha and the Sun's mean longitude stands for the mean planet.
  // Sun and Moon (BPHS): the Sun's chesta is its ayana bala and the Moon's its paksha bala, taken before the
  // doubling kala bala gives them, so chesta stays within 0..60. PyJHora gives both 0; docs/METHOD.md notes this.
  function chesta(inp) {
    const ml = J.meanLon(inp.jd), ay = inp.c.ayanamsa, sid = k => nrm(ml[k] - ay), kb = kala(inp);
    const ch = per(k => {
      if (k === 'su') return kb.su.parts.ayana / 2;
      if (k === 'mo') return kb.mo.parts.paksha / 2;
      const inner = k === 'me' || k === 've', sig = inner ? sid(k) : sid('su'), mean = inner ? sid('su') : sid(k);
      const t = inp.lon[k], avg = Math.abs(t - mean) > 180 ? nrm((t + mean + 360) / 2) : (t + mean) / 2;
      return arc(sig, avg) / 3;
    });
    return pack({ chesta: ch });
  }

  /* ---------- drik bala ---------- */
  // Drishti value (virupas) of an aspect at angle a = aspected - aspecting, with the special aspects added
  // (Mars 4th/8th, Jupiter 5th/9th, Saturn 3rd/10th reach 60).
  function drishti(a, by) {
    a = nrm(a);
    let v = a < 30 ? 0 : a < 60 ? (a - 30) / 2 : a < 90 ? a - 45 : a < 120 ? (120 - a) / 2 + 30 : a < 150 ? 150 - a : a < 180 ? 2 * (a - 150) : a < 300 ? (300 - a) / 2 : 0;
    if (by === 'ma' && ((a >= 90 && a < 120) || (a >= 210 && a < 240))) v += 15;
    if (by === 'ju' && ((a >= 120 && a < 150) || (a >= 240 && a < 270))) v += 30;
    if (by === 'sa' && ((a >= 60 && a < 90) || (a >= 270 && a < 300))) v += 45;
    return v;
  }
  // a quarter of (benefic aspects - malefic aspects) received
  function drik(inp) {
    const ben = pakshaNature(inp);
    return pack({ drik: per(k => K7.filter(j => j !== k).reduce((s, j) => s + (ben.has(j) ? 1 : -1) * drishti(inp.lon[k] - inp.lon[j], j), 0) / 4) });
  }

  /* ---------- totals ---------- */
  const REQUIRED = { su: 5, mo: 6, ma: 5, me: 7, ju: 6.5, ve: 5.5, sa: 5 }; // rupas (PyJHora const.shad_bala_factors)
  const r2 = x => Math.round(x * 100) / 100;
  const asInput = x => x && x.P ? input(x) : x;
  function shadbala(x) {
    const inp = asInput(x), st = sthana(inp), dg = dig(inp), kb = kala(inp), ch = chesta(inp), nb = naisargika(), dk = drik(inp);
    return per(k => {
      const parts = { sthana: st[k].total, dig: dg[k].total, kala: kb[k].total, chesta: ch[k].total, naisargika: nb[k].total, drik: dk[k].total };
      const virupas = Object.values(parts).reduce((a, b) => a + b, 0), rupas = virupas / 60;
      return { parts, virupas, rupas, required: REQUIRED[k], ratio: r2(rupas / REQUIRED[k]) };
    });
  }

  /* ---------- bhavabala ---------- */
  // Bhava madhya by Sripati: ascendant, IC, descendant and MC, with each quadrant trisected.
  // House sign = sign of its madhya (Raman). Dig: by the madhya's sign kind, strongest in one house, 10 less per house away.
  function sripati(asc, mc) {
    const m = new Array(12); m[0] = asc; m[3] = nrm(mc + 180); m[6] = nrm(asc + 180); m[9] = mc;
    for (const a of [0, 3, 6, 9]) { const A = m[a], d = nrm(m[(a + 3) % 12] - A) / 3; m[a + 1] = nrm(A + d); m[a + 2] = nrm(A + 2 * d); }
    return m;
  }
  function bhavaKind(l) {
    const s = Math.floor(l / 30), d = l % 30;
    if (s === 8) return d < 15 ? 1 : 10;
    if (s === 9) return d < 15 ? 10 : 4;
    if ([2, 5, 6, 10].includes(s)) return 1;   // human
    if ([3, 11].includes(s)) return 4;         // watery
    if (s === 7) return 7;                     // insect
    return 10;                                 // four-footed: Aries, Taurus, Leo
  }
  function bhavabala(x) {
    const inp = asInput(x), sb = shadbala(inp), ben = pakshaNature(inp), madhya = sripati(inp.asc, inp.mc);
    return Array.from({ length: 12 }, (_, i) => {
      const m = madhya[i], h = i + 1, strong = bhavaKind(m), d = Math.min(Math.abs(h - strong), 12 - Math.abs(h - strong));
      const parts = {
        adhipati: sb[J.LORD[Math.floor(m / 30)]].virupas,
        dig: 60 - 10 * d,
        drishti: K7.reduce((s, j) => s + (ben.has(j) ? 1 : -1) * drishti(m - inp.lon[j], j), 0) / 4,
      };
      const virupas = parts.adhipati + parts.dig + parts.drishti, rupas = virupas / 60;
      return { house: h, madhya: m, sign: Math.floor(m / 30), parts, virupas, rupas, ratio: r2(rupas / 7) };
    });
  }

  const api = { ahargana, K7, REQUIRED, nature: pakshaNature, sripati, input, sunTimes, sunAlt, varga, sthana, dig, naisargika, compound, kala, chesta, drishti, drik, shadbala, bhavabala };
  if (typeof module !== 'undefined') module.exports = api; else root.Jy = Object.assign(root.Jy || {}, { strength: api });
})(this);
