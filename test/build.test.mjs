// The skill folder must work alone: no node_modules, no repository around it.
import assert from 'node:assert/strict'; import { execFileSync, spawnSync } from 'node:child_process'; import { cpSync, mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join } from 'node:path';
import { demo } from './demo.mjs'; import { template } from './template.mjs';
assert.equal(readFileSync('skills/stackmarbles/template.html', 'utf8'), await template(), 'template.html is old: run "npm run template"');
for (const [f, t] of Object.entries(await demo())) assert.equal(readFileSync('docs/' + f, 'utf8'), t, `docs/${f} is old: run "npm run demo"`);
const d = mkdtempSync(join(tmpdir(), 'skill-')); cpSync('skills/stackmarbles', d + '/s', { recursive: true });
const run = (j) => { writeFileSync(d + '/x.json', typeof j === 'string' ? j : JSON.stringify(j)); return spawnSync('node', ['s/build.mjs', 'x.json', 'x.html'], { cwd: d, encoding: 'utf8' }); };
const sys = JSON.parse(readFileSync('skills/stackmarbles/examples/queue.json')), nasty = '</script><img src=x onerror=alert(1)> $& $1';
let r = run({ ...sys, title: nasty }); assert.equal(r.status, 0, r.stderr); assert.match(r.stdout, /No warnings/);
const html = readFileSync(d + '/x.html', 'utf8'); assert(!html.includes('<img src=x')); assert.equal(JSON.parse(html.match(/id="system">(.*?)<\/script>/s)[1]).title, nasty);
assert(!/(src|href)="https?:|from"https?:/.test(html), 'the page loads nothing from the network');
r = run('{ nope'); assert.equal(r.status, 1); r = run({ ...sys, nodes: [] }); assert.equal(r.status, 1);
rmSync(d, { recursive: true }); console.log('skill folder builds alone,', (html.length / 1e6).toFixed(2), 'MB');
