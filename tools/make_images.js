// Makes the icons, images/wheel.svg and the sharing picture: node tools/make_images.js
// (needs Playwright; CHROMIUM_PATH as for the checks). The portrait files are used as they are; see NOTICE.
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const ROOT = path.join(__dirname, '..'), OUT = path.join(ROOT, 'images');

const J = require('../engine.js'), O = require('../opening.js');
const SAMPLE = { y: 2009, m: 12, d: 22, hour: 14, tz: 5.5, lat: 28.6139, lon: 77.209 };

// A plainer wheel for icons: it has to read at 16 pixels.
const icon = (pad, corner) => { const T = Math.PI * 2, p = (r, a) => `${(r * Math.cos(a)).toFixed(1)} ${(r * Math.sin(a)).toFixed(1)}`; let rays = '';
  for (let i = 0; i < 12; i++) { const a = i / 12 * T; rays += `M${p(23.5, a - .13)}Q${p(27, a)} ${p(31, a + .2)}Q${p(26, a + .22)} ${p(23.5, a + .13)}Z`; }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="${corner}" fill="#0a0e2b"/><g transform="translate(32 32) scale(${pad})"><path d="${rays}" fill="#ffd27a"/><g fill="none" stroke-width="3.6"><circle r="22" stroke="#ff8a3d"/><circle r="15" stroke="#c3cfff"/><circle r="8" stroke="#f4c45a"/></g><circle r="2.8" fill="#fff0c2"/></g></svg>`; };
const ico = pngs => { const h = Buffer.alloc(6 + 16 * pngs.length); h.writeUInt16LE(1, 2); h.writeUInt16LE(pngs.length, 4); let at = h.length;
  pngs.forEach(([n, b], i) => { const o = 6 + 16 * i; h[o] = h[o + 1] = n; h.writeUInt16LE(1, o + 4); h.writeUInt16LE(32, o + 6); h.writeUInt32LE(b.length, o + 8); h.writeUInt32LE(at, o + 12); at += b.length; });
  return Buffer.concat([h, ...pngs.map(p => p[1])]); };

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}), page = await browser.newPage();
  const wheel = O.chartWheel(J, J.chart(SAMPLE), { moon: 'ashtami', nodes: '579' });
  fs.writeFileSync(path.join(OUT, 'wheel.svg'), wheel + '\n');

  // the picture shown when a link is shared
  const font = n => `data:font/woff2;base64,${fs.readFileSync(path.join(ROOT, 'fonts', n)).toString('base64')}`, img = n => `data:image/webp;base64,${fs.readFileSync(path.join(OUT, n)).toString('base64')}`;
  await page.setViewportSize({ width: 1200, height: 630 });
  await page.setContent(`<style>@font-face{font-family:M;src:url(${font('marcellus-latin-400-normal.woff2')})}@font-face{font-family:P;src:url(${font('poppins-latin-400-normal.woff2')})}
    body{margin:0;width:1200px;height:630px;overflow:hidden;position:relative;background:#070a22;color:#eef0ff}
    .s{position:absolute;left:40px;top:0;width:1160px;aspect-ratio:1920/1088}.s>*{position:absolute}.s .f{width:100%;-webkit-mask-image:linear-gradient(90deg,#0000 2%,#000 24%)}.s .h{left:39.1667%;top:39.7059%;width:17.5%}
    .s .d{left:34.75%;top:11.03%;width:34.333%;aspect-ratio:1}.d svg{width:100%;height:100%;display:block}
    .t{position:absolute;left:56px;top:170px;width:420px}h1{font:400 74px/1 M;margin:0 0 22px}p{font:27px/1.4 P;margin:0;color:#d5daf8;width:350px}</style>
    <div class="s"><img class="f" src="${img('krishna.webp')}"><div class="d">${wheel.replace(/Marcellus,Georgia/g, 'M').replace(/Poppins/g, 'P')}</div><img class="h" src="${img('krishna-hand.webp')}"></div>
    <div class="t"><h1>Sudarshana Chakra</h1><p>One birth chart, seen three ways. Learn to read it, then make your own.</p></div>`);
  await page.evaluate(() => Promise.all([document.fonts.ready, ...[...document.images].map(i => i.decode())]));
  await page.screenshot({ type: 'jpeg', quality: 86, path: path.join(OUT, 'social.jpg') });

  fs.writeFileSync(path.join(OUT, 'icon.svg'), icon(1, 14) + '\n');
  const shot = async (n, pad, corner) => { await page.setViewportSize({ width: n, height: n }); await page.setContent(`<style>body{margin:0}svg{display:block;width:${n}px}</style>${icon(pad, corner)}`); return page.screenshot({ omitBackground: true }); };
  fs.writeFileSync(path.join(OUT, 'icon-192.png'), await shot(192, 1, 14)); fs.writeFileSync(path.join(OUT, 'icon-512.png'), await shot(512, 1, 14));
  fs.writeFileSync(path.join(OUT, 'icon-maskable-512.png'), await shot(512, .78, 0)); fs.writeFileSync(path.join(OUT, 'apple-touch-icon.png'), await shot(180, .9, 0));
  fs.writeFileSync(path.join(ROOT, 'favicon.ico'), ico([[16, await shot(16, 1, 14)], [32, await shot(32, 1, 14)], [48, await shot(48, 1, 14)]]));
  await browser.close();
  for (const f of fs.readdirSync(OUT)) console.log(f, Math.round(fs.statSync(path.join(OUT, f)).size / 1024) + ' KB');
})();
