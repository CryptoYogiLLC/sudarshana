/* Learn mode: eight steps in short parts, told on the sample chart or the learner's own, a glossary and practice questions.
   task.done(x, f) receives x = { st, ev, act }: st is the explorer state, ev the actions the learner has taken since the
   step opened ({ type, ... }), act the explorer controls; f is facts() about the chart being read. */
(function (root) {
  const J = typeof module !== 'undefined' ? { ...require('./engine.js'), vim: require('./vimshottari.js') } : root.Jy;
  const t = (k, w) => `<button type="button" class="term" data-term="${k}">${w}</button>`;

  const GLOSSARY = [
    { key: 'sudarshana', term: 'Sudarshana Chakra', devanagari: 'सुदर्शन चक्र', plain: 'The “wheel of auspicious sight”: one birth chart read three times, counting the houses from the ascendant, the Moon and the Sun, drawn as three rings around one zodiac.' },
    { key: 'rashi', term: 'Rashi', devanagari: 'राशि', plain: 'A sign of the zodiac: one of twelve 30° slices of the sky, from Mesh (Aries) to Meen (Pisces). The signs stay fixed on the wheel.' },
    { key: 'ayanamsa', term: 'Ayanamsa', devanagari: 'अयनांश', plain: 'The gap between the tropical zodiac (tied to the seasons) and the sidereal zodiac (tied to the stars) used in Vedic astrology: about 24° today and growing by about 50″ a year.' },
    { key: 'bhava', term: 'Bhava', devanagari: 'भाव', plain: 'A house: one of twelve areas of life (self, wealth, siblings, home and so on), counted from a starting sign. Here each house is one whole sign.' },
    { key: 'lagna', term: 'Lagna', devanagari: 'लग्न', plain: 'The ascendant: the sign rising on the eastern horizon at the moment of birth. It is the 1st house of the ordinary birth chart and the innermost ring here. It changes sign about every two hours, so it depends on the birth time.' },
    { key: 'chandra', term: 'Chandra', devanagari: 'चन्द्र', plain: 'The Moon. The Chandra frame (middle ring) counts the houses from the Moon’s sign, which BPHS links to the mind.' },
    { key: 'surya', term: 'Surya', devanagari: 'सूर्य', plain: 'The Sun. The Surya frame (outer ring) counts the houses from the Sun’s sign, linked to the soul and vitality.' },
    { key: 'graha', term: 'Graha', devanagari: 'ग्रह', plain: 'A planet in the astrological sense: the Sun, the Moon, Mars, Mercury, Jupiter, Venus, Saturn and the two lunar nodes, Rahu and Ketu.' },
    { key: 'rahu', term: 'Rahu', devanagari: 'राहु', plain: 'The Moon’s north node: the point where the Moon’s path crosses the Sun’s going north. Treated as a shadow planet and a malefic.' },
    { key: 'ketu', term: 'Ketu', devanagari: 'केतु', plain: 'The Moon’s south node, always opposite Rahu. Also a shadow planet and a malefic.' },
    { key: 'drishti', term: 'Drishti', devanagari: 'दृष्टि', plain: 'Aspect, literally “sight”: the signs a planet influences from where it sits. Every planet aspects the 7th sign from itself; Mars also the 4th and 8th, Jupiter the 5th and 9th, Saturn the 3rd and 10th.' },
    { key: 'kendra', term: 'Kendra', devanagari: 'केन्द्र', plain: 'The angular houses, 1, 4, 7 and 10: the pillars of a chart. A house lord placed in one is well placed.' },
    { key: 'trikona', term: 'Trikona', devanagari: 'त्रिकोण', plain: 'The trine houses, 1, 5 and 9: the most fortunate houses.' },
    { key: 'dusthana', term: 'Dusthana', devanagari: 'दुःस्थान', plain: 'The difficult houses, 6, 8 and 12 (illness and enemies, crises, loss). A benefic placed there does less good.' },
    { key: 'upachaya', term: 'Upachaya', devanagari: 'उपचय', plain: 'The houses of growth, 3, 6, 10 and 11, which improve with time. Malefics do well in 3, 6 and 11.' },
    { key: 'uchcha', term: 'Uchcha', devanagari: 'उच्च', plain: 'Exaltation: the sign where a planet is strongest (the Sun in Mesh, the Moon in Vrishabh, Saturn in Tula and so on).' },
    { key: 'neecha', term: 'Neecha', devanagari: 'नीच', plain: 'Debilitation: the sign opposite exaltation, where a planet is weakest. Mars in Karka (Cancer) in the sample chart is debilitated.' },
    { key: 'moolatrikona', term: 'Moolatrikona', devanagari: 'मूलत्रिकोण', plain: 'A planet’s “root trine” sign, next best after exaltation: for example Saturn in Kumbh, Jupiter in Dhanu.' },
    { key: 'dasha', term: 'Dasha', devanagari: 'दशा', plain: 'A period of time ruled by a house or a planet. Timing in Vedic astrology runs through dashas.' },
    { key: 'vimshottari', term: 'Vimshottari', devanagari: 'विंशोत्तरी', plain: 'The 120-year cycle of nine planetary periods, from 6 years (Sun) to 20 (Venus), started from the Moon’s nakshatra at birth.' },
    { key: 'mahadasha', term: 'Mahadasha', devanagari: 'महादशा', plain: 'A major period in Vimshottari, ruled by one planet for its full years.' },
    { key: 'antardasha', term: 'Antardasha', devanagari: 'अन्तर्दशा', plain: 'A sub-period inside a mahadasha, ruled in turn by each of the nine planets, in proportion to their years.' },
    { key: 'nakshatra', term: 'Nakshatra', devanagari: 'नक्षत्र', plain: 'One of 27 lunar mansions of 13°20′ each. The Moon’s nakshatra at birth sets which Vimshottari period is running and how much of it remains.' },
    { key: 'shadbala', term: 'Shadbala', devanagari: 'षड्बल', plain: 'Six-fold strength: a planet’s strength from its position, direction, time of birth, motion, natural rank and the aspects it receives, compared with a classical minimum.' },
    { key: 'bhavabala', term: 'Bhavabala', devanagari: 'भावबल', plain: 'House strength: the strength of the house lord, a direction score for the house and the aspects on it. Seven rupas is the classical minimum.' },
    { key: 'rupa', term: 'Rupa', devanagari: 'रूप', plain: 'The unit of strength: 60 virupas. Minimums are given in rupas, for example 5 for the Sun and 7 for Mercury.' },
    { key: 'benefic', term: 'Benefic', devanagari: 'शुभ ग्रह', plain: 'A planet that tends to help: Jupiter and Venus always, the Moon when bright, and Mercury when it is not joined by a malefic. Gold edge on the wheel.' },
    { key: 'malefic', term: 'Malefic', devanagari: 'पाप ग्रह', plain: 'A planet that tends to press: Saturn, Mars, the Sun, Rahu and Ketu, and at times the Moon and Mercury. It asks for effort; it does not mean bad luck. Pink edge on the wheel.' },
    { key: 'retrograde', term: 'Retrograde', devanagari: 'वक्री', plain: 'A planet that seems, seen from Earth, to move backwards through the signs for a while. Marked ᴿ on the wheel.' },
    { key: 'virupa', term: 'Virupa', devanagari: 'विरूप', plain: 'One sixtieth of a rupa, the small unit the parts of strength are counted in.' },
  ];

  /* What the lessons need to know about a chart, so the same eight steps can be told on anyone's. */
  const THEME = ['', 'self and body', 'wealth and speech', 'courage and effort', 'home and mother', 'children and learning', 'obstacles and service', 'partnership', 'upheavals and hidden matters', 'fortune and teachers', 'career', 'gains and friends', 'loss and release'];
  const list = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
  const nm = k => (k === 'su' || k === 'mo' ? 'the ' : '') + J.PL[k].en, Nm = k => nm(k)[0].toUpperCase() + nm(k).slice(1);
  const hs = a => `house${a.length > 1 ? 's' : ''} ${list(a)}`;
  function facts({ c, sd, meter, deliv, opt }, { sample, jd }) {
    const housesOf = k => sd.refs.map(r => J.house(r.sign, c.P[k].sign)), who = sample ? 'the sample chart' : 'your chart';
    const distinct = k => new Set(housesOf(k)).size, order = ['sa', 'ju', 'ma', 've', 'me', 'ra', 'ke'];
    const focus = order.slice().sort((a, b) => distinct(b) - distinct(a) || order.indexOf(a) - order.indexOf(b))[0]; // the planet whose three houses differ most, Saturn first
    const strength = m => Math.max(m.support, m.pressure), top = Math.max(...meter.map(strength));
    const bright = meter.filter(m => strength(m) === top).map(m => m.h), note = deliv.find(d => d.note);
    const age = (jd - c.jd) / 365.2425, now = age >= 0 ? J.vim.at(J.vim.periods(c, { levels: 2 }), jd) : null;
    return { who, Who: who[0].toUpperCase() + who.slice(1), SE: s => `${J.SIGNS[s]} (${J.SIGNS_EN[s]})`, lagna: sd.refs[0].sign, moon: sd.refs[1].sign, sun: sd.refs[2].sign, S: s => J.SIGNS[s],
      focus, focusSign: c.P[focus].sign, focusHouses: housesOf(focus),
      juSign: c.P.ju.sign, juAsp: J.aspectsOf('ju', c.P.ju, opt).map(a => a.sign), top, bright,
      gold: meter.filter(m => m.support === 3).map(m => m.h), pink: meter.filter(m => m.pressure === 3).map(m => m.h),
      noteHouse: note ? note.h : null, noteText: note ? note.note : null, yh: age >= 0 ? Math.floor(age) % 12 + 1 : null, yearNo: Math.floor(age) + 1, now };
  }

  /* Eight steps, each told in short parts with the wheel in view. A part names its picture ('rings' or 'theme'), sets it
     with set(x, f), says one idea in text(f) and may keep the detail in more(f). task.at is the part that asks the learner to act. */
  const rings = (n, o = {}) => x => { x.act.rings(n); x.act.select(o.t || 'sign', o.id != null ? o.id : 0); x.act.asp(!!o.asp); x.act.dasha(!!o.dasha); };
  const theme = h => (x, f) => { x.act.dasha(false); x.act.house(h ? h(f) : null); };
  const LESSONS = [
    {
      id: 'learn-1', title: 'Twelve signs that never move',
      beats: [
        { pic: 'rings', set: rings(0),
          text: f => `<p>The ${t('sudarshana', 'Sudarshana Chakra')} is a map of the sky at the moment of a birth. Around its edge are twelve signs. Each is a ${t('rashi', 'rashi')}, one twelfth of the circle.</p>`,
          more: f => `<p>The signs run counter-clockwise from Mesh (Aries) at the left. They are measured against the stars, using a correction called the ${t('ayanamsa', 'ayanamsa')}.</p>` },
        { pic: 'rings', set: rings(0),
          text: f => `<p>The signs sit in the same place for everyone. What differs is where the planets were, shown as the small circles outside the edge, and where the counting begins.</p><p>These are the planets of ${f.who}.</p>` },
      ],
      task: { at: 1, prompt: f => 'Tap any sign in the outer band and read what it holds.', done: (x, f) => x.ev.some(e => e.type === 'sign') },
    },
    {
      id: 'learn-2', title: 'Three rings, three starting points',
      beats: [
        { pic: 'rings', set: rings(1),
          text: f => `<p>Counting gives each sign a ${t('bhava', 'bhava')}, or house: an area of life such as home or career.</p><p>The first ring counts from the ${t('lagna', 'Lagna')}, the sign rising in the east at birth. In ${f.who} that is ${f.SE(f.lagna)}, so ${f.S(f.lagna)} is house 1.</p>`,
          more: f => `<p>The Lagna changes about every two hours, which is why the birth time matters so much for this ring.</p>` },
        { pic: 'rings', set: rings(2),
          text: f => `<p>The second ring counts again, from ${t('chandra', 'Chandra')}, the Moon. In ${f.who} the Moon is in ${f.SE(f.moon)}, so there ${f.S(f.moon)} is house 1.</p>`,
          more: f => '<p>The classical text links this ring with the mind: how life feels from the inside.</p>' },
        { pic: 'rings', set: rings(3),
          text: f => `<p>The outer ring counts from ${t('surya', 'Surya')}, the Sun, in ${f.SE(f.sun)}.</p><p>${new Set([f.lagna, f.moon, f.sun]).size === 1 ? `In ${f.who} all three start in the same sign, so the rings agree everywhere.` : new Set([f.lagna, f.moon, f.sun]).size === 2 ? `In ${f.who} two of the rings start in the same sign, so those two always agree.` : `One sky, counted three ways: the circled 1s fall in three different signs.`}</p>`,
          more: f => '<p>The Sun’s ring is linked with the soul and vitality. Parashara reads all three together, giving none of them the last word.</p>' },
      ],
      task: { at: 2, prompt: f => 'Tap the circled 1 in each ring: inner, middle and outer.', done: (x, f) => [0, 1, 2].every(ri => x.ev.some(e => e.type === 'ring' && e.ri === ri && e.sign === x.st.sd.refs[ri].sign)) },
    },
    {
      id: 'learn-3', title: 'One planet, three houses',
      beats: [
        { pic: 'rings', set: rings(3),
          text: f => `<p>A ${t('graha', 'graha')}, or planet, stands in one sign. But that sign has a different number in each ring, so one planet can speak about three areas of life.</p>`,
          more: f => `<p>There are nine grahas. Two are not bodies but points where the Moon’s path crosses the Sun’s: ${t('rahu', 'Rahu')} and ${t('ketu', 'Ketu')}.</p>` },
        { pic: 'rings', set: (x, f) => rings(3, { t: 'planet', id: f.focus })(x),
          text: f => { const [a, b, c] = f.focusHouses; return `<p>${Nm(f.focus)} in ${f.who} is in ${f.SE(f.focusSign)}. Follow the coloured slices outward from the centre:</p><p>house ${a} from the Lagna (${THEME[a]}), house ${b} from the Moon (${THEME[b]}) and house ${c} from the Sun (${THEME[c]}).</p>`; },
          more: f => `<p>${new Set(f.focusHouses).size === 1 ? 'Here all three counts give the same house, so the planet’s message is undivided.' : 'This is why two people with a planet in the same sign can live it differently: the houses it falls in depend on where their own counts begin.'}</p>` },
        { pic: 'rings', set: rings(3),
          text: f => '<p>Your turn. The planets are the small circles at the edge, with two-letter names: Su is the Sun, Mo the Moon, Ma Mars and so on.</p>',
          more: f => `<p>A gold edge marks a planet that tends to help, a pink edge one that tends to press. A small ᴿ means ${t('retrograde', 'retrograde')}: seen from Earth, it seems to move backwards.</p>` },
      ],
      task: { at: 2, prompt: f => 'Tap any planet and read its three houses in the centre of the wheel.', done: (x, f) => x.ev.some(e => e.type === 'planet') },
    },
    {
      id: 'learn-4', title: 'Planets look across the wheel',
      beats: [
        { pic: 'rings', set: rings(3, { t: 'planet', id: 'su', asp: true }),
          text: f => `<p>A planet affects more than the sign it stands in. It also “looks at” other signs. This is ${t('drishti', 'drishti')}, or aspect.</p><p>Every planet looks at the sign opposite, the 7th from itself. Here the line shows the Sun’s look.</p>` },
        { pic: 'rings', set: rings(3, { t: 'planet', id: 'ju', asp: true }),
          text: f => `<p>Three planets see further. Jupiter also looks at the 5th and 9th signs from itself. In ${f.who} it stands in ${f.S(f.juSign)} and looks at ${list(f.juAsp.map(f.S))}.</p>`,
          more: f => '<p>Mars also looks at the 4th and 8th signs from itself, and Saturn at the 3rd and 10th. Many texts give Rahu and Ketu the same looks as Jupiter. Because the signs are shared, one look touches a house in all three rings at once.</p>' },
      ],
      task: { at: 1, prompt: f => 'Tap Mars (Ma) or Saturn (Sa) and see where their lines go.', done: (x, f) => x.ev.some(e => e.type === 'planet' && (e.id === 'ma' || e.id === 'sa')) },
    },
    {
      id: 'learn-5', title: 'Where the three counts agree',
      beats: [
        { pic: 'theme', set: theme(),
          text: f => '<p>Now fold the three rings into one picture. Each slice is a house, an area of life. Gold means support, pink means pressure.</p><p>The three small marks show what each count says: Lagna, Moon, Sun.</p>' },
        { pic: 'theme', set: theme(f => f.bright[0]),
          text: f => `<p>What makes a house gold or pink? Helping planets (${t('benefic', 'benefics')}) in it or looking at it add points; pressing planets (${t('malefic', 'malefics')}) take them away. Its ruling planet, the lord, counts too.</p><p>These are the causes for house ${f.bright[0]} in ${f.who}.</p>`,
          more: f => `<p>A lord does well in the ${t('kendra', 'kendra')} houses (1, 4, 7, 10) and ${t('trikona', 'trikona')} houses (1, 5, 9), and poorly in the ${t('dusthana', 'dusthana')} houses (6, 8, 12). It gains from ${t('uchcha', 'uchcha')} (its strongest sign) or ${t('moolatrikona', 'moolatrikona')}, and loses in ${t('neecha', 'neecha')} (its weakest). Pressing planets do well in houses 3, 6 and 11, part of the ${t('upachaya', 'upachaya')} group. The size of the points is this page’s own way of putting Parashara’s rules into numbers.</p>` },
        { pic: 'theme', set: theme(),
          text: f => `<p>The more counts agree, the stronger the colour. One of three is background. Two of three is a real tendency. Three of three is as clear as this method gets.</p><p>It measures agreement, not the chance of something happening.</p>` },
      ],
      task: { at: 2, prompt: f => f.top === 3 ? 'Tap a slice where all three marks agree: + + + or − − −.' : 'Tap one of the strongest-coloured slices.', done: (x, f) => x.ev.some(e => e.type === 'house' && f.bright.includes(e.h)) },
    },
    {
      id: 'learn-6', title: 'Every house has its year',
      beats: [
        { pic: 'rings', slider: true, set: x => { rings(3, { dasha: true })(x); x.act.age(0.5); },
          text: f => `<p>Now timing. Each house gets one year in turn. From birth to the first birthday is house 1, the next year house 2, and after twelve years it starts again.</p><p>A stretch of time ruled like this is a ${t('dasha', 'dasha')}. The coloured slices show the year’s house in each ring.</p>` },
        { pic: 'rings', slider: true, set: x => { rings(3, { dasha: true })(x); x.act.age(0.5); },
          text: f => `<p>In its own year a house takes the lead, and its theme wakes up. If the three counts agree about it, the year says more.</p>${f.yh ? `<p>In ${f.who}, year ${f.yearNo} is running now: house ${f.yh}, ${THEME[f.yh]}.</p>` : ''}` },
        { pic: 'rings', slider: true, set: (x, f) => { rings(3, { dasha: true })(x); x.act.age(Math.max(0.5, Math.min(107, f.yearNo - .5))); },
          text: f => `<p>A second clock runs beside it: ${t('vimshottari', 'Vimshottari')}, where planets take turns instead of houses.</p>${f.now ? `<p>In ${f.who} it is ${nm(f.now.maha)}’s period now, and within it ${f.now.maha === f.now.antar ? 'its own' : nm(f.now.antar) + '’s'} sub-period. When both clocks point to the same house, its theme is more to the fore.</p>` : ''}`,
          more: f => `<p>A long period is a ${t('mahadasha', 'mahadasha')}, from 6 to 20 years; the sub-periods inside it are ${t('antardasha', 'antardashas')}. The order starts from the Moon’s ${t('nakshatra', 'nakshatra')}, its star group at birth. The Timing section of My chart shows both clocks with dates.</p>` },
      ],
      task: { at: 1, prompt: f => 'Press Play, or drag the slider, until year 6 (house 6).', done: (x, f) => x.st.dashaOn && Math.floor(x.st.age) + 1 >= 6 },
    },
    {
      id: 'learn-7', title: 'Promise and strength',
      beats: [
        { pic: 'theme', set: theme(),
          text: f => '<p>Agreement says what a chart promises. Strength says how well it can deliver. A helpful planet that is weak is like a kind friend with little time.</p>',
          more: f => `<p>${t('shadbala', 'Shadbala')} adds up six parts of a planet’s strength and ${t('bhavabala', 'Bhavabala')} the strength of a house. They are counted in ${t('virupa', 'virupas')}, 60 to one ${t('rupa', 'rupa')}, and compared with classical minimums. Strength never changes the gold or pink; it is a second opinion beside it.</p>` },
        { pic: 'theme', set: theme(),
          text: f => f.noteHouse ? `<p>Where promise and strength pull apart, the page tells you. In ${f.who}, house ${f.noteHouse} reads “${f.noteText}”: ${f.noteText.startsWith('strong') ? 'the counts favour it, but the strength behind it is low, so it may show less fully' : 'the counts say little, but the house is strong, so it can do more than its colour suggests'}.</p>`
            : `<p>Where promise and strength pull apart, a note says so. ${f.Who} has no such house: its strengths sit where its agreement is, so the colours can be read as they are.</p>` },
      ],
      task: { at: 1, prompt: f => f.noteHouse ? `Tap house ${f.noteHouse} and find the note about delivery.` : 'Tap any slice and read what the three counts say about it.', done: (x, f) => x.ev.some(e => e.type === 'house' && (!f.noteHouse || e.h === f.noteHouse)) },
    },
    {
      id: 'learn-8', title: 'Reading the chart as a whole',
      beats: [
        { pic: 'theme', set: theme(),
          text: f => `<p>To sum up a chart, start with the brightest slices. They are its clearest themes.</p><p>${f.gold.length || f.pink.length ? `In ${f.who}: ${[f.gold.length ? `support in ${hs(f.gold)}` : '', f.pink.length ? `pressure in ${hs(f.pink)}` : ''].filter(Boolean).join(', and ')}.` : `In ${f.who} no house has all three counts on one side, so its themes are gentler.`}</p>` },
        { pic: 'theme', set: theme(),
          text: f => `<p>Then the softer slices: real tendencies, but milder. Then any note about delivery. Last, timing: the slice with the white edge is this year’s house, and a strongly coloured house says the most in its own year.</p>`,
          more: f => '<p>Pink is not a verdict. It marks where the classical method advises more care, just as gold marks where things come more easily.</p>' },
        { pic: 'theme', brief: true, set: theme(),
          text: f => '<p>The page writes this summary for you. Every colour has its reasons in words: tap a slice, then “why?” beside a reason to see the rule behind it.</p>' },
      ],
      task: { at: 2, prompt: f => 'Tap one of the strongest slices, then open “why?” beside one of its reasons.', done: (x, f) => x.ev.some(e => e.type === 'why' && f.bright.includes(e.h)) },
    },
  ];

  /* Practice: short rounds of questions drawn from a chart, each answered by the engine and explained in words.
     round(x, rnd) takes the explorer state { c, sd, meter, deliv, opt } and a random source, so a seed repeats a round. */
  const R = typeof module !== 'undefined' ? require('./readings.js') : root.Jy.read;
  const AREAS = ['', 'self, body, vitality', 'wealth, family, speech', 'courage, siblings, effort', 'home, mother, comfort', 'children, intellect, merit',
    'enemies, illness, service, debt', 'partner, marriage, trade', 'longevity, crises, hidden matters', 'fortune, dharma, father, teachers', 'career, action, status', 'gains, income, networks', 'loss, expense, release, foreign lands'];
  const FROM = ['the Lagna', 'the Moon', 'the Sun'], RING = ['inner', 'middle', 'outer'];
  const sg = v => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v);

  function random(seed) { // mulberry32
    let a = seed >>> 0;
    return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  const pick = (a, rnd) => a[Math.floor(rnd() * a.length)];
  function houseOptions(h, rnd) { // the right house and three others, in counting order
    const set = new Set([h]); while (set.size < 4) set.add(1 + Math.floor(rnd() * 12));
    const all = [...set].sort((a, b) => a - b);
    return { options: all.map(x => 'House ' + x), answer: all.indexOf(h) };
  }

  const KINDS = {
    ring(x, rnd) {
      const ri = Math.floor(rnd() * 3), planet = pick(J.ORDER.filter(k => !(ri === 1 && k === 'mo') && !(ri === 2 && k === 'su')), rnd);
      const ref = x.sd.refs[ri].sign, s = x.c.P[planet].sign, h = J.house(ref, s);
      return { kind: 'ring', step: 3, show: { pic: 'rings', planet, ri }, ...houseOptions(h, rnd),
        prompt: `Find ${nm(planet)} (${J.PL[planet].ab}) on the wheel. Counted from ${FROM[ri]}, the ${RING[ri]} ring, which house is it in?`,
        why: `${Nm(planet)} stands in ${J.SIGNS[s]}. The ${RING[ri]} ring starts ${h === 1 ? 'in that same sign, so it is house 1' : `at ${J.SIGNS[ref]}, so counting ${J.SIGNS[ref]} as 1, ${J.SIGNS[s]} is house ${h}`}: ${AREAS[h]}.` };
    },
    reason(x, rnd) {
      const all = [];
      R.meter(x.sd).forEach(({ h }) => R.story(x.sd, x.deliv, h, AREAS).frames.forEach((f, ri) => f.reasons.forEach((r, i) => all.push({ h, ri, r, ben: x.sd.houses[h - 1].per[ri].items[i].ben }))));
      const q = pick(all.filter(a => a.r.type !== 'aspects'), rnd), { h, ri, r } = q;
      return { kind: 'reason', step: 5, show: { pic: 'theme', house: h, ri, planet: r.k, type: r.type }, options: ['It supports the house', 'It presses on the house'], answer: r.v > 0 ? 0 : 1,
        prompt: `House ${h} (${AREAS[h]}), counted from ${FROM[ri]}. ${r.type === 'occupies' ? `${Nm(r.k)}, a ${q.ben ? 'helping' : 'pressing'} planet, sits here` : r.title}. What does that do?`, why: r.detail };
    },
    agree(x, rnd) {
      const h = 1 + Math.floor(rnd() * 12), s = R.story(x.sd, x.deliv, h, AREAS), v = s.frames.map(f => sg(f.score));
      return { kind: 'agree', step: 5, show: { pic: 'theme', house: h }, options: ['They lean to support', 'They lean to pressure', 'They do not agree'], answer: s.side === 'support' ? 0 : s.side ? 1 : 2,
        prompt: `House ${h} (${AREAS[h]}) scores ${v[0]} from the Lagna, ${v[1]} from the Moon and ${v[2]} from the Sun. How do the three counts read it?`,
        why: `${s.headline} ${s.side ? s.meaning : 'It takes at least two of the three on one side to make a tendency.'}` };
    },
    year(x, rnd) {
      const age = 13 + Math.floor(rnd() * 60), n = age + 1, h = age % 12 + 1, full = (n - h) / 12;
      return { kind: 'year', step: 6, show: { pic: 'rings', age }, ...houseOptions(h, rnd),
        prompt: `The first year of life belongs to house 1, the second to house 2, and after twelve it starts again. Which house runs at age ${age}?`,
        why: `At age ${age}, year ${n} of life is running. Take away ${full} full round${full > 1 ? 's' : ''} of twelve (${full * 12} years) and ${h} ${h > 1 ? 'are' : 'is'} left, so it is house ${h}’s year.` };
    },
  };
  const ORDER = ['ring', 'reason', 'agree', 'ring', 'year', 'reason'];
  function round(x, rnd) {
    const out = [];
    for (const k of ORDER) { let q; do q = KINDS[k](x, rnd); while (out.some(o => o.prompt === q.prompt)); out.push(q); }
    return out;
  }


  const api = { LESSONS, GLOSSARY, facts, practice: { round, random } };
  if (typeof module !== 'undefined') module.exports = api; else root.LEARN = api;
})(this);
