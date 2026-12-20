const test = require('node:test'), assert = require('node:assert');
const J = require('../engine.js'), V = require('../vimshottari.js');
const VF = require('./fixtures/vim.json'), SF = require('./fixtures/strength.json').charts;
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: got ${a}, want ${b} (±${tol})`);
// chart with the oracle's Moon (Swiss Ephemeris): a 1' Moon error moves a dasha boundary by days
function oracleChart(i) { const c = J.chart(VF.charts[i].b); c.P.mo.lon = SF[i].lon.mo; return c; }

test('lords and years', () => {
  assert.deepEqual(V.LORDS, ['ke', 've', 'su', 'mo', 'ma', 'ra', 'ju', 'sa', 'me']);
  assert.deepEqual(V.LORDS.map(k => V.YEARS[k]), [7, 20, 6, 10, 7, 18, 16, 19, 17]);
  assert.equal(V.YEAR_DAYS, VF.year_days);
});

test('sample chart: Rahu first, Jupiter next as in the oracle', () => {
  const p = V.periods(oracleChart(0), { levels: 2 });
  assert.equal(p.maha[0].lord, 'ra');
  assert.equal(p.balance.lord, 'ra');
  const ju = p.maha.find(m => m.lord === 'ju'), want = VF.charts[0].periods.find(x => x.maha === 'ju' && x.antar === 'ju').startUT;
  near(ju.start, want, 2, 'Jupiter start');
  assert.ok(p.maha[0].start < oracleChart(0).jd && p.balance.years > 0 && p.balance.years < 18);
});

// PyJHora's own antardasha lengths stray from exact proportion by up to 2.4 days and its mahadashas run about 0.0007 year short each
// (rounding inside the oracle; worst drift over 120 years 5.4 days),
// so boundaries are compared within 6 days (ledger ruling, Task 5).
test('every antardasha matches the oracle within 6 days', () => {
  VF.charts.forEach((f, i) => {
    const p = V.periods(oracleChart(i), { levels: 2 }), flat = p.maha.flatMap(m => m.antar.map(a => ({ maha: m.lord, ...a })));
    assert.equal(flat.length, f.periods.length, `chart ${i} count`);
    f.periods.forEach((o, j) => {
      assert.equal(flat[j].maha, o.maha, `chart ${i} #${j} maha`); assert.equal(flat[j].lord, o.antar, `chart ${i} #${j} antar`);
      near(flat[j].start, o.startUT, 6, `chart ${i} #${j} start`); near(flat[j].end, o.endUT, 6, `chart ${i} #${j} end`);
    });
    near(p.maha[8].end - p.maha[0].start, 120 * V.YEAR_DAYS, 1e-6, '120 years');
  });
});

test('at(): balance lord at birth, null before the first start', () => {
  const c = oracleChart(0), p = V.periods(c, { levels: 2 });
  assert.deepEqual(V.at(p, c.jd), { maha: 'ra', antar: p.maha[0].antar.find(a => a.start <= c.jd && c.jd < a.end).lord });
  assert.equal(V.at(p, p.maha[0].start - 1), null);
  assert.equal(V.at(p, p.maha[8].end + 1), null);
});

test('levels: 1 gives mahadashas only', () => {
  const p = V.periods(J.chart(VF.charts[0].b), { levels: 1 });
  assert.equal(p.maha.length, 9); assert.ok(p.maha.every(m => !m.antar));
});
