// Opens every system in Chrome: story frames, kill and restore, opening machines, phone width.
import { chromium } from 'playwright-core'; import { mkdir, readdir, readFile } from 'node:fs/promises'; import { execFileSync } from 'node:child_process'; import { pathToFileURL } from 'node:url'; import { serve } from './serve.mjs';
const DIR = 'skills/stackmarbles/examples/';
const srv = await serve(), b = await chromium.launch({ channel: 'chrome', args: process.env.CI ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : [] }), errors = []; await mkdir('shots', { recursive: true });
const page = async (name, w, h, query) => { const p = await b.newPage({ viewport: { width: w, height: h } }); p.on('pageerror', (e) => errors.push(`${name}: ${e.message}`)); p.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('404')) errors.push(`${name}: ${m.text()}`); }); await p.goto(`${srv.url}?system=${name}${query}`); await p.waitForFunction(() => window.__stackmarbles?.ready, null, { timeout: 15000 }); return p; };
// Two readable labels must not touch.
const clash = (p) => p.locator('.tag').evaluateAll((l) => { const v = l.filter((e) => +e.style.opacity > 0.9).map((e) => [e.textContent, e.getBoundingClientRect()]), o = []; v.forEach(([a, r], i) => v.slice(i + 1).forEach(([b, s]) => { if (r.left < s.right && s.left < r.right && r.top < s.bottom - 3 && s.top < r.bottom - 3) o.push(a + ' / ' + b); })); return o; });
const cut = (p) => p.locator('.tag').evaluateAll((l) => l.filter((e) => { if (+e.style.opacity < 0.9) return false; const r = e.getBoundingClientRect(); return r.left < 0 || r.right > innerWidth || r.bottom > innerHeight; }).map((e) => e.textContent));
const one = async (f) => {
  const name = f.slice(0, -5), s = JSON.parse(await readFile(DIR + f)), F = s.failure, o = s.open[0];
  { const p = await page(name, 960, 540, `&demo=1&t=${(o.from + o.to) / 2 + 0.3}`), c = await cut(p); if (c.length) errors.push(`${name}: label cut at 960: ${c}`); await p.close(); }
  for (const [k, t] of Object.entries({ open: (o.from + o.to) / 2 + 0.3, down: F.to - 0.5 })) { const p = await page(name, 1280, 720, `&demo=1&t=${t}`); await p.waitForTimeout(300); await p.screenshot({ path: `shots/${name}-${k}.png` }); const c = await cut(p); if (c.length) errors.push(`${name}: label cut at 1280: ${c}`); const x = await clash(p); if (x.length) errors.push(`${name}: labels touch at 1280: ${x}`); await p.close(); }
  const m = await page(name, 390, 844, ''); await m.waitForTimeout(400); await m.screenshot({ path: `shots/${name}-phone.png` }); const c = await cut(m); if (c.length) errors.push(`${name}: label cut at 390: ${c}`); const x = await clash(m); if (x.length) errors.push(`${name}: labels touch at 390: ${x}`);
  // Other phones have wider letters than this computer.
  await m.addStyleTag({ content: '* { font-family: Verdana, "DejaVu Sans", sans-serif !important; }' }); await m.evaluate(() => dispatchEvent(new Event('resize'))); await m.waitForTimeout(400); await m.screenshot({ path: `shots/${name}-phone-wide.png` });
  { const c = await cut(m), x = await clash(m); if (c.length || x.length) errors.push(`${name}: wide letters at 390: cut ${c}, touch ${x}`); } await m.close();
  const p = await page(name, 1280, 720, ''), say = () => p.locator('#say').textContent(), bad = s.say.full || s.say.detected;
  await p.click('#kill'); await p.waitForFunction((x) => document.getElementById('say').textContent === x, bad, { timeout: 30000 }).catch(() => errors.push(`${name}: never reached: ${bad}`));
  await p.click('#kill'); await p.waitForFunction((x) => document.getElementById('say').textContent === x, s.say.recovering, { timeout: 2900 }).catch(async () => errors.push(`${name}: not recovering: ${await say()}`));
  await p.waitForFunction((x) => document.getElementById('say').textContent.startsWith(x), s.say.normal, { timeout: 40000 }).catch(() => errors.push(`${name}: never back to normal`));
  await p.close();
};
// "node test/check.mjs kafka" checks one example, "single-file" only the built page. No name means everything.
const only = process.argv.slice(2), files = (await readdir(DIR)).filter((x) => x.endsWith('.json') && (!only.length || only.includes(x.slice(0, -5))));
for (const o of only) if (o !== 'single-file' && !files.includes(o + '.json')) errors.push('no example named ' + o);
// Without a graphics card every page needs the whole processor, so run them one by one.
if (process.env.CI) for (const f of files) await one(f); else await Promise.all(files.map(one));
// Frame rate is measured one system at a time, with nothing else open.
for (const f of files) { const p = await page(f.slice(0, -5), 1280, 720, ''); await p.waitForTimeout(2300); console.log(f, 'fps', await p.evaluate(() => window.__stackmarbles.fps)); await p.close(); }
// The built page must open by double click, without a network.
if (!only.length || only.includes('single-file')) { execFileSync('node', ['skills/stackmarbles/build.mjs', DIR + 'queue.json', 'shots/queue.html']);
  const c = await b.newContext({ offline: true, viewport: { width: 1280, height: 720 } }), p = await c.newPage(), asked = []; p.on('pageerror', (e) => errors.push('single file: ' + e.message)); p.on('request', (r) => { if (!/^(file|data|blob):/.test(r.url())) asked.push(r.url()); });
  await p.goto(pathToFileURL('shots/queue.html').href); await p.waitForFunction(() => window.__stackmarbles?.ready, null, { timeout: 15000 }).catch(() => errors.push('single file: did not start')); await p.waitForTimeout(500); await p.screenshot({ path: 'shots/single-file.png' });
  if (asked.length) errors.push('single file asked the network for ' + asked); }
await b.close(); srv.close(); console.log(errors.length ? errors : only.length ? only.join(', ') + ' ok' : 'all systems ok'); process.exit(errors.length ? 1 : 0);
