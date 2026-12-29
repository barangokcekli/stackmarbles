import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { validate, layout } from '../engine/system.js';
import { createSim, demoOutages } from '../engine/sim.js';
const dir = new URL('../systems/', import.meta.url), load = (f) => JSON.parse(readFileSync(new URL(f, dir)));
const files = readdirSync(dir).filter((f) => f.endsWith('.json'));
for (const f of files) {
  const s = load(f); assert.deepEqual(validate(s), [], f);
  const plan = layout(s), L = s.loop, sim = createSim(s, plan, demoOutages(s)), list = sim.at(L * 4);
  const tubes = s.nodes.filter((n) => n.shape === 'tube');
  // The third loop repeats the second one, so a recording has no seam.
  const look = (t) => { const names = [], ages = []; for (const r of list) if (r.born <= t && r.end > t) {
    for (const l of r.legs) if (l.t0 <= t && l.t1 > t) { names.push(l.kind + (l.id || l.b)); ages.push(t - l.t0); }
    if (r.back && r.back.t0 <= t && r.back.t1 > t) { names.push('back' + r.back.ok); ages.push(t - r.back.t0); }
  } return { names, ages }; };
  for (let t = L + 0.013; t < 2 * L; t += 0.31) {
    const x = look(t), y = look(t + L), where = `${f}: seam at ${(t - L).toFixed(2)}`;
    assert.deepEqual(x.names, y.names, where); x.ages.forEach((v, i) => assert(Math.abs(v - y.ages[i]) < 1e-6, where));
  }
  for (const q of tubes) for (let t = 0; t < 3 * L; t += 0.1) assert(sim.waiting(q.id, t) <= q.capacity);
  const second = list.filter((r) => r.back && r.back.t0 >= L && r.back.t0 < 2 * L), bad = second.filter((r) => !r.back.ok);
  assert(bad.length > 0, `${f}: the failure is visible`);
  assert(bad.length < second.length / 2, `${f}: most marbles still succeed`);
  assert(bad.every((r) => r.back.t0 >= L + s.failure.from), `${f}: nothing fails before the outage`);
  assert(createSim(s, plan, {}).at(200).every((r) => !r.back || r.back.ok), `${f}: a healthy system never fails`);
  // The simulation must not depend on how it is sampled.
  const slow = createSim(s, plan, demoOutages(s)); for (let t = 0; t <= L * 2; t += 0.017) slow.at(t); slow.at(L * 4);
  assert.deepEqual(slow.at(L * 4).map((r) => r.end), list.map((r) => r.end), `${f}: sampling`);
  console.log(f, `ok: ${bad.length} of ${second.length} replies fail per loop`);
}
const broken = (f, change) => { const s = load(f); change(s); return validate(s).length; };
assert(broken('queue.json', (s) => { s.links[0][1] = 'nope'; }));
assert(broken('queue.json', (s) => { s.loop = 28.1; }));
assert(broken('queue.json', (s) => { s.nodes[1].shape = 'cloud'; }));
assert(broken('queue.json', (s) => { delete s.nodes[2].pace; }));
assert(broken('balancer.json', (s) => { delete s.nodes[1].split; }));
assert(broken('queue.json', (s) => { s.links.push(['db', 'api']); }));
console.log('broken files are refused');
