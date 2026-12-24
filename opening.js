// The wheel on Krishna's finger in the opening. It is drawn from a real chart, so it always shows what the page teaches:
// signs on the rim, three rings of houses counted from the Lagna, the Moon and the Sun, and the planets outside.
(function () {
  const RAD = Math.PI / 180, P = (r, a) => [+(r * Math.cos(a * RAD)).toFixed(2), +(r * Math.sin(a * RAD)).toFixed(2)];
  const at = i => 180 - i * 30; // the first sign, Mesh, starts at the left and the rest run counter-clockwise, as in the page's own wheel
  const RINGS = [[66, '#ffd36e'], [92, '#cdd7ff'], [118, '#ffa45e']]; // Lagna, Chandra, Surya
  const SHORT = { su: 'Su', mo: 'Mo', ma: 'Ma', me: 'Me', ju: 'Ju', ve: 'Ve', sa: 'Sa', ra: 'Ra', ke: 'Ke' };
  // Planet badges keep at least 9 degrees apart so that none hides another.
  function spread(list, gap = 9) {
    const a = list.map(x => ({ ...x, a: (x.a % 360 + 360) % 360 })).sort((x, y) => x.a - y.a);
    for (let t = 0; t < 60; t++) for (let i = 0; i < a.length; i++) { const p = a[i], q = a[(i + 1) % a.length], d = q.a - p.a + (i === a.length - 1 ? 360 : 0); if (d < gap - .01) { const m = (gap - d) / 2; p.a -= m; q.a += m; } }
    return a;
  }
  // starts: the sign index of house 1 in each ring; planets: {su: longitude, ...}
  function wheel(signs, starts, planets) {
    const blades = (n, r0, r1, w, sk) => { let d = ''; for (let i = 0; i < n; i++) { const a = i / n * 360, m = (r0 + r1) / 2; d += `M${P(r0, a - w)}Q${P(m, a + sk * .2 - w * .8)} ${P(r1, a + sk)}Q${P(m, a + sk * .75 + w * .5)} ${P(r0, a + w)}Z`; } return d; };
    const text = (r, a, size, fill, s) => { const [x, y] = P(r, a); return `<text transform="translate(${x} ${y}) rotate(${a + 90})" text-anchor="middle" dominant-baseline="central" font-size="${size}" fill="${fill}">${s}</text>`; };
    let s = `<g filter="url(#o-soft)" opacity=".9"><path d="${blades(36, 158, 196, 3.4, 7)}" fill="#ff9a35"/></g><path d="${blades(72, 160, 176, 1.7, 3)}" fill="url(#o-ray)" opacity=".9"/><path d="${blades(36, 160, 190, 1.5, 6)}" fill="url(#o-ray)"/>
      <circle r="160" fill="url(#o-plate)"/><circle r="158.5" fill="none" stroke="url(#o-gold)" stroke-width="5"/><circle r="134" fill="none" stroke="url(#o-gold)" stroke-width="2"/>`;
    for (const [r, c] of RINGS) s += `<circle r="${r}" fill="none" stroke="${c}" stroke-width="22" opacity=".13"/>`;
    for (const r of [131, 105, 79, 53]) s += `<circle r="${r}" fill="none" stroke="url(#o-gold)" stroke-width="1.3"/>`;
    for (let i = 0; i < 12; i++) s += `<path d="M${P(30, i * 30 + 15)}L${P(156, i * 30 + 15)}" stroke="#f3cf86" opacity=".65"/>`;
    for (let i = 0; i < 12; i++) {
      s += text(146, at(i), 13, '#ffe9b8', signs[i]);
      RINGS.forEach(([r, c], k) => { const h = (i - starts[k] + 12) % 12 + 1, [x, y] = P(r, at(i)); s += (h === 1 ? `<circle class="o-first" cx="${x}" cy="${y}" r="10" fill="${c}"/>` : '') + text(r, at(i), h === 1 ? 14 : 12, h === 1 ? '#1a1300' : c, h); });
    }
    for (const { k, a } of spread(Object.entries(planets).map(([k, lon]) => ({ k, a: 195 - lon })))) { const [x, y] = P(169, a); s += `<g class="o-planet" data-k="${k}" transform="translate(${x} ${y}) rotate(${(a + 90).toFixed(1)})"><circle r="8.6" fill="#141b4d" stroke="#ffe3a0" stroke-width="1.4"/><text text-anchor="middle" dominant-baseline="central" font-size="8.6" font-family="Poppins,sans-serif" fill="#fff">${SHORT[k]}</text></g>`; }
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-206 -206 412 412"><defs><filter id="o-soft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="5"/></filter>
      <linearGradient id="o-gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff3c9"/><stop offset=".3" stop-color="#d79a35"/><stop offset=".5" stop-color="#ffe9ac"/><stop offset=".72" stop-color="#a8691c"/><stop offset="1" stop-color="#ffe2a0"/></linearGradient>
      <radialGradient id="o-ray" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="198"><stop offset=".8" stop-color="#d08a2a"/><stop offset=".9" stop-color="#ffd98a"/><stop offset="1" stop-color="#fff6d8"/></radialGradient>
      <radialGradient id="o-plate"><stop offset="0" stop-color="#3a2a28" stop-opacity=".5"/><stop offset=".5" stop-color="#0c1030" stop-opacity=".72"/><stop offset="1" stop-color="#080b22" stop-opacity=".9"/></radialGradient>
      <radialGradient id="o-hub"><stop offset="0" stop-color="#fff2c4" stop-opacity=".95"/><stop offset=".25" stop-color="#ffc45a" stop-opacity=".55"/><stop offset="1" stop-color="#ffb040" stop-opacity="0"/></radialGradient></defs>
      <g font-family="Marcellus,Georgia,serif">${s}<circle r="52" fill="url(#o-hub)"/><circle r="30" fill="none" stroke="url(#o-gold)" stroke-width="2.4"/></g></svg>`;
  }
  // The names beside the wheel. They stay still while it turns, so each points at a ring, not at one number.
  const PARTS = [['Signs', 'the rim', 146, -132, '#ffe9b8'], ['Surya', 'the Sun', 118, -70, '#ffa45e'], ['Chandra', 'the Moon', 92, -8, '#cdd7ff'], ['Lagna', 'rising sign', 66, 54, '#ffd36e'], ['Planets', 'at birth', 169, 116, '#fff']];
  const labels = () => PARTS.map(([a, b, r, y, c]) => { const py = +(y * .62).toFixed(1), px = +(-Math.sqrt(r * r - py * py)).toFixed(1);
    return `<path d="M-214 ${y}H-200L${px} ${py}" fill="none" stroke="${c}" stroke-width="1.3"/><circle cx="${px}" cy="${py}" r="3.6" fill="${c}" stroke="#070a22"/><text x="-220" y="${y - 2}" text-anchor="end" font-family="Marcellus,Georgia,serif" font-size="19" fill="${c}">${a}</text><text class="sub" x="-220" y="${y + 15}" text-anchor="end" fill="#ccd2f3">${b}</text>`; }).join('');
  const chartWheel = (J, c, opt) => wheel(J.SIGNS, J.sudarshana(c, opt).refs.map(r => r.sign), Object.fromEntries(Object.keys(SHORT).map(k => [k, c.P[k].lon])));
  const api = { wheel, chartWheel, labels, spread, PARTS };
  if (typeof module !== 'undefined') module.exports = api; else window.OPENING = api;
})();
