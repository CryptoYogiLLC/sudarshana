const { test } = require('node:test'), assert = require('node:assert');
const J = require('../engine.js'), O = require('../opening.js');
const B = { y: 2009, m: 12, d: 22, hour: 14, tz: 5.5, lat: 28.6139, lon: 77.209 }, OPT = { moon: 'ashtami', nodes: '579' };

test('the wheel on the finger is the chart: every sign, three rings of twelve, all nine planets', () => {
  const c = J.chart(B), sd = J.sudarshana(c, OPT), s = O.chartWheel(J, c, OPT);
  for (const n of J.SIGNS) assert.ok(s.includes(`>${n}</text>`), n);
  assert.equal((s.match(/class="o-planet"/g) || []).length, 9);
  assert.equal((s.match(/class="o-first"/g) || []).length, 3);
  for (let h = 1; h <= 12; h++) assert.equal((s.match(new RegExp(`>${h}</text>`, 'g')) || []).length, 3, `house ${h}`);
  // house 1 of each ring sits on the sign that ring starts from
  const firsts = [...s.matchAll(/class="o-first" cx="([-\d.]+)" cy="([-\d.]+)"/g)].map(m => { const a = Math.atan2(+m[2], +m[1]) * 180 / Math.PI, r = Math.round(Math.hypot(+m[1], +m[2])); return [r, ((Math.round((180 - a) / 30) % 12) + 12) % 12]; });
  assert.deepEqual(Object.fromEntries(firsts), { 66: sd.refs[0].sign, 92: sd.refs[1].sign, 118: sd.refs[2].sign });
  assert.ok(!/NaN|undefined/.test(s));
});
test('planet badges never hide one another', () => {
  const a = O.spread([{ k: 'a', a: 10 }, { k: 'b', a: 11 }, { k: 'c', a: 12 }, { k: 'd', a: 359 }]).map(x => x.a).sort((x, y) => x - y);
  for (let i = 1; i < a.length; i++) assert.ok(a[i] - a[i - 1] > 8.5);
});
test('the names cover the rim, the three rings and the planets', () => {
  for (const n of ['Signs', 'Surya', 'Chandra', 'Lagna', 'Planets']) assert.ok(O.labels().includes(`>${n}</text>`));
});
