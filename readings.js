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

  /* One house told in words: what the frames say, what that means for the life area, and every point of every score.
     Meanings paraphrase the classical significations of the houses; they are emphases, not predictions. */
  const MEANING = ['',
    { support: 'Vitality, confidence and a sense of self are well held up in this chart.', pressure: 'Energy, health habits and confidence ask for steady tending in this chart.' },
    { support: 'Savings, family ties and speech are areas this chart helps along.', pressure: 'Money kept, family ties and choice of words ask for patience and care.' },
    { support: 'Courage, effort and ties with siblings are a natural resource: trying pays off.', pressure: 'Effort, nerve and ties with siblings may need a deliberate push.' },
    { support: 'Home, mother and inner comfort are a source of steadiness.', pressure: 'Home life and peace of mind ask for more care than they seem to.' },
    { support: 'Learning, creativity and children are favoured themes.', pressure: 'Study, creative work and matters of children ask for patience.' },
    { support: 'This is the house of rivals, illness, debts and daily work. Support here means the ability to deal with such obstacles, not more of them.', pressure: 'Rivals, illness, debts and daily work can take more out of you, so good routines matter.' },
    { support: 'Partnership, marriage and trade are helped along in this chart.', pressure: 'Partnership and dealings with others ask for patience and clear terms.' },
    { support: 'This is the house of upheavals and hidden matters. Support here means resilience and a gift for getting to the bottom of things.', pressure: 'Sudden changes and hidden matters weigh more in this chart. The classical advice is caution and preparation.' },
    { support: 'Fortune, teachers, father and a sense of purpose are on your side.', pressure: 'Luck, teachers and guidance come less easily, so they reward being sought out.' },
    { support: 'Work, standing and visible action are strong themes.', pressure: 'Career and standing are built against resistance, through persistence.' },
    { support: 'Gains, income and friendships tend to grow.', pressure: 'Gains and networks come slowly and ask for realistic hopes.' },
    { support: 'This is the house of loss and release. Support here favours letting go well: giving, rest, travel abroad and the inner life.', pressure: 'Expenses, tiredness and things slipping away need watching.' },
  ];
  const ORD = n => n + (n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th');
  function reason(i, h) {
    const p = (i.k === 'su' || i.k === 'mo' ? 'the ' : '') + name(i.k), P = p[0].toUpperCase() + p.slice(1), good = i.v > 0;
    if (i.type === 'occupies') {
      const detail = i.ben
        ? good ? `${P} counts as a benefic, a helping planet, in this chart. A helper inside a house is the strongest support it can get, so it adds 2.`
          : `${P} counts as a benefic, a helping planet, but house ${h} is one of the difficult houses (6, 8 and 12), where a helper’s own good is spent. It takes away 1.`
        : good ? `${P} counts as a malefic, a planet that presses and tests. Houses 3, 6 and 11 are the exception where such planets do well, because their toughness is useful there. It adds 1.`
          : `${P} counts as a malefic, a planet that presses and tests. Sitting inside a house is where that pressure is felt most, so it takes away 2.`;
      return { title: `${P} sits here`, detail };
    }
    if (i.type === 'aspects') {
      const node = i.k === 'ra' || i.k === 'ke', amt = `${good ? 'adds' : 'takes away'} ${node ? 'half a point' : '1'}`;
      return { title: `${P} looks at this house`, detail: `Planets influence signs at set distances from where they sit, called an aspect or drishti. This house is the ${ORD(i.nth)} sign counted from ${p}, which is one of ${p}’s aspects. ${P} counts as a ${i.ben ? 'benefic, a helping planet' : 'malefic, a planet that presses and tests'}, so its look ${amt}${node ? ' (the shadow planets count half)' : ''}.` };
    }
    if (i.type === 'lord-place') return { title: `Its lord, ${p}, is in house ${i.lh}`, detail: `Every sign has a ruling planet, its lord, which looks after the house that falls there. House ${i.lh} is ${good ? 'one of the strong or fortunate houses (1, 4, 5, 7, 9 and 10), so the lord is well placed to help. It adds 1.' : 'one of the difficult houses (6, 8 and 12), so the lord is poorly placed to help. It takes away 1.'}` };
    const state = { exalted: 'exalted, in the sign where it is strongest', own: 'in its own sign, at home', mt: 'in its moolatrikona, its second-best sign', debilitated: 'debilitated, in the sign where it is weakest' }[i.dignity];
    return { title: `Its lord, ${p}, is ${good ? 'strong' : 'weak'} by sign`, detail: `The house’s ruling planet, ${p}, is ${state}. ${good ? 'A strong lord can do more for its house, so this adds 1.' : 'A weak lord can do less for its house, so this takes away 1.'}` };
  }
  function story(sd, deliv, h, themes) {
    const x = sd.houses[h - 1], { support: s, pressure: p } = meter(sd)[h - 1], d = deliv[h - 1];
    const side = s >= 2 && s > p ? 'support' : p >= 2 && p > s ? 'pressure' : null, n = side === 'pressure' ? p : side ? s : Math.max(s, p);
    const verb = { support: 'support', pressure: 'put pressure on' }, against = side === 'support' ? p : s;
    const headline = !side ? 'The three starting points do not agree about this house.'
      : n === 3 ? `All three starting points ${verb[side]} this house.`
        : `Two of the three starting points ${verb[side]} this house; the third ${against ? (side === 'support' ? 'puts pressure on it' : 'supports it') : 'is neutral'}.`;
    const meaning = side ? MEANING[h][side] : `Nothing about ${themes[h].toLowerCase()} stands out strongly here. Expect ordinary ups and downs rather than a marked theme.`;
    return { h, side, n, support: s, pressure: p, theme: themes[h], headline, meaning, delivery: { note: d.note, text: d.note ? DELIV[d.note] : null, why: d.why },
      frames: x.per.map((f, i) => ({ frame: FRAMES[i], sign: f.sign, score: f.score, reasons: f.items.map(it => ({ k: it.k, type: it.type, v: it.v, ...reason(it, h) })) })) };
  }

  const api = { meter, delivery, wakes, periodLink, sensitivity, brief, briefText, story };
  if (typeof module !== 'undefined') module.exports = api; else root.Jy = Object.assign(root.Jy || {}, { read: api });
})(this);
