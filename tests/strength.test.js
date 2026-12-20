const test = require('node:test'), assert = require('node:assert');
const J = require('../engine.js'), S = require('../strength.js');
const FX = require('./fixtures/strength.json').charts;
const K7 = ['su', 'mo', 'ma', 'me', 'ju', 've', 'sa'];
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: got ${a}, want ${b} (±${tol})`);

// Chart from this page's engine, with PyJHora's own longitudes swapped in, so formulas are tested
// apart from ephemeris error.
function oracleInput(f) {
  const c = J.chart(f.b);
  for (const k of J.ORDER) { c.P[k].lon = f.lon[k]; c.P[k].sign = Math.floor(f.lon[k] / 30); c.P[k].deg = f.lon[k] % 30; }
  c.asc = f.asc; c.lagna = Math.floor(f.asc / 30);
  return S.input(c);
}

test('naisargika is fixed', () => {
  const n = S.naisargika();
  assert.deepEqual(K7.map(k => n[k].total), [60, 51.43, 17.14, 25.71, 34.29, 42.86, 8.57]);
});

test('sample chart dig bala', () => {
  const d = S.dig(oracleInput(FX[0]));
  [52.26, 13.49, 8.6, 24.94, 36.34, 9.38, 49.58].forEach((v, i) => near(d[K7[i]].total, v, 0.3, K7[i]));
});

test('varga signs', () => {
  assert.equal(S.varga(0.5, 9), 0); assert.equal(S.varga(29.9, 9), 8);
  assert.equal(S.varga(3.4, 30), 0); assert.equal(S.varga(30 + 3, 30), 1);
  assert.equal(S.varga(15.5, 2), 3); assert.equal(S.varga(30 + 1, 2), 3);
  assert.equal(S.varga(12, 3), 4); assert.equal(S.varga(30 + 1, 7), 7);
  for (const f of FX) for (const k of J.ORDER) assert.equal(S.varga(f.lon[k], 9), f.d9[k], `d9 ${k}`);
});

test('sunrise and sunset match the oracle within 2 minutes', () => {
  for (const f of FX) {
    const t = S.sunTimes(J.chart(f.b).jd, f.b.lat, f.b.lon, f.b.tz);
    near(t.sunrise, f.sunriseUT, 2 / 1440, 'sunrise'); near(t.sunset, f.sunsetUT, 2 / 1440, 'sunset');
  }
});

test('sthana bala parts match the oracle', () => {
  for (const [i, f] of FX.entries()) {
    const s = S.sthana(oracleInput(f));
    K7.forEach((k, p) => {
      for (const part of ['uchcha', 'saptavargaja', 'ojayugma', 'kendra', 'drekkana']) near(s[k].parts[part], f.sthana[part][p], 1, `chart ${i} ${k} ${part}`);
      near(s[k].total, f.sthana.total[p], 1.5, `chart ${i} ${k} sthana`);
    });
  }
});

// PyJHora departs from the classical rules for three kala parts (ledger rulings, Task 3):
// paksha (it does not fold the Sun-Moon elongation past 180 degrees), hora (a non-classical
// hora count) and yuddha (it applies war at any separation). Those are compared only where
// PyJHora agrees with the classical rule, and the totals are compared without them.
const DISPUTED = ['paksha', 'hora', 'yuddha'];
// PyJHora also drops the sign of solar midnight (it takes |midpoint - 12h|), so where midnight falls before 00:00 its
// nathonnatha is off by 10 virupas per hour of that gap; those cells are compared without nathonnatha (ruling, final fix).
const lh = (jd, tz) => ((jd + tz / 24 + 0.5) % 1) * 24;
const nathDisputed = f => { const inp = oracleInput(f); return (lh(inp.prevSunset, f.b.tz) - 24 + lh(inp.sunrise, f.b.tz)) / 2 < 0; };
const arc = (a, b) => { const x = Math.abs(a - b) % 360; return x > 180 ? 360 - x : x; };
test('kala bala parts match the oracle', () => {
  const PARTS = ['tribhaga', 'abda', 'masa', 'vara', 'ayana'];
  for (const [i, f] of FX.entries()) {
    const kb = S.kala(oracleInput(f));
    const pakshaOk = Math.abs(f.lon.su - f.lon.mo) <= 180;
    const warring = K7.filter((k, p) => f.kala.yuddha[p] !== 0);
    const yuddhaOk = warring.length === 0 || arc(f.lon[warring[0]], f.lon[warring[1]]) <= 1;
    K7.forEach((k, p) => {
      for (const part of PARTS) near(kb[k].parts[part], f.kala[part][p], 1, `chart ${i} ${k} ${part}`);
      if (pakshaOk) near(kb[k].parts.paksha, f.kala.paksha[p], 1, `chart ${i} ${k} paksha`);
      if (!nathDisputed(f)) near(kb[k].parts.nathonnatha, f.kala.nathonnatha[p], 1, `chart ${i} ${k} nathonnatha`);
      if (yuddhaOk) near(kb[k].parts.yuddha, f.kala.yuddha[p], 1, `chart ${i} ${k} yuddha`);
      const nd = nathDisputed(f);
      const ours = kb[k].total - DISPUTED.reduce((s, d) => s + kb[k].parts[d], 0) - (nd ? kb[k].parts.nathonnatha : 0);
      const theirs = f.kala.total[p] - DISPUTED.reduce((s, d) => s + f.kala[d][p], 0) - (nd ? f.kala.nathonnatha[p] : 0);
      near(ours, theirs, 2, `chart ${i} ${k} kala without disputed parts`);
    });
  }
});

test('classical paksha folds the elongation: waning Moon gives benefics less', () => {
  // elongation 300 degrees folds to 60: benefic paksha 60/3 = 20, malefic 60 - 20 = 40
  const f = FX.find(f => Math.abs(f.lon.su - f.lon.mo) > 180);
  const kb = S.kala(oracleInput(f));
  const el = arc(f.lon.mo, f.lon.su), ben = el / 3;
  near(kb.ju.parts.paksha, ben, 0.01, 'ju benefic');
  near(kb.sa.parts.paksha, 60 - ben, 0.01, 'sa malefic');
  K7.forEach(k => assert.ok(kb[k].parts.paksha >= 0 && kb[k].parts.paksha <= 120, k));
});

test('classical hora: weekday lord rules the first hora after sunrise', () => {
  // sample chart: Tuesday, 14:00 IST, about 6.8 hours after sunrise -> 7th hora
  // Ma, Su, Ve, Me, Mo, Sa, Ju -> Jupiter
  const kb = S.kala(oracleInput(FX[0]));
  K7.forEach(k => assert.equal(kb[k].parts.hora, k === 'ju' ? 60 : 0, k));
});

test('classical yuddha: no planetary war beyond one degree', () => {
  for (const f of FX) {
    const kb = S.kala(oracleInput(f));
    const any = K7.some(k => kb[k].parts.yuddha !== 0);
    if (!any) continue;
    const w = K7.filter(k => kb[k].parts.yuddha !== 0 && !['su', 'mo'].includes(k));
    assert.equal(w.length, 2);
    assert.ok(arc(f.lon[w[0]], f.lon[w[1]]) <= 1);
  }
});

test('sample chart kala totals', () => {
  const kb = S.kala(oracleInput(FX[0]));
  const f = FX[0];
  [210.4, 93.52, 141.19, 156.81, 175.8, 87.97, 79.26].forEach((v, i) => {
    const k = K7[i];
    const ours = kb[k].total - DISPUTED.reduce((s, d) => s + kb[k].parts[d], 0);
    const theirs = v - DISPUTED.reduce((s, d) => s + f.kala[d][i], 0);
    near(ours, theirs, 2, k);
  });
});

/* ---------- Task 4: chesta, drik, totals, bhavabala ---------- */
// Disputed against PyJHora (ledger rulings, Tasks 3-4): kala paksha/hora/yuddha; chesta where PyJHora's
// unfolded chesta kendra passes 180 degrees (it then gives more than 60) or its average of true and mean
// longitude wraps past 0 degrees; dig bala where PyJHora gives more than its 60 maximum.
function chestaDisputed(f, p) {
  // Sun and Moon: BPHS chesta (ayana and paksha bala) against PyJHora's 0
  const k = K7[p]; if (p < 2) return true; if (f.chesta[p] > 60) return true;
  const ml = J.meanLon(J.chart(f.b).jd), ay = J.chart(f.b).ayanamsa, mean = J.nrm(ml[k === 'me' || k === 've' ? 'su' : k] - ay);
  return Math.abs(f.lon[k] - mean) > 180;
}
function disputed(kb, ch, k, f, p, dg) {
  let d = DISPUTED.reduce((s, x) => s + kb[k].parts[x], 0);
  if (chestaDisputed(f, p)) d += ch[k].total;
  if (f.dig[p] > 60) d += dg[k].total;
  if (nathDisputed(f)) d += kb[k].parts.nathonnatha;
  return d;
}
function oracleDisputed(f, p) {
  let d = DISPUTED.reduce((s, x) => s + f.kala[x][p], 0);
  if (chestaDisputed(f, p)) d += f.chesta[p];
  if (f.dig[p] > 60) d += f.dig[p];
  if (nathDisputed(f)) d += f.kala.nathonnatha[p];
  return d;
}

test('chesta bala: Sun its ayana bala and Moon its paksha bala (BPHS); others match the oracle', () => {
  for (const [i, f] of FX.entries()) {
    const inp = oracleInput(f), ch = S.chesta(inp), kb = S.kala(inp);
    // the undoubled values: kala doubles the Sun's ayana and the Moon's paksha, chesta does not
    near(ch.su.total, kb.su.parts.ayana / 2, 1e-9, `chart ${i} su chesta = ayana`);
    near(ch.mo.total, kb.mo.parts.paksha / 2, 1e-9, `chart ${i} mo chesta = paksha`);
    ['su', 'mo'].forEach(k => assert.ok(ch[k].total >= 0 && ch[k].total <= 60, `chart ${i} ${k} in range`));
    ['ma', 'me', 'ju', 've', 'sa'].forEach(k => {
      const p = K7.indexOf(k);
      assert.ok(ch[k].total >= 0 && ch[k].total <= 60, `chart ${i} ${k} in range`);
      // tolerance 5: PyJHora takes mean longitudes from the Surya Siddhanta; this page uses modern mean elements
      if (!chestaDisputed(f, p)) near(ch[k].total, f.chesta[p], 5, `chart ${i} ${k} chesta`);
    });
  }
});

test('drik bala matches the oracle', () => {
  for (const [i, f] of FX.entries()) {
    const dk = S.drik(oracleInput(f));
    K7.forEach((k, p) => near(dk[k].total, f.drik[p], 3, `chart ${i} ${k} drik`));
  }
});

test('shadbala totals and ratios', () => {
  const REQ = [5, 6, 5, 7, 6.5, 5.5, 5];
  for (const [i, f] of FX.entries()) {
    const inp = oracleInput(f), sb = S.shadbala(inp), kb = S.kala(inp), ch = S.chesta(inp), dg = S.dig(inp);
    K7.forEach((k, p) => {
      const r = sb[k];
      assert.deepEqual(Object.keys(r.parts), ['sthana', 'dig', 'kala', 'chesta', 'naisargika', 'drik']);
      near(r.virupas, Object.values(r.parts).reduce((a, b) => a + b, 0), 1e-9, 'sum');
      near(r.rupas, r.virupas / 60, 1e-9, 'rupas');
      assert.equal(r.required, REQ[p]);
      near(r.ratio, Math.round(r.rupas / REQ[p] * 100) / 100, 1e-9, 'ratio');
      near(r.virupas - disputed(kb, ch, k, f, p, dg), f.virupas[p] - oracleDisputed(f, p), 5, `chart ${i} ${k} total without disputed parts`);
    });
  }
});

test('shadbala end to end with this page\u2019s own ephemeris', () => {
  // This page's positions differ from Swiss Ephemeris by up to about 1 arcminute, so a planet sitting on a
  // divisional-chart boundary can change one varga dignity (a step of up to 30 virupas). Ruling (Task 4):
  // 97% of cells within 0.05, every cell within 0.15.
  let n = 0, close = 0;
  for (const [i, f] of FX.entries()) {
    const c = J.chart(f.b), inp = S.input(c), sb = S.shadbala(c), kb = S.kala(inp), ch = S.chesta(inp), dg = S.dig(inp);
    K7.forEach((k, p) => {
      const ours = (sb[k].virupas - disputed(kb, ch, k, f, p, dg)) / 60 / sb[k].required;
      const theirs = (f.virupas[p] - oracleDisputed(f, p)) / 60 / sb[k].required;
      near(ours, theirs, 0.15, `chart ${i} ${k} ratio without disputed parts`);
      n++; if (Math.abs(ours - theirs) <= 0.05) close++;
    });
  }
  assert.ok(close / n >= 0.97, `${close} of ${n} within 0.05`);
});

test('bhavabala: Sripati madhyas, lord of the madhya sign, dig matches the oracle', () => {
  for (const [i, f] of FX.entries()) {
    const inp = oracleInput(f), bb = S.bhavabala(inp), sb = S.shadbala(inp);
    assert.equal(bb.length, 12);
    near(bb[0].madhya, f.asc, 1e-9, 'house 1 madhya is the ascendant'); near(bb[9].madhya, inp.mc, 1e-9, 'house 10 madhya is the MC');
    bb.forEach((b, h) => {
      assert.equal(b.house, h + 1);
      near(b.parts.adhipati, sb[J.LORD[Math.floor(b.madhya / 30)]].virupas, 1e-9, `chart ${i} house ${h + 1} adhipati`);
      near(b.parts.dig, f.bhava.dig[h], 1e-9, `chart ${i} house ${h + 1} dig`);
      near(b.rupas, b.virupas / 60, 1e-9, 'rupas'); near(b.ratio, Math.round(b.rupas / 7 * 100) / 100, 1e-9, 'ratio');
    });
  }
  // sample by hand: Aries Lagna 11 deg: house 1 Aries (4-footed, strong in the 10th, 3 houses away) = 30
  near(S.bhavabala(oracleInput(FX[0]))[0].parts.dig, 30, 1e-9, 'sample house 1');
});

test('bhavabala drishti: a quarter of benefic minus malefic aspects on the bhava madhya', () => {
  // sample chart, house 7 (madhya = descendant): every planet's drishti on it, benefics added, malefics taken away
  const inp = oracleInput(FX[0]), bb = S.bhavabala(inp), m = J.nrm(inp.asc + 180);
  const ben = S.nature(inp);
  let want = 0; for (const k of K7) want += (ben.has(k) ? 1 : -1) * S.drishti(m - inp.lon[k], k);
  near(bb[6].parts.drishti, want / 4, 1e-9, 'house 7');
  near(S.drishti(90, 'ma'), 60, 1e-9, 'Mars 4th'); near(S.drishti(240, 'ju'), 60, 1e-9, 'Jupiter 9th');
  near(S.drishti(60, 'sa'), 60, 1e-9, 'Saturn 3rd'); near(S.drishti(180, 'su'), 60, 1e-9, '7th');
  near(S.drishti(20, 'su'), 0, 1e-9, 'conjunction');
});

test('ahargana is a continuous day count across the 1951 base', () => {
  const jd = (y, m, d) => J.julian(y, m, d, 6.5);
  assert.equal(S.ahargana(jd(1952, 1, 1), 5.5), 175);
  assert.equal(S.ahargana(jd(1930, 3, 1), 5.5) - S.ahargana(jd(1960, 3, 1), 5.5), Math.round(jd(1930, 3, 1) - jd(1960, 3, 1)));
  assert.equal(S.ahargana(jd(1800, 1, 1), 5.5) - S.ahargana(jd(2000, 1, 1), 5.5), Math.round(jd(1800, 1, 1) - jd(2000, 1, 1)));
});

test('nathonnatha stays within 0..60 and measures distance from the nearest solar midnight', () => {
  const k = b => S.kala(S.input(J.chart(b)));
  const paris = k({ y: 1990, m: 7, d: 15, hour: 1, tz: 2, lat: 48.85, lon: 2.35 });
  K7.forEach(p => assert.ok(paris[p].parts.nathonnatha >= 0 && paris[p].parts.nathonnatha <= 60, `paris ${p} ${paris[p].parts.nathonnatha}`));
  assert.ok(paris.su.parts.nathonnatha < 6, 'Paris 01:00 summer time is close to solar midnight (about 01:50)');
  const guw = k({ y: 1990, m: 1, d: 15, hour: 23.5, tz: 5.5, lat: 26.14, lon: 91.74 });
  assert.ok(guw.su.parts.nathonnatha < 1, `Guwahati 23:30 is at solar midnight: ${guw.su.parts.nathonnatha}`);
  for (const f of FX) { const kb = S.kala(oracleInput(f)); K7.forEach(p => assert.ok(kb[p].parts.nathonnatha >= 0 && kb[p].parts.nathonnatha <= 60)); }
});
