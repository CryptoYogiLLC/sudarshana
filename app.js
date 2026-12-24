{
const J = window.Jy, $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const SAMPLE = { date: '2009-12-22', time: '14:00', tz: 5.5, lat: 28.6139, lon: 77.209 };
const HOUSES = ['', 'Self, body, vitality', 'Wealth, family, speech', 'Courage, siblings, effort', 'Home, mother, comfort',
  'Children, intellect, merit', 'Enemies, illness, service, debt', 'Partner, marriage, trade', 'Longevity, crises, hidden matters',
  'Fortune, dharma, father, teachers', 'Career, action, status', 'Gains, income, networks', 'Loss, expense, release, foreign lands'];
const KARAKA = { su: 'soul, authority, father, vitality', mo: 'mind, mother, feelings', ma: 'energy, courage, siblings, land',
  me: 'intellect, speech, trade', ju: 'wisdom, children, fortune, teachers', ve: 'love, spouse, comfort, arts',
  sa: 'discipline, delay, labour, longevity', ra: 'craving, the foreign, the unconventional', ke: 'detachment, spirituality, loss' };
const FR = [ // drawn outer to inner; index into sd.refs
  { k: 'surya', ri: 2, r1: 320, r2: 400, col: 'var(--surya)', hex: '#ff8a3d', name: 'Surya' },
  { k: 'chandra', ri: 1, r1: 240, r2: 320, col: 'var(--chandra)', hex: '#b9c7ff', name: 'Chandra' },
  { k: 'lagna', ri: 0, r1: 160, r2: 240, col: 'var(--lagna)', hex: '#f4c45a', name: 'Lagna' },
];
const FRAME_BY_REF = [FR[2], FR[1], FR[0]]; // ref order: lagna, chandra, surya

const st = { mode: 'learn', rec: null, editing: null, birth: null, opt: { moon: 'ashtami', nodes: '579' }, c: null, sd: null, sel: { t: 'planet', id: 'sa' }, asp: true, dashaOn: false, recount: false, age: 0, cell: { h: 6, ri: 0 }, house: null, houseRi: 0, rings: 3, ringNew: null, spot: null, mask: null, playing: null };

/* ---------- geometry ---------- */
const th = lon => (165 + lon) * Math.PI / 180;
const pt = (r, lon) => [r * Math.cos(th(lon)), -r * Math.sin(th(lon))];
const f = n => n.toFixed(1);
function wedge(s, r1, r2) {
  const a = s * 30, b = a + 30, [x1, y1] = pt(r2, a), [x2, y2] = pt(r2, b), [x3, y3] = pt(r1, b), [x4, y4] = pt(r1, a);
  return `M${f(x1)} ${f(y1)}A${r2} ${r2} 0 0 0 ${f(x2)} ${f(y2)}L${f(x3)} ${f(y3)}A${r1} ${r1} 0 0 1 ${f(x4)} ${f(y4)}Z`;
}

function birthB(b) {
  const [y, m, d] = b.date.split('-').map(Number), [hh, mm] = b.time.split(':').map(Number);
  return { y, m, d, hour: hh + mm / 60, tz: +b.tz, lat: +b.lat, lon: +b.lon };
}
function birthToChart(b) { return J.chart(birthB(b), { ayanamsa: st.opt.ayanamsa, node: st.opt.node }); }

function recompute() {
  st.c = birthToChart(st.birth);
  st.sd = J.sudarshana(st.c, st.opt);
  const S = J.strength, inp = S.input(st.c);
  st.sb = S.shadbala(inp); st.bb = S.bhavabala(inp); st.sth = S.sthana(inp); st.kal = S.kala(inp);
  st.meter = J.read.meter(st.sd); st.deliv = J.read.delivery(st.c, st.sd, st.sb, st.bb);
  st.vim = J.vim.periods(st.c, { levels: 2 });
  st.life = J.read.lifeYears(st.c, st.sd, st.vim, st.opt); st.map = J.read.strengthMap(st.sd, st.deliv, st.bb, HOUSES);
  st.sens = J.read.sensitivity(birthB(st.birth), st.opt);
  const now = J.dateToJd(new Date());
  st.future = st.c.jd > now;
  const a = Math.max(0, (now - st.c.jd) / 365.2425);
  if (!st.ageTouched) st.age = Math.min(a, 108);
  st.ageNow = st.future ? null : a;
  renderAll();
}

const isSample = () => ['date', 'time', 'tz', 'lat', 'lon'].every(k => String(st.birth[k]) === String(SAMPLE[k]));
const PN = k => J.PL[k].en, SN = s => J.SIGNS[s], SE = s => `${J.SIGNS[s]} (${J.SIGNS_EN[s]})`; // SE: with the English name, for a sign's first mention
const nat = k => st.sd.nat.map[k];
const refSign = ri => st.sd.refs[ri].sign;
function dash() { return J.dasha(st.c, st.c.jd + st.age * 365.2425 + 1e-6); }

/* ---------- terms ---------- */
// Turns the first use of each glossary word in a piece of the page into a button that explains it.
const WORDS = [['kendra', 'kendra'], ['trikona', 'trikona'], ['dusthana', 'dusthana'], ['upachaya', 'upachaya'], ['moolatrikona', 'moolatrikona'], ['shadbala', 'shadbala'], ['bhavabala', 'bhavabala'], ['vimshottari', 'vimshottari'],
  ['mahadashas?', 'mahadasha'], ['antardashas?', 'antardasha'], ['nakshatra', 'nakshatra'], ['ayanamsa', 'ayanamsa'], ['virupas?', 'virupa'], ['rupas?', 'rupa'], ['benefics?', 'benefic'], ['malefics?', 'malefic'], ['retrograde', 'retrograde'],
  ['exalted', 'uchcha'], ['debilitated', 'neecha'], ['aspects?', 'drishti'], ['lagna', 'lagna']];
const WORD_RE = new RegExp(`(?<![\\p{L}])(${WORDS.map(w => w[0]).join('|')})(?![\\p{L}])`, 'giu');
function terms(root) {
  const seen = new Set([...root.querySelectorAll('.term')].map(b => b.dataset.term)), walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), nodes = [];
  while (walk.nextNode()) if (!walk.currentNode.parentElement.closest('button,summary,label,a,h1,h2,h3,h4,th,strong,svg,select,.key,.kicker')) nodes.push(walk.currentNode);
  for (const n of nodes) {
    const txt = n.data, out = document.createDocumentFragment(); let at = 0;
    for (const m of txt.matchAll(WORD_RE)) {
      const key = WORDS.find(w => new RegExp(`^(?:${w[0]})$`, 'i').test(m[0]))[1]; if (seen.has(key)) continue; seen.add(key);
      const b = document.createElement('button'); b.type = 'button'; b.className = 'term'; b.dataset.term = key; b.textContent = m[0];
      out.append(txt.slice(at, m.index), b); at = m.index + m[0].length;
    }
    if (at) { out.append(txt.slice(at)); n.replaceWith(out); }
  }
}

/* ---------- header chips ---------- */
function renderChips() {
  const c = st.c;
  const chip = (cls, col, txt) => `<span class="chip"><span class="dot" style="background:${col}"></span><span class="${cls}">${esc(txt)}</span></span>`;
  $('chartChips').innerHTML = chip('L', 'var(--lagna)', `Lagna ${SE(c.lagna)}`) + chip('C', 'var(--chandra)', `Chandra ${SE(c.P.mo.sign)}`) + chip('S', 'var(--surya)', `Surya ${SE(c.P.su.sign)}`);
  $('barName').textContent = st.rec ? st.rec.name : 'Sample chart';
  $('sampleNote').innerHTML = isSample()
    ? 'Sample chart: 22 Dec 2009, 14:00 IST, New Delhi, with that moment’s real planetary positions. Aries rising, Moon in Aquarius, Sun in Sagittarius.'
    : `Chart for ${esc(st.birth.date)} ${esc(st.birth.time)} (UTC${st.birth.tz >= 0 ? '+' : ''}${esc(st.birth.tz)}), ${esc((+st.birth.lat).toFixed(2))}°, ${esc((+st.birth.lon).toFixed(2))}°.`;
}

/* ---------- birth-time sensitivity ---------- */
function renderSens() {
  const s = st.sens, el = $('sensNote'), approx = !!(st.rec && st.rec.approxTime);
  if (!s.nearEdge && !approx) { el.hidden = true; el.innerHTML = ''; return; }
  const side = (d, w) => d.changed ? `${w}, the ascendant would be in ${SE(d.ascSign)} and the Lagna-ring houses would all move` : d.lagnaHousesChanged ? `${w}, the ascendant stays in ${SN(st.c.lagna)} but some Lagna-frame scores change` : `${w}, nothing on the wheel changes`;
  el.hidden = false;
  el.innerHTML = `<b>${s.nearEdge ? `The ascendant is at ${J.fmtDeg(st.c.asc % 30)} of ${SE(st.c.lagna)}, within 1° of a sign edge.` : 'You marked the birth time as approximate.'}</b> ${esc(side(s.earlier, 'Born 15 minutes earlier'))}; ${esc(side(s.later, '15 minutes later'))}. The Chandra and Surya rings do not depend on the minute of birth, and the Sudarshana years would only start 15 minutes earlier or later. ${s.earlier.changed || s.later.changed ? 'Check the birth time on a record if you can, and read the Lagna ring with care.' : ''}`;
}

/* ---------- wheel ---------- */
function renderWheel() {
  const c = st.c, P = c.P, sel = st.sel, D = st.dashaOn ? dash() : null;
  let s = '';
  s += `<circle r="445" fill="#0d1238" stroke="#e9c46a66" stroke-width="2"/><circle r="400" fill="none" stroke="#e9c46a55"/>`;
  // sign band
  for (let i = 0; i < 12; i++) {
    const on = sel.t === 'sign' && sel.id === i;
    s += `<path class="hit" data-sign="${i}" d="${wedge(i, 400, 445)}" fill="${on ? '#ffffff22' : 'transparent'}" stroke="#e9c46a40"/>`;
    const [x, y] = pt(423, i * 30 + 15), rot = -(165 + i * 30 + 15) + 90;
    const flip = (i >= 0 && i <= 5) ? 180 : 0; // keep text upright-ish
    s += `<text x="${f(x)}" y="${f(y)}" transform="rotate(${f(rot + flip)} ${f(x)} ${f(y)})" text-anchor="middle" dominant-baseline="middle" class="sgn" font-size="18" fill="#f4c45a" font-weight="500">${SN(i)}<tspan font-size="16" fill="#d8dcf5" font-weight="400" dx="6">${J.SIGNS_EN[i]}</tspan></text>`;
  }
  // rings
  const aspSigns = !D && sel.t === 'planet' && st.asp ? J.aspectsOf(sel.id, P[sel.id], st.opt).map(a => a.sign) : [];
  for (const F of FR) {
    if (F.ri >= st.rings) continue;
    s += `<g class="ring${st.ringNew === F.ri ? ' new' : ''}" ${st.spot != null && st.spot !== F.ri ? 'opacity=".25"' : ''}>`;
    const R0 = refSign(F.ri), base = D ? (R0 + D.yh - 1) % 12 : null, start = st.recount && D ? base : R0;
    for (let i = 0; i < 12; i++) {
      const h = J.house(start, i);
      const planetOn = !D && sel.t === 'planet' && P[sel.id].sign === i, signOn = sel.t === 'sign' && sel.id === i;
      const yr = D && base === i, asp = !D && aspSigns.includes(i);
      let fill = 'transparent', op = 1;
      if (planetOn || yr) fill = F.col; else if (signOn) fill = '#ffffff1e'; else if (asp) fill = '#9fb2ff22';
      s += `<path class="hit" data-sign="${i}" data-ri="${F.ri}" d="${wedge(i, F.r1, F.r2)}" fill="${fill}" fill-opacity="${op}" stroke="#e9c46a55"/>`;
      const [x, y] = pt((F.r1 + F.r2) / 2, i * 30 + 15), dark = planetOn || yr;
      if (h === 1) s += `<circle cx="${f(x)}" cy="${f(y)}" r="20" fill="none" stroke="${F.col}" stroke-width="3"/>`;
      s += `<text x="${f(x)}" y="${f(y)}" text-anchor="middle" dominant-baseline="central" font-size="${h === 1 ? 24 : 22}" font-weight="${dark || h === 1 ? 600 : 500}" fill="${dark ? '#14102a' : h === 1 ? F.col : '#eef0ff'}">${h}</text>`;
    }
    s += '</g>';
  }
  // ring captions at Makara-top position
  for (const F of FR) {
    if (F.ri >= st.rings) continue;
    const [x, y] = pt(F.r2 - 11, 9 * 30 + 15); // along the ring, clear of the number below it
    s += `<text x="${f(x)}" y="${f(y)}" transform="rotate(-15 ${f(x)} ${f(y)})" text-anchor="middle" dominant-baseline="central" font-size="13" letter-spacing="1" fill="${F.col}" font-weight="600" stroke="#0d1238" stroke-width="4" paint-order="stroke">${F.name.toUpperCase()}</text>`;
  }
  s += `<circle r="160" fill="#080b26" stroke="#e9c46a55"/>`;
  // centre text
  let c1 = '', c2 = '';
  if (D) { c1 = `Year ${D.yearNo}`; c2 = `House ${D.yh} from each`; }
  else if (sel.t === 'none') c1 = sel.id;
  else if (sel.t === 'planet') { c1 = J.PL[sel.id].n; c2 = FRAME_BY_REF.map((F, ri) => J.house(refSign(ri), P[sel.id].sign)).join(' · '); }
  else { c1 = SN(sel.id); c2 = FRAME_BY_REF.map((F, ri) => J.house(refSign(ri), sel.id)).join(' · '); }
  s += `<text y="-22" text-anchor="middle" font-size="46" fill="#eef0ff" style="font-family:Marcellus,serif">${esc(c1)}</text>`;
  if (!D && sel.t === 'sign') s += `<text y="-70" text-anchor="middle" font-size="24" fill="#c4caee">${J.SIGNS_EN[sel.id]}</text>`;
  if (!D && sel.t === 'planet') s += `<text y="-70" text-anchor="middle" font-size="24" fill="#c4caee">${PN(sel.id)}</text>`;
  s += `<text y="34" text-anchor="middle" font-size="${D ? 26 : 36}" font-weight="500" fill="#eef0ff">${esc(c2)}</text>`;
  if (st.rings < 3 && !D) s = s.slice(0, s.lastIndexOf('<text')); // no three-ring summary before there are three rings
  if (!D && st.rings === 3 && sel.t !== 'none') s += `<text y="74" text-anchor="middle" font-size="19" fill="#a7aed6">Lagna · Chandra · Surya</text>`;
  // aspect curves
  if (!D && sel.t === 'planet' && st.asp) {
    const [px, py] = pt(470, P[sel.id].lon);
    for (const a of J.aspectsOf(sel.id, P[sel.id], st.opt)) {
      for (const F of FR) {
        const [tx, ty] = pt((F.r1 + F.r2) / 2, a.sign * 30 + 15), cx = (px + tx) * .28, cy = (py + ty) * .28;
        s += `<path d="M${f(px)} ${f(py)}Q${f(cx)} ${f(cy)} ${f(tx)} ${f(ty)}" fill="none" stroke="#9fb2ff" stroke-opacity=".7" stroke-width="2"/>`;
      }
    }
    // line from planet through its three wedges
    const [ix, iy] = pt(180, P[sel.id].lon);
    s += `<line x1="${f(px)}" y1="${f(py)}" x2="${f(ix)}" y2="${f(iy)}" stroke="#ffffff" stroke-opacity=".5" stroke-width="2"/>`;
  }
  // planets outside the band, stacked when close
  const ps = J.ORDER.map(k => ({ k, lon: P[k].lon })).sort((a, b) => a.lon - b.lon);
  let prev = -99, lane = 0;
  for (const p of ps) { lane = p.lon - prev < 7 ? (lane + 1) % 2 : 0; prev = p.lon; p.r = lane ? 503 : 470; }
  for (const p of ps) {
    const [x, y] = pt(p.r, p.lon), on = sel.t === 'planet' && sel.id === p.k, pp = P[p.k];
    const edge = pp.deg < 1 / 6 || pp.deg > 30 - 1 / 6;
    const col = nat(p.k) === 'benefic' ? '#f6d77a' : '#ff8fa8';
    s += `<g class="hit" data-planet="${p.k}" tabindex="0" role="button" aria-label="${PN(p.k)} in ${SN(pp.sign)}">
      <circle cx="${f(x)}" cy="${f(y)}" r="${on ? 24 : 20}" fill="${on ? '#4f6bff' : '#1c2470'}" stroke="${col}" stroke-width="${on ? 4 : 2.5}"/>
      <text x="${f(x)}" y="${f(y)}" text-anchor="middle" dominant-baseline="central" font-size="16" font-weight="600" fill="#fff">${J.PL[p.k].ab}${pp.retro && p.k !== 'ra' && p.k !== 'ke' ? 'ᴿ' : ''}</text>
      ${edge ? `<circle cx="${f(x + 17)}" cy="${f(y - 17)}" r="6" fill="#ff6f91"/>` : ''}</g>`;
  }
  $('wheel').innerHTML = s;
}

/* ---------- detail panel ---------- */
function frameCards(fn) {
  return `<div class="three">${FRAME_BY_REF.map((F, ri) => `<div class="frame" style="color:${F.col}">${fn(F, ri)}</div>`).join('')}</div>`;
}
function renderDetail() {
  if (st.sel.t === 'none') { $('detail').innerHTML = ''; return; }
  const c = st.c, P = c.P, sel = st.sel;
  let h = '';
  if (sel.t === 'planet') {
    const k = sel.id, p = P[k], dg = J.dignity(k, p);
    h += `<h3>${esc(J.PL[k].n)} <span class="mute" style="font-size:18px">${PN(k)}</span></h3>`;
    h += `<p class="mute" style="margin:0">${SE(p.sign)} ${J.fmtDeg(p.deg)}${p.retro && k !== 'ra' && k !== 'ke' ? ', retrograde' : ''} · ${esc(dg.label)} · <span class="${nat(k) === 'benefic' ? 'pos' : 'neg'}">${nat(k)}</span> here</p>`;
    if (p.deg < 1 / 6 || p.deg > 30 - 1 / 6) h += `<p class="small warn" style="margin:6px 0 0">Within 0°10′ of a sign edge: confirm its sign in full ephemeris software.</p>`;
    h += frameCards((F, ri) => { const hh = J.house(refSign(ri), p.sign); return `<strong>${F.name}</strong><b>${hh}</b><span>${HOUSES[hh]}</span>`; });
    const hs = FRAME_BY_REF.map((F, ri) => J.house(refSign(ri), p.sign));
    const kind = x => J.DUSTHANA.includes(x) ? 'a dusthana (6, 8, 12)' : J.KENDRA.includes(x) ? 'a kendra (1, 4, 7, 10)' : J.TRIKONA.includes(x) ? 'a trikona (1, 5, 9)' : [3, 11].includes(x) ? 'an upachaya (3, 6, 10, 11)' : 'a neutral house';
    h += `<p>${PN(k)} signifies ${KARAKA[k]}. It falls in ${kind(hs[0])} from Lagna, ${kind(hs[1])} from the Moon and ${kind(hs[2])} from the Sun. ${new Set(hs.map(x => J.DUSTHANA.includes(x))).size === 1 ? 'All three frames agree on its character.' : 'The frames disagree, so its results are mixed: what is hard from one starting point is easier from another.'}</p>`;
    const asp = J.aspectsOf(k, p, st.opt);
    h += `<h3 style="margin-top:14px">Aspects</h3>`;
    h += asp.length ? `<table><thead><tr><th>Sign</th><th class="L">Lagna</th><th class="C">Chandra</th><th class="S">Surya</th></tr></thead><tbody>${asp.map(a => `<tr><td>${SE(a.sign)} <span class="mute small">(${a.h}th)</span></td>${FRAME_BY_REF.map((F, ri) => `<td>${J.house(refSign(ri), a.sign)}</td>`).join('')}</tr>`).join('')}</tbody></table>`
      : `<p class="mute">No aspects with the current setting.</p>`;
  } else {
    const s = sel.id, occ = J.ORDER.filter(k => P[k].sign === s), by = J.aspectedBy(c, s, st.opt).filter(k => P[k].sign !== s);
    h += `<h3>${SN(s)} <span class="mute" style="font-size:18px">${J.SIGNS_EN[s]} · lord ${PN(J.LORD[s])}</span></h3>`;
    h += `<p class="mute" style="margin:0">${occ.length ? 'Holds ' + occ.map(PN).join(', ') : 'Empty'}${by.length ? ' · aspected by ' + by.map(PN).join(', ') : ''}</p>`;
    h += frameCards((F, ri) => { const hh = J.house(refSign(ri), s), sc = J.scoreHouse(c, st.sd.nat, refSign(ri), hh, st.opt).score; return `<strong>${F.name}</strong><b>${hh}</b><span>${HOUSES[hh]}</span><span class="${sc > 0 ? 'pos' : sc < 0 ? 'neg' : ''}">Score ${sc > 0 ? '+' : ''}${sc}</span>`; });
    h += `<p class="small mute">Tap a planet on the wheel to see it from all three frames.</p>`;
  }
  $('detail').innerHTML = h; terms($('detail'));
}

/* ---------- convergence table ---------- */
function cellStyle(sc) {
  const a = Math.min(Math.abs(sc) / 5, 1) * .75 + .1;
  return sc > 0 ? `background:rgba(246,215,122,${a.toFixed(2)});color:${a > .5 ? '#1d1600' : '#fff'}` : sc < 0 ? `background:rgba(255,111,145,${a.toFixed(2)});color:${a > .75 ? '#2a0010' : '#fff'}` : 'background:#ffffff0c';
}
function renderConv() {
  const H = st.sd.houses;
  const all = H.filter(x => x.pos === 3).map(x => x.h), bad = H.filter(x => x.neg === 3).map(x => x.h);
  $('convTitle').textContent = all.length
    ? `House${all.length > 1 ? 's' : ''} ${all.join(', ')} ${all.length > 1 ? 'are' : 'is'} supported from all three frames`
    : 'No house is supported from all three frames';
  $('convLead').textContent = `${bad.length ? `House${bad.length > 1 ? 's' : ''} ${bad.join(', ')} ${bad.length > 1 ? 'are' : 'is'} afflicted from all three. ` : ''}A house says more when all three frames agree about it. Each cell scores one house from one frame; tap a cell to see why.`;
  let t = `<thead><tr><th>House</th><th class="L">Lagna</th><th class="C">Chandra</th><th class="S">Surya</th><th>Agreement</th><th>Delivery</th></tr></thead><tbody>`;
  for (const x of H) {
    t += `<tr><td><b>${x.h}</b> <span class="mute small">${HOUSES[x.h]}</span></td>`;
    x.per.forEach((p, ri) => {
      const on = st.cell.h === x.h && st.cell.ri === ri;
      t += `<td><button class="cell" data-h="${x.h}" data-ri="${ri}" style="${cellStyle(p.score)};${on ? 'outline:3px solid #fff' : ''}" aria-label="House ${x.h} from ${FRAME_BY_REF[ri].name}: ${SN(p.sign)}, score ${p.score}">${p.score > 0 ? '+' : ''}${p.score}<small>${SN(p.sign)}</small></button></td>`;
    });
    const m = st.meter[x.h - 1], dv = st.deliv[x.h - 1];
    const dots = [0, 1, 2].map(i => `<i class="${i < m.support ? 's' : i < m.support + m.pressure ? 'p' : ''}"></i>`).join('');
    t += `<td class="agree" data-col="agree"><span class="m" aria-hidden="true">${dots}</span>${esc(m.label)}</td><td class="deliv" data-col="deliv">${dv.note ? esc(dv.note) : '<span class="mute">–</span>'}</td></tr>`;
  }
  $('conv').innerHTML = t + '</tbody>';
  const { h, ri } = st.cell, p = H[h - 1].per[ri], F = FRAME_BY_REF[ri];
  $('convWhy').innerHTML = `<h3>House ${h} from <span style="color:${F.col}">${F.name}</span></h3>
   <p class="mute" style="margin:0">${SE(p.sign)} · ${HOUSES[h]}</p>
   <p style="font-size:40px;font-family:Marcellus,serif;margin:8px 0" class="${p.score > 0 ? 'pos' : p.score < 0 ? 'neg' : ''}">${p.score > 0 ? '+' : ''}${p.score}</p>
   <ul class="why">${p.items.length ? p.items.map(i => `<li><span>${esc(i.why)}</span><span class="${i.v > 0 ? 'pos' : 'neg'}">${i.v > 0 ? '+' : ''}${i.v}</span></li>`).join('') : '<li>No occupants, aspects or lord factors</li>'}</ul>
   <p class="small" style="margin:12px 0 0">Agreement across the three frames: <b>${esc(st.meter[h - 1].label)}</b> (${st.meter[h - 1].support} of 3 support, ${st.meter[h - 1].pressure} of 3 pressure). This counts frames that agree; it is not a probability.</p>
   ${st.deliv[h - 1].note ? `<p class="small deliv" style="margin:6px 0 0"><b>${esc(st.deliv[h - 1].note)}:</b> ${st.deliv[h - 1].why.map(esc).join('; ')}.</p>` : ''}`;
  terms($('convWhy'));
}


/* ---------- theme wheel: the twelve houses at a glance, and one house in words ---------- */
const SHORT = ['', 'Self', 'Wealth', 'Courage', 'Home', 'Children', 'Service', 'Partner', 'Crises', 'Fortune', 'Career', 'Gains', 'Release'];
const ICON = ['', // 24 x 24, drawn as strokes
  'M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM4 21c0-4 3.5-6.5 8-6.5s8 2.5 8 6.5',
  'M4 7c0-1.700 3.600-3 8-3s8 1.300 8 3-3.600 3-8 3-8-1.300-8-3ZM4 7v5c0 1.700 3.600 3 8 3s8-1.300 8-3V7M4 12v5c0 1.700 3.600 3 8 3s8-1.300 8-3v-5',
  'M6 21V4M6 4.500c4-2 7 2 12 0v9c-5 2-8-2-12 0',
  'M3.500 11.500 12 4l8.500 7.500M6 9.500V20h12V9.500M10 20v-5.500h4V20',
  'M12 21v-9M12 13C12 8.500 9 6 4 6c0 5 3 7 8 7ZM12 11c0-4 3-6.500 8-6.500 0 5-3 6.500-8 6.500',
  'M12 3 5 5.500V11c0 5 3 8 7 10 4-2 7-5 7-10V5.500L12 3ZM9 11.500l2.200 2.200L15.200 9.500',
  'M9 7a5 5 0 1 0 0 10A5 5 0 0 0 9 7ZM15 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10Z',
  'M6 3h12M6 21h12M7.500 3c0 5 3 6.500 4.500 9 1.500-2.500 4.500-4 4.500-9M7.500 21c0-5 3-6.500 4.500-9 1.500 2.500 4.500 4 4.500 9',
  'M12 3.500l2.600 5.400 5.900.8-4.300 4.100 1.100 5.900L12 16.800l-5.300 2.900 1.100-5.900L3.500 9.700l5.900-.8L12 3.500Z',
  'M4 8h16v11H4zM9 8V5h6v3M4 13h16',
  'M4 20h16M5 16l5-5 3.500 3.500L20 7M15 7h5v5',
  'M10 4H5v16h5M10 12h10M16 8l4 4-4 4'];
const icon = h => `<path d="${ICON[h]}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`;
const sg = v => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v);
const agreeOf = h => { const m = st.meter[h - 1], side = m.support > m.pressure ? 's' : m.pressure > m.support ? 'p' : '', n = side === 's' ? m.support : side ? m.pressure : 0; return n >= 2 ? side + n : 'n'; };
const AGREE = { s3: ['#d2b86d', '#1d1600', 'support from all three'], s2: ['#8a6830', '#fff', 'support from two of three'], p3: ['#d96283', '#2a0010', 'pressure from all three'], p2: ['#763a5e', '#fff', 'pressure from two of three'], n: ['#1a2050', '#eef0ff', 'no agreement'] };
function renderTheme() {
  const sel = st.house, C = 295, yh = st.ageNow == null ? null : Math.floor(st.ageNow) % 12 + 1;
  let s = '', lines = '', people = '';
  for (let h = 1; h <= 12; h++) {
    const dim = sel && sel !== h, a0 = st.mask ? ['#1a2050', '#eef0ff', st.mask === h ? 'the question is about this house' : ''] : AGREE[agreeOf(h)], a = dim ? [a0[0], '#d9def8', a0[2]] : a0, [x, y] = pt(C, h * 30 - 15), per = st.sd.houses[h - 1].per;
    const marks = per.map((p, i) => `<text x="${f(x + (i - 1) * 30)}" y="${f(y + 53)}" text-anchor="middle" font-size="30" font-weight="600" fill="${a[1]}">${p.score > 0 ? '+' : p.score < 0 ? '−' : '·'}</text>`).join('');
    s += `<g class="slice" data-house="${h}" tabindex="0" role="button" aria-pressed="${sel === h}" aria-label="House ${h}, ${HOUSES[h]}${a[2] ? ': ' + a[2] : ''}">
      <path class="edge" d="${wedge(h - 1, 150, 420)}" fill="${a[0]}" stroke="#0a0e2b" stroke-width="5" ${dim ? 'fill-opacity=".32"' : ''}/>
      <text x="${f(x - 24)}" y="${f(y - 27)}" text-anchor="middle" font-size="34" font-weight="600" fill="${a[1]}">${h}</text>
      <g transform="translate(${f(x)} ${f(y - 62)}) scale(1.85)" style="color:${a[1]}">${icon(h)}</g>
      <text x="${f(x)}" y="${f(y + 16)}" text-anchor="middle" font-size="31" font-weight="500" fill="${a[1]}">${SHORT[h]}</text>${st.mask ? '' : marks}</g>`;
  }
  if (yh && !st.mask) { const [x1, y1] = pt(428, yh * 30 - 29), [x2, y2] = pt(428, yh * 30 - 1); s += `<path d="M${f(x1)} ${f(y1)}A428 428 0 0 0 ${f(x2)} ${f(y2)}" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round"/>`; }
  if (st.mask) s += `<path d="${wedge(st.mask - 1, 150, 420)}" fill="none" stroke="#f4c45a" stroke-width="8" pointer-events="none"/>`;
  let mid = st.mask ? ['House', st.mask, ''] : ['Tap a', 'house', ''];
  if (sel) {
    const ri = st.houseRi, F = FRAME_BY_REF[ri], ref = refSign(ri), per = st.sd.houses[sel - 1].per[ri], by = {};
    for (const i of per.items) (by[i.k] = by[i.k] || []).push(i);
    s += `<path d="${wedge(sel - 1, 150, 420)}" fill="none" stroke="#fff" stroke-width="7" pointer-events="none"/>`;
    // the planets stand in the houses of the count being shown
    const ps = J.ORDER.map(k => ({ k, lon: J.nrm(st.c.P[k].lon - ref * 30) })).sort((a, b) => a.lon - b.lon);
    let prev = -99;
    for (const p of ps) { p.at = Math.max(p.lon, prev + 6.5); prev = p.at; }
    for (const p of ps) {
      const its = by[p.k], [x, y] = pt(464, p.at), sum = its ? its.reduce((a, i) => a + i.v, 0) : 0, col = sum > 0 ? '#ffe08a' : sum < 0 ? '#ff8fa8' : '#dfe3ff';
      if (its) {
        const [a, b] = pt(440, p.at), lord = its.every(i => i.type.startsWith('lord')), here = J.house(ref, st.c.P[p.k].sign) === sel;
        const [tx, ty] = pt(here ? 372 : 174, here ? p.at : sel * 30 - 15); // stop short of the slice's own label
        const d = here ? `M${f(a)} ${f(b)}L${f(tx)} ${f(ty)}` : `M${f(a)} ${f(b)}Q${f((a + tx) * .22)} ${f((b + ty) * .22)} ${f(tx)} ${f(ty)}`;
        lines += `<g class="cause" data-why="${p.k}"><path d="${d}" fill="none" stroke="#0a0e2b" stroke-width="12" stroke-opacity=".7"/><path ${lord ? 'stroke-dasharray="14 10"' : 'class="why-line" pathLength="1"'} d="${d}" fill="none" stroke="${col}" stroke-width="6" stroke-linecap="round"/><circle cx="${f(tx)}" cy="${f(ty)}" r="9" fill="${col}"/></g>`;
        const [bx, by2] = pt(410, p.at), label = its.map(i => sg(i.v)).join(' '), w = 22 + label.length * 15;
        people += `<g pointer-events="none"><rect x="${f(bx - w / 2)}" y="${f(by2 - 18)}" width="${w}" height="36" rx="18" fill="${col}" stroke="#0a0e2b" stroke-width="3"/><text x="${f(bx)}" y="${f(by2)}" text-anchor="middle" dominant-baseline="central" font-size="26" font-weight="600" fill="#14102a">${label}</text></g>`;
      }
      people += `<g pointer-events="none" ${its ? '' : 'opacity=".55"'}><circle cx="${f(x)}" cy="${f(y)}" r="24" fill="#1c2470" stroke="${col}" stroke-width="${its ? 5 : 2}"/><text x="${f(x)}" y="${f(y)}" text-anchor="middle" dominant-baseline="central" font-size="22" font-weight="600" fill="#fff">${J.PL[p.k].ab}</text></g>`;
    }
    mid = [`House ${sel}`, sg(per.score), `from ${F.name}`];
  }
  s += lines + `<circle r="148" fill="#080b26" stroke="#e9c46a55"/>` + people;
  s += sel ? `<text y="-52" text-anchor="middle" font-size="36" fill="#eef0ff">${mid[0]}</text><text y="30" text-anchor="middle" font-size="78" fill="#eef0ff" style="font-family:Marcellus,serif">${mid[1]}</text><text y="80" text-anchor="middle" font-size="32" fill="#c4caee">${mid[2]}</text>`
    : `<text y="-6" text-anchor="middle" font-size="42" fill="#eef0ff" style="font-family:Marcellus,serif">${mid[0]}</text><text y="42" text-anchor="middle" font-size="42" fill="#eef0ff" style="font-family:Marcellus,serif">${mid[1]}</text>`;
  $('theme').innerHTML = s;
}
const ofSample = () => !st.rec;
function renderBrief() {
  const lines = J.read.briefText(J.read.brief(st.meter, st.deliv, st.ageNow), HOUSES);
  const link = h => `<button type="button" class="hlink" data-bh="${h}" aria-label="Show why for house ${h}">${h}</button>`;
  $('themesTitle').textContent = ofSample() ? 'The sample chart at a glance' : `${st.rec.name === 'My chart' ? 'Your chart' : st.rec.name} at a glance`;
  $('themesLead').textContent = st.mode === 'mychart' && !st.rec ? 'This is the sample chart. Fill in your birth details above and your own appears here. Gold areas are supported; pink ones ask for more care, which is not the same as bad luck. Most charts have plenty of both.' : 'Gold areas are supported, pink ones ask for more care, and stronger colour means more agreement. Tap any area to see what causes it, in lines and in words.';
  $('brief').innerHTML = `<h3 id="briefH">${ofSample() ? 'The sample chart in brief' : 'Your chart in brief'}</h3>
   <ul>${lines.map(l => `<li>${esc(l).replace(/\[\[(\d+)\]\]/g, (_, h) => link(h))}</li>`).join('')}</ul>
   <p class="small mute" style="margin:0">Read these as where the classical method puts its weight, not as predictions. Tap a house number to see why.</p>`;
}
function renderHouse() {
  const h = st.house; $('brief').hidden = !!h; $('house').hidden = !h; $('themes').classList.toggle('picked', !!h);
  if (!h) { $('house').innerHTML = ''; return; }
  const t = J.read.story(st.sd, st.deliv, h, HOUSES), ri = st.houseRi, fr = t.frames[ri], F = FRAME_BY_REF[ri];
  $('house').innerHTML = `<button type="button" id="houseBack">← Whole chart</button>
   <div class="hh"><svg viewBox="0 0 24 24" aria-hidden="true">${icon(h)}</svg><div><h3 id="houseH" tabindex="-1">House ${h}: ${SHORT[h]}</h3><p class="small mute" style="margin:0">${HOUSES[h]}</p></div></div>
   <p class="mean">${esc(t.meaning)}</p>
   <p>${esc(t.headline)}</p>
   ${t.delivery.note ? `<p class="deliv" style="font-size:15px"><b>${esc(t.delivery.note[0].toUpperCase() + t.delivery.note.slice(1))}.</b> ${esc(t.delivery.text)}</p>` : ''}
   <p class="small mute" style="margin:14px 0 0" id="countL">Counted from</p>
   <div class="count" role="group" aria-labelledby="countL">${t.frames.map((x, i) => `<button type="button" data-count="${i}" aria-pressed="${i === ri}"><b>${sg(x.score)}</b>${FRAME_BY_REF[i].name}</button>`).join('')}</div>
   <p class="small mute" style="margin:0">From ${F.name}${['', ', the Moon', ', the Sun'][ri]}, house ${h} falls in ${SE(fr.sign)}. ${fr.reasons.length ? `These add up to ${sg(fr.score)}:` : ''}</p>
   <div class="reasons">${fr.reasons.map(r => `<details data-k="${r.k}"><summary><span class="pt ${r.v > 0 ? 'g' : 'b'}">${sg(r.v)}</span><span>${esc(r.title)} <span class="mute small">(${J.PL[r.k].ab})</span></span></summary><p>${esc(r.detail)}</p></details>`).join('') || '<p style="padding:8px 0 0">No planet sits here or looks at this house from this count, and its ruling planet is in a neutral place, so the score is 0.</p>'}</div>
   <details class="more"><summary>What this can and cannot tell you</summary>
    <p>The points are this page’s way of putting Parashara’s rules into numbers. Agreement counts how many of the three starting points lean the same way; it is not a probability and not a forecast.${t.delivery.why.length ? ' On strength: ' + esc(t.delivery.why.join('; ')) + '.' : ''}</p>
    <p><button type="button" id="houseTable">See house ${h} in the score table</button></p></details>`;
  terms($('house'));
}
function leadCount(h) { // the count that shows the majority side most clearly
  const m = st.meter[h - 1], per = st.sd.houses[h - 1].per, sgn = m.pressure > m.support ? -1 : 1;
  return per.reduce((best, p, i) => p.score * sgn > per[best].score * sgn ? i : best, 0);
}
function pickHouse(h, ri, focus) {
  st.house = h;
  if (h) {
    st.houseRi = ri != null ? ri : leadCount(h);
    st.cell = { h, ri: st.houseRi }; renderConv(); logEv({ type: 'house', h });
  }
  renderTheme(); renderHouse(); checkTask();
  if (focus) focus();
}
$('house').addEventListener('toggle', e => {
  const open = [...document.querySelectorAll('#house .reasons details[open]')].map(d => d.dataset.k); // the open reasons' lines stand out
  for (const g of document.querySelectorAll('#theme .cause')) g.classList.toggle('faint', open.length > 0 && !open.includes(g.dataset.why));
  if (e.target.open && e.target.closest('.reasons')) { logEv({ type: 'why', h: st.house }); checkTask(); }
}, true); // toggle does not bubble
const sliceEl = h => document.querySelector(`#theme [data-house="${h}"]`);
const pickSlice = e => { if (st.quiz) return; const g = e.target.closest('[data-house]'); if (!g) return; const h = +g.dataset.house; pickHouse(st.house === h ? null : h, null, () => sliceEl(h).focus({ preventScroll: true })); };
$('theme').addEventListener('click', pickSlice);
$('theme').addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pickSlice(e); } });
$('brief').addEventListener('click', e => { const b = e.target.closest('[data-bh]'); if (b) pickHouse(+b.dataset.bh, null, () => $('houseH').focus({ preventScroll: true })); });
$('house').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.id === 'houseBack') { const h = st.house; pickHouse(null, null, () => sliceEl(h).focus({ preventScroll: true })); }
  else if (b.dataset.count) pickHouse(st.house, +b.dataset.count, () => document.querySelector(`#house [data-count="${b.dataset.count}"]`).focus({ preventScroll: true }));
  else if (b.id === 'houseTable') { setView('detailed'); const c = document.querySelector(`#conv .cell[data-h="${st.cell.h}"][data-ri="${st.cell.ri}"]`); c.focus({ preventScroll: true }); c.scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' }); }
});

/* ---------- timing ---------- */
const fmtDate = jd => J.jdToDate(jd).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
const VCOL = { ke: '#6d5a9c', ve: '#c795ad', su: '#d9803f', mo: '#a3b1e3', ma: '#a63f58', ra: '#2f727a', ju: '#d2a548', sa: '#4a5796', me: '#3d7a62' }; // night tones, one per planet
const VINK = k => 'vesumoju'.includes(k) ? '#0a0e2b' : '#fff';
function linkText(lord, yh) {
  const l = J.read.periodLink(st.c, st.sd, lord, yh, st.opt), by = {};
  l.frames.forEach((f, i) => f.ways.forEach(w => (by[w] = by[w] || []).push(FRAME_BY_REF[i].name)));
  const and = a => a.length > 1 ? a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1] : a[0];
  const parts = Object.entries(by).map(([w, fr]) => `${w} this year's house from ${and(fr)}`);
  return `${PN(lord)} period: ${parts.length ? parts.join('; ') : 'does not occupy, aspect or rule this year\u2019s house in any frame'}`;
}
function renderVim(jdAt) {
  const V = st.vim, AGE = 108, YR = 365.2425, x = jd => Math.max(0, Math.min(100, (jd - st.c.jd) / YR / AGE * 100));
  const now = J.vim.at(V, jdAt), m = V.maha.find(q => q.start <= jdAt && jdAt < q.end);
  const blocks = V.maha.filter(q => x(q.end) > 0 && x(q.start) < 100).map(q => `<span class="maha" style="left:${x(q.start).toFixed(2)}%;width:${(x(q.end) - x(q.start)).toFixed(2)}%;background:${VCOL[q.lord]};color:${VINK(q.lord)}" title="${PN(q.lord)} ${fmtDate(q.start)} – ${fmtDate(q.end)}">${J.PL[q.lord].ab}</span>`).join('');
  let antar = '';
  if (m) { const ax = jd => (jd - m.start) / (m.end - m.start) * 100; antar = `<div class="lab">${PN(m.lord)} mahadasha, its antardashas</div><div class="row">${m.antar.map(a => `<span class="antar" style="left:${ax(a.start).toFixed(2)}%;width:${(ax(a.end) - ax(a.start)).toFixed(2)}%;background:${VCOL[a.lord]};color:${VINK(a.lord)}" title="${PN(a.lord)} ${fmtDate(a.start)} – ${fmtDate(a.end)}">${J.PL[a.lord].ab}</span>`).join('')}<span class="now" style="left:${ax(jdAt).toFixed(2)}%"></span></div>`; }
  $('vim').innerHTML = `<div class="lab">Mahadashas from birth to age ${AGE}</div><div class="row">${blocks}<span class="now" style="left:${x(jdAt).toFixed(2)}%"></span></div>${antar}`;
  const bal = V.balance, by = Math.floor(bal.years), bm = Math.floor((bal.years - by) * 12);
  const a = now && m.antar.find(q => q.start <= jdAt && jdAt < q.end);
  $('vimNow').innerHTML = now ? `<b>${PN(now.maha)}–${PN(now.antar)}</b> at this date: ${PN(now.maha)} mahadasha ${fmtDate(m.start)} – ${fmtDate(m.end)}, ${PN(now.antar)} antardasha ${fmtDate(a.start)} – ${fmtDate(a.end)}. <span class="mute">At birth ${by} years ${bm} months of the ${PN(bal.lord)} period remained. Years of ${J.vim.YEAR_DAYS} days.</span>` : 'Outside the 120-year cycle.';
  terms($('vimNow'));
  return now;
}
/* Every year of life as twelve-year rows. Colour, sign and dot are explained in words beside it by yearStory(). */
const mark = (side, n) => side ? `${side === 'support' ? '+' : '−'}${n}` : '·';
const tone = (side, n) => AGREE[side ? (side === 'support' ? 's' : 'p') + n : 'n'];
function renderLife() {
  const Y = st.life; let alt = 0, last = null, s = `<div class="r hd" aria-hidden="true">${SHORT.slice(1).map((x, i) => `<span><b>${i + 1}</b><span>${x}</span></span>`).join('')}</div>`;
  for (let row = 0; row < 9; row++) {
    const ys = Y.slice(row * 12, row * 12 + 12), runs = [];
    for (const y of ys) { let left = 1; for (const p of y.parts) { left -= p.width; const r = runs[runs.length - 1]; if (r && r.lord === p.lord) r.w += p.width; else runs.push({ lord: p.lord, w: p.width }); } if (left > 1e-6) runs.push({ lord: null, w: left }); }
    s += `<div class="r">${ys.map(y => { const [bg, fg, words] = tone(y.side, y.n); return `<button type="button" class="yr${y.both ? ' both' : ''}" data-age="${y.age}" tabindex="-1" style="background:${bg};color:${fg}" aria-label="Age ${y.age}, house ${y.yh}, ${SHORT[y.yh]}: ${words}${y.both ? '; both clocks meet' : ''}">${y.age}<span>${mark(y.side, y.n)}</span></button>`; }).join('')}
      <div class="lords">${runs.map(r => { if (r.lord !== last) { alt ^= 1; last = r.lord; } return `<i class="${r.lord ? alt ? 'alt' : '' : 'off'}" style="flex:${r.w.toFixed(4)} 1 0" ${r.lord ? `title="${PN(r.lord)} period"` : ''}>${r.lord ? r.w > 2.5 ? PN(r.lord) : r.w > .8 ? J.PL[r.lord].ab : '' : ''}</i>`; }).join('')}</div></div>`;
  }
  $('life').innerHTML = s;
}
function markLife() {
  const a = Math.min(107, Math.floor(st.age + 1e-6)), now = st.ageNow == null ? -1 : Math.floor(st.ageNow);
  for (const b of $('life').querySelectorAll('.yr')) { const n = +b.dataset.age, on = n === a; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); b.tabIndex = on ? 0 : -1; b.classList.toggle('nowyr', n === now); }
}
function renderTiming() {
  $('timingMsg').hidden = !st.future; $('timingBody').hidden = st.future;
  if (st.future) { $('timingMsg').textContent = 'This birth date is in the future, so no years have run yet. The 12-year cycle and the planetary periods start at the birth moment; come back once it has passed, or check the date.'; return; }
  const D = dash();
  $('age').value = st.age;
  $('ageOut').textContent = `${Math.floor(st.age)} years ${Math.floor((st.age % 1) * 12)} months`;
  const local = J.jdToDate(st.c.jd + st.age * 365.2425);
  if (document.activeElement !== $('when')) $('when').value = `${local.getFullYear()}-${String(local.getMonth() + 1).padStart(2, '0')}-${String(local.getDate()).padStart(2, '0')}`;
  const pct = (a, b) => Math.max(0, Math.min(100, (st.c.jd + st.age * 365.2425 - a) / (b - a) * 100));
  const rows = [['Year', D.yh, D.start, D.end, `Year ${D.yearNo}, cycle ${D.cycle}`], ['Month', D.mh, D.mStart, D.mEnd, ''], ['2½ days', D.ph, D.pStart, D.pEnd, '']];
  $('steps').innerHTML = rows.map(([n, hh, a, b, x]) => `<div class="step"><div><b style="font-size:20px">House ${hh}</b><div class="small mute">${n}</div></div><div><div class="t"><i style="width:${pct(a, b).toFixed(1)}%"></i></div><div class="small mute">${fmtDate(a)} – ${fmtDate(b)}${x ? ' · ' + x : ''}</div></div></div>`).join('');
  markLife();
  const jdAt = st.c.jd + st.age * 365.2425 + 1e-6, vnow = renderVim(jdAt);
  // year reading: the dasha sign treated as the 1st house in each frame
  const t = J.read.yearStory(st.c, st.sd, st.deliv, st.vim, Math.min(107.99, st.age + 1e-6), HOUSES, st.opt);
  $('lifeNow').innerHTML = `<b>${t.title}, ${esc(SHORT[t.yh].toLowerCase())}.</b> ${esc(t.headline)}${t.both ? ' Both clocks meet.' : ''}`;
  let r = `<h3>${t.title}</h3><p class="mute" style="margin:4px 0 0">${t.theme} · year ${t.yearNo} of life</p><p class="mean">${esc(t.meaning)}</p><p>${esc(t.headline)}</p>
   <p><b>The second clock.</b> ${esc(t.period)} ${esc(t.together)}</p>
   ${t.links.length ? `<details class="more"><summary>How these planets connect to house ${t.yh}</summary>${t.links.map(x => `<p>${esc(x)}</p>`).join('')}</details>` : ''}
   <details class="more"><summary>This year in the three rings</summary><h4 style="margin:8px 0 0">House ${D.yh} becomes the 1st</h4><p class="mute">${HOUSES[D.yh]}. Each frame starts the count from a different sign this year.</p>`;
  r += frameCards((F, ri) => {
    const s = (refSign(ri) + D.yh - 1) % 12, sc = J.scoreHouse(st.c, st.sd.nat, s, 1, st.opt), occ = J.ORDER.filter(k => st.c.P[k].sign === s);
    return `<strong>${F.name}</strong><b style="font-size:24px">${SN(s)}</b><span>${J.SIGNS_EN[s]}</span><span>${occ.length ? occ.map(k => J.PL[k].ab).join(' ') : 'empty'}</span><span class="${sc.score > 0 ? 'pos' : sc.score < 0 ? 'neg' : ''}">As the year's 1st: ${sc.score > 0 ? '+' : ''}${sc.score}</span>`;
  });
  const sum = st.sd.houses[D.yh - 1].per.reduce((a, b) => a + b.score, 0);
  const mt = st.meter[D.yh - 1];
  r += `<p>House ${D.yh} scores ${sum > 0 ? '+' : ''}${sum} across the three frames in the birth chart (agreement: ${esc(mt.label)}). ${mt.support >= 2 ? 'This is a year when a theme the frames agree on wakes up.' : mt.pressure >= 2 ? 'This is a year when a pressure the frames agree on wakes up.' : 'The frames do not agree strongly about this house.'}</p>`;
  if (vnow) r += `<p class="small"><b>Running periods.</b> ${esc(linkText(vnow.maha, D.yh))}. ${vnow.antar !== vnow.maha ? esc(linkText(vnow.antar, D.yh)) + '.' : ''} A year's house and a period lord that touches it point at the same theme; transits are also read alongside.</p>`;
  const was = [...$('yearRead').querySelectorAll('details')].map(d => d.open); // what the reader opened stays open from year to year
  $('yearRead').innerHTML = r + '</details>'; terms($('yearRead'));
  $('yearRead').querySelectorAll('details').forEach((d, i) => { d.open = !!was[i]; });
}

/* ---------- the nine periods, and the planets in the body ---------- */
st.bodyText = 'garuda';
const running = () => { const v = st.future ? null : J.vim.at(st.vim, st.c.jd + st.ageNow * 365.2425 + 1e-6); return v ? v.maha : null; };
// A figure seated in meditation, hands in the lap, on a lotus. One half is drawn and mirrored.
const FIGURE = (() => {
  const legs = `<path d="M0 462C36 450 88 444 122 464C146 480 142 505 112 511C74 518 32 518 0 518Z"/>`;
  const torso = `<path d="M0 194H15C15 213 21 221 40 228C60 235 72 243 78 258C80 282 66 312 58 344C52 368 52 398 58 424C62 442 60 456 54 466H0Z"/>`;
  const arm = `<path d="M62 236C82 243 92 256 97 278C104 310 113 344 112 372C111 392 94 408 70 424C48 438 24 448 0 449V431C20 429 38 419 54 405C72 390 82 378 81 362C79 338 70 312 66 288Z"/>`;
  const head = `<path d="M0 82C23 82 39 100 39 127C39 158 23 189 0 193Z"/><path d="M39 126C47 123 48 146 37 152"/>`;
  const half = legs + torso + arm + head;
  const line = `<path d="M8 238C22 233 38 236 50 242M50 284C38 296 16 296 5 288M112 511C88 492 48 484 8 494M0 64C11 64 17 71 15 82M10 131C15 127 23 127 28 131M0 163C4 163 5 160 5 157M0 178C6 178 10 176 13 173M20 214C16 222 8 228 0 230M0 98C14 98 28 106 36 118"/>`;
  const petals = [0, 34, 68, 100].map((x, i) => `<path d="M${x - 20} 519C${x - 14} ${532 + i} ${x + 6} ${544 - i * 2} ${x + 14} ${545 - i * 3}C${x + 24} ${536 - i * 2} ${x + 24} 524 ${x + 16} 517Z"/>`).join('');
  const both = g => `${g}<g transform="scale(-1 1)">${g}</g>`;
  return `<defs><radialGradient id="figA"><stop offset="0" stop-color="#f4c45a" stop-opacity=".34"/><stop offset=".6" stop-color="#5a6be0" stop-opacity=".16"/><stop offset="1" stop-color="#5a6be0" stop-opacity="0"/></radialGradient>
    <linearGradient id="figB" gradientUnits="userSpaceOnUse" x1="0" y1="60" x2="0" y2="520"><stop offset="0" stop-color="#3b4799"/><stop offset="1" stop-color="#161e56"/></linearGradient></defs>
    <g transform="translate(300 0)"><ellipse cy="290" rx="190" ry="270" fill="url(#figA)"/><circle cy="132" r="76" fill="none" stroke="#f4c45a" stroke-opacity=".35"/><circle cy="132" r="82" fill="none" stroke="#f4c45a" stroke-opacity=".18" stroke-dasharray="2 5"/>
    <g fill="#252e74" stroke="#e3bd6f" stroke-opacity=".6" stroke-width="1.3">${both(petals)}</g>
    <circle cy="74" r="15" fill="#2a3480" stroke="#e3bd6f" stroke-opacity=".7" stroke-width="1.4"/>
    <g class="figure" fill="url(#figB)">${both(half)}</g><g fill="none" stroke="#e3bd6f" stroke-opacity=".75" stroke-width="1.5" stroke-linecap="round">${both((legs + torso + arm + head).replace(/H0Z|V431C|Z/g, m => m === 'V431C' ? 'M0 431C' : ''))}${both(line)}</g>
    <g fill="#2b367f" stroke="#e3bd6f" stroke-opacity=".8" stroke-width="1.4" stroke-linejoin="round"><path d="M-42 437C-30 452 26 456 42 440C32 430-24 424-42 437Z"/><path d="M42 434C28 446-26 448-40 432C-28 424 24 420 42 434Z"/><path d="M-22 428C-14 418-5 416 0 417C5 416 14 418 22 428" fill="none"/></g>
    <path d="M0 84V488" stroke="#ffe3a0" stroke-opacity=".5" stroke-width="1.5" stroke-dasharray="2 6"/></g>`;
})();
function renderPeriods(focus) {
  const now = running(), k = st.planet || now || 'su', B = J.read.BODY.find(b => b.id === st.bodyText), R = J.read.periodReading(st.c, k);
  $('bodyText').innerHTML = J.read.BODY.map(b => `<button type="button" data-body="${b.id}" aria-pressed="${b.id === B.id}">${b.source}</button>`).join('');
  // a seated figure; the hollow circles are the six chakras and the crown, for orientation only
  let s = FIGURE;
  for (const [y, n] of [[84, 'crown'], [124, 'Ajna'], [212, 'Vishuddha'], [292, 'Anahata'], [386, 'Manipura'], [446, 'Svadhishthana'], [488, 'Muladhara']]) s += `<circle cx="300" cy="${y}" r="7" fill="none" stroke="#ffe3a0" stroke-opacity=".7"/><path class="cname" d="M128 ${y}H290" stroke="#a7aed633"/><text class="cname" x="6" y="${y + 5}" font-size="15" fill="#a7aed6">${n}</text>`;
  const L = Object.entries(B.at).sort((a, b) => a[1][0] - b[1][0]);
  L.forEach(([p, [y, words]], i) => {
    const ty = 52 + i * 55, on = p === k, xs = p === 'ma' ? [282, 318] : [300], [short] = words.split(',');
    s += `<g class="bp" data-bp="${p}" tabindex="0" role="button" aria-pressed="${on}" aria-label="${PN(p)}: ${words}${p === now ? '; its period is running' : ''}">
      <rect x="444" y="${ty - 25}" width="210" height="50" rx="12" fill="${on ? '#f4c45a' : '#1a2050'}" stroke="${on ? '#f4c45a' : '#48529a'}"/>
      <path d="M${xs[xs.length - 1]} ${y}L426 ${ty}H444" fill="none" stroke="${on ? '#f4c45a' : '#a7aed688'}" stroke-width="${on ? 3 : 1.5}"/>
      ${on ? xs.map(x => `<circle class="glow" cx="${x}" cy="${y}" r="17" fill="#f4c45a" fill-opacity=".3"/>`).join('') : ''}${xs.map(x => `<circle cx="${x}" cy="${y}" r="${on ? 9 : 6.5}" fill="${on ? '#f4c45a' : '#dfe3ff'}" stroke="#0a0e2b" stroke-width="2"/>`).join('')}
      <text x="456" y="${ty - 3}" font-size="19" font-weight="600" fill="${on ? '#1d1600' : '#eef0ff'}">${PN(p)}${p === now ? ' · now' : ''}</text>
      <text x="456" y="${ty + 17}" font-size="16.5" fill="${on ? '#1d1600' : '#c4caee'}">${short}</text></g>`;
  });
  $('body').innerHTML = s; $('body').setAttribute('viewBox', innerWidth <= 700 ? '162 20 494 530' : '0 20 656 530'); // a phone drops the chakra names to keep the rest readable
  $('bodyNote').textContent = `${B.source} ${B.verses}. ${B.what} ${B.note} The hollow circles mark the six chakras and the crown, for orientation: Muladhara at the base, then Svadhishthana, Manipura (navel), Anahata (heart), Vishuddha (throat) and Ajna (brow).`;
  const list = (t, a) => a.length ? `<h4>${t}</h4><ul>${a.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : '';
  const spans = st.vim.maha.filter(m => m.lord === k && m.end > st.c.jd).map(m => { const a = Math.max(0, (m.start - st.c.jd) / 365.2425), b = (m.end - st.c.jd) / 365.2425; return `ages ${Math.floor(a)} to ${Math.floor(b)}`; });
  const F = ofSample() ? 'the sample chart' : 'your chart';
  $('periodRead').innerHTML = `<h3>${PN(k)}’s period: ${R.years} years</h3><p class="mute">${k === now ? 'Running now. ' : ''}In ${F}: ${spans.join(' and ') || 'not reached'}.</p>
    <h4>What ${PN(k)} stands for</h4><p>${esc(R.governs)}</p>
    <h4>When ${PN(k)} is well placed</h4><p>${esc(R.well)}</p>
    <h4>When it is poorly placed</h4><p>${esc(R.hard)}</p>
    ${list(`What helps in ${F}`, R.helps)}${list(`What asks for care in ${F}`, R.hinders)}<p style="margin-top:10px"><b>${esc(R.summary)}</b></p>
    <details class="more"><summary>Where this comes from</summary><p><i>Brihat Parashara Hora Shastra</i> ${R.verses}, shortened and in today’s words; the years are from 46.15. The original talks of kings, land and cattle. ${esc(R.extra)}</p><p>This checks the planet’s house from the Lagna, its sign${k === 'mo' ? ', and whether the Moon was waning' : ''}. The text also weighs which planets sit with it or look at it, so read this as a first look, not a forecast. The shorter periods inside add their own colour.</p></details>
    <div class="askbox"><p class="small mute">A question for reflection. This is a modern way to use the periods, not from Parashara.</p><p>${esc(R.ask)}</p></div>`;
  terms($('periodRead'));
  if (focus) $('body').querySelector(`[data-bp="${k}"]`).focus({ preventScroll: true });
}
const pickPlanet = e => { const g = e.target.closest('[data-bp]'); if (g) { st.planet = g.dataset.bp; renderPeriods(true); } };
$('body').addEventListener('click', pickPlanet);
$('body').addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pickPlanet(e); } });
$('bodyText').addEventListener('click', e => { const b = e.target.closest('[data-body]'); if (!b) return; st.bodyText = b.dataset.body; renderPeriods(); $('bodyText').querySelector(`[data-body="${st.bodyText}"]`).focus(); });

/* ---------- agreement against strength ---------- */
const LANES = [[3, 'All three support'], [2, 'Two support'], [0, 'No strong lean'], [-2, 'Two press'], [-3, 'All three press']];
const levelTone = l => tone(l > 0 ? 'support' : l < 0 ? 'pressure' : null, Math.abs(l));
function drawPlot() {
  const P = st.map.points, W = $('plot').clientWidth; if (!W) return;
  const lo = Math.min(.5, ...P.map(p => p.ratio)) - .06, hi = Math.max(1.4, ...P.map(p => p.ratio)) + .06, x = r => 44 + (r - lo) / (hi - lo) * (W - 88);
  const name = p => SHORT[p.h] + (Math.abs(p.ratio - 1) < .08 ? ' ' + Math.round(p.ratio * 100) + '%' : ''); // close to the line, the figure says which side
  const half = p => Math.max(22, name(p).length * 3.7 + 5); // room for the name in any font
  let s = '';
  for (const [level, label] of LANES) {
    const ends = []; let dots = '';
    for (const p of P.filter(q => q.level === level).sort((a, b) => a.ratio - b.ratio)) { // houses of like strength stack instead of covering each other
      let k = ends.findIndex(e => x(p.ratio) - half(p) >= e); if (k < 0) k = ends.length; ends[k] = x(p.ratio) + half(p);
      const [bg, fg] = levelTone(level);
      dots += `<button type="button" class="pt" data-mh="${p.h}" style="left:${x(p.ratio).toFixed(1)}px;top:${22 + k * 56}px" title="House ${p.h}, ${SHORT[p.h]}: ${Math.round(p.ratio * 100)}% of the minimum" aria-label="House ${p.h}, ${SHORT[p.h]}: ${label.toLowerCase()}, strength ${Math.round(p.ratio * 100)}% of the minimum"><i style="background:${bg};color:${fg}">${p.h}</i><b>${name(p)}</b></button>`;
    }
    s += `<div class="lane" style="height:${26 + Math.max(1, ends.length) * 56}px">${level ? `<i class="tint" style="left:${x(1).toFixed(1)}px;background:${level > 0 ? '#f4c45a14' : '#ff6f9112'}"></i>` : ''}<span>${label}</span>${level === 3 ? '<span class="zone">supported and strong</span>' : level === -3 ? '<span class="zone">pressed, but strong</span>' : ''}${dots}</div>`;
  }
  const ticks = [.5, 1, 1.5, 2].filter(t => t > lo && t < hi);
  $('plot').innerHTML = `<div class="min" style="left:${x(1).toFixed(1)}px"></div>${s}${ticks.map(t => `<span class="ax" style="left:${x(t).toFixed(1)}px">${t * 100}%${t === 1 ? ' minimum' : ''}</span>`).join('')}<div class="ends"><span>← short of strength</span><span>stronger →</span></div>`;
  markPlot();
}
function markPlot() { for (const b of $('plot').querySelectorAll('.pt')) { const on = +b.dataset.mh === st.mapHouse; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); } }
function renderMap() {
  st.mapHouse = null;
  $('mapRead').innerHTML = st.map.zones.filter(z => z.houses.length).map(z => `<h3>${z.title}</h3><p class="mute">${z.text}</p>${z.houses.map(h => {
    const p = st.map.points[h - 1], [bg, fg] = levelTone(p.level);
    return `<details data-mh="${h}"><summary><span class="key" style="background:${bg};color:${fg}">${h}</span>${SHORT[h]}</summary><p>${esc(p.words)}</p><p><button type="button" class="hlink" data-open="${h}">Show house ${h} on the wheel</button></p></details>`;
  }).join('')}`).join('');
  terms($('mapRead'));
  drawPlot();
}
new ResizeObserver(() => drawPlot()).observe($('plot'));
$('plot').addEventListener('click', e => {
  const b = e.target.closest('[data-mh]'); if (!b) return;
  st.mapHouse = +b.dataset.mh; markPlot();
  for (const d of $('mapRead').querySelectorAll('details')) d.open = +d.dataset.mh === st.mapHouse;
  $('mapRead').querySelector(`details[data-mh="${st.mapHouse}"]`).scrollIntoView({ block: 'nearest', behavior: reduce ? 'auto' : 'smooth' });
});
$('mapRead').addEventListener('click', e => {
  const o = e.target.closest('[data-open]'); if (o) { pickHouse(+o.dataset.open, null, () => $('houseH').focus({ preventScroll: true })); $('themes').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' }); return; }
  const d = e.target.closest('details'); if (d && e.target.closest('summary')) { st.mapHouse = d.open ? null : +d.dataset.mh; markPlot(); }
});

/* ---------- a picture to save or print ----------
   Drawn on a canvas in the page: nothing is sent anywhere. The name and birth details stay out unless they are ticked, and
   the running year always stays out, since it would give away the age. */
function drawPicture({ name, birth, light }) {
  const W = 1200, cv = document.createElement('canvas'), g = cv.getContext('2d'), said = [];
  const ink = light ? '#14183a' : '#eef0ff', mute = light ? '#4d5480' : '#a7aed6', bg = light ? '#ffffff' : '#0a0e2b';
  const col = light ? { s3: ['#d2b86d', '#1d1600'], s2: ['#efe4c0', '#1d1600'], p3: ['#d96283', '#2a0010'], p2: ['#f3cbd7', '#2a0010'], n: ['#eceef8', '#14183a'] } : AGREE;
  const text = (t, x, y, size, o = {}) => { g.font = `${o.w || 400} ${size}px ${o.serif ? 'Marcellus, Georgia, serif' : 'Poppins, system-ui, sans-serif'}`; g.fillStyle = o.c || ink; g.textAlign = o.a || 'center'; g.fillText(t, x, y); if (!o.quiet) said.push(t); };
  const para = (t, x, y, size, width) => { // wraps, returns the next y
    g.font = `400 ${size}px Poppins, system-ui, sans-serif`; let line = '', at = y;
    for (const w of t.split(' ')) { if (g.measureText(line + w).width > width && line) { text(line.trim(), x, at, size, { a: 'left' }); at += size * 1.5; line = ''; } line += w + ' '; }
    text(line.trim(), x, at, size, { a: 'left' }); return at + size * 1.5;
  };
  const lines = J.read.briefText(J.read.brief(st.meter, st.deliv, null), HOUSES).map(l => l.replace(/\[\[(\d+)\]\]/g, '$1'));
  const paint = () => {
    said.length = 0; g.fillStyle = bg; g.fillRect(0, 0, W, cv.height);
    text(name ? st.rec.name : ofSample() ? 'Sample chart' : 'Sudarshana Chakra', W / 2, 90, 58, { serif: true });
    let y = 142;
    if (birth) { const b = st.birth, p = st.rec && st.rec.place; text(`${b.date}, ${b.time} (UTC${b.tz >= 0 ? '+' : ''}${b.tz}), ${p ? `${p.name}, ${p.cc}` : `${(+b.lat).toFixed(2)}°, ${(+b.lon).toFixed(2)}°`}`, W / 2, y, 26, { c: mute }); y += 42; }
    text(`Lagna ${SN(st.c.lagna)}  ·  Chandra ${SN(st.c.P.mo.sign)}  ·  Surya ${SN(st.c.P.su.sign)}`, W / 2, y, 28);
    g.save(); g.translate(W / 2, y + 480);
    for (let h = 1; h <= 12; h++) {
      const [fill, on] = col[agreeOf(h)], [x, yy] = pt(295, h * 30 - 15);
      g.fillStyle = fill; g.strokeStyle = bg; g.lineWidth = 5; const path = new Path2D(wedge(h - 1, 150, 420)); g.fill(path); g.stroke(path);
      text(String(h), x - 24, yy - 27, 34, { c: on, w: 600, quiet: true });
      g.save(); g.translate(x, yy - 62); g.scale(1.85, 1.85); g.strokeStyle = on; g.lineWidth = 1.7; g.lineCap = g.lineJoin = 'round'; g.stroke(new Path2D(ICON[h])); g.restore();
      text(SHORT[h], x, yy + 16, 31, { c: on, w: 500, quiet: true });
      st.sd.houses[h - 1].per.forEach((p, i) => text(p.score > 0 ? '+' : p.score < 0 ? '−' : '·', x + (i - 1) * 30, yy + 53, 30, { c: on, w: 600, quiet: true }));
    }
    text('Twelve houses,', 0, -8, 28, { serif: true, quiet: true }); text('counted three ways', 0, 28, 28, { serif: true, quiet: true });
    g.restore(); y += 950;
    const key = [['s3', 'All three support'], ['s2', 'Two support'], ['p3', 'All three press'], ['p2', 'Two press'], ['n', 'No agreement']]; let x = 70;
    for (const [k, t] of key) { g.fillStyle = col[k][0]; g.fillRect(x, y - 19, 24, 24); if (k === 'n') { g.strokeStyle = mute; g.lineWidth = 1; g.strokeRect(x, y - 19, 24, 24); } text(t, x + 34, y, 22, { a: 'left' }); x += 34 + g.measureText(t).width + 30; }
    y = para('Each slice is an area of life. The three marks show the count from the Lagna, the Moon and the Sun: + supports, − presses, · neither.', 70, y + 56, 22, W - 140) + 18;
    for (const l of lines) y = para(l, 70, y, 26, W - 140) + 10;
    text('Where the classical method puts its weight, not a prediction.', 70, y + 16, 22, { c: mute, a: 'left' });
    return y + 60;
  };
  cv.width = W; cv.height = 10; cv.height = Math.ceil(paint()); paint();
  return { cv, words: said.join(' ') };
}
let picture = null;
async function renderPicture() {
  await Promise.all(['400 20px Poppins', '500 20px Poppins', '600 20px Poppins', '400 20px Marcellus'].map(x => document.fonts.load(x))).catch(() => {});
  picture = drawPicture({ name: !!st.rec && $('picName').checked, birth: $('picBirth').checked, light: $('picLight').checked });
  const url = picture.cv.toDataURL('image/png');
  $('picImg').src = url; $('picImg').alt = `Chart picture. ${picture.words}`; $('picSave').href = url;
  $('picNote').textContent = `${$('picBirth').checked ? 'The birth date, time and place are on this picture, so share it with care.' : 'The birth date, time and place are not on this picture.'} It does show the signs and houses. It is made on this device and sent nowhere.`;
}
const picFile = () => new Promise(r => picture.cv.toBlob(b => r(new File([b], 'sudarshana-chart.png', { type: 'image/png' })), 'image/png'));
$('picOpen').addEventListener('click', () => {
  for (const id of ['picName', 'picBirth', 'picLight']) $(id).checked = false; // private again each time
  $('picNameL').hidden = !st.rec; $('picTitle').textContent = ofSample() ? 'The sample chart as a picture' : 'Your chart as a picture';
  $('picShare').hidden = !(navigator.canShare && navigator.canShare({ files: [new File([''], 'a.png', { type: 'image/png' })] }));
  $('pic').showModal(); renderPicture();
});
$('picClose').addEventListener('click', () => $('pic').close());
$('pic').addEventListener('change', renderPicture);
$('picShare').addEventListener('click', async () => { try { await navigator.share({ files: [await picFile()] }); } catch (e) { /* closed without sharing */ } });
$('picPrint').addEventListener('click', async () => {
  const im = new Image(); im.id = 'printPic'; im.alt = ''; im.src = $('picImg').src; await im.decode(); document.body.append(im); document.body.classList.add('printing');
  addEventListener('afterprint', () => { document.body.classList.remove('printing'); im.remove(); }, { once: true });
  print();
});

/* ---------- strength ---------- */
const PARTS = [['sthana', 'Position', 'sthana'], ['dig', 'Direction', 'dig'], ['kala', 'Time', 'kala'], ['chesta', 'Motion', 'chesta'], ['naisargika', 'Natural', 'naisargika'], ['drik', 'Aspects', 'drik']];
const SUBN = { uchcha: 'Exaltation (uchcha)', saptavargaja: 'Seven divisional charts (saptavargaja)', ojayugma: 'Odd and even signs (ojayugma)', kendra: 'Angular houses (kendra)', drekkana: 'Decanate (drekkana)',
  nathonnatha: 'Day or night (nathonnatha)', paksha: 'Lunar phase (paksha)', tribhaga: 'Third of day or night (tribhaga)', abda: 'Lord of the year (abda)', masa: 'Lord of the month (masa)', vara: 'Lord of the weekday (vara)', hora: 'Lord of the hour (hora)', ayana: 'Declination (ayana)', yuddha: 'Planetary war (yuddha)' };
function renderBala() {
  const K = ['su', 'mo', 'ma', 'me', 'ju', 've', 'sa'], max = Math.max(...K.flatMap(k => Object.values(st.sb[k].parts).map(Math.abs)));
  const sub = { sthana: st.sth, kala: st.kal };
  $('bala').innerHTML = K.map(k => {
    const b = st.sb[k], dg = J.dignity(k, st.c.P[k]);
    const rows = PARTS.map(([key, name, skr]) => {
      const v = b.parts[key], bar = `<div class="r"><span>${name} <span class="mute small">(${skr})</span></span><span class="t"><i class="${v < 0 ? 'neg' : ''}" style="width:${(Math.abs(v) / max * 100).toFixed(1)}%;background:var(--chandra)"></i></span><span>${v.toFixed(0)}</span></div>`;
      if (!sub[key]) return `<div class="part">${bar}</div>`;
      const sp = sub[key][k].parts;
      return `<details class="part"><summary>${bar}</summary><ul class="sub">${Object.entries(sp).map(([n, x]) => `<li><span>${SUBN[n] || n}</span><span>${x.toFixed(1)}</span></li>`).join('')}</ul></details>`;
    }).join('');
    const okk = b.ratio >= 1;
    return `<div class="panel sb"><h3>${J.PL[k].n} <span class="mute" style="font-size:16px">${PN(k)} · ${esc(dg.label)}</span></h3><div class="bars">${rows}</div>
     <p class="tot"><b>${b.rupas.toFixed(2)}</b> rupas · needs ${b.required} · <span class="${okk ? 'pos' : 'neg'}">${b.ratio.toFixed(2)}×</span></p>
     <p class="small mute" style="margin:2px 0 0">${okk ? 'Meets its classical minimum.' : 'Below its classical minimum.'} ${Math.round(b.virupas)} virupas in all.</p></div>`;
  }).join('');
  const bmax = Math.max(12, ...st.bb.map(x => x.rupas));
  $('bhava').innerHTML = st.bb.map(x => `<div class="r"><span>House ${x.house} <span class="mute small">${SN(x.sign)}</span><span class="mute small" style="display:block">lord ${(x.parts.adhipati / 60).toFixed(1)} · direction ${(x.parts.dig / 60).toFixed(1)} · aspects ${(x.parts.drishti / 60).toFixed(2)}</span></span><span class="t"><i class="${x.ratio < 1 ? 'low' : ''}" style="width:${(Math.max(0, x.rupas) / bmax * 100).toFixed(1)}%"></i><u style="left:${(7 / bmax * 100).toFixed(1)}%"></u></span><span>${x.rupas.toFixed(2)}</span></div>`).join('');
}

/* ---------- 3D frames ---------- */
const G = { yaw: -0.6, pitch: 0.45, drag: null, raf: 0, pick: 'sa' };
const NORM = { lagna: [[1, 0, 0], [0, 0, 1]], chandra: [[0, 1, 0], [0, 0, 1]], surya: [[1, 0, 0], [0, 1, 0]] };
function rot([x, y, z]) {
  const cy = Math.cos(G.yaw), sy = Math.sin(G.yaw), cp = Math.cos(G.pitch), sp = Math.sin(G.pitch);
  const x1 = cy * x + sy * z, z1 = -sy * x + cy * z, y1 = cp * y - sp * z1, z2 = sp * y + cp * z1;
  return [x1, y1, z2];
}
function drawGyro() {
  const cv = $('gyro'), dpr = window.devicePixelRatio || 1, w = cv.clientWidth, h = cv.clientHeight;
  if (!w || !h) return; // hidden in the simple view
  if (cv.width !== Math.round(w * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
  const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
  const R = Math.min(w, h) * .4, cx = w / 2, cy = h / 2, P = st.c.P;
  const proj = v => { const [x, y, z] = rot(v); return [cx + x * R, cy - y * R, z]; };
  const items = [], tags = [];
  const frames = [['lagna', 0, '#f4c45a'], ['chandra', 1, '#b9c7ff'], ['surya', 2, '#ff8a3d']];
  for (const [k, ri, col] of frames) {
    const [u, v] = NORM[k], at = a => [u[0] * Math.cos(a) + v[0] * Math.sin(a), u[1] * Math.cos(a) + v[1] * Math.sin(a), u[2] * Math.cos(a) + v[2] * Math.sin(a)];
    for (let i = 0; i < 120; i++) {
      const a = i / 120 * 2 * Math.PI, b = (i + 1) / 120 * 2 * Math.PI, p = proj(at(a)), q = proj(at(b));
      items.push({ z: (p[2] + q[2]) / 2, d: () => { g.strokeStyle = col; g.globalAlpha = .35 + .55 * ((p[2] + 1) / 2); g.lineWidth = 3; g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); g.stroke(); } });
    }
    for (let hs = 0; hs < 12; hs++) {
      const p = proj(at(hs * Math.PI / 6)), q = proj(at(hs * Math.PI / 6).map(x => x * 1.06));
      items.push({ z: p[2], d: () => { g.globalAlpha = .6; g.strokeStyle = col; g.lineWidth = 1.5; g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); g.stroke(); } });
      if (hs === 0) tags.push({ x: q[0] + 6, y: q[1], t: `${['Lagna', 'Chandra', 'Surya'][ri]} 1`, col });
    }
    const ref = st.sd.refs[ri].sign;
    for (const pk of J.ORDER) {
      const a = (((P[pk].sign - ref + 12) % 12) * 30 + P[pk].deg) * Math.PI / 180, p = proj(at(a)), on = pk === G.pick;
      items.push({ z: p[2] + .01, d: () => {
        g.globalAlpha = .45 + .55 * ((p[2] + 1) / 2);
        if (on) { g.setLineDash([5, 5]); g.strokeStyle = '#ffffff'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(cx, cy); g.lineTo(p[0], p[1]); g.stroke(); g.setLineDash([]); }
        g.fillStyle = on ? '#4f6bff' : '#1c2470'; g.strokeStyle = col; g.lineWidth = 2; g.beginPath(); g.arc(p[0], p[1], on ? 15 : 11, 0, 7); g.fill(); g.stroke();
        g.fillStyle = '#fff'; g.font = `600 ${on ? 13 : 11}px Poppins,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(J.PL[pk].ab, p[0], p[1]); g.textAlign = 'start'; g.textBaseline = 'alphabetic';
      } });
      if (on) tags.push({ x: p[0] + 19, y: p[1] + 4, t: `${FRAME_BY_REF[ri].name}: house ${J.house(ref, P[pk].sign)}`, col });
    }
  }
  items.push({ z: 0, d: () => { const gr = g.createRadialGradient(cx - R * .05, cy - R * .05, 2, cx, cy, R * .14); gr.addColorStop(0, '#9fc0ff'); gr.addColorStop(1, '#2f5bea'); g.globalAlpha = 1; g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, R * .12, 0, 7); g.fill(); } });
  items.sort((a, b) => a.z - b.z).forEach(i => i.d());
  // names go on last, moved apart so that none covers another
  g.globalAlpha = 1; g.font = '600 13px Poppins,sans-serif'; g.lineJoin = 'round'; g.strokeStyle = '#0a0e2b'; g.lineWidth = 5;
  for (const t of tags) { t.w = g.measureText(t.t).width; t.x = Math.min(t.x, w - t.w - 4); t.y = Math.max(14, Math.min(h - 6, t.y)); }
  tags.sort((a, b) => a.y - b.y).forEach((t, i) => { for (const o of tags.slice(0, i)) if (t.x < o.x + o.w + 6 && o.x < t.x + t.w + 6 && t.y < o.y + 18) t.y = o.y + 18; g.strokeText(t.t, t.x, t.y); g.fillStyle = t.col; g.fillText(t.t, t.x, t.y); });
}
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
function spin() { if (!G.drag && !reduce) G.yaw += .003; drawGyro(); G.raf = requestAnimationFrame(spin); }
function renderGyroPick() {
  $('gyroPick').innerHTML = J.ORDER.map(k => `<button data-g="${k}" aria-pressed="${k === G.pick}">${J.PL[k].ab} ${PN(k)}</button>`).join('');
}

/* ---------- all ---------- */
function renderAll() { renderChips(); renderSens(); renderWheel(); renderDetail(); renderBrief(); renderTheme(); renderHouse(); renderConv(); renderLife(); renderTiming(); st.planet = null; renderPeriods(); renderMap(); renderBala(); renderGyroPick(); drawGyro(); }

/* ---------- events ---------- */
function choose(el) {
  if (st.quiz) return; // the wheel answers no practice questions
  const pk = el.closest('[data-planet]'), sg = el.closest('[data-sign]');
  if (pk) { st.sel = { t: 'planet', id: pk.dataset.planet }; G.pick = pk.dataset.planet; logEv({ type: 'planet', id: pk.dataset.planet }); }
  else if (sg) { st.sel = { t: 'sign', id: +sg.dataset.sign }; logEv({ type: 'sign', sign: +sg.dataset.sign }); if (sg.dataset.ri) logEv({ type: 'ring', ri: +sg.dataset.ri, sign: +sg.dataset.sign }); }
  else return;
  renderWheel(); renderDetail(); renderGyroPick(); checkTask();
}
$('wheel').addEventListener('click', e => choose(e.target));
$('wheel').addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); choose(e.target); } });
const tog = (id, key, extra) => $(id).addEventListener('click', () => { st[key] = !st[key]; $(id).setAttribute('aria-pressed', st[key]); if (extra) extra(); renderWheel(); checkTask(); });
tog('tAsp', 'asp');
tog('tDasha', 'dashaOn', () => { if (!st.dashaOn && st.recount) { st.recount = false; $('tRecount').setAttribute('aria-pressed', false); } });
tog('tRecount', 'recount', () => { if (st.recount && !st.dashaOn) { st.dashaOn = true; $('tDasha').setAttribute('aria-pressed', true); } });
$('conv').addEventListener('click', e => { const b = e.target.closest('.cell'); if (!b) return; st.cell = { h: +b.dataset.h, ri: +b.dataset.ri }; renderConv(); logEv({ type: 'cell', h: st.cell.h, ri: st.cell.ri }); checkTask(); });
$('gyroPick').addEventListener('click', e => { const b = e.target.closest('[data-g]'); if (!b) return; G.pick = b.dataset.g; st.sel = { t: 'planet', id: G.pick }; renderGyroPick(); renderWheel(); renderDetail(); });
const cv = $('gyro');
cv.addEventListener('pointerdown', e => { G.drag = [e.clientX, e.clientY]; cv.setPointerCapture(e.pointerId); cv.style.cursor = 'grabbing'; });
cv.addEventListener('pointermove', e => { if (!G.drag) return; G.yaw += (e.clientX - G.drag[0]) * .01; G.pitch = Math.max(-1.4, Math.min(1.4, G.pitch + (e.clientY - G.drag[1]) * .01)); G.drag = [e.clientX, e.clientY]; if (reduce) drawGyro(); });
cv.addEventListener('pointerup', () => { G.drag = null; cv.style.cursor = 'grab'; });
const gro = new ResizeObserver(() => drawGyro()); gro.observe(cv);

function setAge(a) { st.age = Math.max(0, Math.min(108, a)); st.ageTouched = true; renderTiming(); if (st.dashaOn) renderWheel(); syncClock(); checkTask(); }
$('age').addEventListener('input', e => { if (!st.dashaOn) { st.dashaOn = true; $('tDasha').setAttribute('aria-pressed', true); } setAge(+e.target.value); });
$('when').addEventListener('change', e => { if (!e.target.value) return; const [y, m, d] = e.target.value.split('-').map(Number); setAge((J.dateToJd(new Date(y, m - 1, d, 12)) - st.c.jd) / 365.2425); });
$('today').addEventListener('click', () => { st.ageTouched = false; setAge((J.dateToJd(new Date()) - st.c.jd) / 365.2425); st.ageTouched = false; });
$('life').addEventListener('click', e => { const b = e.target.closest('[data-age]'); if (b) goYear(+b.dataset.age); });
$('life').addEventListener('keydown', e => {
  const d = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 12, ArrowUp: -12 }[e.key], b = e.target.closest('[data-age]'); if (!d || !b) return;
  e.preventDefault(); const n = +b.dataset.age + d; if (n < 0 || n > 107) return;
  goYear(n); $('life').querySelector(`[data-age="${n}"]`).focus();
});
function goYear(n) { if (!st.dashaOn) $('tDasha').click(); setAge(n + .5); }
$('play').addEventListener('click', () => {
  if (st.playing) { clearInterval(st.playing); st.playing = null; $('play').setAttribute('aria-pressed', false); $('play').textContent = 'Play the years'; syncClock(); return; }
  if (!st.dashaOn) $('tDasha').click();
  if (st.age > 107) setAge(0);
  $('play').setAttribute('aria-pressed', true); $('play').textContent = 'Pause';
  st.playing = setInterval(() => { if (st.age >= 107.9) { $('play').click(); return; } setAge(Math.floor(st.age) + 1); }, reduce ? 1200 : 700);
});

/* ---------- saved charts (sudarshana.v2) ---------- */
const KEY = 'sudarshana.v2', DEFAULT_OPT = { moon: 'ashtami', nodes: '579', ayanamsa: 'lahiri', node: 'mean' };
const store = { v: 2, charts: [], current: null, opt: { ...DEFAULT_OPT }, learn: { done: [], step: 1 } };
function load() {
  try {
    const v2 = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (v2 && v2.v === 2) { Object.assign(store, v2); store.opt = { ...DEFAULT_OPT, ...v2.opt }; store.learn = { done: [], step: 1, ...(v2.learn || {}) }; return; }
    const v1 = JSON.parse(localStorage.getItem('sudarshana.v1') || 'null');
    if (v1 && v1.birth) {
      const id = 'c' + Date.now().toString(36);
      store.charts = [{ id, name: 'My chart', ...pickBirth(v1.birth), place: null, tzSource: 'manual', approxTime: false }];
      store.current = id; store.opt = { ...DEFAULT_OPT, ...(v1.opt || {}) };
      persist();
    }
  } catch (e) { }
}
function persist() { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) { } }
const pickBirth = b => ({ date: b.date, time: b.time, tz: +b.tz, lat: +b.lat, lon: +b.lon });
const currentChart = () => store.charts.find(c => c.id === store.current) || null;

/* ---------- modes ---------- */
function setMode(m) {
  st.mode = m; document.body.dataset.mode = m; st.house = null;
  $('modeLearn').setAttribute('aria-pressed', m === 'learn'); $('modeMine').setAttribute('aria-pressed', m === 'mychart');
  const rec = currentChart();
  st.rec = m === 'mychart' || store.learn.own ? rec : null; // lessons can run on the learner's own chart
  st.birth = st.rec ? pickBirth(st.rec) : { ...SAMPLE };
  if (st.playing) $('play').click();
  st.ageTouched = false; st.quiz = null; st.mask = null; st.spot = null; st.rings = 3; stagePieces(m === 'learn'); placeThemes();
  if (st.sel.t === 'none') st.sel = { t: 'planet', id: 'sa' };
  if (m === 'learn') { lx.act.dasha(false); recompute(); if (isPractice()) openPractice(); else openStep(stepFromHash() || store.learn.step || 1); } else { st.step = null; lx.act.asp(true); recompute(); }
}
// The glance comes first for a saved chart, and after the form when there is none.
function placeThemes() { if (st.rec) $('data').before($('themes')); else $('data').after($('themes')); }
// The lessons borrow the two wheels and their panels, so there is only ever one of each.
function stagePieces(learn) {
  for (const [id, slot, there] of [['wheel', 'wheelSlot', 'stagePic'], ['theme', 'themeSlot', 'stagePic'], ['detail', 'detailSlot', 'stageSide'], ['themeSide', 'sideSlot', 'stageSide']]) $(learn ? there : slot).appendChild($(id));
}
/* Simple view: the glance, the rings and the timing. Detailed adds the 3D frames, the score table and the strengths. */
function setView(v) {
  store.view = v; persist(); document.body.dataset.view = v;
  $('viewSimple').setAttribute('aria-pressed', v === 'simple'); $('viewDetailed').setAttribute('aria-pressed', v === 'detailed');
}
$('viewSimple').addEventListener('click', () => setView('simple'));
$('viewDetailed').addEventListener('click', () => setView('detailed'));
$('lessBtn').addEventListener('click', () => { setView('simple'); $('themes').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' }); });
$('moreBtn').addEventListener('click', () => { setView('detailed'); $('frames').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' }); });
const SECTIONS = ['themes', 'wheel-sec', 'frames', 'convergence', 'timing', 'periods', 'map', 'strength'];
function showHashSection() { // a link straight to a section opens the view that has it
  const id = location.hash.slice(1);
  if (id === 'method') $('methodBox').open = true;
  if (!SECTIONS.includes(id)) return;
  if (st.mode === 'learn') setMode('mychart');
  if (['frames', 'convergence', 'strength'].includes(id)) setView('detailed');
  $(id).scrollIntoView();
}
addEventListener('hashchange', showHashSection);
document.querySelector('nav a[href="#method"]').addEventListener('click', () => { $('methodBox').open = true; });
const modeFromHash = () => /^#learn/.test(location.hash) ? 'learn' : location.hash === '#mychart' ? 'mychart' : null;
addEventListener('hashchange', () => { const m = modeFromHash(); if (m && m !== st.mode) setMode(m); });
// The discus in the opening is the sample chart, drawn from the same figures as the lessons.
$('disc').innerHTML = OPENING.chartWheel(J, J.chart(birthB(SAMPLE)), DEFAULT_OPT);
$('discNames').innerHTML = `<g transform="translate(623 281)">${OPENING.labels()}</g>`;
// The opening sits above the page itself: its buttons, and any link to a mode, go straight past it.
const toApp = smooth => scrollTo({ top: $('app').getBoundingClientRect().top + scrollY, behavior: smooth && !reduce ? 'smooth' : 'auto' });
const enter = m => { if (st.mode !== m) location.hash = m; else history.replaceState(null, '', '#' + m); toApp(true); };
$('goLearn').addEventListener('click', () => enter('learn'));
$('goMine').addEventListener('click', () => enter('mychart'));
$('modeLearn').addEventListener('click', () => { location.hash = 'learn'; });
$('modeMine').addEventListener('click', () => { location.hash = 'mychart'; });

/* ---------- birthplace ---------- */
const P = window.Places, REGION = (() => { try { return new Intl.DisplayNames(['en'], { type: 'region' }); } catch (e) { return null; } })();
const country = cc => { try { return REGION ? REGION.of(cc) : cc; } catch (e) { return cc; } };
const fmtLL = (lat, lon) => `${Math.abs(lat).toFixed(2)}° ${lat >= 0 ? 'N' : 'S'}, ${Math.abs(lon).toFixed(2)}° ${lon >= 0 ? 'E' : 'W'}`;
const pl = { list: null, loading: null, hits: [], active: -1, place: null, tzSource: 'manual' };
function loadPlaces() {
  if (pl.loading) return pl.loading;
  const msg = $('placeMsg');
  msg.textContent = 'Loading the list of places…';
  pl.loading = (async () => {
    const r = await fetch('data/places.txt');
    if (!r.ok) throw new Error('HTTP ' + r.status);
    // A compressed response gives its compressed size, while the reader counts decompressed bytes: show no total then.
    const enc = (r.headers.get('content-encoding') || 'identity').toLowerCase();
    const total = enc === 'identity' ? +r.headers.get('content-length') || 0 : 0, reader = r.body.getReader(), parts = [];
    let got = 0;
    for (;;) {
      const { done, value } = await reader.read(); if (done) break;
      parts.push(value); got += value.length;
      msg.textContent = `Loading the list of places: ${(got / 1e6).toFixed(1)}${total ? ' of ' + (total / 1e6).toFixed(1) : ''} MB`;
    }
    const buf = new Uint8Array(got); let o = 0; for (const x of parts) { buf.set(x, o); o += x.length; }
    pl.list = P.parse(new TextDecoder().decode(buf));
    msg.textContent = `${pl.list.length.toLocaleString('en')} places loaded. Pick yours from the list.`;
    return pl.list;
  })().catch(e => { pl.loading = null; msg.textContent = 'The list of places could not be loaded. You can still type latitude, longitude and offset by hand.'; $('coords').open = true; throw e; });
  return pl.loading;
}
function renderHits() {
  const ul = $('placeList'), inp = $('bPlace');
  if (!pl.hits.length) { ul.hidden = true; inp.setAttribute('aria-expanded', 'false'); inp.removeAttribute('aria-activedescendant'); return; }
  ul.innerHTML = pl.hits.map((p, i) => `<li role="option" id="po-${i}" data-i="${i}" aria-selected="${i === pl.active}">${esc(p.name)}, ${esc(country(p.cc))}<small>${fmtLL(p.lat, p.lon)}${p.pop ? ' · population ' + p.pop.toLocaleString('en') : ''}</small></li>`).join('');
  ul.hidden = false; inp.setAttribute('aria-expanded', 'true');
  if (pl.active >= 0) { inp.setAttribute('aria-activedescendant', 'po-' + pl.active); $('po-' + pl.active).scrollIntoView({ block: 'nearest' }); } else inp.removeAttribute('aria-activedescendant');
}
let searchT = 0;
$('bPlace').addEventListener('focus', () => { loadPlaces().catch(() => { }); });
$('bPlace').addEventListener('input', e => {
  clearTimeout(searchT);
  const q = e.target.value;
  searchT = setTimeout(async () => {
    try { await loadPlaces(); } catch (er) { return; }
    if ($('bPlace').value !== q) return;
    pl.hits = P.search(pl.list, q, 8); pl.active = -1; renderHits();
    if (q.trim() && !pl.hits.length) $('placeMsg').textContent = 'No place by that name. Try a nearby town, or open “Coordinates and UTC offset” below and type them.';
  }, 120);
});
$('bPlace').addEventListener('keydown', e => {
  if ($('placeList').hidden) return;
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); const n = pl.hits.length; pl.active = (pl.active + (e.key === 'ArrowDown' ? 1 : n - 1) + (pl.active < 0 && e.key === 'ArrowUp' ? 1 : 0)) % n; renderHits(); }
  else if (e.key === 'Enter') { if (pl.active >= 0) { e.preventDefault(); choosePlace(pl.hits[pl.active]); } }
  else if (e.key === 'Escape') { pl.hits = []; renderHits(); }
});
$('placeList').addEventListener('mousedown', e => e.preventDefault());
$('placeList').addEventListener('click', e => { const li = e.target.closest('[data-i]'); if (li) choosePlace(pl.hits[+li.dataset.i]); });
$('bPlace').addEventListener('blur', () => setTimeout(() => { pl.hits = []; renderHits(); }, 100));
function choosePlace(p) {
  $('bPlace').value = `${p.name}, ${country(p.cc)}`;
  $('bLat').value = p.lat.toFixed(4); $('bLon').value = p.lon.toFixed(4);
  let zone = null; try { zone = P.zoneAt(p.lat, p.lon); } catch (e) { }
  pl.place = { name: p.name, cc: p.cc, zone }; pl.hits = []; renderHits();
  $('placeMsg').textContent = `${p.name}, ${country(p.cc)}: ${fmtLL(p.lat, p.lon)}.`;
  pl.tzSource = zone ? 'zone' : 'manual'; if (!zone) $('coords').open = true;
  updateOffset(); coordSum();
}
const fmtOff = o => { const sgn = o < 0 ? '−' : '+', a = Math.abs(o), h = Math.floor(a), m = Math.round((a - h) * 60); return `UTC${sgn}${h}${m ? ':' + String(m).padStart(2, '0') : ''}`; };
function updateOffset() {
  const note = $('tzNote'), src = $('tzSource'), zone = pl.place && pl.place.zone;
  note.innerHTML = '';
  if (pl.tzSource !== 'zone' || !zone) { src.textContent = pl.tzSource === 'manual' && $('bTz').value !== '' ? 'Offset entered by you.' : ''; return; }
  const [y, m, d] = ($('bDate').value || '').split('-').map(Number), [hh, mi] = ($('bTime').value || '').split(':').map(Number);
  if (!y || !isFinite(hh)) { src.textContent = `Time zone ${zone}. Enter the date and time to get the offset in force then.`; return; }
  let o; try { o = P.offsetFor(zone, y, m, d, hh, mi); } catch (e) { src.textContent = `This browser has no history for ${zone}; enter the offset by hand.`; return; }
  $('bTz').value = +o.offset.toFixed(4);
  src.textContent = `${fmtOff(o.offset)}, from the time-zone history for ${zone}. You can change it.`;
  const notes = [];
  if (o.status === 'gap') notes.push(`<div class="note">The clocks changed that night: ${esc($('bTime').value)} did not exist on that date in ${esc(zone)}, so the time on the birth record may have been read off a clock on either side of the change. Choose the offset to use:<div class="opts">${o.alternatives.map(a => `<button type="button" data-offset="${a}">${fmtOff(a)}</button>`).join('')}</div></div>`);
  if (o.status === 'overlap') notes.push(`<div class="note">The clocks went back that night, so ${esc($('bTime').value)} happened twice in ${esc(zone)}. Choose which one:<div class="opts">${o.alternatives.slice().sort((a, b) => b - a).map((a, i) => `<button type="button" data-offset="${a}">${i ? 'Second' : 'First'}: ${fmtOff(a)}</button>`).join('')}</div></div>`);
  if (o.uncertain) notes.push(`<div class="note">Time-zone records before 1970 are less certain, and before standard time came in, towns kept their own local time. Check the offset against a source for that year if you can.</div>`);
  note.innerHTML = notes.join('');
}
$('tzNote').addEventListener('click', e => { const b = e.target.closest('[data-offset]'); if (!b) return; $('bTz').value = b.dataset.offset; $('tzSource').textContent = `${fmtOff(+b.dataset.offset)}, chosen by you from the time-zone history for ${pl.place.zone}.`; for (const x of $('tzNote').querySelectorAll('[data-offset]')) x.setAttribute('aria-pressed', x === b); });
$('bTz').addEventListener('input', () => { pl.tzSource = 'manual'; $('tzSource').textContent = 'Offset entered by you.'; $('tzNote').innerHTML = ''; });
for (const id of ['bDate', 'bTime']) $(id).addEventListener('change', updateOffset);
for (const id of ['bLat', 'bLon']) $(id).addEventListener('input', () => { if (pl.place) { pl.place = null; pl.tzSource = 'manual'; $('tzSource').textContent = 'Coordinates entered by you: enter the offset too.'; $('tzNote').innerHTML = ''; } });

/* ---------- form ---------- */
function fillForm(rec) {
  const r = rec || { name: '', date: '', time: '', tz: '', lat: '', lon: '', place: null, tzSource: 'manual', approxTime: false };
  $('bName').value = r.name || ''; $('bDate').value = r.date; $('bTime').value = r.time; $('bTz').value = r.tz; $('bLat').value = r.lat; $('bLon').value = r.lon;
  $('bApprox').checked = !!r.approxTime;
  $('bPlace').value = r.place ? `${r.place.name}, ${country(r.place.cc)}` : '';
  pl.place = r.place; pl.tzSource = r.tzSource || 'manual';
  $('tzNote').innerHTML = ''; $('tzSource').textContent = r.place && r.tzSource === 'zone' ? `${fmtOff(+r.tz)}, from the time-zone history for ${r.place.zone}.` : r.tz !== '' ? 'Offset entered by you.' : '';
  $('placeMsg').textContent = ''; $('coords').open = !!rec && !r.place; coordSum();
}
// The coordinates stay folded while the birthplace fills them in; the line above them says what they are.
function coordSum() {
  const [a, o, z] = ['bLat', 'bLon', 'bTz'].map(id => $(id).value);
  $('coordSum').textContent = a !== '' && o !== '' ? `${fmtLL(+a, +o)}${z !== '' ? ', ' + fmtOff(+z) : ''}` : 'filled in for you when you pick a birthplace';
}
$('birth').addEventListener('input', coordSum); $('birth').addEventListener('change', coordSum); $('tzNote').addEventListener('click', coordSum);
$('seeSample').addEventListener('click', () => $('themes').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' }));
function fillOpt() { $('optMoon').value = store.opt.moon; $('optNodes').value = store.opt.nodes; $('optAyan').value = store.opt.ayanamsa; $('optNode').value = store.opt.node; }
function validate(b) {
  if (!b.date || !b.time) return 'Enter the date and local time of birth.';
  if (b.date < '1800-01-01' || b.date > '2100-12-31') return 'Dates from 1800 to 2100 only: the planet formulas here are checked for that range.';
  if ([b.tz, b.lat, b.lon].some(x => !isFinite(x)) || $('bLat').value === '' || $('bLon').value === '' || $('bTz').value === '') return 'Pick a birthplace from the list, or type latitude, longitude and UTC offset.';
  if (Math.abs(b.lat) > 66) return 'Births beyond 66° north or south cannot be calculated here: the ascendant changes too fast near the poles for these formulas.';
  if (Math.abs(b.lon) > 180) return 'Longitude runs from −180 to 180.';
  if (Math.abs(b.tz) > 14) return 'UTC offsets run from −14 to +14 hours.';
  return null;
}
$('birth').addEventListener('submit', e => {
  e.preventDefault();
  const b = { date: $('bDate').value, time: $('bTime').value, tz: +$('bTz').value, lat: +$('bLat').value, lon: +$('bLon').value };
  const err = validate(b); if (err) { if (/latitude|offset|north or south/i.test(err)) $('coords').open = true; $('formMsg').innerHTML = `<span class="warn">${esc(err)}</span>`; return; }
  const name = $('bName').value.trim() || 'My chart';
  let rec = st.editing ? store.charts.find(c => c.id === st.editing) : null;
  if (!rec) { rec = { id: 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5) }; store.charts.push(rec); }
  Object.assign(rec, { name, ...b, place: pl.place, tzSource: pl.tzSource, approxTime: $('bApprox').checked });
  store.current = rec.id; st.editing = rec.id; persist(); renderCharts();
  st.birth = pickBirth(rec); st.rec = rec; st.ageTouched = false; st.house = null; placeThemes(); recompute();
  $('formMsg').textContent = `Saved “${name}”. Ascendant ${SE(st.c.lagna)} ${J.fmtDeg(st.c.asc % 30)}, ayanamsa ${J.fmtDeg(st.c.ayanamsa)}.`;
  $('themes').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });
});
$('newChart').addEventListener('click', () => { st.editing = null; fillForm(null); $('formMsg').textContent = 'New chart: fill in the birth details.'; $('bName').focus(); });
for (const id of ['optMoon', 'optNodes', 'optAyan', 'optNode']) $(id).addEventListener('change', () => {
  store.opt = { moon: $('optMoon').value, nodes: $('optNodes').value, ayanamsa: $('optAyan').value, node: $('optNode').value };
  st.opt = store.opt; persist(); recompute();
});

/* ---------- saved-chart list ---------- */
function renderCharts() {
  const ul = $('charts'); $('firstTime').hidden = store.charts.length > 0;
  if (!store.charts.length) { ul.innerHTML = '<li class="small mute" style="border:0">No charts yet.</li>'; return; }
  ul.innerHTML = store.charts.map(c => `<li class="${c.id === store.current ? 'on' : ''}"><button class="open" data-open="${c.id}" aria-current="${c.id === store.current}">${esc(c.name)}<small>${esc(c.date)} ${esc(c.time)}${c.place ? ' · ' + esc(c.place.name) : ''}</small></button><button class="sm" data-rename="${c.id}">Rename</button><button class="sm" data-del="${c.id}">Delete</button></li>`).join('');
}
let undoT = 0;
$('charts').addEventListener('click', e => {
  const t = e.target.closest('button'); if (!t) return;
  if (t.dataset.open) { store.current = t.dataset.open; st.editing = store.current; persist(); fillForm(currentChart()); renderCharts(); setMode('mychart'); }
  else if (t.dataset.rename) { // rename in place: the artifact frame refuses prompt()
    const c = store.charts.find(x => x.id === t.dataset.rename), li = t.closest('li');
    li.innerHTML = `<label class="sr" for="rn">New name</label><input id="rn" class="rename" type="text" maxlength="60" value="${esc(c.name)}" aria-label="New name for ${esc(c.name)}"><button type="button" class="sm" data-rsave="${esc(c.id)}">Save</button><button type="button" class="sm" data-rcancel="1">Cancel</button>`;
    const inp = li.querySelector('input'); inp.focus(); inp.select();
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); li.querySelector('[data-rsave]').click(); } if (e.key === 'Escape') renderCharts(); });
  } else if (t.dataset.rsave) {
    const c = store.charts.find(x => x.id === t.dataset.rsave), n = t.closest('li').querySelector('input').value.trim();
    if (c && n) { c.name = n.slice(0, 60); persist(); if (st.editing === c.id) $('bName').value = c.name; }
    renderCharts();
  } else if (t.dataset.rcancel) renderCharts(); else if (t.dataset.del) {
    const i = store.charts.findIndex(x => x.id === t.dataset.del), [gone] = store.charts.splice(i, 1), wasCurrent = store.current === gone.id;
    if (wasCurrent) { store.current = store.charts[0] ? store.charts[0].id : null; st.editing = store.current; fillForm(currentChart()); }
    persist(); renderCharts(); if (wasCurrent) setMode('mychart');
    clearTimeout(undoT);
    $('undo').innerHTML = `Deleted “${esc(gone.name)}”. <button type="button" class="sm" id="undoBtn">Undo</button>`;
    $('undoBtn').onclick = () => { store.charts.splice(i, 0, gone); if (wasCurrent) { store.current = gone.id; st.editing = gone.id; fillForm(gone); } persist(); renderCharts(); $('undo').textContent = ''; clearTimeout(undoT); if (wasCurrent) setMode('mychart'); };
    undoT = setTimeout(() => { $('undo').textContent = ''; }, 10000);
  }
});

/* ---------- learn mode ---------- */
const LEARN = window.LEARN, LS = LEARN.LESSONS;
const lx = { st, ev: [], act: {
  select: (t, id) => { st.sel = { t, id }; if (t === 'planet') G.pick = id; },
  asp: on => { st.asp = on; $('tAsp').setAttribute('aria-pressed', on); },
  dasha: on => { st.dashaOn = on; $('tDasha').setAttribute('aria-pressed', on); if (!on) { st.recount = false; $('tRecount').setAttribute('aria-pressed', false); } },
  age: a => { st.age = a; st.ageTouched = true; },
  rings: n => { st.ringNew = n > st.rings ? n - 1 : null; st.rings = n; },
  house: h => { st.house = h; if (h) st.houseRi = leadCount(h); },
} };
function logEv(e) { if (st.mode !== 'learn') return; lx.ev.push(e); if (/planet|sign/.test(e.type)) $('stage').classList.add('told'); }
const stepFromHash = () => { const m = /^#learn-(\d)$/.exec(location.hash); return m ? Math.min(LS.length, Math.max(1, +m[1])) : null; };
const isPractice = () => location.hash === '#learn-practice';
const isDone = id => store.learn.done.includes(id);
const goStep = (n, beat) => { st.nextBeat = beat || 0; if (location.hash === '#learn-' + n) openStep(n); else location.hash = 'learn-' + n; };

function drawStage(pic, cls = '') {
  const el = $('stage'); el.className = 'stage ' + cls; el.dataset.pic = pic; el.dataset.rings = st.rings;
  renderWheel(); st.ringNew = null; renderDetail(); renderTheme(); renderHouse(); renderTiming();
}
function renderLearnTop() {
  const rec = currentChart(), own = !!st.rec, name = rec ? (rec.name === 'My chart' ? 'My chart' : rec.name) : 'My chart';
  $('learnTop').innerHTML = `<ol class="ldots" aria-label="Steps">${LS.map((x, i) => `<li><button type="button" data-step="${i + 1}" class="${isDone(x.id) ? 'done' : ''}" ${i + 1 === st.step ? 'aria-current="step"' : ''} aria-label="Step ${i + 1}: ${esc(x.title)}${isDone(x.id) ? ', done' : ''}">${i + 1}</button></li>`).join('')}<li><button type="button" data-practice class="${isDone('practice') ? 'done' : ''}" ${st.quiz ? 'aria-current="step"' : ''}>Practice</button></li></ol>
   ${rec ? `<div class="modes who" role="group" aria-label="Which chart to learn on"><span>Learn on</span><button type="button" data-own="0" aria-pressed="${!own}">Sample</button><button type="button" data-own="1" aria-pressed="${own}">${esc(name)}</button></div>` : ''}`;
}
function openStep(n) {
  const L = LS[n - 1];
  st.step = n; store.learn.step = n; persist();
  st.quiz = null; st.mask = null; st.spot = null; lx.ev = [];
  st.facts = LEARN.facts(st, { sample: !st.rec, jd: J.dateToJd(new Date()) });
  openBeat(Math.min(st.nextBeat || 0, L.beats.length - 1)); st.nextBeat = 0;
}
function openBeat(i) {
  const L = LS[st.step - 1], B = L.beats[i], f = st.facts;
  if (st.playing) $('play').click();
  st.beat = i; B.set(lx, f); drawStage(B.pic, B.brief ? 'withbrief' : ''); renderLearnTop();
  const more = B.more ? `<details class="more"><summary>Tell me more</summary>${B.more(f)}</details>` : '';
  $('learnText').innerHTML = `<p class="kicker">Step ${st.step} of ${LS.length}<span class="parts" role="img" aria-label="Part ${i + 1} of ${L.beats.length}">${L.beats.map((_, k) => `<i class="${k <= i ? 'on' : ''}"></i>`).join('')}</span></p>
   <h2>${esc(L.title)}</h2>${B.text(f)}${B.slider ? '<div class="clock"><button type="button" id="learnPlay">Play</button><input type="range" id="learnAge" min="0" max="107" step="1" aria-label="Age in years"><output id="learnYear"></output></div>' : ''}
   ${i === L.task.at ? taskHtml(L) : ''}${more}`;
  const last = i === L.beats.length - 1;
  $('learnNav').innerHTML = `<button type="button" id="learnPrev" ${st.step === 1 && !i ? 'disabled' : ''}>Back</button><button type="button" class="primary" id="learnNext">${!last ? 'Next' : st.step === LS.length ? 'Practise' : 'Next step'}</button>`;
  syncClock();
}
const taskHtml = L => { const done = isDone(L.id); return `<div id="learnTask" class="task${done ? ' done' : ''}"><span><b>Try it.</b> ${esc(L.task.prompt(st.facts))}</span>${done ? '<span class="st">Done</span>' : ''}</div>`; };
function syncClock() {
  const a = $('learnAge'); if (!a) return;
  const D = dash(); a.value = Math.floor(st.age); $('learnPlay').textContent = st.playing ? 'Pause' : 'Play';
  $('learnYear').textContent = `Year ${D.yearNo} of life: house ${D.yh}, ${HOUSES[D.yh].toLowerCase()}`;
}
function checkTask() {
  if (st.mode !== 'learn' || !st.step) return;
  const L = LS[st.step - 1];
  if (st.beat !== L.task.at || isDone(L.id) || !L.task.done(lx, st.facts)) return;
  store.learn.done.push(L.id); persist(); renderLearnTop();
  $('learnTask').outerHTML = taskHtml(L); // only the task changes, so a slider being dragged stays in hand
}
// After moving on, bring the picture back to the top and keep the keyboard on the way forward.
function settle(id = 'learnNext') {
  const y = $('stage').getBoundingClientRect().top;
  if (y < 0 || innerWidth <= 860) scrollTo({ top: scrollY + y, behavior: 'auto' });
  const b = $(id); if (b && !b.disabled) b.focus({ preventScroll: true });
}
function turn(d) {
  if (st.quiz) return;
  const n = st.beat + d;
  if (n >= 0 && n < LS[st.step - 1].beats.length) { openBeat(n); settle(d > 0 ? 'learnNext' : 'learnPrev'); }
  else if (d < 0 && st.step > 1) goStep(st.step - 1, 99);
  else if (d > 0) { if (st.step < LS.length) goStep(st.step + 1); else location.hash = 'learn-practice'; }
}

/* ---------- practice ---------- */
function openPractice() {
  st.step = null; st.house = null; st.rings = 3; lx.act.dasha(false);
  st.quiz = { qs: LEARN.practice.round(st, LEARN.practice.random(Date.now())), i: 0, picked: null, missed: [] };
  renderPractice();
}
function renderPractice() {
  const Z = st.quiz, q = Z.qs[Z.i], total = Z.qs.length;
  if (st.playing) $('play').click();
  renderLearnTop();
  if (!q) { // the end of a round
    st.mask = null; st.house = null; st.spot = null; lx.act.dasha(false); drawStage('theme', 'quiz');
    const right = total - Z.missed.length, steps = [...new Set(Z.missed.map(m => m.step))].sort();
    $('learnText').innerHTML = `<p class="kicker">Practice</p><h2>${right} of ${total} right</h2>
      <p>${right === total ? 'You can read this wheel. Try another round, or read your own chart with fresh eyes.' : 'Each miss points to an idea worth a second look:'}</p>
      ${steps.length ? `<div class="opts">${steps.map(n => `<button type="button" data-step="${n}">Step ${n}: ${esc(LS[n - 1].title)}</button>`).join('')}</div>` : ''}`;
    $('learnNav').innerHTML = `<button type="button" id="pracAgain">Another round</button><button type="button" class="primary" id="learnMine">${currentChart() ? 'See my chart' : 'Make my chart'}</button>`;
    return;
  }
  const answered = Z.picked != null, g = q.show;
  // the picture asks first, and shows the answer once there is one
  st.mask = null; st.house = null; st.spot = null; lx.act.dasha(false); lx.act.asp(false); lx.act.select('none', '');
  if (g.pic === 'theme') { if (answered) { st.house = g.house; st.houseRi = g.ri != null ? g.ri : leadCount(g.house); } else st.mask = g.house; }
  else if (g.planet) { st.spot = g.ri; if (answered) lx.act.select('planet', g.planet); else lx.act.select('none', `Find ${PN(g.planet)}`); }
  else { lx.act.select('none', `Age ${g.age}`); if (answered) { lx.act.dasha(true); lx.act.age(g.age + .5); } }
  drawStage(g.pic, 'quiz');
  if (answered && g.ri != null && g.house) for (const c of document.querySelectorAll('#theme .cause')) c.classList.toggle('faint', c.dataset.why !== g.planet); // the line asked about stands out
  const ok = Z.picked === q.answer;
  $('learnText').innerHTML = `<p class="kicker">Practice · question ${Z.i + 1} of ${total}<span class="parts" aria-hidden="true">${Z.qs.map((_, k) => `<i class="${k <= Z.i ? 'on' : ''}"></i>`).join('')}</span></p>
    <p style="font-size:19px">${esc(q.prompt)}</p>
    <div class="opts${q.options.length === 4 ? ' four' : ''}">${q.options.map((o, k) => `<button type="button" data-opt="${k}" ${answered ? 'disabled' : ''} class="${answered && k === q.answer ? 'right' : answered && k === Z.picked ? 'wrong' : ''}">${esc(o)}${answered && k === q.answer ? '<span>✓</span>' : answered && k === Z.picked ? '<span>✗</span>' : ''}</button>`).join('')}</div>
    ${answered ? `<div class="answer${ok ? '' : ' no'}"><b>${ok ? 'That’s right.' : `Not quite: ${esc(q.options[q.answer][0].toLowerCase() + q.options[q.answer].slice(1))}.`}</b><p>${esc(q.why)}</p></div>` : ''}`;
  $('learnNav').innerHTML = `<button type="button" id="pracStop">Lessons</button><button type="button" class="primary" id="pracNext" ${answered ? '' : 'disabled'}>${Z.i === total - 1 ? 'See your score' : 'Next question'}</button>`;
}

$('learnSec').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  const Z = st.quiz;
  if (b.id === 'learnPrev') turn(-1);
  else if (b.id === 'learnNext') turn(1);
  else if (b.id === 'learnPlay') { $('play').click(); syncClock(); }
  else if (b.dataset.step) goStep(+b.dataset.step);
  else if ('practice' in b.dataset) { if (isPractice()) { openPractice(); settle(); } else location.hash = 'learn-practice'; }
  else if (b.dataset.own) {
    store.learn.own = b.dataset.own === '1'; persist(); st.nextBeat = st.beat; setMode('learn');
    document.querySelector(`#learnTop [data-own="${b.dataset.own}"]`).focus({ preventScroll: true });
  }
  else if (b.dataset.opt) { Z.picked = +b.dataset.opt; if (Z.picked !== Z.qs[Z.i].answer) Z.missed.push(Z.qs[Z.i]); renderPractice(); $('pracNext').focus({ preventScroll: true }); document.querySelector('#learnText .answer').scrollIntoView({ block: 'nearest' }); }
  else if (b.id === 'pracNext') {
    Z.i++; Z.picked = null; if (Z.i === Z.qs.length && !isDone('practice')) { store.learn.done.push('practice'); persist(); }
    renderPractice(); settle('pracAgain');
  }
  else if (b.id === 'pracAgain') { openPractice(); settle(); }
  else if (b.id === 'pracStop') goStep(store.learn.step || 1);
  else if (b.id === 'learnMine') location.hash = 'mychart';
});
$('learnSec').addEventListener('input', e => { if (e.target.id === 'learnAge') setAge(+e.target.value + .5); });
$('learnBox').addEventListener('keydown', e => {
  if (/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
  if (e.key === 'ArrowRight') { e.preventDefault(); turn(1); }
  if (e.key === 'ArrowLeft') { e.preventDefault(); turn(-1); }
});
addEventListener('hashchange', () => {
  if (st.mode !== 'learn') return;
  if (isPractice()) { if (!st.quiz) { openPractice(); settle(); } return; }
  const n = stepFromHash(); if (n && n !== st.step) { openStep(n); settle(); }
});

/* ---------- glossary ---------- */
$('glossList').innerHTML = LEARN.GLOSSARY.slice().sort((a, b) => a.term.localeCompare(b.term)).map(g => `<div data-entry="${g.key}"><dt>${esc(g.term)}<span lang="sa">${g.devanagari}</span></dt><dd>${esc(g.plain)}</dd></div>`).join('');
function openGloss(key) {
  const d = $('gloss');
  for (const e of d.querySelectorAll('.hi')) e.classList.remove('hi');
  $('glossFind').value = ''; findTerm('');
  if (!d.open) d.showModal();
  const e = key && d.querySelector(`[data-entry="${key}"]`);
  if (e) { e.classList.add('hi'); e.scrollIntoView({ block: 'center' }); }
}
$('glossBtn').addEventListener('click', () => openGloss(null));
$('glossClose').addEventListener('click', () => $('gloss').close());
$('gloss').addEventListener('click', e => { if (e.target === $('gloss')) $('gloss').close(); });
$('barGloss').addEventListener('click', () => openGloss(null));
$('glossFind').addEventListener('input', () => findTerm($('glossFind').value));
function findTerm(q) {
  const w = q.trim().toLowerCase(); let n = 0;
  for (const e of $('glossList').children) { e.hidden = !!w && !e.textContent.toLowerCase().includes(w); if (!e.hidden) n++; }
  $('glossNone').hidden = n > 0;
}
// A term's meaning opens beside the word, so nobody loses their place. Browsers without popovers get the glossary.
let popKey = null;
document.addEventListener('click', e => {
  const b = e.target.closest('.term'); if (!b) return;
  const g = LEARN.GLOSSARY.find(x => x.key === b.dataset.term), p = $('pop'); if (!g) return;
  if (!p.showPopover) { openGloss(g.key); return; }
  popKey = g.key; $('popT').innerHTML = `${esc(g.term)}<span lang="sa">${g.devanagari}</span>`; $('popP').textContent = g.plain;
  if (p.matches(':popover-open')) p.hidePopover();
  b.focus({ preventScroll: true }); p.showPopover();
  const r = b.getBoundingClientRect(), w = p.offsetWidth, h = p.offsetHeight, wide = document.documentElement.clientWidth;
  const below = r.bottom + 8 + h <= innerHeight - 8, y = below || r.top - 8 - h < 8 ? Math.min(r.bottom + 8, innerHeight - h - 8) : r.top - 8 - h;
  p.style.left = Math.max(12, Math.min(r.left, wide - w - 12)) + scrollX + 'px'; p.style.top = y + scrollY + 'px';
  p.focus({ preventScroll: true });
});
$('popAll').addEventListener('click', () => { $('pop').hidePopover(); openGloss(popKey); });

/* ---------- the bar ---------- */
$('barName').addEventListener('click', () => toApp(true));
let spyT = 0;
function spy() { // mark the section being read, and keep its name in view on a narrow bar
  spyT = 0; if (st.mode !== 'mychart') return;
  $('bar').classList.toggle('stuck', $('bar').getBoundingClientRect().top <= 0); // the header has its own Glossary button until it scrolls away
  const edge = $('bar').getBoundingClientRect().bottom + 90; let cur = null, best = -Infinity;
  for (const a of document.querySelectorAll('#bar nav a')) { const s = document.querySelector(a.hash); if (!s.offsetParent) continue; const y = s.getBoundingClientRect().top; if (y <= edge && y > best) { best = y; cur = a; } }
  for (const a of document.querySelectorAll('#bar nav a')) if (a === cur) { if (!a.hasAttribute('aria-current')) { a.setAttribute('aria-current', 'true');
    const box = innerWidth <= 860 ? a.closest('.wrap') : a.closest('nav'), r = a.getBoundingClientRect(), o = box.getBoundingClientRect();
    box.scrollTo({ left: box.scrollLeft + r.left - o.left - (o.width - r.width) / 2, behavior: 'auto' }); } } else a.removeAttribute('aria-current');
}
const spySoon = () => { if (!spyT) spyT = requestAnimationFrame(spy); };
addEventListener('scroll', spySoon, { passive: true }); addEventListener('resize', spySoon);

/* ---------- boot ---------- */
for (const id of ['wheel-sec', 'convergence', 'timing', 'periods', 'map', 'strength', 'method']) terms($(id)); // fixed text; the panels do their own as they are drawn
$('planetKey').textContent = J.ORDER.map(k => `${J.PL[k].ab} ${PN(k)} (${J.PL[k].n})`).join(' · ');
load();
st.opt = store.opt; fillOpt();
st.editing = store.current; fillForm(currentChart()); renderCharts();
const startMode = modeFromHash() || (SECTIONS.includes(location.hash.slice(1)) ? 'mychart' : null) || (store.charts.length ? 'mychart' : 'learn');
setView(store.view === 'detailed' ? 'detailed' : 'simple');
setMode(startMode); showHashSection(); spySoon();
if (store.charts.length) $('goMine').textContent = 'Open my chart';
if (modeFromHash()) toApp();
spin();
}
