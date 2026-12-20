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

  /* A plain-language brief: houses at 3 of 3 first, then 2 of 3, the delivery notes, then the running year.
     ageYears is completed years of life (null for no year). House numbers in the text are marked [[h]]. */
  function brief(m, deliv, ageYears) {
    const side = (k, n) => m.filter(x => x[k] === n && x[k] > x[k === 'support' ? 'pressure' : 'support']).map(x => x.h);
    let year = null;
    if (ageYears != null && ageYears >= 0) {
      const yearNo = Math.floor(ageYears) + 1, yh = ((yearNo - 1) % 12) + 1, { support, pressure } = m[yh - 1];
      const s = support >= 2 && support > pressure ? 'support' : pressure >= 2 && pressure > support ? 'pressure' : null;
      year = { yearNo, yh, side: s, n: s === 'pressure' ? pressure : s ? support : Math.max(support, pressure) };
    }
    return {
      clearest: { support: side('support', 3), pressure: side('pressure', 3) },
      leaning: { support: side('support', 2), pressure: side('pressure', 2) },
      delivery: deliv.filter(x => x.note).map(x => ({ h: x.h, note: x.note })),
      year,
    };
  }

  const andList = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
  const houses = (hs, th) => `house${hs.length > 1 ? 's' : ''} ${andList(hs.map(h => `[[${h}]]` + (th ? ` (${th(h)})` : '')))}`;
  const DELIV = {
    'strong agreement, weak delivery': 'The frames favour it, but the strength behind it is below the classical minimum, so it may show less fully.',
    'weak agreement, strong delivery': 'The frames say little either way, but the house and its lord are strong, so it can do more than the table suggests.',
  };
  const YEAR = {
    support: { 3: 'all three frames support it, so its themes come forward now', 2: 'two of three frames support it, so its themes lean positive now' },
    pressure: { 3: 'all three frames press on it, so its themes need care now', 2: 'two of three frames press on it, so its themes need some care now' },
  };
  function briefText(b, themes) {
    const full = h => themes[h].toLowerCase(), short = h => themes[h].split(',')[0].toLowerCase(), out = [];
    const { clearest: c3, leaning: c2 } = b;
    if (!c3.support.length && !c3.pressure.length) out.push('No house has all three frames on one side: read the 2 of 3 rows in the table first.');
    else {
      out.push(c3.support.length ? `Clearest strengths: ${houses(c3.support, full)}, supported from all three frames.` : 'No house has support from all three frames.');
      out.push(c3.pressure.length ? `Needs the most care: ${houses(c3.pressure, full)}, under pressure from all three frames.` : 'No house is under pressure from all three frames.');
    }
    if (c2.support.length) out.push(`Leaning to support, 2 of 3 frames: ${houses(c2.support, short)}.`);
    if (c2.pressure.length) out.push(`Leaning to pressure, 2 of 3 frames: ${houses(c2.pressure, short)}.`);
    for (const note of Object.keys(DELIV)) {
      const hs = b.delivery.filter(x => x.note === note).map(x => x.h);
      if (hs.length) out.push(`${note[0].toUpperCase() + note.slice(1)}: ${houses(hs)}. ${DELIV[note]}`);
    }
    if (b.year) {
      const y = b.year, why = y.side ? YEAR[y.side][y.n] : 'the frames do not agree about it, so it is a quieter year in this chart';
      out.push(`This year, year ${y.yearNo} of life, belongs to house [[${y.yh}]] in the Sudarshana cycle: ${why}.`);
    }
    return out;
  }

  const api = { meter, delivery, wakes, periodLink, sensitivity, brief, briefText };
  if (typeof module !== 'undefined') module.exports = api; else root.Jy = Object.assign(root.Jy || {}, { read: api });
})(this);
