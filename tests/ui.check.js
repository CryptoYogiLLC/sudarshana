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
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.csv': 'text/csv', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.txt': 'text/plain', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json' };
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
    // each part has its own browser context, so they run side by side
    const parts = [];
    const part = fn => parts.push(fn());
    // migration from sudarshana.v1
    part(async () => {
      const { ctx, page, errors } = await newPage(browser, base);
      await page.goto(base + 'index.html');
      await page.evaluate(() => { localStorage.clear(); localStorage.setItem('sudarshana.v1', JSON.stringify({ birth: { date: '1990-05-01', time: '06:30', tz: 5.5, lat: 13.0878, lon: 80.2785 }, opt: { moon: 'waxing', nodes: '579' } })); });
      await page.goto(base + 'index.html#mychart'); await page.reload();
      ok((await page.textContent('#charts')).includes('My chart'), 'v1 chart migrated as "My chart"');
      ok(await page.evaluate(() => JSON.parse(localStorage.getItem('sudarshana.v2')).opt.moon) === 'waxing', 'v1 options migrated');
      ok(errors.length === 0, 'no page errors (migration) ' + errors.join(' | '));
      await ctx.close();
    });
    // the birth form, places and saved charts
    part(async () => {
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
    ok(!(await page.isVisible('#bTz')) && /UTC/.test(await page.textContent('#coordSum')), 'coordinates stay folded and summed up after picking a place: ' + await page.textContent('#coordSum'));
    await page.click('#coords summary'); await page.fill('#bTz', '0');
    ok(/entered by you/i.test(await page.textContent('#tzSource')), 'manual offset is labelled');

    await page.fill('#bName', 'Test'); await page.click('#birth button[type=submit]');
    await page.waitForTimeout(300);
    ok((await page.textContent('#charts')).includes('Test'), 'saved chart listed');
    await page.reload();
    ok((await page.textContent('#charts')).includes('Test'), 'saved chart listed after reload');
    await page.click('#charts [data-rename]'); await page.fill('#charts input.rename', 'Renamed'); await page.keyboard.press('Enter'); await page.waitForTimeout(100);
    ok((await page.textContent('#charts')).includes('Renamed'), 'rename in the page (no prompt dialog)');

    if (!(await page.isVisible('#bLat'))) await page.click('#coords summary');
    await page.fill('#bLat', '70'); await page.click('#birth button[type=submit]');
    ok(/66/.test(await page.textContent('#formMsg')), 'polar latitude refused: ' + (await page.textContent('#formMsg')).trim());

    await page.goto(base + 'index.html#learn');
    ok(await page.isHidden('#data'), 'Learn mode hides the birth form');
    ok(errors.length === 0, 'no page errors ' + errors.join(' | '));
    await ctx.close();
    });

    // explorer on the sample chart (My chart with nothing saved)
    part(async () => {
      const { ctx, page, errors } = await newPage(browser, base);
      await page.goto(base + 'index.html#mychart'); await page.waitForTimeout(300);
      const meter6 = await page.textContent('#conv tbody tr:nth-child(6) [data-col=agree]');
      ok(/support: strongest agreement/.test(meter6), 'house 6 agreement: ' + meter6.trim());
      ok((await page.$$('#conv [data-col=deliv]')).length === 12, 'delivery column present');
      const cards = await page.$$('#bala .sb');
      ok(cards.length === 7, `seven Shadbala cards (${cards.length})`);
      ok((await page.$$('#bala .sb:first-child .part')).length === 6, 'six parts on the Sun card');
      const sun = await page.textContent('#bala .sb:first-child');
      ok(/rupas/.test(sun) && /needs 5\b/.test(sun), 'Sun card shows rupas and what it needs');
      ok((await page.$$('#bhava .r')).length === 12, 'twelve Bhavabala rows');
      await page.fill('#when', '2026-12-20'); await page.dispatchEvent('#when', 'change');
      ok(/Jupiter–/.test(await page.textContent('#vimNow')), 'Vimshottari now reads Jupiter–: ' + (await page.textContent('#vimNow')).trim().slice(0, 80));
      ok((await page.$$('#vim .maha')).length === 8, 'eight mahadasha blocks within age 108 (Mars starts after it)');
      const cells = await page.$$eval('#life .yr', b => b.map(x => x.textContent.trim().replace(/\s+/g, '')));
      ok(cells.length === 108 && cells[5] === '5+3' && cells[17] === '17+3' && cells[0] === '0−3', 'the life ribbon has 108 years, coloured and signed by house: ' + cells.slice(0, 6));
      ok((await page.$$('#life .yr.both')).length === 29, 'years when both clocks meet are marked');
      await page.click('#life [data-age="6"]'); let yr = await page.textContent('#yearRead');
      ok(/Age 6: house 7.s year, partner.*Both clocks meet/.test(await page.textContent('#lifeNow')) && /Age 6: house 7.s year/.test(yr) && /point to the same house/.test(yr) && /The second clock/.test(yr), 'a year explains itself in words');
      await page.click('#yearRead summary >> nth=0'); await page.keyboard.press('Tab');
      await page.focus('#life [data-age="6"]'); await page.keyboard.press('ArrowDown'); yr = await page.textContent('#yearRead');
      ok(/Age 18: house 7/.test(yr) && await page.evaluate(() => document.activeElement.dataset.age === '18' && document.querySelector('#yearRead details').open), 'arrow keys move by cycle and opened explanations stay open');
      ok((await page.$$('#plot .pt')).length === 12 && (await page.$$('#mapRead details')).length === 12, 'the strength map places all twelve houses, each with words');
      ok(/Jupiter.s period: 16 years/.test(await page.textContent('#periodRead')) && /ages 13 to 29/.test(await page.textContent('#periodRead')), 'the running period explains itself');
      await page.click('#body [data-bp="sa"]'); let pd = await page.textContent('#periodRead');
      ok(/Saturn.s period: 19 years/.test(pd) && /house 6 from the Lagna/.test(pd) && /47\.52/.test(pd) && /not from Parashara/.test(pd), 'a planet shows both sides, this chart, the source and a labelled modern question');
      await page.click('#bodyText [data-body="yogini"]');
      ok(/Yogini Hridaya 3\.21/.test(await page.textContent('#bodyNote')) && /throat/.test(await page.getAttribute('#body [data-bp="ju"]', 'aria-label')), 'the second text has its own places');
      await page.focus('#body [data-bp="ve"]'); await page.keyboard.press('Enter');
      ok(/Venus.s period: 20 years/.test(await page.textContent('#periodRead')) && await page.evaluate(() => document.activeElement.dataset.bp === 've'), 'planets work from the keyboard');
      const hit = await page.$$eval('#plot .pt', b => b.filter(x => { const r = x.getBoundingClientRect(); return b.some(y => { const q = y.getBoundingClientRect(); return y !== x && Math.abs(q.x - r.x) < 43 && Math.abs(q.y - r.y) < 43; }); }).length);
      ok(hit === 0, 'no two houses cover each other on the map');
      await page.click('#plot [data-mh="3"]');
      ok(await page.$eval('#mapRead [data-mh="3"]', d => d.open && /Two of the three.*102%/.test(d.textContent)), 'a house on the map opens its explanation');
      await page.click('#mapRead [data-open="3"]'); ok(/House 3: Courage/.test(await page.textContent('#house')), 'and leads back to the wheel');
      ok(/period/i.test(await page.textContent('#yearRead')), 'year reading links the running periods');
      ok(await page.isHidden('#sensNote'), 'no sensitivity note for the sample (ascendant 11°)');
      ok(errors.length === 0, 'no page errors (explorer) ' + errors.join(' | '));
      await ctx.close();
    });
    // sensitivity, future and pre-1800 dates in My chart mode
    part(async () => {
      const { ctx, page, errors } = await newPage(browser, base);
      await page.goto(base + 'index.html#mychart'); await page.evaluate(() => localStorage.clear()); await page.reload();
      const fill = async (date, time) => { await page.fill('#bDate', date); await page.fill('#bTime', time); if (!(await page.isVisible('#bTz'))) await page.click('#coords summary'); await page.fill('#bTz', '5.5'); await page.fill('#bLat', '28.6139'); await page.fill('#bLon', '77.209'); await page.click('#birth button[type=submit]'); await page.waitForTimeout(200); };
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
    });
    // Learn mode: the course, its tasks, practice, the glossary, on the sample and on a saved chart
    part(async () => {
      const { ctx, page, errors } = await newPage(browser, base);
      await page.goto(base + 'index.html#mychart'); await page.evaluate(() => localStorage.clear()); await page.reload();
      await page.fill('#bName', 'Saved'); await page.fill('#bDate', '1990-05-01'); await page.fill('#bTime', '06:30');
      await page.click('#coords summary'); await page.fill('#bTz', '5.5'); await page.fill('#bLat', '13.0878'); await page.fill('#bLon', '80.2785');
      await page.click('#birth button[type=submit]'); await page.waitForTimeout(200);
      const mineChips = await page.textContent('#chartChips');
      const L = () => page.textContent('#learnText'), go = async h => { await page.goto(base + 'index.html#' + h); await page.waitForTimeout(150); };
      const done = async () => /Done/.test(await page.textContent('#learnTask'));
      await go('learn-1');
      ok(/Step 1 of 8/.test(await L()), 'learn-1 loads step 1');
      ok(/Lagna Mesh/.test(await page.textContent('#chartChips')), 'lessons start on the sample chart (Lagna Mesh)');
      ok(await page.isVisible('#stage #wheel') && await page.isHidden('#data') && await page.isHidden('#timing'), 'the lesson shows its picture and nothing else');
      const seen = {}, ringsAt = {}; let parts = 0;
      for (let n = 1; ; ) { // walk the whole course with Next
        parts++;
        const at = +(await L()).match(/Step (\d) of 8/)[1], part = await page.$$eval('#learnText .parts i.on', x => x.length);
        n = at; ringsAt[at + '.' + part] = await page.$$eval('#wheel .ring', x => x.length);
        for (const t of await page.$$eval('#learnText .term', b => b.map(x => x.dataset.term))) if (!(t in seen)) { // each term's first use opens its entry
          const sel = `#learnText .term[data-term="${t}"] >> nth=0`;
          if (!(await page.isVisible(sel))) await page.click('#learnText .more summary');
          await page.click(sel);
          seen[t] = await page.evaluate(k => { const d = document.getElementById('pop'), g = window.LEARN.GLOSSARY.find(x => x.key === k); return d.matches(':popover-open') && !!g && d.textContent.includes(g.plain); }, t);
          await page.keyboard.press('Escape');
        }
        await page.click('#learnNext'); await page.waitForTimeout(40);
        if (/Practice/.test(await L())) break;
        if (parts > 40) { ok(false, 'the course ends'); break; }
      }
      ok(parts > 16 && page.url().endsWith('#learn-practice'), `Next walks ${parts} short parts and ends in practice`);
      ok(ringsAt['1.1'] === 0 && ringsAt['2.1'] === 1 && ringsAt['2.2'] === 2 && ringsAt['2.3'] === 3, 'the rings appear one by one');
      await go('learn-3'); await page.click('#learnPrev'); await page.waitForTimeout(100);
      ok(/Step 2 of 8/.test(await L()) && await page.$$eval('#learnText .parts i.on', x => x.length) === 3, 'Back lands on the last part of the step before');
      await page.focus('#learnPrev'); await page.keyboard.press('ArrowRight'); await page.waitForTimeout(100);
      ok(/Step 3 of 8/.test(await L()) && page.url().endsWith('#learn-3'), 'arrow keys move on and the link follows');
      // tasks
      ok(/Saturn.*Kanya.*house 6.*house 8.*house 10/.test((await page.click('#learnNext'), await L())), 'Saturn tells its three houses');
      await page.click('#learnNext'); ok(!(await done()), 'step 3 waits for a tap');
      await page.click('#wheel [data-planet=sa]');
      ok(await done() && await page.isVisible('#detail'), 'tapping a planet completes step 3 and explains it in words');
      ok(await page.evaluate(() => JSON.parse(localStorage.getItem('sudarshana.v2')).learn.done.includes('learn-3')), 'done tick remembered');
      await go('learn-6'); await page.click('#learnNext'); await page.fill('#learnAge', '5');
      ok(await done() && /Year 6 of life: house 6/.test(await page.textContent('#learnYear')), 'the slider reaches year 6 and completes step 6');
      await go('learn-8'); await page.click('#learnNext'); await page.click('#learnNext');
      ok(/The sample chart in brief/.test(await page.textContent('#brief')) && await page.isVisible('#brief'), 'step 8 shows the brief for the sample chart');
      ok(/Clearest strengths: houses 6 .* and 11 /.test(await page.textContent('#brief')), 'brief names houses 6 and 11');
      await page.click('#brief [data-bh="11"] >> nth=0'); await page.waitForTimeout(100);
      ok(/House 11: Gains/.test(await page.textContent('#house')) && await page.isHidden('#brief'), 'a house number in the brief opens that house in words');
      ok(await page.evaluate(() => document.activeElement.id === 'houseH'), 'focus moves to the house heading');
      const kinds = await page.evaluate(() => ({ lines: [...new Set([...document.querySelectorAll('#theme .cause')].map(x => x.dataset.why))].sort().join(), words: [...new Set([...document.querySelectorAll('#house .reasons details')].map(x => x.dataset.k))].sort().join() }));
      ok(kinds.lines && kinds.lines === kinds.words, 'every line on the wheel has its explanation in words: ' + kinds.lines);
      ok(!(await done()), 'step 8 waits for a why');
      await page.click('#house .reasons summary >> nth=0'); await page.waitForTimeout(100);
      ok((await page.textContent('#house .reasons details[open] p')).length > 40 && await done(), 'why? opens the rule behind a reason and completes step 8');
      ok(await page.evaluate(() => [...document.querySelectorAll('#house .reasons summary')].every(x => x.children[0].getBoundingClientRect().right <= x.children[1].getBoundingClientRect().left && x.children[0].getBoundingClientRect().left >= x.getBoundingClientRect().left)), 'score badges sit beside the reasons, not over them');
      await page.click('#house [data-count="0"]');
      ok(/from Lagna/.test(await page.textContent('#theme')), 'the count switch redraws the wheel from Lagna');
      await page.click('#houseBack');
      await page.focus('#theme [data-house="3"]'); await page.keyboard.press('Enter');
      ok(/House 3: Courage/.test(await page.textContent('#house')) && await page.evaluate(() => document.activeElement.dataset.house === '3'), 'slices work from the keyboard and keep focus');
      // the same lessons on the saved chart
      await go('learn-2'); await page.click('#learnTop [data-own="1"]'); await page.waitForTimeout(150);
      ok(/In your chart that is/.test(await L()) && !/sample/.test(await L()) && (await page.textContent('#chartChips')) === mineChips, 'lessons switch to the saved chart');
      await page.reload(); await page.waitForTimeout(200);
      ok(/In your chart/.test(await L()), 'the choice of chart is remembered');
      await page.click('#learnTop [data-own="0"]'); await page.waitForTimeout(150);
      ok(/In the sample chart/.test(await L()), 'and switches back');
      // practice
      await go('learn-practice');
      ok(await page.isDisabled('#pracNext'), 'practice waits for an answer');
      let right = 0, explained = 0, leaks = 0;
      for (let q = 1; q <= 6; q++) {
        if (await page.isVisible('#theme') && /[+−]/.test(await page.textContent('#theme'))) leaks++;
        await page.click('#learnText [data-opt="0"]');
        if (/right/.test(await page.textContent('.answer b'))) right++;
        if ((await page.textContent('.answer p')).length > 40) explained++;
        await page.click('#pracNext');
      }
      ok(explained === 6 && leaks === 0, `six questions, each explained, none given away by the picture (${explained}, ${leaks})`);
      ok(new RegExp(`${right} of 6 right`).test(await L()), `the score is right (${right} of 6)`);
      await page.click('#pracAgain'); ok(/question 1 of 6/.test(await L()), 'another round starts');
      // simple and detailed views of My chart
      await go('mychart');
      // the picture: private unless asked
      const alt = async () => { await page.waitForTimeout(400); return page.getAttribute('#picImg', 'alt'); };
      await page.click('#picOpen'); let words = await alt();
      ok(/Clearest strengths|No house has/.test(words) && !/Saved|1990|06:30|13\.0|year \d|This year/.test(words), 'the picture leaves out name, birth details and the running year');
      ok(/not on this picture/.test(await page.textContent('#picNote')) && await page.evaluate(() => document.getElementById('picImg').naturalWidth === 1200), 'and says so');
      await page.check('#picName'); await page.check('#picBirth'); words = await alt();
      ok(/Saved/.test(words) && /1990-05-01, 06:30/.test(words) && /share it with care/.test(await page.textContent('#picNote')), 'ticking the boxes adds them, with a caution');
      const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#picSave')]);
      ok(dl.suggestedFilename() === 'sudarshana-chart.png', 'the picture saves under a plain file name');
      await page.click('#picClose'); await page.click('#picOpen'); words = await alt();
      ok(!/Saved|1990/.test(words), 'opening it again starts private'); await page.click('#picClose');
      ok(await page.isVisible('#themes #theme') && await page.isVisible('#wheel-sec #wheel'), 'both wheels return to their places in My chart');
      ok(await page.isHidden('#strength') && await page.isHidden('#convergence') && await page.isVisible('#timing'), 'simple view hides the tables');
      await page.click('#viewDetailed');
      ok(await page.isVisible('#strength') && await page.isVisible('#frames'), 'detailed view shows everything');
      await page.click('#theme [data-house="11"]');
      ok(/House 11 from/.test(await page.textContent('#convWhy')), 'the score table follows the chosen house');
      await page.reload(); await page.waitForTimeout(200);
      ok(await page.isVisible('#strength'), 'the view is remembered');
      await page.click('#viewSimple');
      await page.goto('about:blank'); await go('strength');
      ok(await page.isVisible('#strength'), 'a link to a detailed section opens it');
      const terms = await page.evaluate(() => window.LEARN.GLOSSARY.map(g => g.key));
      const missing = terms.filter(t => !(t in seen));
      ok(missing.length === 0, 'every glossary term has a tappable first use in the lessons: missing ' + missing.join(', '));
      ok(Object.values(seen).every(Boolean), `a short meaning opens on each of ${terms.length} terms`);
      await page.goto(base + 'index.html#mychart'); await page.waitForTimeout(200);
      ok((await page.textContent('#chartChips')) === mineChips, 'the saved chart returns in My chart mode');
      ok(/Your chart in brief/.test(await page.textContent('#brief')), 'brief titled for your chart in My chart mode');
      ok(errors.length === 0, 'no page errors (learn) ' + errors.join(' | '));
      await ctx.close();
    });
    // what a beginner needs in My chart: English sign names, a key, meanings on the spot, a bar that stays
    for (const w of [390, 1280]) part(async () => {
      const { ctx, page, errors } = await newPage(browser, base, w);
      await page.goto(base + 'index.html#mychart'); await page.waitForTimeout(400);
      ok(/Lagna Mesh \(Aries\)/.test(await page.textContent('#chartChips')) && /Vrishchik/.test(await page.textContent('#wheel')) && /Scorpio/.test(await page.textContent('#wheel')), `signs carry their English names at ${w}px`);
      ok(await page.evaluate(() => { const r = [...document.querySelectorAll('#wheel .sgn')]; return r.length === 12 && r.every(t => t.getBBox().width < 215); }), `every sign name fits its slice at ${w}px`);
      ok(/benefic/.test(await page.textContent('#wheelKey')) && /malefic/.test(await page.textContent('#wheelKey')) && /retrograde/.test(await page.textContent('#wheelKey')), 'the wheel has a key');
      await page.click('#wheel [data-planet="sa"]');
      const y0 = await page.evaluate(() => { document.querySelector('#detail .term').scrollIntoView({ block: 'center' }); return scrollY; });
      await page.click('#detail .term >> nth=0');
      const pop = await page.evaluate(() => { const p = document.getElementById('pop'), r = p.getBoundingClientRect(); return { open: p.matches(':popover-open'), in: r.left >= 0 && r.right <= innerWidth + 1 && r.top >= 0 && r.bottom <= innerHeight + 1, len: p.textContent.length, y: scrollY }; });
      ok(pop.open && pop.in && pop.len > 40 && Math.abs(pop.y - y0) < 2, `a term explains itself in place at ${w}px`);
      await page.keyboard.press('Escape');
      ok(await page.evaluate(() => !document.getElementById('pop').matches(':popover-open') && document.activeElement.classList.contains('term')), 'Escape closes it and returns to the word');
      await page.click('#detail .term >> nth=0'); await page.click('#popAll');
      ok(await page.evaluate(() => document.getElementById('gloss').open && !!document.querySelector('#gloss .hi')), 'and leads to the glossary at that entry');
      await page.fill('#glossFind', 'strength');
      ok(await page.evaluate(() => { const v = [...document.querySelectorAll('#glossList [data-entry]')].filter(e => !e.hidden); return v.length > 1 && v.length < 15 && v.some(e => e.dataset.entry === 'shadbala'); }), 'the glossary can be searched');
      await page.keyboard.press('Escape'); await page.keyboard.press('Escape');
      for (const id of ['timing', 'map']) {
        await page.evaluate(i => document.getElementById(i).scrollIntoView(), id); await page.waitForTimeout(250);
        const b = await page.evaluate(i => { const r = document.getElementById('bar').getBoundingClientRect(), a = document.querySelector('#bar a[aria-current]'), ar = a && a.getBoundingClientRect(); return { top: Math.round(r.top), h: Math.round(r.height), cur: a && a.hash, seen: !!a && ar.left >= 0 && ar.right <= innerWidth + 1, head: document.querySelector('#' + i + ' h2').getBoundingClientRect().top >= r.bottom }; }, id);
        ok(b.top === 0 && b.h <= 64 && b.cur === '#' + id && b.seen && b.head, `the bar stays and marks ${id} at ${w}px ` + JSON.stringify(b));
      }
      ok(await page.evaluate(() => { const b = [...document.querySelectorAll('#plot .pt b')].map(e => e.getBoundingClientRect()), box = document.getElementById('plot').getBoundingClientRect(); return b.length === 12 && b.every((r, i) => r.left >= box.left - 8 && r.right <= box.right + 8 && b.every((q, j) => i === j || r.right + 4 <= q.left || q.right + 4 <= r.left || r.bottom <= q.top || q.bottom <= r.top)); }), `house names on the strength map stand at least 4px apart at ${w}px`);
      ok(await page.evaluate(() => { const f = document.querySelector('#body .figure').getBoundingClientRect(); return [...document.querySelectorAll('#body .bp rect')].every(r => r.getBoundingClientRect().left >= f.right); }), `the body figure stands clear of its labels at ${w}px`);
      ok(await page.evaluate(() => { const lum = c => { const [r, g, b] = c.match(/\d+/g).map(v => { v /= 255; return v <= .04 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; }; return [...document.querySelectorAll('#vim .maha, #vim .antar, #life .yr, #plot .pt i')].every(e => { const s = getComputedStyle(e), a = lum(s.color), b = lum(s.backgroundColor); return (Math.max(a, b) + .05) / (Math.min(a, b) + .05) >= 4.5; }); }), 'every coloured block has readable text');
      ok(await page.evaluate(() => !document.getElementById('coords').open), 'coordinates start folded');
      await page.fill('#bDate', '1990-01-01'); await page.fill('#bTime', '10:00'); await page.click('#birth button[type=submit]');
      ok(await page.evaluate(() => document.getElementById('coords').open) && /birthplace/.test(await page.textContent('#formMsg')), 'they open when they are what is missing');
      ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `no sideways scroll in My chart at ${w}px`);
      ok(errors.length === 0, 'no page errors (beginner aids) ' + errors.join(' | ')); await ctx.close();
    });
    // the opening: its pictures load, its buttons lead past it, and a link to a mode skips it
    for (const w of [390, 1280]) part(async () => {
      const { ctx, page, errors } = await newPage(browser, base, w), top = () => page.evaluate(() => Math.round(document.getElementById('app').getBoundingClientRect().top));
      await page.goto(base + 'index.html'); await page.waitForLoadState('load');
      ok(await page.$$eval('.hero img, .brand img', a => a.every(i => i.complete && i.naturalWidth > 0)), `opening pictures load at ${w}px`);
      const d = await page.evaluate(() => { const b = e => document.querySelector(e).getBoundingClientRect(), h = b('.hand'), w = b('#disc'), f = b('.scene .face'); return { n: document.querySelectorAll('#disc .o-planet').length, x: (w.left + w.width / 2 - f.left) / f.width * 1200, y: (w.top + w.height / 2 - f.top) / f.height * 680, spin: getComputedStyle(document.getElementById('disc')).animationName }; });
      ok(d.n === 9 && Math.abs(d.x - 623) < 4 && Math.abs(d.y - 281) < 4 && d.spin === 'turn', `the chart turns on the fingertip at ${w}px (${d.x.toFixed(0)}, ${d.y.toFixed(0)})`);
      ok(await page.evaluate(() => !document.querySelector('#learnTop [data-own]') && !/\breel/i.test([...document.querySelectorAll('.band:not(#method)')].map(e => e.textContent).join(' ')) && !!document.querySelector('#wheel-sec h2')), `no chart switch before a chart is saved, every section titled, at ${w}px`);
      const go = await page.evaluate(() => document.getElementById('goLearn').getBoundingClientRect().bottom);
      ok(go < 900 && await page.evaluate(() => scrollY) === 0, `title and first button are on the first screen at ${w}px (${Math.round(go)})`);
      ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `no sideways scroll in the opening at ${w}px`);
      await page.click('#goLearn'); for (let i = 0; i < 40 && Math.abs(await top()) >= 3; i++) await page.waitForTimeout(150); // a smooth scroll takes longer on a busy computer
      ok(Math.abs(await top()) < 3 && await page.evaluate(() => document.body.dataset.mode) === 'learn', `Learn leads to the lesson at ${w}px (${await top()})`);
      await page.evaluate(() => scrollTo(0, 0)); await page.click('#goMine'); await page.waitForTimeout(1200);
      ok(Math.abs(await top()) < 3 && await page.evaluate(() => document.body.dataset.mode) === 'mychart', `Make my chart leads to the form at ${w}px (${await top()})`);
      await page.goto('about:blank'); await page.goto(base + 'index.html#learn'); await page.waitForTimeout(400);
      ok(Math.abs(await top()) < 3, `a link to a mode skips the opening at ${w}px (${await top()})`);
      ok(errors.length === 0, 'no page errors (opening) ' + errors.join(' | ')); await ctx.close();
    });
    for (const w of [400, 700]) part(async () => {
      const p = await newPage(browser, base, w);
      for (const h of ['#learn', '#mychart']) {
        await p.page.goto(base + 'index.html' + h); await p.page.waitForTimeout(300);
        const sw = await p.page.evaluate(() => document.documentElement.scrollWidth);
        if (h === '#learn' && w === 400) { // on a phone the picture stays in view with the lesson, and the lesson starts on the first screen
          const top = await p.page.evaluate(() => document.querySelector('#learnText h2').getBoundingClientRect().bottom);
          ok(top < 900, `lesson starts on the first screen (${Math.round(top)}px of 900)`);
          await p.page.click('#learnNext'); await p.page.waitForTimeout(100);
          const v = await p.page.evaluate(() => ({ pic: document.getElementById('wheel').getBoundingClientRect(), t: document.querySelector('#learnText h2').getBoundingClientRect(), n: document.getElementById('learnNext').getBoundingClientRect() }));
          ok(v.pic.top >= 0 && v.t.top > v.pic.bottom && v.t.bottom < 900 && v.n.bottom <= 900, 'wheel, lesson and Next are on one phone screen');
        }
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
    });
    await Promise.all(parts);
  } finally { await browser.close(); server.close(); }
  console.log(failed ? `${failed} failed` : 'all passed');
  process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
