const test = require('node:test'), assert = require('node:assert');
const J = require('../engine.js'), F = require('./fixtures/ephem.json');
const arcmin = (a, b) => { let x = Math.abs(a - b) % 360; return (x > 180 ? 360 - x : x) * 60; };

test('positions match Swiss Ephemeris for every ayanamsa', () => {
  for (const { b, r } of F) for (const ay of ['lahiri', 'raman', 'kp']) {
    const c = J.chart(b, { ayanamsa: ay, node: 'mean' });
    assert.ok(arcmin(c.ayanamsa, r[ay].ay) < 0.1, `${ay} ayanamsa`);
    for (const k of ['su', 'me', 've', 'ma', 'ju', 'sa']) assert.ok(arcmin(c.P[k].lon, r[ay][k]) < 4, `${ay} ${k}`);
    assert.ok(arcmin(c.P.mo.lon, r[ay].mo) < 7, `${ay} moon`);
    assert.ok(arcmin(c.P.ra.lon, r[ay].ra) < 1, `${ay} mean node`);
    assert.ok(arcmin(c.asc, r[ay].asc) < 1, `${ay} asc`);
  }
});

test('true node within 4 arcminutes and Ketu opposite', () => {
  for (const { b, r } of F) {
    const c = J.chart(b, { node: 'true' });
    assert.ok(arcmin(c.P.ra.lon, r.lahiri.ra_true) < 4, `true node ${JSON.stringify(b)}`);
    assert.ok(arcmin(c.P.ke.lon, (r.lahiri.ra_true + 180) % 360) < 4);
  }
});

test('defaults unchanged', () => {
  for (const { b } of F.slice(0, 50)) {
    const a = J.chart(b), z = J.chart(b, { ayanamsa: 'lahiri', node: 'mean' });
    for (const k of J.ORDER) assert.equal(a.P[k].lon, z.P[k].lon);
  }
});

test('retrograde flags agree', () => {
  let bad = 0;
  for (const { b, r } of F) { const c = J.chart(b); for (const k in r.lahiri.retro) if (c.P[k].retro !== r.lahiri.retro[k]) bad++; }
  assert.equal(bad, 0);
});
