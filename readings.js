/* Readings drawn from the three frames: an agreement meter, delivery notes from strength, years when a theme
   wakes up, how a Vimshottari lord touches the year's house, and how sensitive the chart is to birth time. */
(function (root) {
  const J = typeof module !== 'undefined' ? require('./engine.js') : root.Jy;
  const FRAMES = ['lagna', 'chandra', 'surya'];
  const STEP = { 1: 'background', 2: 'stronger', 3: 'strongest agreement' };

  function meter(sd) {
    return sd.houses.map(x => {
      const support = x.per.filter(p => p.score > 0).length, pressure = x.per.filter(p => p.score < 0).length;
      const label = support === pressure ? 'mixed' : support > pressure ? `support: ${STEP[support]}` : `pressure: ${STEP[pressure]}`;
      return { h: x.h, support, pressure, label };
    });
  }

  const name = k => J.PL[k].en;
  const fmt = r => r.toFixed(2);
  function delivery(c, sd, sb, bb) {
    const m = meter(sd);
    return sd.houses.map((x, i) => {
      const { support, pressure } = m[i], why = [], bhava = bb[i];
      const lagnaSign = x.per[0].sign, lord = J.LORD[lagnaSign];
      if (support >= 2) {
        const weakBhava = bhava.ratio < 1;
        const people = new Set();
        x.per.forEach(p => {
          if (p.score <= 0) return;
          people.add(J.LORD[p.sign]);
          for (const k of ['su', 'mo', 'ma', 'me', 'ju', 've', 'sa']) if (c.P[k].sign === p.sign) people.add(k);
        });
        const allWeak = [...people].every(k => sb[k].ratio < 1);
        if (weakBhava) why.push(`Bhavabala of house ${x.h} is ${fmt(bhava.ratio)} of the 7-rupa minimum`);
        if (allWeak) why.push(`every planet carrying it (${[...people].map(name).join(', ')}) is below its Shadbala minimum`);
        if (weakBhava || allWeak) return { h: x.h, note: 'strong agreement, weak delivery', why };
      }
      if (support <= 1 && pressure <= 1 && bhava.ratio >= 1.2 && sb[lord].ratio >= 1.2) {
        why.push(`Bhavabala of house ${x.h} is ${fmt(bhava.ratio)} of the minimum`, `its lord ${name(lord)} has Shadbala ${fmt(sb[lord].ratio)} of the minimum`);
        return { h: x.h, note: 'weak agreement, strong delivery', why };
      }
      return { h: x.h, note: null, why };
    });
  }

  function wakes(c, sd, fromYear, toYear) {
    const m = meter(sd), out = [];
    for (let y = Math.max(1, fromYear); y <= toYear; y++) {
      const yh = ((y - 1) % 12) + 1, { support, pressure } = m[yh - 1];
      if (support >= 2 || pressure >= 2) out.push({ yearNo: y, yh, support, pressure });
    }
    return out;
  }

  function periodLink(c, sd, lord, yh, opt = {}) {
    return {
      frames: sd.refs.map((r, i) => {
        const s = J.signAt(r.sign, yh), p = c.P[lord], ways = [];
        if (p.sign === s) ways.push('occupies');
        else if (J.aspectsOf(lord, p, opt).some(a => a.sign === s)) ways.push('aspects');
        if (J.LORD[s] === lord) ways.push('rules');
        return { frame: FRAMES[i], ways };
      }),
    };
  }

  function sensitivity(b, opt = {}, minutes = 15) {
    const c0 = J.chart(b, opt), sd0 = J.sudarshana(c0, opt), deg = c0.asc % 30;
    const diff = dh => {
      const c1 = J.chart({ ...b, hour: b.hour + dh }, opt), sd1 = J.sudarshana(c1, opt);
      return { ascSign: c1.lagna, changed: c1.lagna !== c0.lagna, lagnaHousesChanged: sd1.houses.some((x, i) => x.per[0].score !== sd0.houses[i].per[0].score) };
    };
    return { nearEdge: deg < 1 || deg > 29, earlier: diff(-minutes / 60), later: diff(minutes / 60) };
  }

  const api = { meter, delivery, wakes, periodLink, sensitivity };
  if (typeof module !== 'undefined') module.exports = api; else root.Jy = Object.assign(root.Jy || {}, { read: api });
})(this);
