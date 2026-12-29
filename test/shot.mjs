// Pictures of a built page: node test/shot.mjs page.html out-prefix 5 15
import { chromium } from 'playwright-core'; import { pathToFileURL } from 'node:url'; import { resolve } from 'node:path';
const [file, out, ...times] = process.argv.slice(2), b = await chromium.launch({ channel: 'chrome' });
await Promise.all(times.map(async (t) => { const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); await p.goto(`${pathToFileURL(resolve(file)).href}?demo=1&t=${t}`); await p.waitForFunction(() => window.__stackmarbles?.ready); await p.waitForTimeout(300); await p.screenshot({ path: `${out}-${t}.png` }); }));
await b.close();
