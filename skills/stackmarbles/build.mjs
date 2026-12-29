#!/usr/bin/env node
// node build.mjs system.json [out.html]   Checks the file, plays it once, and writes one HTML page that needs no server.
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { validate } from './engine/system.js';
import { report } from './engine/report.js';
const [src, dst] = process.argv.slice(2);
const stop = (lines) => { console.error(['Not built.', ...lines.map((l) => '- ' + l)].join('\n')); process.exit(1); };
if (!src) stop(['usage: node build.mjs system.json [out.html]']);
let sys; try { sys = JSON.parse(readFileSync(src, 'utf8')); } catch (e) { stop([`${src}: ${e.message}`]); }
const errors = validate(sys); if (errors.length) stop(errors);
const out = resolve(dst || src.replace(/\.json$/i, '') + '.html');
if (out === resolve(src)) stop(['the output would overwrite the input']);
// "<" is escaped, so no text in the file can close the script tag.
const data = JSON.stringify(sys).replace(/</g, '\\u003c');
writeFileSync(out, readFileSync(new URL('./template.html', import.meta.url), 'utf8').replace('/*SYSTEM*/', () => data));
const { facts, warnings } = report(sys);
console.log(['What the viewer will see:', ...facts.map((f) => '- ' + f), ...(warnings.length ? ['Warnings:', ...warnings.map((w) => '- ' + w)] : ['No warnings.']), `Built ${out}`].join('\n'));
