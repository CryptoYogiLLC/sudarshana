const test = require('node:test'), assert = require('node:assert');
const fs = require('fs'), path = require('path');
const Places = require('../places.js');
const L = Places.parse(fs.readFileSync(path.join(__dirname, '../data/places.txt'), 'utf8'));
const { search, zoneAt, offsetFor } = Places;

test('parse reads every row with numbers', () => {
  assert.ok(L.length > 100000);
  const m = L.find(x => x.name === 'Mumbai');
  assert.deepEqual(Object.keys(m), ['name', 'ascii', 'alt', 'cc', 'admin', 'lat', 'lon', 'pop']);
  assert.equal(typeof m.lat, 'number'); assert.equal(typeof m.pop, 'number'); assert.ok(m.alt.includes('bombay'));
});
test('finds big places first', () => { assert.equal(search(L, 'delhi')[0].cc, 'IN'); assert.equal(search(L, 'london')[0].cc, 'GB'); });
test('same names show both countries', () => { const r = search(L, 'hyderabad'); assert.ok(r.some(x => x.cc === 'IN') && r.some(x => x.cc === 'PK')); });
test('springfield lists several, largest first', () => {
  const r = search(L, 'springfield'); assert.ok(r.length >= 5);
  for (let i = 1; i < r.length; i++) assert.ok(r[i - 1].pop >= r[i].pop);
});
test('diacritics folded', () => { assert.equal(search(L, 'goteborg')[0].name, 'Göteborg'); assert.equal(search(L, 'munchen')[0].cc, 'DE'); });
test('alternate names', () => { assert.ok(search(L, 'bombay').some(x => x.name === 'Mumbai')); assert.ok(search(L, 'Madras')[0].name === 'Chennai'); });
test('exact before prefix before substring; limit respected', () => {
  const r = search(L, 'pune'); assert.equal(r[0].name, 'Pune');
  assert.equal(search(L, 'san', 3).length, 3);
  assert.deepEqual(search(L, ''), []); assert.deepEqual(search(L, '  '), []);
});
test('zone lookup', () => { assert.equal(zoneAt(28.61, 77.21), 'Asia/Kolkata'); assert.equal(zoneAt(51.5, -0.12), 'Europe/London'); });
test('offsets with history', () => {
  assert.equal(offsetFor('Asia/Kolkata', 2009, 12, 22, 14, 0).offset, 5.5);
  assert.equal(offsetFor('Europe/London', 1990, 6, 15, 6, 30).offset, 1);
  assert.equal(offsetFor('Asia/Kolkata', 1943, 6, 1, 12, 0).offset, 6.5); // wartime time
  const g = offsetFor('America/New_York', 2021, 3, 14, 2, 30); assert.equal(g.status, 'gap'); assert.deepEqual(g.alternatives.sort((a, b) => a - b), [-5, -4]);
  const o = offsetFor('America/New_York', 2021, 11, 7, 1, 30); assert.equal(o.status, 'overlap'); assert.deepEqual(o.alternatives.sort((a, b) => a - b), [-5, -4]);
  assert.equal(offsetFor('Europe/Paris', 1950, 1, 1, 12, 0).uncertain, true);
  const k = offsetFor('Asia/Kolkata', 2009, 12, 22, 14, 0);
  assert.equal(k.status, 'ok'); assert.equal(k.uncertain, false); assert.equal(k.source, 'time-zone history for Asia/Kolkata'); assert.deepEqual(k.alternatives, []);
});

test('punctuation and saint/st are folded; big prefix matches beat tiny exact ones', () => {
  const dc = x => x.name === 'Washington, D.C.';
  assert.ok(search(L, 'washington').some(dc), 'washington lists Washington, D.C.');
  assert.ok(search(L, 'washington dc').some(dc), 'washington dc');
  assert.ok(search(L, 'st louis').some(x => x.name === 'St. Louis' && x.cc === 'US'), 'st louis');
  assert.ok(search(L, 'saint louis').some(x => x.name === 'St. Louis' && x.cc === 'US'), 'saint louis');
  assert.ok(search(L, 'st petersburg').some(x => x.name === 'Saint Petersburg'), 'st petersburg');
});
