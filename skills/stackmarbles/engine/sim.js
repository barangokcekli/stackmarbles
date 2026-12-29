// Marble flow as a pure function of time. The same outages always give the same picture.
import { STEP } from './system.js';
const clamp = (x) => Math.min(1, Math.max(0, x));
export const smooth = (x, a, b) => { const u = clamp((x - a) / (b - a)); return u * u * (3 - 2 * u); };
export const SPEED = 2.4, BACK = 3.2;       // rail speeds, units per second
const ENTER = 6;                            // speed inside a tube

export function linkTime(a, b) { return b.shape === 'stack' && a.shape === 'tube' ? 0.5 : Math.hypot(b.x - b.w - a.x - a.w, b.z - a.z) / SPEED; }
export const inside = (n) => n.time ?? 0.7;

// outages: { nodeId: [[from, to], ...] }, sorted. An open outage has to = Infinity.
export function createSim(sys, plan, outages) {
  const { nodes, root } = plan, per = Math.round(sys.loop / sys.every);
  const hits = (i, h) => Math.floor((i + 1) * h + 1e-9) > Math.floor(i * h + 1e-9);
  const downSince = (id, t) => { for (const [a, b] of outages[id] || []) if (t >= a && t < b) return a; return null; };
  const nextUp = (id, t) => { for (const [a, b] of outages[id] || []) if (t >= a && t < b) t = b; return t; };
  // Where and when a tube may let its next marble go. Another machine can take over a dead one.
  const exit = (n, t) => {
    const to = n.next[0], since = downSince(to, t); if (since === null) return { to, dep: t };
    const back = nextUp(to, t), steal = n.takeover ? Math.max(t, since + n.takeover.after) : Infinity;
    return steal < back ? { to: n.takeover.by, dep: steal } : { to, dep: back };
  };
  // While the source behind a cache is dead, saved answers run out one by one within "ttl" seconds.
  const sourceDown = (id, t) => { for (const k of nodes[id].next) { const d = downSince(k, t) ?? sourceDown(k, t); if (d !== null) return d; } return null; };
  const fresh = (n, i, t) => { if (!n.ttl) return true; const d = sourceDown(n.id, t); return d === null || t - d < n.ttl * ((i * 0.618034) % 1); };
  let list, events, held, lastDep;
  const reset = () => { list = []; events = []; held = {}; lastDep = {}; };
  reset();

  const push = (t, r, id, from) => { let k = events.length; while (k && (events[k - 1].t > t || (events[k - 1].t === t && events[k - 1].r.i > r.i))) k--; events.splice(k, 0, { t, r, id, from }); };
  const reply = (r, id, t, ok) => {
    const trail = nodes[id].trail, first = nodes[root];
    const x0 = ok && nodes[id].shape !== 'tube' ? nodes[id].x : nodes[id].x - nodes[id].w;
    let len = 0, x = x0, z = nodes[id].z;
    const pts = [[x, z]];
    for (let k = trail.length - 1; k > 0; k--) for (const [nx, nz] of [[nodes[trail[k]].x - nodes[trail[k]].w, nodes[trail[k]].z], [nodes[trail[k - 1]].x + (k === 1 ? 1 : -1) * nodes[trail[k - 1]].w, nodes[trail[k - 1]].z]]) {
      if (k > 1 && nx < x - 1e-9 && nz !== z) { const e = nodes[trail[k - 1]]; pts.push([e.x + e.w, nz]); len += Math.hypot(e.x + e.w - x, nz - z); x = e.x + e.w; z = nz; }
      len += Math.hypot(nx - x, nz - z); pts.push([nx, nz]); x = nx; z = nz;
    }
    r.back = { t0: t, t1: t + len / BACK, len, pts, ok }; r.end = Math.max(r.end, r.back.t1);
  };
  // Once the user has an answer, a refusal cannot reach them any more: the marble is lost.
  const fail = (r, id, t) => { if (!r.told) return reply(r, id, t, false); r.legs.push({ kind: 'lost', id, t0: t, t1: t + 0.8 }); r.end = Math.max(r.end, t + 0.8); r.lost = { id, t }; };
  function arrive({ t, r, id, from }) {
    const n = nodes[id], legs = r.legs, last = from && nodes[from].shape === 'tube';
    r.end = Math.max(r.end, t);
    if (n.shape === 'tube') {
      const q = held[id] ||= []; let waiting = 0;
      for (let k = q.length - 1; k >= 0 && q[k].dep > t; k--) waiting++;
      if (waiting >= n.capacity) return fail(r, id, t);
      const { to, dep } = exit(n, Math.max(t + 2 * n.w / ENTER, (lastDep[id] ?? -Infinity) + n.pace));
      lastDep[id] = dep; const h = { arr: t, dep, k: q.length }; q.push(h);
      legs.push({ kind: 'hold', id, t0: t, t1: dep, h }); r.end = Math.max(r.end, dep);
      if (sys.replyAt === id) { reply(r, id, t, true); r.told = true; }
      if (dep < Infinity) go(r, id, to, dep);
      return;
    }
    const since = last || n.hit ? null : downSince(id, t);
    if (since !== null) return fail(r, id, t);
    const done = t + inside(n), hit = n.hit && downSince(id, t) === null && hits(r.i % per, n.hit) && fresh(n, r.i % per, t);
    if (n.hit) r.hit = { id, t, hit };
    const ends = hit || !n.next.length;
    if (!(n.shape === 'stack')) legs.push({ kind: 'in', id, t0: t, t1: done, half: ends });
    r.end = Math.max(r.end, done);
    if ((ends || sys.replyAt === id) && !r.told) { reply(r, id, done, true); r.told = true; }
    if (ends) return;
    let to = n.next[0];
    if (n.split) {
      const ok = n.next.filter((k) => { const d = downSince(k, done); return d === null || done - d < (n.detect ?? 0); });
      const pool = ok.length ? ok : n.next; to = pool[(r.i % per) % pool.length];
    }
    go(r, id, to, done);
  }
  function go(r, a, b, t) { const t1 = t + linkTime(nodes[a], nodes[b]); r.legs.push({ kind: 'link', a, b, t0: t, t1 }); push(t1, r, b, a); }
  function extend(t) {
    for (;;) {
      const born = list.length * sys.every;
      if (born <= t && (!events.length || born <= events[0].t)) {
        const r = { i: list.length, born, legs: [], end: born, back: null, told: false };
        list.push(r); go(r, root, nodes[root].next[0], born);
      } else if (events.length && events[0].t <= t) arrive(events.shift());
      else return;
    }
  }
  return {
    reset, downSince,
    at(t) { extend(t); return list; },
    isDown: (id, t) => downSince(id, t) !== null,
    downtime: (id, t) => (outages[id] || []).reduce((s, [a, b]) => s + Math.max(0, Math.min(t, b) - a), 0),
    waiting(id, t) { extend(t); return (held[id] || []).filter((h) => h.arr <= t && h.dep > t).length; },
    // Place in the tube, eased while the marbles ahead leave.
    slot(id, h, t) {
      const n = nodes[id], q = held[id]; let ahead = 0;
      for (let k = h.k - 1; k >= 0 && q[k].dep + 0.25 > t; k--) ahead += 1 - smooth(t, q[k].dep, q[k].dep + 0.25);
      return Math.min(n.x - n.w + (t - h.arr) * ENTER, n.x + n.w - 0.28 - STEP * ahead);
    },
  };
}
export const demoOutages = (sys, loops = 60) => ({ [sys.failure.node]: Array.from({ length: loops }, (_, k) => [k * sys.loop + sys.failure.from, k * sys.loop + sys.failure.to]) });

// Which caption shows at time t. The page and the report both ask here.
export function caption(sys, sim, cuts, t) {
  const S = sys.say, tubes = sys.nodes.filter((n) => n.shape === 'tube'), most = (f) => Math.max(0, ...sys.nodes.map((n) => f(n) ?? 0));
  const since = sim.downSince(sys.failure.node, t);
  // A look back over the last second keeps the caption from flickering while marbles come and go.
  const lately = (f) => [0, 0.25, 0.5, 0.75, 1].some((d) => tubes.some((n) => f(sim.waiting(n.id, t - d), n)));
  if (since !== null) {
    if (S.detected && t - since >= most((n) => n.detect ?? n.takeover?.after)) return 'detected';
    if (S.expired && t - since >= most((n) => n.ttl)) return 'expired';
    return S.full && lately((w, n) => w >= n.capacity) ? 'full' : 'down';
  }
  const ended = Math.max(-Infinity, ...cuts.filter(([, b]) => b <= t).map(([, b]) => b));
  return t - ended < 3 || (t - ended < sys.loop && lately((w) => w > 2)) ? 'recovering' : 'normal';
}
