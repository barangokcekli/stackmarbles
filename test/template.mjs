// Bundles the page, the engine and three.js into skills/stackmarbles/template.html.
// Run "npm run template" after every change in index.html or the engine.
import { build } from 'esbuild'; import { readFile, writeFile } from 'node:fs/promises'; import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('..', import.meta.url));
export async function template() {
  const r = await build({ stdin: { contents: `import { start } from './skills/stackmarbles/engine/scene.js'; start(JSON.parse(document.getElementById('system').textContent));`, resolveDir: root }, bundle: true, minify: true, format: 'esm', target: 'es2022', charset: 'ascii', legalComments: 'none', write: false });
  const page = await readFile(root + 'index.html', 'utf8'), js = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
  const notice = '<!-- Made with stackmarbles, https://github.com/barangokcekli/stackmarbles (MIT). Contains three.js, Copyright 2010-2026 three.js authors (MIT, https://github.com/mrdoob/three.js/blob/dev/LICENSE). -->';
  return page.replace('<head>', () => '<head>\n' + notice).replace(/<script type="importmap">[\s\S]*?<\/script>\n/, '').replace(/<script type="module">[\s\S]*?<\/script>/, () => `<script type="application/json" id="system">/*SYSTEM*/</script>\n<script type="module">${js}</script>`);
}
if (process.argv[1] === fileURLToPath(import.meta.url)) { const t = await template(); await writeFile(root + 'skills/stackmarbles/template.html', t); console.log('template.html', (t.length / 1e6).toFixed(2), 'MB'); }
