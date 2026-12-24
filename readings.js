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

  /* The life in years: one entry per year of age, with the house that year belongs to, which way the frames lean on it, the
     Vimshottari period running through it, and whether both clocks meet: the frames agree about the house and the lord of
     the long period touches it (sits in it, looks at it or rules it) from at least two of the three starting points. */
  const YEAR_DAYS = 365.2425;
  const lean = m => m.support >= 2 && m.support > m.pressure ? ['support', m.support] : m.pressure >= 2 && m.pressure > m.support ? ['pressure', m.pressure] : [null, Math.max(m.support, m.pressure)];
  const lordAt = (v, jd) => v.maha.find(x => x.start <= jd && jd < x.end);
  const touches = (c, sd, lord, yh, opt) => periodLink(c, sd, lord, yh, opt).frames.filter(f => f.ways.length);
  function lifeYears(c, sd, vim, opt = {}, n = 108) {
    const m = meter(sd), out = [], link = {};
    for (let age = 0; age < n; age++) {
      const start = c.jd + age * YEAR_DAYS, end = start + YEAR_DAYS, yh = age % 12 + 1, [side, k] = lean(m[yh - 1]), lord = (lordAt(vim, (start + end) / 2) || {}).lord || null; // null once the 120-year cycle has run out
      const key = lord + yh; if (!(key in link)) link[key] = lord ? touches(c, sd, lord, yh, opt).length : 0;
      const parts = vim.maha.filter(x => x.start < end && x.end > start).map(x => ({ lord: x.lord, width: (Math.min(x.end, end) - Math.max(x.start, start)) / YEAR_DAYS }));
      out.push({ age, yh, start, end, side, n: k, lord, parts, both: !!side && link[key] >= 2 });
    }
    return out;
  }

  const FROM = { lagna: 'the Lagna', chandra: 'the Moon', surya: 'the Sun' };
  const DOES = { occupies: 'sits in this house', aspects: 'looks at this house', rules: 'rules this house' };
  const the = k => (k === 'su' || k === 'mo' ? 'the ' : '') + name(k), The = k => the(k)[0].toUpperCase() + the(k).slice(1);
  function yearStory(c, sd, deliv, vim, age, themes, opt = {}) {
    const y = Math.floor(age), yh = y % 12 + 1, jd = c.jd + age * YEAR_DAYS, s = story(sd, deliv, yh, themes);
    const mid = c.jd + (y + .5) * YEAR_DAYS, big = lordAt(vim, mid), now = lordAt(vim, jd), sub = now && (now.antar.find(x => x.start <= jd && jd < x.end) || now.antar[8]);
    const say = lord => {
      const t = touches(c, sd, lord, yh, opt);
      return t.length ? `${The(lord)}: ${andList(t.map(f => `counted from ${FROM[f.frame]} it ${andList(f.ways.map(w => DOES[w]))}`))}.`
        : `${The(lord)} does not sit in this house, look at it or rule it from any of the three starting points.`;
    };
    // the planetary period may have ended: the cycle is 120 years and part of it had passed at birth
    const both = !!(s.side && big) && touches(c, sd, big.lord, yh, opt).length >= 2;
    return { age: y, yearNo: y + 1, yh, title: `Age ${y}: house ${yh}’s year`, theme: themes[yh], side: s.side, headline: s.headline, meaning: s.meaning, both, lord: big ? big.lord : null,
      period: !big || !now ? 'The 120-year cycle of planetary periods has run its full course by the end of this year, so only the house counts here.' : `${The(big.lord)} leads the long planetary period for most of this year.${now.lord !== big.lord ? ` On the chosen date it is ${the(now.lord)}’s.` : ''} The shorter period inside it on the chosen date is ${the(sub.lord)}’s.`,
      together: both ? 'The two clocks point to the same house this year, so its theme is more to the fore than in other years like it.'
        : s.side ? 'The planetary period does not press the same point strongly, so take this as one of the house’s ordinary turns.' : 'With no agreement about this house, the year has no strong theme of its own.',
      links: big && now ? [...new Set([big.lord, now.lord, sub.lord])].map(say) : [] };
  }

  /* Agreement against strength. Level is how many frames agree (minus for pressure); ratio is Bhavabala over its minimum. */
  const ZONES = [
    { key: 'carried', title: 'Supported and strong', text: 'The counts favour these areas and the house has the strength to follow through. They come most naturally.' },
    { key: 'promised', title: 'Supported, short of strength', text: 'The promise is there, but the house is below its classical minimum. Results may take more time or effort.' },
    { key: 'sturdy', title: 'Under pressure, but strong', text: 'The counts press on these areas, yet the house has strength to meet it. Demanding, and able to cope.' },
    { key: 'care', title: 'Under pressure and short of strength', text: 'Both signs ask for care here. The classical advice is patience and preparation, not alarm.' },
    { key: 'quiet', title: 'No strong lean', text: 'The counts do not agree, so these areas have no marked theme, whatever their strength.' },
  ];
  function strengthMap(sd, deliv, bb, themes) {
    const points = meter(sd).map((m, i) => {
      const [side, k] = lean(m), h = m.h, ratio = bb[i].ratio, ok = ratio >= 1, level = side === 'support' ? k : side ? -k : 0;
      const zone = level > 0 ? (ok ? 'carried' : 'promised') : level < 0 ? (ok ? 'sturdy' : 'care') : 'quiet';
      const count = !side ? 'The three starting points do not agree about' : `${k === 3 ? 'All three' : 'Two of the three'} starting points ${side === 'support' ? 'support' : 'put pressure on'}`;
      const planets = ok && deliv[i].note === 'strong agreement, weak delivery' ? ' The house itself is strong enough, but the planets carrying it are all below their own minimums, so it may still show less fully.' : '';
      return { h, level, ratio, zone, words: `${count} house ${h} (${themes[h].toLowerCase()}). Its strength is ${Math.round(ratio * 100)}% of the classical minimum, ${ok ? 'so it has what it needs' : 'so it is short of what it needs'}.${planets}` };
    });
    return { points, zones: ZONES.map(z => ({ ...z, houses: points.filter(p => p.zone === z.key).map(p => p.h) })) };
  }

  /* The nine periods, paraphrased from BPHS: governance 3.12-13 and 32.18-24, years 46.15, results ch. 47. The text speaks of
     kings, cattle and conveyances; the wording here keeps the sense. `good` and `hard` are the houses from the Lagna it names.
     `ask` is a modern question for reflection, written for this page, and is always shown as such. */
  const PERIODS = {
    su: { years: 6, verses: '47.7–15', gov: 'The soul and the self. With Venus, a marker of the father.', good: [1, 4, 7, 10, 11], hard: [6, 8, 12],
      well: 'Honour, income, standing with those in authority, and help with home and children.', ill: 'Worry, loss of money or reputation, friction with relatives and authority, and concern for the father.', ask: 'Where could I lead without needing the credit?' },
    mo: { years: 10, verses: '47.16–26', gov: 'The mind. With Mars, a marker of the mother.', good: [1, 4, 5, 7, 9, 10, 11], hard: [6, 8, 12],
      well: 'Comfort, good fortune, celebrations at home, children and a rise in position.', ill: 'Unsettled moods, strain with the mother or with helpers, and money slipping away.', ask: 'What steadies me when feelings run high?' },
    ma: { years: 7, verses: '47.27–33', gov: 'Strength. A marker of brothers and sisters.', good: [1, 2, 3, 4, 7, 10, 11], hard: [6, 8, 12],
      well: 'Land and income, gains through courage, winning over opposition, and good relations with brothers and sisters.', ill: 'Loss of money, distress and other troubles of that kind.', ask: 'Where does effort help me, and where is it only anger?' },
    ra: { years: 18, verses: '47.34–43', gov: 'Not given a governance in the verse that lists them; counted with Ketu as the planets’ army.', good: [1, 3, 4, 7, 10, 11], hard: [8, 12],
      well: 'Income, a new home, help from friends, and recognition from abroad.', ill: 'Loss of position or home and mental strain, with relief in the middle of the period.', ask: 'Which of my wants are really mine?', extra: 'For most of these houses the text also asks for helping planets with Rahu or looking at it.' },
    ju: { years: 16, verses: '47.44–51', gov: 'Knowledge and happiness. A marker of children.', good: [5, 9, 10], hard: [6, 8],
      well: 'Recognition, comfort, devotion, and happiness with partner and children.', ill: 'Worry about home and children early in the period, with better results in its later part.', ask: 'What do I know that I am not yet living by?' },
    sa: { years: 19, verses: '47.52–60', gov: 'Grief and hardship. Its rank among the planets is the servant.', good: [3, 11], hard: [6, 8, 12],
      well: 'Name, learning, property and a high post earned.', ill: 'Separation from the father, strain on the family and trouble with authority.', ask: 'What is worth doing slowly and well?' },
    me: { years: 17, verses: '47.61–70', gov: 'Speech. A marker of relatives on the mother’s side.', good: [5, 9, 11], hard: [6, 8, 12],
      well: 'Learning, reputation, profit in business and good health.', ill: 'Friction with relatives, depending on others, and losses through indulgence. The last part of the period is the harder one.', ask: 'What needs saying more plainly?' },
    ke: { years: 7, verses: '47.71–77', gov: 'Not given a governance in the verse that lists them; counted with Rahu as the planets’ army.', good: [1, 3, 4, 5, 6, 7, 9, 10, 11], hard: [2, 8, 12],
      well: 'Good relations with people in power, friends and family, and gains from abroad.', ill: 'Confinement, loss of home or relatives and worry. The text also has a strong start, unease in the middle, and strain and long journeys at the end.', ask: 'What could I put down?' },
    ve: { years: 20, verses: '47.78–89', gov: 'Potency and fertility. A marker of the husband or wife.', good: [1, 4, 5, 7, 9, 10], hard: [6, 8, 12],
      well: 'Comforts, ornaments, music and dance, a home, a marriage in the family, and lost things recovered.', ill: 'Friction with relatives, strain on the partner, and losses in business.', ask: 'What do I enjoy without being run by it?' },
  };
  const NODE_SIGN = { ra: { up: 1, own: 10 }, ke: { up: 7, own: 7 } }; // BPHS 47.34-39: Rahu exalted in Taurus, own sign Aquarius; Ketu in Scorpio for both
  function periodReading(c, k) {
    const D = PERIODS[k], sign = c.P[k].sign, h = J.house(c.lagna, sign), n = NODE_SIGN[k], helps = [], hinders = [];
    const key = n ? (sign === n.up ? 'exalted' : sign === (n.up + 6) % 12 ? 'debilitated' : sign === n.own ? 'own' : '') : J.dignity(k, c.P[k]).key;
    if (D.good.includes(h)) helps.push(`It is in house ${h} from the Lagna, a place the text favours for this period.`);
    if (D.hard.includes(h)) hinders.push(`It is in house ${h} from the Lagna, a place the text finds hard for this period.`);
    if (key === 'exalted') helps.push(`It is exalted in ${J.SIGNS[sign]} (${J.SIGNS_EN[sign]}), its strongest sign.`);
    if (key === 'own' || key === 'mt') helps.push(`It is in ${J.SIGNS[sign]} (${J.SIGNS_EN[sign]}), a sign of its own.`);
    if (key === 'debilitated') hinders.push(`It is debilitated in ${J.SIGNS[sign]} (${J.SIGNS_EN[sign]}), its weakest sign.`);
    if (k === 'mo' && J.nrm(c.P.mo.lon - c.P.su.lon) > 180) hinders.push('The Moon was waning at birth.');
    const lean = helps.length && hinders.length ? 'mixed' : helps.length ? 'favourable' : hinders.length ? 'demanding' : 'open';
    const summary = { mixed: 'Conditions on both sides are met here, so expect some of each.', favourable: 'Only the favourable conditions checked here are met.', demanding: 'Only the demanding conditions checked here are met.', open: 'None of the conditions checked here is met, so the text gives no clear lean.' }[lean];
    return { k, years: D.years, verses: D.verses, governs: D.gov, well: D.well, hard: D.ill, extra: D.extra || '', ask: D.ask, helps, hinders, lean, summary };
  }

  /* Where two older texts place the planets in the body: [height on the figure, words]. Neither makes a planet the ruler of a
     chakra. Read in Sanskrit: Garuda Purana 2.32.117-119; Yogini Hridaya 3.21-25 (graha-nyasa), with Bhaskararaya's notes. */
  const BODY = [
    { id: 'garuda', source: 'Garuda Purana', verses: '2.32.117–119', what: 'A passage on finding the whole universe inside the body.',
      at: { su: [92, 'nada centre, above the brow'], mo: [122, 'bindu centre, at the brow'], ma: [142, 'eyes'], ra: [176, 'mouth'], me: [292, 'heart'], ju: [348, 'Vishnu’s place, the belly'], sa: [386, 'navel'], ve: [446, 'the seed'], ke: [486, 'base of the trunk'] },
      note: 'The verse says only “Vishnu’s place” for Jupiter; a parallel verse in the Shaktananda Tarangini says the belly. Nada and bindu are subtle centres of sound, not two of the six chakras.' },
    { id: 'yogini', source: 'Yogini Hridaya', verses: '3.21–25', what: 'A ritual of Sri Vidya worship in which each planet is placed on the body by touch and mantra.',
      at: { mo: [122, 'bindu, between the brows'], ma: [142, 'eyes'], ra: [176, 'mouth'], ju: [212, 'throat'], me: [262, 'just above the heart'], ve: [292, 'heart'], su: [326, 'just below the heart'], sa: [386, 'navel'], ke: [486, 'base of the trunk'] },
      note: 'The same chapter then places a different set of goddesses, not the planets, in the six chakras.' },
  ];

  const api = { PERIODS, periodReading, BODY, meter, delivery, wakes, periodLink, sensitivity, brief, briefText, story, lifeYears, yearStory, strengthMap };
  if (typeof module !== 'undefined') module.exports = api; else root.Jy = Object.assign(root.Jy || {}, { read: api });
})(this);
