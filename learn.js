/* Learn mode: eight steps over the reel's sample chart, and a glossary. Fixed copy; no chart data here.
   setup(x) and task.done(x) receive x = { st, ev, act }: st is the explorer state, ev the actions the learner has
   taken since the step opened ({ type, ... }), act the explorer controls (select, asp, dasha, age, cell). */
(function (root) {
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
    { key: 'neecha', term: 'Neecha', devanagari: 'नीच', plain: 'Debilitation: the sign opposite exaltation, where a planet is weakest. Mars in Kark in the sample chart is debilitated.' },
    { key: 'moolatrikona', term: 'Moolatrikona', devanagari: 'मूलत्रिकोण', plain: 'A planet’s “root trine” sign, next best after exaltation: for example Saturn in Kumbh, Jupiter in Dhanu.' },
    { key: 'dasha', term: 'Dasha', devanagari: 'दशा', plain: 'A period of time ruled by a house or a planet. Timing in Vedic astrology runs through dashas.' },
    { key: 'vimshottari', term: 'Vimshottari', devanagari: 'विंशोत्तरी', plain: 'The 120-year cycle of nine planetary periods, from 6 years (Sun) to 20 (Venus), started from the Moon’s nakshatra at birth.' },
    { key: 'mahadasha', term: 'Mahadasha', devanagari: 'महादशा', plain: 'A major period in Vimshottari, ruled by one planet for its full years.' },
    { key: 'antardasha', term: 'Antardasha', devanagari: 'अन्तर्दशा', plain: 'A sub-period inside a mahadasha, ruled in turn by each of the nine planets, in proportion to their years.' },
    { key: 'nakshatra', term: 'Nakshatra', devanagari: 'नक्षत्र', plain: 'One of 27 lunar mansions of 13°20′ each. The Moon’s nakshatra at birth sets which Vimshottari period is running and how much of it remains.' },
    { key: 'shadbala', term: 'Shadbala', devanagari: 'षड्बल', plain: 'Six-fold strength: a planet’s strength from its position, direction, time of birth, motion, natural rank and the aspects it receives, compared with a classical minimum.' },
    { key: 'bhavabala', term: 'Bhavabala', devanagari: 'भावबल', plain: 'House strength: the strength of the house lord, a direction score for the house and the aspects on it. Seven rupas is the classical minimum.' },
    { key: 'rupa', term: 'Rupa', devanagari: 'रूप', plain: 'The unit of strength: 60 virupas. Minimums are given in rupas, for example 5 for the Sun and 7 for Mercury.' },
    { key: 'virupa', term: 'Virupa', devanagari: 'विरूप', plain: 'One sixtieth of a rupa, the small unit the parts of strength are counted in.' },
  ];

  const LESSONS = [
    {
      id: 'learn-1', title: 'Twelve signs that never move',
      body: `<p>The ${t('sudarshana', 'Sudarshana Chakra')} starts from the zodiac itself: twelve signs, each a ${t('rashi', 'rashi')} of 30°, around the outside of the wheel. They run counter-clockwise from Mesh at the left. The signs are measured against the stars, using an ${t('ayanamsa', 'ayanamsa')} correction, and they stay put: only the counting of houses changes from ring to ring.</p>`,
      setup: x => { x.act.select('sign', 0); x.act.asp(false); x.act.dasha(false); },
      task: { prompt: 'Tap any sign in the outer band of the wheel and read what the panel says about it.', done: x => x.ev.some(e => e.type === 'sign') },
      target: 'wheel-sec',
    },
    {
      id: 'learn-2', title: 'Three rings, three starting points',
      body: `<p>Inside the signs are three rings of houses. A ${t('bhava', 'bhava')}, or house, is an area of life, counted from a starting sign. The innermost ring counts from the ${t('lagna', 'Lagna')}, the middle from ${t('chandra', 'Chandra')} and the outer from ${t('surya', 'Surya')}. Each ring circles its own 1st house.</p><p class="small mute">In the sample chart the Lagna is Mesh, the Moon is in Kumbh and the Sun in Dhanu, so the three 1sts fall in three different signs.</p>`,
      setup: x => { x.act.select('sign', 0); x.act.asp(false); x.act.dasha(false); },
      task: { prompt: 'Find the circled 1 in each ring and tap it: inner, middle and outer.', done: x => [0, 1, 2].every(ri => x.ev.some(e => e.type === 'ring' && e.ri === ri && e.sign === x.st.sd.refs[ri].sign)) },
      target: 'wheel-sec',
    },
    {
      id: 'learn-3', title: 'One planet, three houses',
      body: `<p>A ${t('graha', 'graha')}, or planet, sits in one sign, but it lands in a different house in each ring. That is the reel’s “same house, different result”. The nine grahas include two shadow points, ${t('rahu', 'Rahu')} and ${t('ketu', 'Ketu')}, where the Moon’s path crosses the Sun’s.</p><p>Saturn in the sample chart is in Kanya: the 6th from the Lagna, the 8th from the Moon and the 10th from the Sun. Service, crisis and career: one planet, three stories.</p>`,
      setup: x => { x.act.select('planet', 'su'); x.act.asp(false); x.act.dasha(false); },
      task: { prompt: 'Tap Saturn on the wheel and read its three houses.', done: x => x.ev.some(e => e.type === 'planet' && e.id === 'sa') },
      target: 'wheel-sec',
    },
    {
      id: 'learn-4', title: 'Aspects reach across the rings',
      body: `<p>A planet also casts ${t('drishti', 'drishti')}, or aspect, on other signs: every planet the 7th from itself, Mars also the 4th and 8th, Jupiter the 5th and 9th, Saturn the 3rd and 10th. Because the signs are shared, one aspect touches a house in all three rings at once.</p><p>Some houses matter more: the ${t('kendra', 'kendra')} houses (1, 4, 7, 10) and the ${t('trikona', 'trikona')} houses (1, 5, 9) are strong and fortunate; the ${t('dusthana', 'dusthana')} houses (6, 8, 12) are difficult; and in the ${t('upachaya', 'upachaya')} houses (3, 6, 10, 11) malefics do well.</p>`,
      setup: x => { x.act.select('planet', 'su'); x.act.asp(false); x.act.dasha(false); },
      task: { prompt: 'Turn on Aspects below the wheel, then tap Jupiter.', done: x => x.st.asp && x.ev.some(e => e.type === 'planet' && e.id === 'ju') },
      target: 'wheel-sec',
    },
    {
      id: 'learn-5', title: 'Where the frames agree',
      body: `<p>Each house gets a score from each frame: benefics in it or aspecting it raise it, malefics lower it, and its lord counts too, helped by ${t('uchcha', 'uchcha')} (exaltation) or ${t('moolatrikona', 'moolatrikona')} and hurt by ${t('neecha', 'neecha')} (debilitation). The weights are this page’s own way of putting Parashara’s rules into numbers.</p><p>The meter counts how many of the three frames agree: 1 of 3 is background, 2 of 3 is stronger, 3 of 3 is the strongest agreement. It measures agreement between frames, not the chance of an event.</p>`,
      setup: x => { x.act.select('planet', 'sa'); x.act.dasha(false); },
      task: { prompt: 'In the score table below, under “Connected across 3 rings”, tap a cell in a house marked “strongest agreement”.', done: x => x.ev.some(e => e.type === 'cell' && x.st.meter[e.h - 1].label.includes('strongest agreement')) },
      target: 'convergence',
    },
    {
      id: 'learn-6', title: 'The 12-year cycle, beside the planetary periods',
      body: `<p>Sudarshana timing gives each house one year in turn, starting from the 1st at birth: year 1 is house 1, year 6 is house 6, and the cycle repeats every 12 years. That year’s house is read as the 1st of all three charts. This is a ${t('dasha', 'dasha')}, a period ruled by a house.</p><p>It runs alongside ${t('vimshottari', 'Vimshottari')}, the planetary periods: a ${t('mahadasha', 'mahadasha')} of one planet, split into ${t('antardasha', 'antardasha')} sub-periods, started from the Moon’s ${t('nakshatra', 'nakshatra')} at birth. When the year’s house is one the frames agree on, the theme wakes up; when the running period lord also touches that house, geometry and timing point the same way.</p>`,
      setup: x => { x.act.dasha(true); x.act.age(0.5); },
      task: { prompt: 'In the timing section, press Play the years or drag the slider until year 6 (house 6).', done: x => x.st.dashaOn && Math.floor(x.st.age) + 1 >= 6 },
      target: 'timing',
    },
    {
      id: 'learn-7', title: 'Strength beside agreement',
      body: `<p>Agreement says a theme is promised; strength says whether the planets carrying it can deliver. ${t('shadbala', 'Shadbala')} adds six parts of a planet’s strength and ${t('bhavabala', 'Bhavabala')} the strength of each house, in ${t('virupa', 'virupas')}, 60 to one ${t('rupa', 'rupa')}, against classical minimums.</p><p>Strength never changes the frame scores. Where they pull apart, the table says so: “strong agreement, weak delivery” or the reverse. In the sample chart house 6 has all three frames in support but its Bhavabala is just under the minimum.</p>`,
      setup: x => { x.act.dasha(false); },
      task: { prompt: 'In the table, tap a cell in a house with a delivery note.', done: x => x.ev.some(e => e.type === 'cell' && x.st.deliv[e.h - 1].note) },
      target: 'convergence',
    },
    {
      id: 'learn-8', title: 'Reading the chart as a whole',
      body: `<p>The wheel “at a glance” gathers everything so far. Each slice is one house. Bright gold means all three starting points support it, bright pink that all three put pressure on it, and softer colours that two of three agree.</p><p>Read it in this order. First the brightest slices: they are the chart’s clearest themes, for good or for care. Then the softer ones: real tendencies, but gentler. Then any note about delivery, which says where strength backs a theme up or holds it back. Last, timing: the slice with the white edge is this year’s house, and a strongly marked house says the most in its own year.</p><p>Tap a slice to see its causes as lines from the planets. The panel gives the same causes in words, and “why?” opens the rule behind each one.</p><p class="small mute">That is the whole method. Switch to My chart to see your own. The Method section at the foot of the page says how every figure is worked out.</p>`,
      setup: x => { x.act.select('planet', 'sa'); x.act.dasha(false); },
      task: { prompt: 'Tap a bright gold slice, then open “why?” beside one of its reasons.', done: x => x.ev.some(e => e.type === 'why' && x.st.meter[e.h - 1].support === 3) },
      target: 'themes',
    },
  ];

  const api = { LESSONS, GLOSSARY };
  if (typeof module !== 'undefined') module.exports = api; else root.LEARN = api;
})(this);
