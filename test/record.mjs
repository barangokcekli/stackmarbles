// Records one full story as a looping GIF: node test/record.mjs [system] [speed]. Needs ffmpeg.
import { chromium } from 'playwright-core'; import { mkdtemp, readFile, rm, stat } from 'node:fs/promises'; import { tmpdir } from 'node:os'; import { join } from 'node:path'; import { execFileSync } from 'node:child_process'; import { serve } from './serve.mjs';
const name = process.argv[2] || 'queue', speed = +process.argv[3] || 2, FPS = 15, PAGES = 3;
const { loop } = JSON.parse(await readFile(`skills/stackmarbles/examples/${name}.json`)), count = Math.round(loop / speed * FPS), dir = await mkdtemp(join(tmpdir(), 'marbles-'));
const srv = await serve(), b = await chromium.launch({ channel: 'chrome' });
await Promise.all(Array.from({ length: PAGES }, async (_, w) => {
  const p = await b.newPage({ viewport: { width: 960, height: 540 } }); await p.goto(`${srv.url}?system=${name}&demo=1`); await p.waitForFunction(() => window.__stackmarbles?.ready);
  for (let i = w; i < count; i += PAGES) {
    // Two animation frames after the clock is set, the picture and the labels both show it.
    await p.evaluate((t) => new Promise((ok) => { window.__stackmarbles.hold = t; requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(ok))); }), i / FPS * speed);
    await p.screenshot({ path: join(dir, String(i).padStart(4, '0') + '.png') });
  }
}));
await b.close(); srv.close();
const out = `docs/${name}.gif`;
execFileSync('ffmpeg', ['-v', 'error', '-y', '-framerate', String(FPS), '-i', join(dir, '%04d.png'), '-vf', 'scale=800:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=96:stats_mode=full[p];[b][p]paletteuse=dither=none:diff_mode=rectangle', '-loop', '0', out]);
await rm(dir, { recursive: true }); console.log(out, count, 'frames', ((await stat(out)).size / 1e6).toFixed(1), 'MB');
