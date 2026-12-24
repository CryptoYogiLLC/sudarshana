// What a search engine, a chat app or a home screen reads from the page, and the small server file that completes it.
const { test } = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), read = f => fs.readFileSync(path.join(ROOT, f)), html = String(read('index.html'));
const head = html.slice(0, html.indexOf('</head>'));
const meta = n => (head.match(new RegExp(`<meta (?:name|property)="${n}" content="([^"]*)"`)) || [])[1];
const png = f => { const b = read(f); assert.equal(b.toString('latin1', 1, 4), 'PNG', f); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };
const jpg = f => { const b = read(f); let i = 2; while (b[i + 1] < 0xC0 || b[i + 1] > 0xC2) i += 2 + b.readUInt16BE(i + 2); return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)]; };

test('the head describes the page for search engines and link previews', () => {
  const title = head.match(/<title>(.*?)<\/title>/)[1], d = meta('description');
  assert.ok(title.length >= 30 && title.length <= 65, `title ${title.length}`);
  assert.ok(d.length >= 110 && d.length <= 160, `description ${d.length}`);
  for (const n of ['og:title', 'og:description', 'og:type', 'og:site_name', 'og:url', 'og:image', 'og:image:alt', 'twitter:card', 'twitter:image', 'theme-color']) assert.ok(meta(n), n);
  assert.equal(meta('twitter:card'), 'summary_large_image');
  assert.match(head, /<link rel="canonical" href="\/">/);
  const ld = JSON.parse(head.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
  assert.equal(ld['@type'], 'WebApplication'); assert.equal(ld.isAccessibleForFree, true);
  assert.equal((html.match(/<h1/g) || []).length, 1);
});

test('every picture and icon the page names exists at the stated size', () => {
  assert.deepEqual(jpg(meta('og:image').slice(1)), [+meta('og:image:width'), +meta('og:image:height')]);
  assert.ok(read(meta('og:image').slice(1)).length < 300e3, 'chat apps skip heavy previews');
  assert.deepEqual(png('images/apple-touch-icon.png'), [180, 180]);
  const m = JSON.parse(read('site.webmanifest'));
  for (const i of m.icons.filter(i => i.type === 'image/png')) assert.equal(png(i.src).join('x'), i.sizes);
  assert.ok(m.icons.some(i => i.purpose === 'maskable'));
  for (const [, f] of html.matchAll(/(?:src|href)="((?:images\/|site\.|favicon)[^"]+)"/g)) assert.ok(fs.existsSync(path.join(ROOT, f)), f);
  assert.equal(read('favicon.ico').readUInt16LE(2), 1);
});

test('the server file completes addresses from the request, so no address is stored in the code', async () => {
  const { absolute, sitemap, robots } = await import('../worker.mjs');
  assert.equal(absolute('/images/social.jpg', 'https://a.example'), 'https://a.example/images/social.jpg');
  assert.equal(absolute('https://b.example/x', 'https://a.example'), 'https://b.example/x');
  assert.match(sitemap('https://a.example'), /<loc>https:\/\/a\.example\/<\/loc>/);
  assert.match(robots('https://a.example'), /Sitemap: https:\/\/a\.example\/sitemap\.xml/);
  for (const f of ['index.html', 'worker.mjs', '404.html', 'site.webmanifest']) assert.ok(!/https:\/\/[\w.-]+\.(workers\.dev|pages\.dev)|alansgroup/.test(String(read(f))), f);
});
