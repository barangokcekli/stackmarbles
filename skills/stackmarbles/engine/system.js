// Reads a system file: checks it, then works out where every machine stands.
export const SHAPES = { phone: 0.95, box: 1, rack: 0.9, tray: 1, stack: 1.2, tube: null };
export const STEP = 0.4, ROW = 3.5, SHIFT = 1.3;

export function validate(s) {
  const e = [], need = (ok, msg) => { if (!ok) e.push(msg); };
  if (!s || !Array.isArray(s.nodes) || !Array.isArray(s.links)) return ['"nodes" and "links" must be lists'];
  const ids = s.nodes.map((n) => n.id), node = (id) => s.nodes.find((n) => n.id === id);
  const out = (id) => s.links.filter(([a]) => a === id), into = (id) => s.links.filter(([, b]) => b === id);
  need(s.title, '"title" is missing');
  need(s.every > 0, '"every" must be the seconds between two marbles');
  need(s.loop > 0 && Math.abs(s.loop / s.every - Math.round(s.loop / s.every)) < 1e-6, '"loop" must be a multiple of "every"');
  need(new Set(ids).size === ids.length, 'two nodes share an id');
  for (const n of s.nodes) {
    need(n.shape in SHAPES, `${n.id}: unknown shape "${n.shape}", use one of ${Object.keys(SHAPES).join(', ')}`);
    need(n.label, `${n.id}: "label" is missing`);
    need(!n.parts || n.parts.length <= 3, `${n.id}: at most 3 parts fit`);
    need(into(n.id).length <= 1, `${n.id}: only one link may lead into a node`);
    need(n.split || out(n.id).length <= 1, `${n.id}: several links leave it, so it needs "split": true`);
    if (n.shape === 'tube') {
      need(Number.isInteger(n.capacity) && n.capacity > 0 && n.capacity <= 14, `${n.id}: "capacity" must be 1 to 14`);
      need(n.pace > 0, `${n.id}: "pace" must be the seconds between two departures`);
      need(out(n.id).length === 1, `${n.id}: a tube needs exactly one link out`);
    }
    if (n.hit !== undefined) need(n.hit > 0 && n.hit < 1 && out(n.id).length === 1, `${n.id}: "hit" must be between 0 and 1, with one link out for the misses`);
  }
  for (const n of s.nodes) if (n.takeover) need(n.shape === 'tube' && n.takeover.after > 0 && ['box', 'rack', 'tray', 'stack'].includes(node(n.takeover.by)?.shape) && !out(n.id).some(([, b]) => b === n.takeover.by), `${n.id}: "takeover" belongs on a tube and needs "by" (another machine) and "after" (seconds)`);
  for (const n of s.nodes) if (n.ttl !== undefined) need(n.ttl > 0 && n.hit !== undefined, `${n.id}: "ttl" must be seconds above 0, on a node with "hit"`);
  for (const [a, b] of s.links) need(node(a) && node(b), `link ${a} -> ${b} names a node that does not exist`);
  const starts = s.nodes.filter((n) => !into(n.id).length);
  need(starts.length === 1 && starts[0].shape === 'phone', 'exactly one node, a phone, must have no link into it');
  need(s.nodes.filter((n) => n.shape === 'phone').length === 1, 'use exactly one phone');
  if (starts.length === 1 && !e.length) {
    const seen = new Set(), walk = (id) => { seen.add(id); out(id).forEach(([, b]) => { if (!seen.has(b)) walk(b); }); };
    walk(starts[0].id); need(seen.size === ids.length, 'some nodes cannot be reached from the phone');
  }
  need(!s.replyAt || node(s.replyAt), '"replyAt" names a node that does not exist');
  const f = s.failure;
  need(f && node(f.node) && !['phone', 'tube'].includes(node(f.node).shape), '"failure.node" must name a machine that is not the phone or a tube');
  need(f && f.from > 0 && f.to > f.from && f.to < s.loop, '"failure" needs from < to, both inside the loop');
  need(f && f.kill && f.restore, '"failure" needs the button texts "kill" and "restore"');
  // Saved answers run out because the source behind the cache is dead, not because the cache is.
  const behind = (id, seen = new Set()) => { for (const [, b] of out(id)) if (!seen.has(b)) { seen.add(b); behind(b, seen); } return seen; };
  for (const n of s.nodes) if (n.ttl && f) need(behind(n.id).has(f.node), `${n.id}: "ttl" only matters when a node behind it dies. Remove "ttl" and "say.expired", or change "failure.node"`);
  for (const o of s.open || []) need(node(o.node)?.parts && o.to > o.from && o.to + 0.8 <= s.loop, `open ${o.node}: needs a node with parts, and from < to, closed before the loop ends`);
  for (const k of ['normal', 'down', 'recovering']) need(s.say?.[k], `"say.${k}" is missing`);
  return e;
}

export function layout(s) {
  const nodes = {}, kids = (id) => s.links.filter(([a]) => a === id).map(([, b]) => b);
  for (const n of s.nodes) nodes[n.id] = { ...n, w: n.shape === 'tube' ? (n.capacity * STEP + 0.26) / 2 : SHAPES[n.shape], next: kids(n.id) };
  const root = s.nodes.find((n) => !s.links.some(([, b]) => b === n.id)).id;
  const rows = (id) => Math.max(1, nodes[id].next.reduce((a, k) => a + rows(k), 0));
  const place = (id, left, z, trail) => {
    const n = nodes[id]; Object.assign(n, { x: left + n.w, z, trail: [...trail, id] });
    let top = z - (rows(id) - 1) * ROW / 2;
    n.next.forEach((k, i) => {
      // Back rows stand further right, so no machine hides another.
      const r = rows(k), back = (n.next.length - 1 - i) * SHIFT;
      const gap = n.shape === 'tube' || nodes[k].shape === 'tube' ? 0.55 : n.next.length > 1 ? 2.3 : 1.65;
      place(k, n.x + n.w + gap + back, top + (r - 1) * ROW / 2, n.trail); top += r * ROW;
    });
  };
  place(root, 0, 0, []);
  const all = Object.values(nodes), mid = (Math.min(...all.map((n) => n.x - n.w)) + Math.max(...all.map((n) => n.x + n.w))) / 2;
  all.forEach((n) => { n.x -= mid; });
  return { nodes, root, rows: rows(root) };
}
