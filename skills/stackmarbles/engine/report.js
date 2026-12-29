// Plays one demo loop without a browser and says what the viewer will see.
import { layout } from './system.js';
import { caption, createSim, demoOutages } from './sim.js';

// Returns the first second at which loop 2 and loop 3 differ, or null.
export function seam(sys, sim, list) {
  const L = sys.loop;
  const look = (t) => { const names = [], ages = []; for (const r of list) if (r.born <= t && r.end > t) {
    for (const l of r.legs) if (l.t0 <= t && l.t1 > t) { names.push(l.kind + (l.id || l.b)); ages.push(t - l.t0); }
    if (r.back && r.back.t0 <= t && r.back.t1 > t) { names.push('back' + r.back.ok); ages.push(t - r.back.t0); }
  } return { names, ages }; };
  for (let t = L + 0.013; t < 2 * L; t += 0.31) { const x = look(t), y = look(t + L); if (x.names.join() !== y.names.join() || x.ages.some((v, i) => Math.abs(v - y.ages[i]) > 1e-6)) return t - L; }
  return null;
}
export function report(sys) {
  const plan = layout(sys), L = sys.loop, F = sys.failure, sim = createSim(sys, plan, demoOutages(sys)), list = sim.at(L * 4);
  const name = (id) => plan.nodes[id].label, per = (t) => t >= L && t < 2 * L, s = (t) => `${(t - L).toFixed(1)} s`;
  const replies = list.filter((r) => r.back && per(r.back.t0)), bad = replies.filter((r) => !r.back.ok), lost = list.filter((r) => r.lost && per(r.lost.t));
  const facts = [], warnings = [], span = (l, at) => `${l.length}, from ${s(Math.min(...l.map(at)))} to ${s(Math.max(...l.map(at)))}`;
  facts.push(`${name(F.node)} is down from ${F.from} s to ${F.to} s of a ${L} s loop.`);
  facts.push(`Answers in one loop: ${replies.length}. Failed: ${bad.length ? span(bad, (r) => r.back.t0) : 0}.`);
  if (sys.replyAt) facts.push(`Marbles lost after the user got an OK: ${lost.length ? span(lost, (r) => r.lost.t) : 0}.`);
  const lines = []; for (let t = L; t < 2 * L; t += 0.1) { const c = caption(sys, sim, demoOutages(sys)[F.node], t); if (lines.at(-1)?.[0] !== c) lines.push([c, t]); }
  facts.push(`Captions: ${lines.map(([c, t]) => `${c} at ${s(t)}`).join(', ')}.`);
  let anyFull = false, backlog = 0;
  for (const n of sys.nodes.filter((x) => x.shape === 'tube')) {
    let before = 0, peak = 0, top = 0, first = null, empty = null;
    for (let t = L; t < 2 * L; t += 0.05) { const w = sim.waiting(n.id, t), u = t - L; if (u < F.from) before = Math.max(before, w); if (w > peak) { peak = w; top = t; empty = null; } if (w >= n.capacity) first ??= t; if (peak > before && t > top && w <= Math.max(2, before)) empty ??= t; }
    if (first !== null) anyFull = true;
    facts.push(`${n.label}: at most ${before} waiting before the failure, peak ${peak} of ${n.capacity}${first === null ? ', never full' : `, full at ${s(first)}`}${empty ? `, back to normal at ${s(empty)}` : ''}.`);
    backlog = Math.max(backlog, peak - before);
    if (before >= n.capacity) warnings.push(`${n.label} is full before anything fails. Lower "pace" or raise "every".`);
  }
  const loads = sys.nodes.filter((n) => n.shape !== 'phone' && n.shape !== 'tube').map((n) => { const c = (a, b) => list.filter((r) => r.legs.some((l) => l.kind === 'link' && l.b === n.id && l.t1 >= L + a && l.t1 < L + b)).length / (b - a); return `${n.label} ${c(0, F.from).toFixed(1)} -> ${c(F.from, F.to).toFixed(1)}`; });
  facts.push(`Marbles per second reaching each machine, before -> during the failure (0.1 up or down is counting noise): ${loads.join('; ')}.`);
  for (const n of sys.nodes.filter((x) => x.hit)) {
    const share = (a, b) => { const l = list.filter((r) => r.hit?.id === n.id && r.hit.t >= L + a && r.hit.t < L + b); return `${Math.round(100 * l.filter((r) => r.hit.hit).length / l.length)}%`; };
    facts.push(`${n.label} answers ${share(0, F.from)} alone before the failure, ${share(F.from, (F.from + F.to) / 2)} in its first half and ${share((F.from + F.to) / 2, F.to)} in its second half.`);
    if (n.ttl >= F.to - F.from && sys.say.expired) warnings.push('"say.expired" never shows, because "ttl" is longer than the outage.');
  }
  if (sys.say.expired && !sys.nodes.some((n) => n.ttl)) warnings.push('"say.expired" needs a cache with "ttl".');
  if (!sys.note) warnings.push('"note" is missing. Say on the page what you simplified, because the page will be shared without your message.');
  const detect = Math.max(0, ...sys.nodes.map((n) => n.detect ?? n.takeover?.after ?? 0));
  // The viewer can leave the part dead for longer than the story does.
  const long = createSim(sys, plan, { [F.node]: [[L + F.from, Infinity]] }); let later = null;
  for (const n of sys.nodes) if (n.shape === 'tube') for (let t = L + F.from; t < L + F.from + 60; t += 0.2) if (long.waiting(n.id, t) >= n.capacity) { later = Math.min(later ?? Infinity, t - L - F.from); break; }
  if (!anyFull && later !== null) facts.push(`In the story no tube fills up, but if the viewer leaves ${name(F.node)} dead, one is full after ${later.toFixed(0)} s.`);
  if (sys.say.full && !anyFull && later === null) warnings.push('"say.full" never shows, because no tube fills up. Make the outage longer or the capacity smaller, or remove the text.');
  if (!sys.say.full && (anyFull || later !== null)) warnings.push('A tube fills up, but "say.full" is missing. Tell the viewer what that means.');
  if (sys.say.detected && detect >= F.to - F.from) warnings.push('"say.detected" never shows, because "detect" or "takeover.after" is longer than the outage.');
  if (!bad.length && !lost.length && backlog < 4 && !sys.say.detected) warnings.push('The failure changes little on screen. Check that this is the lesson you want.');
  const cut = seam(sys, sim, list);
  if (cut !== null) warnings.push(`The demo does not loop cleanly (first difference at ${cut.toFixed(1)} s). The queue does not empty before the loop ends: make "loop" longer or the outage shorter. With "split", loop / every must also divide by the number of targets.`);
  return { lines, facts, warnings, failed: bad.length, answers: replies.length, lost: lost.length };
}
