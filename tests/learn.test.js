const test = require('node:test'), assert = require('node:assert');
const J = require('../engine.js'), S = require('../strength.js'), R = require('../readings.js'), L = require('../learn.js'), Q = L.practice;
const FX = require('./fixtures/strength.json').charts;
const OPT = { moon: 'ashtami', nodes: '579' };
const B0 = { y: 2009, m: 12, d: 22, hour: 14, tz: 5.5, lat: 28.6139, lon: 77.209 };
const SAME = { y: 2024, m: 4, d: 8, hour: 6.2, tz: 5.5, lat: 13.0878, lon: 80.2785 }; // new moon near sunrise: the three 1sts fall together
const ctx = b => { const c = J.chart(b), sd = J.sudarshana(c, OPT); return { c, sd, opt: OPT, meter: R.meter(sd), deliv: R.delivery(c, sd, S.shadbala(c), S.bhavabala(c)) }; };
const NOW = J.dateToJd(new Date(Date.UTC(2026, 11, 22)));
const charts = [B0, SAME, ...FX.map(f => f.b)].map(ctx);
const strip = s => s.replace(/<[^>]+>/g, '');

test('eight lessons in short parts, one idea each', () => {
  assert.deepEqual(L.LESSONS.map(l => l.id), [1, 2, 3, 4, 5, 6, 7, 8].map(n => 'learn-' + n)); // saved progress and links keep their meaning
  for (const x of charts) {
    const f = L.facts(x, { sample: false, jd: NOW });
    for (const l of L.LESSONS) {
      assert.ok(l.beats.length >= 2, l.id); assert.ok(l.task.at < l.beats.length);
      l.beats.forEach((b, i) => {
        const t = strip(b.text(f)), words = t.split(/\s+/).length;
        assert.ok(['rings', 'theme'].includes(b.pic));
        assert.ok(words <= 70, `${l.id} part ${i + 1} is ${words} words: keep it to one idea`);
        for (const s of [t, b.more ? strip(b.more(f)) : '', l.task.prompt(f)]) assert.ok(!/undefined|NaN|null|\bsample\b/.test(s), `${l.id}/${i}: ${s}`);
      });
    }
  }
});

test('lesson facts: the sample keeps its Saturn story, and any chart gets a true one', () => {
  const s = L.facts(charts[0], { sample: true, jd: NOW });
  assert.equal(s.who, 'the sample chart'); assert.equal(s.focus, 'sa'); assert.deepEqual(s.focusHouses, [6, 8, 10]);
  assert.match(strip(L.LESSONS[2].beats[1].text(s)), /Saturn.*Kanya.*6.*8.*10/);
  assert.equal(L.facts(charts[0], { sample: false, jd: NOW }).who, 'your chart');
  const same = L.facts(charts[1], { sample: false, jd: NOW });
  assert.deepEqual([same.lagna, same.moon, same.sun].map(k => k === same.lagna), [true, true, true]);
  assert.match(strip(L.LESSONS[1].beats.at(-1).text(same)), /same sign/);
  for (const x of charts) {
    const f = L.facts(x, { sample: false, jd: NOW });
    assert.deepEqual(f.focusHouses, x.sd.refs.map(r => J.house(r.sign, x.c.P[f.focus].sign)));
    const best = Math.max(...x.meter.map(m => Math.max(m.support, m.pressure)));
    assert.equal(f.top, best);
    assert.ok(f.bright.length > 0 && f.bright.every(h => Math.max(x.meter[h - 1].support, x.meter[h - 1].pressure) === best));
    assert.equal(f.noteHouse, (x.deliv.find(d => d.note) || { h: null }).h);
  }
});

test('every task can be done on every chart, and not before it is tried', () => {
  for (const x of charts) {
    const f = L.facts(x, { sample: false, jd: NOW }), st = { ...x, age: 0.5, dashaOn: true };
    const tryAll = [];
    for (let s = 0; s < 12; s++) { tryAll.push({ type: 'sign', sign: s }); for (let ri = 0; ri < 3; ri++) tryAll.push({ type: 'ring', ri, sign: s }); }
    for (const id of J.ORDER) tryAll.push({ type: 'planet', id });
    for (let h = 1; h <= 12; h++) tryAll.push({ type: 'house', h }, { type: 'why', h });
    for (const l of L.LESSONS) {
      assert.equal(!!l.task.done({ st, ev: [] }, f), false, l.id + ' not done at the start');
      assert.ok(l.task.done({ st: { ...st, age: 5.5 }, ev: tryAll }, f), l.id + ' can be done');
    }
  }
});

test('practice: every answer agrees with the engine, on every chart', () => {
  const kinds = new Set();
  charts.forEach((x, n) => { for (let seed = 1; seed <= 6; seed++) {
    const qs = Q.round(x, Q.random(seed * 100 + n));
    assert.equal(qs.length, 6);
    assert.equal(new Set(qs.map(q => q.prompt)).size, 6, 'no repeated question');
    for (const q of qs) {
      kinds.add(q.kind);
      assert.ok(q.answer >= 0 && q.answer < q.options.length); assert.equal(new Set(q.options).size, q.options.length);
      assert.ok(q.why.length > 40 && !/undefined|NaN/.test(q.prompt + q.why + q.options.join()), q.prompt);
      assert.ok(q.step >= 1 && q.step <= 8);
      const right = q.options[q.answer], g = q.show;
      if (q.kind === 'ring') assert.equal(right, 'House ' + J.house(x.sd.refs[g.ri].sign, x.c.P[g.planet].sign));
      if (q.kind === 'reason') { const it = x.sd.houses[g.house - 1].per[g.ri].items.find(i => i.k === g.planet && i.type === g.type); assert.equal(right, it.v > 0 ? 'It supports the house' : 'It presses on the house'); }
      if (q.kind === 'agree') { const m = x.meter[g.house - 1]; assert.equal(right, m.support >= 2 && m.support > m.pressure ? 'They lean to support' : m.pressure >= 2 && m.pressure > m.support ? 'They lean to pressure' : 'They do not agree'); }
      if (q.kind === 'year') assert.equal(right, 'House ' + J.dasha(x.c, x.c.jd + (g.age + .5) * 365.2425).yh);
    }
  } });
  assert.deepEqual([...kinds].sort(), ['agree', 'reason', 'ring', 'year']);
  assert.deepEqual(Q.round(charts[0], Q.random(7)), Q.round(charts[0], Q.random(7)), 'the same seed gives the same round');
});
