import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { validate, layout } from '../skills/stackmarbles/engine/system.js';
import { seam, report } from '../skills/stackmarbles/engine/report.js';
import { createSim, demoOutages } from '../skills/stackmarbles/engine/sim.js';
const dir = new URL('../skills/stackmarbles/examples/', import.meta.url), load = (f) => JSON.parse(readFileSync(new URL(f, dir)));
const files = readdirSync(dir).filter((f) => f.endsWith('.json'));
for (const f of files) {
  const s = load(f); assert.deepEqual(validate(s), [], f);
  const plan = layout(s), L = s.loop, sim = createSim(s, plan, demoOutages(s)), list = sim.at(L * 4);
  const tubes = s.nodes.filter((n) => n.shape === 'tube');
  assert.equal(seam(s, sim, list), null, `${f}: the third loop repeats the second one, so a recording has no seam`);
  for (const q of tubes) for (let t = 0; t < 3 * L; t += 0.1) assert(sim.waiting(q.id, t) <= q.capacity);
  const second = list.filter((r) => r.back && r.back.t0 >= L && r.back.t0 < 2 * L), bad = second.filter((r) => !r.back.ok);
  assert(bad.length > 0 || f === 'kafka.json', `${f}: the failure is visible`);
  assert(bad.length < second.length / 2, `${f}: most marbles still succeed`);
  assert(bad.every((r) => r.back.t0 >= L + s.failure.from), `${f}: nothing fails before the outage`);
  assert(createSim(s, plan, {}).at(200).every((r) => !r.back || r.back.ok), `${f}: a healthy system never fails`);
  // The simulation must not depend on how it is sampled.
  const slow = createSim(s, plan, demoOutages(s)); for (let t = 0; t <= L * 2; t += 0.017) slow.at(t); slow.at(L * 4);
  assert.deepEqual(slow.at(L * 4).map((r) => r.end), list.map((r) => r.end), `${f}: sampling`);
  console.log(f, `ok: ${bad.length} of ${second.length} replies fail per loop`);
}
{ // After an early answer, a marble that does not fit is lost, and the user is not told twice.
  const s = load('queue.json'); s.replyAt = 'api'; const plan = layout(s), l = createSim(s, plan, demoOutages(s)).at(s.loop * 3);
  assert(l.some((r) => r.lost)); assert(l.every((r) => !r.back || r.back.ok)); assert(report(s).lost > 0);
}
{ const s = load('kafka.json'); s.say.full = 'Full.'; assert(report(s).warnings.some((w) => w.includes('say.full')), 'a text that never shows is reported'); }
for (const f of files) { const { warnings, lines } = report(load(f)); assert.deepEqual(warnings, [], f); lines.forEach(([c, t], i) => assert(!i || t - lines[i - 1][1] > 0.9, `${f}: caption before ${c} flickers`)); }
{ // Consumer A takes over partition 1 seven seconds after consumer B dies, and gives it back.
  const s = load('kafka.json'), F = s.failure, plan = layout(s), l = createSim(s, plan, demoOutages(s)).at(s.loop * 3), moves = l.flatMap((r) => r.legs).filter((x) => x.kind === 'link' && x.a === 'p1' && x.t0 >= s.loop && x.t0 < 2 * s.loop).map((x) => [x.t0 - s.loop, x.b]);
  assert(moves.some(([, b]) => b === 'a')); for (const [t, b] of moves) assert.equal(b, t >= F.from + 7 - 1e-9 && t < F.to ? 'a' : 'b', `at ${t}`);
  assert(!moves.some(([t]) => t > F.from + 0.01 && t < F.from + 6.99)); assert.equal(report(s).lost, 0);
}
{ // With a ttl, a cache answers less and less while its source is dead, and recovers at once.
  const s = load('cache.json'); s.failure.node = 'db'; Object.assign(s.nodes[2], { ttl: 8 }); const plan = layout(s), l = createSim(s, plan, demoOutages(s)).at(s.loop * 3), F = s.failure;
  const share = (a, b) => { const x = l.filter((r) => r.hit && r.hit.t >= s.loop + a && r.hit.t < s.loop + b); return x.filter((r) => r.hit.hit).length / x.length; };
  assert(share(0, F.from) > 0.7); assert(share(F.from, F.from + 8) < 0.6); assert.equal(share(F.from + 8, F.to), 0); assert(share(F.to + 1, F.to + 9) > 0.6);
}
const broken = (f, change) => { const s = load(f); change(s); return validate(s).length; };
assert(broken('queue.json', (s) => { s.links[0][1] = 'nope'; }));
assert(broken('queue.json', (s) => { s.loop = 28.1; }));
assert(broken('queue.json', (s) => { s.nodes[1].shape = 'cloud'; }));
assert(broken('queue.json', (s) => { delete s.nodes[2].pace; }));
assert(broken('cache.json', (s) => { s.nodes[2].ttl = 8; }), 'ttl on the part that dies');
assert(broken('balancer.json', (s) => { delete s.nodes[1].split; }));
assert(broken('queue.json', (s) => { s.links.push(['db', 'api']); }));
console.log('broken files are refused');
