// Browser check for the page: node tests/ui.check.js [--shots DIR]. Exits non-zero on the first failure.
// Served over http://127.0.0.1 because browsers refuse fetch() of data files from file:// pages.
// SITE=1 checks the deployable build instead (npm run check:site): it serves site/ with the rules from its
// _headers file and compresses the places file the way a CDN does, so the security policy is tested too.
const http = require('http'), fs = require('fs'), path = require('path'), zlib = require('zlib');
const { chromium } = require('playwright');
const SITE = !!process.env.SITE;
if (SITE) require('child_process').execFileSync(process.execPath, [path.join(__dirname, '..', 'tools', 'build_site.js')], { stdio: 'inherit' });
const ROOT = SITE ? path.join(__dirname, '..', 'site') : path.join(__dirname, '..');
const RULES = SITE ? parseHeaders(fs.readFileSync(path.join(ROOT, '_headers'), 'utf8')) : [];
function parseHeaders(txt) { // Cloudflare _headers: a path pattern line, then indented "Name: value" lines
  const rules = [];
  for (const line of txt.split('\n')) {
    if (!line.trim()) continue;
    if (!/^\s/.test(line)) rules.push({ re: new RegExp('^' + line.trim().replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*') + '$'), h: {} });
    else { const i = line.indexOf(':'); rules[rules.length - 1].h[line.slice(0, i).trim()] = line.slice(i + 1).trim(); }
  }
  return rules;
}
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.csv': 'text/csv', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.txt': 'text/plain' };
const checks = [];
let failed = 0;
const ok = (cond, msg) => { if (cond) console.log('ok  ', msg); else { failed++; console.log('FAIL', msg); } };

function serve() {
  return new Promise(res => {
    const s = http.createServer((req, rsp) => {
      const p = path.join(ROOT, decodeURIComponent(new URL(req.url, 'http://x').pathname));
      if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { rsp.writeHead(404); rsp.end(); return; }
      const url = new URL(req.url, 'http://x').pathname, extra = {};
      for (const r of RULES) if (r.re.test(url)) Object.assign(extra, r.h);
      if (SITE && path.basename(p) === '_headers') { rsp.writeHead(404); rsp.end(); return; }
      if (SITE && /[\\/]data[\\/]/.test(p) && /gzip/.test(req.headers['accept-encoding'] || '')) {
        const body = zlib.gzipSync(fs.readFileSync(p)); // compressed length in content-length, as some CDNs send
        rsp.writeHead(200, { ...extra, 'content-type': TYPES['.txt'], 'content-encoding': 'gzip', 'content-length': body.length });
        rsp.end(body); return;
      }
      rsp.writeHead(200, { ...extra, 'content-type': TYPES[path.extname(p)] || 'application/octet-stream', 'content-length': fs.statSync(p).size });
      fs.createReadStream(p).pipe(rsp);
    }).listen(0, '127.0.0.1', () => res(s));
  });
}

async function newPage(browser, base, width = 1280) {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: 1 });
  await ctx.route('**/*', r => r.request().url().startsWith(base) ? r.continue() : r.abort());
  const page = await ctx.newPage(), errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error' && !/net::ERR_FAILED|Failed to load resource/.test(m.text())) errors.push(m.text()); });
  return { ctx, page, errors };
}

async function pickPlace(page, q) {
  // record every loading message, to check the progress never reads like "6.8 of 1.9 MB"
  await page.evaluate(() => { if (window.__msgs) return; window.__msgs = []; const m = document.getElementById('placeMsg');
    new MutationObserver(() => window.__msgs.push(m.textContent)).observe(m, { childList: true, characterData: true, subtree: true }); });
  await page.fill('#bPlace', '');
  await page.type('#bPlace', q, { delay: 20 });
  await page.waitForSelector('#placeList [role=option]', { timeout: 20000 });
  const first = await page.textContent('#placeList [role=option]');
  await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter');
  return first;
}

(async () => {
  const server = await serve(), base = `http://127.0.0.1:${server.address().port}/`;
  // CHROMIUM_PATH: use an already-installed Chromium instead of the one Playwright downloads.
  const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
  try {
    // migration from sudarshana.v1
    {
      const { ctx, page, errors } = await newPage(browser, base);
      await page.goto(base + 'index.html');
      await page.evaluate(() => { localStorage.clear(); localStorage.setItem('sudarshana.v1', JSON.stringify({ birth: { date: '1990-05-01', time: '06:30', tz: 5.5, lat: 13.0878, lon: 80.2785 }, opt: { moon: 'waxing', nodes: '579' } })); });
      await page.goto(base + 'index.html#mychart'); await page.reload();
      ok((await page.textContent('#charts')).includes('My chart'), 'v1 chart migrated as "My chart"');
      ok(await page.evaluate(() => JSON.parse(localStorage.getItem('sudarshana.v2')).opt.moon) === 'waxing', 'v1 options migrated');
      ok(errors.length === 0, 'no page errors (migration) ' + errors.join(' | '));
      await ctx.close();
    }
    const { ctx, page, errors } = await newPage(browser, base);
    await page.goto(base + 'index.html#mychart');
    await page.evaluate(() => localStorage.clear()); await page.reload();
    ok(await page.isVisible('#data'), 'My chart mode shows the birth form');
    ok(/The sample chart in brief/.test(await page.textContent('#brief')) && /This is the sample chart/.test(await page.textContent('#themesLead')), 'before a chart is saved, the glance says it is the sample');
    await page.fill('#bDate', '2009-12-22'); await page.fill('#bTime', '14:00');
    const first = await pickPlace(page, 'delhi');
    {
      const msgs = await page.evaluate(() => window.__msgs), bad = msgs.filter(t => { const m = t.match(/([\d.]+) of ([\d.]+) MB/); return m && +m[1] > +m[2] + 0.05; });
      ok(msgs.some(t => /places loaded/.test(t)) && bad.length === 0, 'place-list progress never passes its total ' + (bad[0] || ''));
    }
    ok(/Delhi/.test(first) && /India/.test(first), `first suggestion is Delhi, India (${first.trim()})`);
    ok(Math.abs(+(await page.inputValue('#bLat')) - 28.6) <= 0.1, 'latitude filled');
    ok(+(await page.inputValue('#bTz')) === 5.5, 'offset 5.5 filled');
    ok((await page.textContent('#tzSource')).includes('Asia/Kolkata'), 'offset source names Asia/Kolkata');

    await page.fill('#bDate', '2021-03-14'); await page.fill('#bTime', '02:30');
    await pickPlace(page, 'new york');
    const gap = await page.textContent('#tzNote');
    ok(/clock/i.test(gap), 'gap note mentions the clock change: ' + gap.trim());
    const offs = await page.$$eval('#tzNote [data-offset]', b => b.map(x => +x.dataset.offset).sort((a, c) => a - c));
    ok(JSON.stringify(offs) === '[-5,-4]', 'gap offers both offsets ' + JSON.stringify(offs));
    await page.click('#tzNote [data-offset="-4"]');
    ok(+(await page.inputValue('#bTz')) === -4, 'choosing an offset fills it');

    await page.fill('#bDate', '1950-01-01'); await page.fill('#bTime', '12:00');
    await pickPlace(page, 'paris');
    ok(/before 1970/i.test(await page.textContent('#tzNote')) && /less certain/i.test(await page.textContent('#tzNote')), 'pre-1970 note');
    await page.fill('#bTz', '0');
    ok(/entered by you/i.test(await page.textContent('#tzSource')), 'manual offset is labelled');

    await page.fill('#bName', 'Test'); await page.click('#birth button[type=submit]');
    await page.waitForTimeout(300);
    ok((await page.textContent('#charts')).includes('Test'), 'saved chart listed');
    await page.reload();
    ok((await page.textContent('#charts')).includes('Test'), 'saved chart listed after reload');
    await page.click('#charts [data-rename]'); await page.fill('#charts input.rename', 'Renamed'); await page.keyboard.press('Enter'); await page.waitForTimeout(100);
    ok((await page.textContent('#charts')).includes('Renamed'), 'rename in the page (no prompt dialog)');

    await page.fill('#bLat', '70'); await page.click('#birth button[type=submit]');
    ok(/66/.test(await page.textContent('#formMsg')), 'polar latitude refused: ' + (await page.textContent('#formMsg')).trim());

    await page.goto(base + 'index.html#learn');
    ok(await page.isHidden('#data'), 'Learn mode hides the birth form');
    ok(errors.length === 0, 'no page errors ' + errors.join(' | '));
    await ctx.close();

    // explorer on the sample chart (Learn mode)
    {
      const { ctx, page, errors } = await newPage(browser, base);
      await page.goto(base + 'index.html#learn'); await page.waitForTimeout(300);
      const meter6 = await page.textContent('#conv tbody tr:nth-child(6) [data-col=agree]');
      ok(/support: strongest agreement/.test(meter6), 'house 6 agreement: ' + meter6.trim());
      ok((await page.$$('#conv [data-col=deliv]')).length === 12, 'delivery column present');
      const cards = await page.$$('#bala .sb');
      ok(cards.length === 7, `seven Shadbala cards (${cards.length})`);
      ok((await page.$$('#bala .sb:first-child .part')).length === 6, 'six parts on the Sun card');
      const sun = await page.textContent('#bala .sb:first-child');
      ok(/rupas/.test(sun) && /required 5\b/.test(sun), 'Sun card shows rupas and required 5');
      ok((await page.$$('#bhava .r')).length === 12, 'twelve Bhavabala rows');
      await page.fill('#when', '2026-12-20'); await page.dispatchEvent('#when', 'change');
      ok(/Jupiter–/.test(await page.textContent('#vimNow')), 'Vimshottari now reads Jupiter–: ' + (await page.textContent('#vimNow')).trim().slice(0, 80));
      ok((await page.$$('#vim .maha')).length === 8, 'eight mahadasha blocks within age 108 (Mars starts after it)');
      ok((await page.$$('#cycle .cyc.wake')).length > 0, 'wake-up houses marked in the cycle strip');
      ok(/period/i.test(await page.textContent('#yearRead')), 'year reading links the running periods');
      ok(await page.isHidden('#sensNote'), 'no sensitivity note for the sample (ascendant 11°)');
      ok(errors.length === 0, 'no page errors (explorer) ' + errors.join(' | '));
      await ctx.close();
    }
    // sensitivity, future and pre-1800 dates in My chart mode
    {
      const { ctx, page, errors } = await newPage(browser, base);
      await page.goto(base + 'index.html#mychart'); await page.evaluate(() => localStorage.clear()); await page.reload();
      const fill = async (date, time) => { await page.fill('#bDate', date); await page.fill('#bTime', time); await page.fill('#bTz', '5.5'); await page.fill('#bLat', '28.6139'); await page.fill('#bLon', '77.209'); await page.click('#birth button[type=submit]'); await page.waitForTimeout(200); };
      // ascendant at about 29.7 degrees: found with the page's own engine
      const t = await page.evaluate(() => { const J = window.Jy; let lo = 14, hi = 16; const deg = h => J.chart({ y: 2009, m: 12, d: 22, hour: h, tz: 5.5, lat: 28.6139, lon: 77.209 }).asc; const base = Math.floor(deg(lo) / 30) * 30 + 29.7; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (((deg(m) - base) % 360 + 360) % 360 > 180) lo = m; else hi = m; } const mins = Math.round(hi * 60) ; return String(Math.floor(mins / 60)).padStart(2, '0') + ':' + String(mins % 60).padStart(2, '0'); });
      await fill('2009-12-22', t);
      ok(await page.isVisible('#sensNote') && /15 minutes/.test(await page.textContent('#sensNote')), `sensitivity note at ${t}: ` + (await page.textContent('#sensNote')).trim().slice(0, 90));
      await fill('2031-01-01', '10:00');
      ok(await page.isVisible('#timingMsg') && /future/i.test(await page.textContent('#timingMsg')), 'future birth: message instead of timing');
      ok(await page.isHidden('#timingBody'), 'future birth: timing body hidden');
      await fill('1799-12-31', '10:00');
      ok(/1800/.test(await page.textContent('#formMsg')), 'pre-1800 refused: ' + (await page.textContent('#formMsg')).trim());
      ok(errors.length === 0, 'no page errors (edge dates) ' + errors.join(' | '));
      await ctx.close();
    }
    // Learn mode: stepper, a task, glossary, sample chart regardless of saved charts
    {
      const { ctx, page, errors } = await newPage(browser, base);
      await page.goto(base + 'index.html#mychart'); await page.evaluate(() => localStorage.clear()); await page.reload();
      await page.fill('#bName', 'Saved'); await page.fill('#bDate', '1990-05-01'); await page.fill('#bTime', '06:30');
      await page.fill('#bTz', '5.5'); await page.fill('#bLat', '13.0878'); await page.fill('#bLon', '80.2785');
      await page.click('#birth button[type=submit]'); await page.waitForTimeout(200);
      const mineChips = await page.textContent('#chartChips');
      await page.goto(base + 'index.html#learn-1'); await page.waitForTimeout(300);
      ok(/Step 1 of 8/.test(await page.textContent('#learnBox')), 'learn-1 loads step 1');
      ok(/Lagna Mesh/.test(await page.textContent('#chartChips')), 'lessons use the sample chart (Lagna Mesh)');
      const seen = {};
      const collect = async n => { for (const t of await page.$$eval('#learnBox .term', b => b.map(x => x.dataset.term))) if (!(t in seen)) seen[t] = n; };
      await collect(1);
      for (let n = 2; n <= 8; n++) { await page.click('#learnNext'); await page.waitForTimeout(100); ok(new RegExp(`Step ${n} of 8`).test(await page.textContent('#learnBox')), `Next reaches step ${n}`); await collect(n); }
      ok(page.url().endsWith('#learn-8'), 'hash follows the step');
      await page.keyboard.press('ArrowLeft'); await page.waitForTimeout(150); // focus is on Next: arrow keys move
      ok(/Step 7 of 8/.test(await page.textContent('#learnBox')), 'arrow key goes back');
      ok(/The sample chart in brief/.test(await page.textContent('#brief')), 'brief titled for the sample chart in Learn mode');
      ok(/Clearest strengths: houses 6 .* and 11 /.test(await page.textContent('#brief')), 'brief names houses 6 and 11: ' + (await page.textContent('#brief')).trim().slice(0, 120));
      await page.goto(base + 'index.html#learn-8'); await page.waitForTimeout(200);
      await page.click('#brief [data-bh="11"] >> nth=0'); await page.waitForTimeout(100);
      ok(/House 11: Gains/.test(await page.textContent('#house')) && await page.isHidden('#brief'), 'a house number in the brief opens that house in words');
      ok(await page.evaluate(() => document.activeElement.id === 'houseH'), 'focus moves to the house heading');
      ok(/House 11 from/.test(await page.textContent('#convWhy')), 'the score table follows the chosen house');
      const kinds = await page.evaluate(() => ({ lines: [...new Set([...document.querySelectorAll('#theme .cause')].map(x => x.dataset.why))].sort().join(), words: [...new Set([...document.querySelectorAll('#house .reasons details')].map(x => x.dataset.k))].sort().join() }));
      ok(kinds.lines && kinds.lines === kinds.words, 'every line on the wheel has its explanation in words: ' + kinds.lines);
      ok(!/Done/.test(await page.textContent('#learnTask')), 'step 8 waits for a why');
      await page.click('#house .reasons summary >> nth=0'); await page.waitForTimeout(100);
      ok((await page.textContent('#house .reasons details[open] p')).length > 40 && await page.isVisible('#house .reasons details[open] p'), 'why? opens the rule behind a reason');
      ok(/Done/.test(await page.textContent('#learnTask')), 'opening a why completes step 8');
      await page.click('#house [data-count="0"]');
      ok(/from Lagna/.test(await page.textContent('#theme')), 'the count switch redraws the wheel from Lagna');
      await page.click('#houseBack');
      ok(await page.isVisible('#brief') && await page.isHidden('#house'), 'back to the whole chart');
      await page.focus('#theme [data-house="3"]'); await page.keyboard.press('Enter');
      ok(/House 3: Courage/.test(await page.textContent('#house')) && await page.evaluate(() => document.activeElement.dataset.house === '3'), 'slices work from the keyboard and keep focus');
      // simple and detailed views
      ok(await page.isHidden('#strength') && await page.isHidden('#convergence') && await page.isVisible('#timing'), 'simple view hides the tables');
      await page.goto(base + 'index.html#learn-5'); await page.waitForTimeout(150);
      ok(await page.isVisible('#convergence'), 'a lesson that needs the table shows it in the simple view');
      await page.click('#viewDetailed');
      ok(await page.isVisible('#strength') && await page.isVisible('#frames'), 'detailed view shows everything');
      await page.reload(); await page.waitForTimeout(200);
      ok(await page.isVisible('#strength'), 'the view is remembered');
      await page.click('#viewSimple');
      await page.goto(base + 'index.html#strength'); await page.reload(); await page.waitForTimeout(200);
      ok(await page.isVisible('#strength'), 'a link to a detailed section opens it');
      await page.goto(base + 'index.html#learn-3'); await page.waitForTimeout(200);
      ok(!/done/i.test(await page.textContent('#learnTask')), 'step 3 not done yet');
      await page.click('#wheel [data-planet=sa]');
      ok(/done/i.test(await page.textContent('#learnTask')), 'tapping Saturn completes step 3');
      ok(await page.evaluate(() => JSON.parse(localStorage.getItem('sudarshana.v2')).learn.done.includes('learn-3')), 'done tick remembered');
      const terms = await page.evaluate(() => window.LEARN.GLOSSARY.map(g => g.key));
      const missing = terms.filter(t => !(t in seen));
      ok(missing.length === 0, 'every glossary term has a tappable first use in the lessons: missing ' + missing.join(', '));
      for (const t of terms.filter(t => t in seen)) {
        await page.goto(base + `index.html#learn-${seen[t]}`); await page.waitForTimeout(80);
        await page.click(`#learnBox .term[data-term="${t}"] >> nth=0`);
        const open = await page.evaluate(k => { const d = document.getElementById('gloss'); const e = d.querySelector(`[data-entry="${k}"]`); return d.open && e && e.classList.contains('hi'); }, t);
        if (!open) ok(false, `glossary opens on ${t}`);
        await page.keyboard.press('Escape');
      }
      ok(true, `glossary opened for ${terms.length} terms`);
      await page.goto(base + 'index.html#mychart'); await page.waitForTimeout(200);
      ok((await page.textContent('#chartChips')) === mineChips, 'the saved chart returns in My chart mode');
      ok(/Your chart in brief/.test(await page.textContent('#brief')), 'brief titled for your chart in My chart mode');
      ok(errors.length === 0, 'no page errors (learn) ' + errors.join(' | '));
      await ctx.close();
    }
    for (const w of [400, 700]) {
      const p = await newPage(browser, base, w);
      for (const h of ['#learn', '#mychart']) {
        await p.page.goto(base + 'index.html' + h); await p.page.waitForTimeout(300);
        const sw = await p.page.evaluate(() => document.documentElement.scrollWidth);
        ok(sw <= w, `no sideways scroll at ${w}px ${h} (scrollWidth ${sw})`);
        if (h === '#mychart') { const fw = await p.page.evaluate(() => document.getElementById('birth').getBoundingClientRect().width); ok(fw >= w - 60, `form takes the full width at ${w}px (${Math.round(fw)})`); }
        for (const t of ['light', 'dark']) {
          await p.page.evaluate(t => document.documentElement.dataset.theme = t, t);
          const bg = await p.page.evaluate(() => getComputedStyle(document.body).backgroundColor);
          ok(bg === 'rgb(10, 14, 43)', `night palette kept with data-theme=${t} (${bg})`);
        }
      }
      ok(p.errors.length === 0, `no page errors at ${w}px ` + p.errors.join(' | '));
      await p.ctx.close();
    }
  } finally { await browser.close(); server.close(); }
  console.log(failed ? `${failed} failed` : 'all passed');
  process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
