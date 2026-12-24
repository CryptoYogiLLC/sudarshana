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

const THEMES = ['', 'Self, body, vitality', 'Wealth, family, speech', 'Courage, siblings, effort', 'Home, mother, comfort',
  'Children, intellect, merit', 'Enemies, illness, service, debt', 'Partner, marriage, trade', 'Longevity, crises, hidden matters',
  'Fortune, dharma, father, teachers', 'Career, action, status', 'Gains, income, networks', 'Loss, expense, release, foreign lands'];
const plain = s => s.replace(/\[\[(\d+)\]\]/g, '$1');

test('brief groups houses by how many frames agree, and names the running year', () => {
  const m = R.meter(sd), d = R.delivery(c, sd, S.shadbala(c), S.bhavabala(c));
  const b = R.brief(m, d, 17.3); // 17 years old: year 18 of life, house 6
  assert.deepEqual(b.clearest, { support: [6, 11], pressure: [1, 8, 10, 12] });
  assert.deepEqual(b.leaning, { support: [3], pressure: [4, 5, 7, 9] });
  assert.deepEqual(b.delivery, d.filter(x => x.note).map(x => ({ h: x.h, note: x.note })));
  assert.ok(b.delivery.some(x => x.h === 6 && x.note === 'strong agreement, weak delivery'));
  assert.deepEqual(b.year, { yearNo: 18, yh: 6, side: 'support', n: 3 });
  assert.deepEqual(R.brief(m, d, 0).year, { yearNo: 1, yh: 1, side: 'pressure', n: 3 });
  assert.deepEqual(R.brief(m, d, 1.5).year, { yearNo: 2, yh: 2, side: null, n: 1 }); // house 2: 1 of 3, background
  assert.equal(R.brief(m, d, null).year, null);
});

test('briefText says it in plain words, house numbers marked for linking', () => {
  const m = R.meter(sd), d = R.delivery(c, sd, S.shadbala(c), S.bhavabala(c));
  const lines = R.briefText(R.brief(m, d, 17.3), THEMES), txt = lines.map(plain);
  assert.equal(txt[0], 'Clearest strengths: houses 6 (enemies, illness, service, debt) and 11 (gains, income, networks), supported from all three frames.');
  assert.equal(txt[1], 'Needs the most care: houses 1 (self, body, vitality), 8 (longevity, crises, hidden matters), 10 (career, action, status) and 12 (loss, expense, release, foreign lands), under pressure from all three frames.');
  assert.equal(txt[2], 'Leaning to support, 2 of 3 frames: house 3 (courage).');
  assert.equal(txt[3], 'Leaning to pressure, 2 of 3 frames: houses 4 (home), 5 (children), 7 (partner) and 9 (fortune).');
  assert.ok(txt.some(t => t.startsWith('Strong agreement, weak delivery: house 6.')), txt.join('\n'));
  assert.equal(txt[txt.length - 1], 'This year, year 18 of life, belongs to house 6 in the Sudarshana cycle: all three frames support it, so its themes come forward now.');
  assert.ok(lines[0].includes('[[6]]') && lines[0].includes('[[11]]'), 'house numbers are marked');
  // nothing at 3 of 3 and no year: say so plainly
  const empty = R.briefText({ clearest: { support: [], pressure: [] }, leaning: { support: [], pressure: [] }, delivery: [], year: null }, THEMES);
  assert.deepEqual(empty.map(plain), ['No house has all three frames on one side: read the 2 of 3 rows in the table first.']);
});

const deliv = () => R.delivery(c, sd, S.shadbala(c), S.bhavabala(c));

test('every reason in a score names its planet and kind, so it can be drawn', () => {
  for (const x of sd.houses) for (const p of x.per) for (const i of p.items) {
    assert.ok(J.ORDER.includes(i.k), i.why);
    assert.ok(['occupies', 'aspects', 'lord-place', 'lord-dignity'].includes(i.type), i.why);
  }
});

test('story puts a house in words: agreement, meaning, and a reason for every point of every score', () => {
  const s6 = R.story(sd, deliv(), 6, THEMES);
  assert.equal(s6.side, 'support'); assert.equal(s6.n, 3);
  assert.equal(s6.headline, 'All three starting points support this house.');
  assert.match(s6.meaning, /rivals|obstacles/i);
  assert.equal(s6.delivery.note, 'strong agreement, weak delivery');
  assert.deepEqual(s6.frames.map(x => x.frame), ['lagna', 'chandra', 'surya']);
  const lag = s6.frames[0];
  assert.equal(lag.score, 2);
  assert.equal(lag.reasons[0].title, 'Saturn sits here');
  assert.match(lag.reasons[0].detail, /3, 6 and 11/); // why a malefic helps in house 6
  assert.equal(lag.reasons[1].title, 'Its lord, Mercury, is in house 9');
  assert.ok(R.story(sd, deliv(), 7, THEMES).frames[2].reasons.some(x => x.title === 'The Sun looks at this house'));
  assert.equal(R.story(sd, deliv(), 8, THEMES).headline, 'All three starting points put pressure on this house.');
  assert.equal(R.story(sd, deliv(), 3, THEMES).headline, 'Two of the three starting points support this house; the third puts pressure on it.');
  assert.equal(R.story(sd, deliv(), 4, THEMES).headline, 'Two of the three starting points put pressure on this house; the third is neutral.');
  const s2 = R.story(sd, deliv(), 2, THEMES); // 1 of 3: no strong theme
  assert.equal(s2.side, null); assert.match(s2.headline, /do not agree/);
  for (const f of FX) {
    const cc = J.chart(f.b), s = J.sudarshana(cc, OPT), d = R.delivery(cc, s, S.shadbala(cc), S.bhavabala(cc));
    for (let h = 1; h <= 12; h++) {
      const t = R.story(s, d, h, THEMES);
      assert.ok(t.meaning.length > 30 && !/undefined/.test(JSON.stringify(t)), `house ${h}`);
      t.frames.forEach((fr, i) => {
        assert.equal(fr.reasons.length, s.houses[h - 1].per[i].items.length);
        assert.equal(fr.reasons.reduce((a, r) => a + r.v, 0), fr.score);
        for (const r of fr.reasons) assert.ok(r.title && r.detail.length > 40, r.title);
      });
    }
  }
});

const V = require('../vimshottari.js');
const all = [B0, ...FX.map(f => f.b)].map(b => { const cc = J.chart(b), s = J.sudarshana(cc, OPT), bb = S.bhavabala(cc); return { cc, s, bb, d: R.delivery(cc, s, S.shadbala(cc), bb), v: V.periods(cc, { levels: 2 }) }; });

test('lifeYears: every year has its house, colour side and period, and marks years both clocks share', () => {
  for (const { cc, s, v } of all) {
    const ys = R.lifeYears(cc, s, v, OPT), m = R.meter(s);
    assert.equal(ys.length, 108);
    ys.forEach((y, age) => {
      const mid = cc.jd + (age + .5) * 365.2425, D = J.dasha(cc, mid);
      assert.equal(y.age, age); assert.equal(y.yh, D.yh); assert.ok(Math.abs(y.start - D.start) < 1e-6);
      const { support, pressure } = m[y.yh - 1], side = support >= 2 && support > pressure ? 'support' : pressure >= 2 && pressure > support ? 'pressure' : null;
      assert.equal(y.side, side); const at = V.at(v, mid), last = v.maha[v.maha.length - 1].end;
      assert.equal(y.lord, at ? at.maha : null);
      const touched = y.lord ? R.periodLink(cc, s, y.lord, y.yh, OPT).frames.filter(f => f.ways.length).length : 0;
      assert.equal(y.both, !!side && touched >= 2, `age ${age}`);
      if (y.end <= last) assert.ok(Math.abs(y.parts.reduce((a, p) => a + p.width, 0) - 1) < 1e-6, 'the period strip fills the year');
    });
  }
});

test('yearStory says in words what the year ribbon shows', () => {
  for (const { cc, s, d, v } of all) R.lifeYears(cc, s, v, OPT).forEach((y, age) => {
    const t = R.yearStory(cc, s, d, v, age + .5, THEMES, OPT);
    assert.equal(t.title, `Age ${age}: house ${y.yh}’s year`); assert.equal(t.both, y.both);
    assert.ok(t.meaning.length > 30 && t.period.length > 40); if (y.lord && V.at(v, cc.jd + (age + .5) * 365.2425)) assert.ok(t.period.includes(J.PL[y.lord].en) && t.links.length >= 1);
    assert.equal(/point to the same house/.test(t.together), y.both);
    assert.ok(!/undefined|NaN|null/.test(JSON.stringify(Object.values(t).filter(x => x !== null))), JSON.stringify(t));
  });
  const t = R.yearStory(all[0].cc, all[0].s, all[0].d, all[0].v, 5.5, THEMES, OPT);
  assert.match(t.meaning, /rivals/); assert.match(t.headline, /All three/);
});

test('strengthMap places every house once, in the zone its colour and strength say, in words', () => {
  for (const { s, d, bb } of all) {
    const M = R.strengthMap(s, d, bb, THEMES), m = R.meter(s);
    assert.equal(M.points.length, 12);
    assert.deepEqual(M.zones.flatMap(z => z.houses).sort((a, b) => a - b), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    for (const p of M.points) {
      assert.equal(p.ratio, bb[p.h - 1].ratio);
      const { support, pressure } = m[p.h - 1];
      assert.equal(p.level, support >= 2 && support > pressure ? support : pressure >= 2 && pressure > support ? -pressure : 0);
      assert.equal(p.zone, p.level > 0 ? (p.ratio >= 1 ? 'carried' : 'promised') : p.level < 0 ? (p.ratio >= 1 ? 'sturdy' : 'care') : 'quiet');
      assert.ok(M.zones.find(z => z.key === p.zone).houses.includes(p.h));
      assert.ok(p.words.includes(`house ${p.h}`) || p.words.includes(`House ${p.h}`)); assert.ok(!/undefined|NaN/.test(p.words));
      if (d[p.h - 1].note === 'strong agreement, weak delivery' && p.ratio >= 1) assert.match(p.words, /planets/); // says why a strong house still falls short
    }
  }
});

test('periodReading follows BPHS 46 and 47: years, both sides, and only the conditions this chart meets', () => {
  const YEARS = { su: 6, mo: 10, ma: 7, ra: 18, ju: 16, sa: 19, me: 17, ke: 7, ve: 20 }, P = R.PERIODS;
  assert.deepEqual(Object.fromEntries(Object.keys(P).map(k => [k, P[k].years])), YEARS);
  // BPHS 47: houses from the Lagna named for a favourable and an unfavourable period
  const GOOD = { su: [1, 4, 7, 10, 11], mo: [1, 4, 5, 7, 9, 10, 11], ma: [1, 2, 3, 4, 7, 10, 11], ra: [1, 3, 4, 7, 10, 11], ju: [5, 9, 10], sa: [3, 11], me: [5, 9, 11], ke: [1, 3, 4, 5, 6, 7, 9, 10, 11], ve: [1, 4, 5, 7, 9, 10] };
  const HARD = { su: [6, 8, 12], mo: [6, 8, 12], ma: [6, 8, 12], ra: [8, 12], ju: [6, 8], sa: [6, 8, 12], me: [6, 8, 12], ke: [2, 8, 12], ve: [6, 8, 12] };
  for (const { cc } of all) for (const k of Object.keys(P)) {
    const r = R.periodReading(cc, k), h = J.house(cc.lagna, cc.P[k].sign), joined = s => r[s].join(' ');
    assert.equal(/house \d/.test(joined('helps')), GOOD[k].includes(h), `${k} in ${h}`);
    assert.equal(/house \d/.test(joined('hinders')), HARD[k].includes(h), `${k} in ${h}`);
    const sign = cc.P[k].sign, ex = { su: 0, mo: 1, ma: 9, me: 5, ju: 3, ve: 11, sa: 6, ra: 1, ke: 7 }[k];
    assert.equal(/exalt/.test(joined('helps')), sign === ex); assert.equal(/debilit/.test(joined('hinders')), sign === (ex + 6) % 12);
    assert.equal(r.lean, r.helps.length && r.hinders.length ? 'mixed' : r.helps.length ? 'favourable' : r.hinders.length ? 'demanding' : 'open');
    assert.ok(r.summary.length > 30 && r.well.length > 30 && r.hard.length > 30 && r.ask.endsWith('?') && /^47\.\d/.test(r.verses));
    assert.ok(!/undefined|NaN/.test(JSON.stringify(r)) && !/disease|cancer|cure/i.test(JSON.stringify(r).replaceAll('Karka (Cancer)', 'Karka')));
  }
});

test('BODY gives each text its own nine places and never a chakra ruler', () => {
  assert.deepEqual(R.BODY.map(b => b.id), ['garuda', 'yogini']);
  const at = Object.fromEntries(R.BODY.map(b => [b.id, b.at]));
  for (const b of R.BODY) { assert.equal(Object.keys(b.at).length, 9); assert.ok(b.source && b.verses && b.note); }
  assert.match(at.garuda.me[1], /heart/); assert.match(at.yogini.ve[1], /heart/); assert.match(at.yogini.ju[1], /throat/);
  for (const t of ['garuda', 'yogini']) { assert.match(at[t].sa[1], /navel/); assert.match(at[t].ma[1], /eyes/); assert.match(at[t].ra[1], /mouth/); assert.match(at[t].ke[1], /base/); }
});
