const test = require('node:test'), assert = require('node:assert');
const J = require('../engine.js'), S = require('../strength.js'), R = require('../readings.js');
const FX = require('./fixtures/strength.json').charts;
const OPT = { moon: 'ashtami', nodes: '579' };
const B0 = { y: 2009, m: 12, d: 22, hour: 14, tz: 5.5, lat: 28.6139, lon: 77.209 };
const c = J.chart(B0), sd = J.sudarshana(c, OPT);

test('meter counts frames and labels the larger side', () => {
  const m = R.meter(sd);
  assert.equal(m.length, 12);
  assert.deepEqual(m[5], { h: 6, support: 3, pressure: 0, label: 'support: strongest agreement' });
  assert.equal(m[7].pressure, 3); assert.equal(m[7].label, 'pressure: strongest agreement');
  assert.equal(m[2].label, 'support: stronger');           // house 3: 2 of 3
  assert.equal(m[1].label, 'support: background');         // house 2: 1 of 3, nothing against
  // a tie is mixed (the sample chart has none; plan's "house 2 mixed" corrected, ledger Task 7)
  const tie = R.meter({ houses: [{ h: 1, per: [{ score: 1 }, { score: -1 }, { score: 0 }] }] });
  assert.equal(tie[0].label, 'mixed');
  const none = R.meter({ houses: [{ h: 1, per: [{ score: 0 }, { score: 0 }, { score: 0 }] }] });
  assert.equal(none[0].label, 'mixed');
});

test('wakes lists years whose house has 2 or 3 frames on one side', () => {
  const w = R.wakes(c, sd, 1, 24), ys = w.map(x => x.yearNo);
  for (const y of [6, 11, 18, 23]) assert.ok(ys.includes(y), `year ${y}`);
  assert.ok(!ys.includes(2) && !ys.includes(14), 'house 2 is background only');
  assert.deepEqual(w.find(x => x.yearNo === 18), { yearNo: 18, yh: 6, support: 3, pressure: 0 });
});

test('periodLink: Jupiter aspects the 5th from the Lagna (Leo) from Aquarius', () => {
  const l = R.periodLink(c, sd, 'ju', 5, OPT);
  assert.deepEqual(l.frames.map(f => f.frame), ['lagna', 'chandra', 'surya']);
  assert.deepEqual(l.frames[0].ways, ['aspects']);
  // from the Moon (Aquarius) house 5 is Gemini: Jupiter aspects it (5th from Aquarius)
  assert.deepEqual(l.frames[1].ways, ['aspects']);
  // from the Sun (Sagittarius) house 5 is Aries: Jupiter in Aquarius aspects Gemini, Leo, Libra: none; rules none
  assert.deepEqual(l.frames[2].ways, []);
  // Mars in Cancer rules Aries (house 1 from the Lagna) and aspects Libra, Capricorn, Aquarius, not Aries
  assert.deepEqual(R.periodLink(c, sd, 'ma', 1, OPT).frames[0].ways, ['rules']);
  // Sun, Mercury, Venus occupy Sagittarius = house 1 from the Sun
  assert.deepEqual(R.periodLink(c, sd, 've', 1, OPT).frames[2].ways, ['occupies']);
});

test('sensitivity: near a sign edge the ascendant changes sign', () => {
  // find a time on the sample date with the ascendant at 29.7 degrees of a sign
  let lo = 14, hi = 14 + 2, target;
  const deg = h => J.chart({ ...B0, hour: h }).asc;
  const base = Math.floor(deg(lo) / 30) * 30 + 29.7;
  for (let i = 0; i < 50; i++) { const mid = (lo + hi) / 2, d = J.nrm(deg(mid) - base); if (d > 180) lo = mid; else hi = mid; }
  target = { ...B0, hour: hi };
  assert.ok(Math.abs((J.chart(target).asc % 30) - 29.7) < 0.01);
  const s = R.sensitivity(target, OPT);
  assert.equal(s.nearEdge, true); assert.equal(s.later.changed, true); assert.equal(s.earlier.changed, false);
  assert.equal(s.later.lagnaHousesChanged, true);
  const s0 = R.sensitivity(B0, OPT);
  assert.equal(s0.nearEdge, false); assert.equal(s0.earlier.changed, false); assert.equal(s0.later.changed, false);
  assert.equal(s0.later.ascSign, c.lagna);
});

test('delivery: strong agreement over a weak house gets a note', () => {
  let found = 0;
  for (const f of FX) {
    const cc = J.chart(f.b), s = J.sudarshana(cc, OPT), sb = S.shadbala(cc), bb = S.bhavabala(cc), d = R.delivery(cc, s, sb, bb), m = R.meter(s);
    assert.equal(d.length, 12);
    d.forEach((x, i) => {
      if (m[i].support >= 2 && bb[i].ratio < 1) { assert.equal(x.note, 'strong agreement, weak delivery'); assert.ok(x.why.length > 0); found++; }
      if (x.note === 'weak agreement, strong delivery') assert.ok(m[i].support <= 1 && m[i].pressure <= 1 && bb[i].ratio >= 1.2);
      if (m[i].support < 2 && x.note === 'strong agreement, weak delivery') assert.fail('weak delivery needs support 2+');
    });
  }
  assert.ok(found > 0, 'at least one case in the fixtures');
});
