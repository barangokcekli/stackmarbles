// Builds the live demo for GitHub Pages into docs/. Run "npm run demo" after every change in the engine or the examples.
import { readFile, writeFile } from 'node:fs/promises'; import { fileURLToPath } from 'node:url';
import { template } from './template.mjs';
const root = fileURLToPath(new URL('..', import.meta.url)), REPO = 'https://github.com/barangokcekli/stackmarbles', SITE = 'https://barangokcekli.github.io/stackmarbles/';
export const names = ['queue', 'cache', 'balancer', 'kafka'];
const lesson = { queue: 'Customers notice nothing, until the queue is full.', cache: 'The database is healthy, and still too slow.', balancer: 'One request in three fails until someone notices.', kafka: 'Its events wait until another consumer takes over.' };
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const head = (title, text, image, path) => `<meta name="description" content="${esc(text)}">\n<meta property="og:title" content="${esc(title)}">\n<meta property="og:description" content="${esc(text)}">\n<meta property="og:image" content="${SITE}${image}">\n<meta property="og:url" content="${SITE}${path}">\n<meta name="twitter:card" content="summary_large_image">\n`;
export async function demo() {
  const page = await template(), out = {}, cards = [];
  for (const n of names) {
    const sys = JSON.parse(await readFile(`${root}skills/stackmarbles/examples/${n}.json`, 'utf8'));
    out[n + '.html'] = page.replace('/*SYSTEM*/', () => JSON.stringify(sys).replace(/</g, '\\u003c')).replace('<title>stackmarbles</title>', () => `<title>${esc(sys.title)}</title>\n` + head(sys.title, lesson[n], `${n}.png`, `${n}.html`))
      .replace('</style>', () => '  #more { position: fixed; left: clamp(16px, 3vw, 40px); bottom: clamp(16px, 4vh, 40px); font-size: 14px; display: flex; gap: 16px; }\n  #more a { color: inherit; text-underline-offset: 3px; }\n  @media (max-width: 700px) { #more { left: 16px; bottom: 18px; } }\n</style>')
      .replace('<details id="note"', () => `<nav id="more"><a href="./">All systems</a><a href="${REPO}">GitHub</a></nav>\n<details id="note"`);
    cards.push(`<li><a href="${n}.html"><img src="${n}.png" width="960" height="540" alt=""><h2>${esc(sys.title)}</h2><p>${lesson[n]}</p></a></li>`);
  }
  const text = 'See how a software system works in 3D, then kill a part and watch what breaks. Every request is a marble.';
  out['index.html'] = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>stackmarbles</title>
${head('stackmarbles', text, 'kafka.png', '')}<style>
  body { margin: 0; background: #1f7a84; color: #fff8e8; font-family: "Avenir Next", Avenir, "Segoe UI", system-ui, sans-serif; line-height: 1.45; }
  main { max-width: 1120px; margin: 0 auto; padding: clamp(32px, 7vh, 72px) clamp(20px, 4vw, 40px); }
  h1 { margin: 0; font-size: clamp(34px, 5vw, 56px); line-height: 1.05; }
  .lead { margin: 14px 0 0; max-width: 34em; font-size: clamp(17px, 1.7vw, 21px); }
  ul { list-style: none; margin: clamp(28px, 5vh, 48px) 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 420px), 1fr)); gap: 36px 28px; }
  li a { display: block; color: inherit; text-decoration: none; }
  img { display: block; width: 100%; height: auto; aspect-ratio: 960 / 415; object-fit: cover; object-position: bottom; border-radius: 12px; outline: 1px solid #15363b; }
  h2 { margin: 14px 0 2px; font-size: 21px; line-height: 1.25; }
  li a:hover h2 { text-decoration: underline; text-underline-offset: 4px; }
  li p { margin: 0; }
  a:focus-visible { outline: 3px solid #ffc931; outline-offset: 5px; border-radius: 12px; }
  .own { border-top: 1px solid #15363b; padding-top: 24px; max-width: 44em; }
  .own p { margin: 0 0 14px; }
  .own a { display: inline-block; padding: 14px 22px; border-radius: 10px; background: #ffc931; color: #15363b; font-weight: 600; line-height: 1; text-decoration: none; }
  .own a:hover { background: #ffd65f; }
</style>
</head>
<body>
<main>
<h1>stackmarbles</h1>
<p class="lead">${text}</p>
<ul>
${cards.join('\n')}
</ul>
<div class="own"><p>Ask Claude or Codex how any other system works, and get a page like these. It is free and open source.</p><a href="${REPO}">Get the skill on GitHub</a></div>
</main>
</body>
</html>
`;
  return out;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) { const o = await demo(); for (const f in o) await writeFile(`${root}docs/${f}`, o[f]); console.log('docs/', Object.keys(o).join(' ')); }
