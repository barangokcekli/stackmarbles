import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { mode, run } from './runtime.js';
import { validate, layout } from './system.js';
import { caption, createSim, demoOutages, smooth } from './sim.js';
import { build, add, rod, mat, shared, V, Y, LANE_Y, LANE_Z } from './shapes.js';

const $ = (id) => document.getElementById(id), setText = (el, s) => { if (el.textContent !== s) el.textContent = s; };
export function start(sys) {
  const problems = validate(sys);
  if (problems.length) { $('title').textContent = 'This system file has a problem'; $('say').textContent = problems.join('. '); $('kill').hidden = true; return; }
  const ui = { hint: 'Click a machine to open it.', of: 'of', note: 'What is simplified', ...sys.ui };
  if (sys.lang) document.documentElement.lang = sys.lang;
  if (sys.note) { $('note').hidden = false; $('note').firstElementChild.textContent = ui.note; $('note').lastElementChild.textContent = sys.note; }
  document.title = $('title').textContent = sys.title;
  const story = mode.demo, LOOP = sys.loop, F = sys.failure, plan = layout(sys), { nodes } = plan, all = Object.values(nodes);
  const outages = story ? demoOutages(sys) : { [F.node]: [] }, cuts = outages[F.node], sim = createSim(sys, plan, outages);

  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.NeutralToneMapping; renderer.shadowMap.enabled = true; document.body.prepend(renderer.domElement);
  const BG = new THREE.Color(0x1f7a84), scene = new THREE.Scene();
  scene.background = BG; scene.fog = new THREE.Fog(BG, 26, 60);
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.45;
  const halfX = Math.max(...all.map((n) => n.x + n.w)), halfZ = (plan.rows - 1) * 1.75 + 1.3;
  const sun = new THREE.DirectionalLight(0xfff0d6, 2.6); sun.position.set(-6, 11, 7); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  const reach = Math.hypot(halfX, halfZ) + 2; Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach * 0.75, bottom: -reach * 0.75, near: 0.1, far: 40 });
  Object.assign(sun.shadow, { normalBias: 0.03, intensity: 0.7, radius: 5 }); scene.add(sun);
  add(scene, new THREE.CircleGeometry(80, 64), mat(0x1f7a84, 0.95), 0, 0, 0, false).rotation.x = -Math.PI / 2;

  const machines = {}; for (const n of all) { machines[n.id] = build(n); scene.add(machines[n.id].group); }

  // Rails: orders ride on top, replies ride back on the lower lane in front.
  const replyTo = sys.replyAt && nodes[sys.replyAt].trail;
  for (const [ia, ib] of sys.links) {
    const a = nodes[ia], b = nodes[ib], x0 = a.x + a.w, x1 = b.x - b.w, legs = [];
    if (!(a.shape === 'tube' && b.shape === 'stack')) { for (const z of [-0.13, 0.13]) rod(scene, V(x0, Y - 0.17, a.z + z), V(x1, Y - 0.17, b.z + z), 0.035, shared.steel); legs.push([0, Y - 0.19]); }
    if (!replyTo || replyTo.includes(ib)) { for (const z of [LANE_Z - 0.13, LANE_Z + 0.13]) rod(scene, V(x0, LANE_Y - 0.17, a.z + z), V(x1, LANE_Y - 0.17, b.z + z), 0.035, shared.steel); legs.push([LANE_Z, LANE_Y - 0.19]); }
    if (x1 - x0 > 1) for (const [z, h] of legs) for (const u of [0.25, 0.75]) { const x = x0 + (x1 - x0) * u, zz = a.z + (b.z - a.z) * u + z; rod(scene, V(x, 0, zz), V(x, h, zz), 0.05, shared.ivory); }
    if (b.shape === 'tube' && (!replyTo || replyTo.some((k) => nodes[k].trail.includes(ib) && k !== ib))) for (const z of [LANE_Z - 0.13, LANE_Z + 0.13]) rod(scene, V(b.x - b.w, LANE_Y - 0.17, b.z + z), V(b.x + b.w, LANE_Y - 0.17, b.z + z), 0.035, shared.steel);
  }

  for (const n of all) if (n.takeover) { const b = nodes[n.takeover.by]; for (const z of [-0.13, 0.13]) rod(scene, V(n.x + n.w, Y - 0.17, n.z + z), V(b.x - b.w, Y - 0.17, b.z + z), 0.035, shared.steel); }

  const MAX = 160, marbles = new THREE.InstancedMesh(new THREE.SphereGeometry(0.19, 28, 20), mat(0xffffff, 0.18), MAX);
  marbles.castShadow = true; marbles.frustumCulled = false; scene.add(marbles);
  const C = { go: new THREE.Color(0xffb800), ok: new THREE.Color(0xfff8e8), no: new THREE.Color(0xe02a1c) }, m4 = new THREE.Matrix4(); let used = 0;
  const put = (x, y, z, c, s = 1) => { if (used >= MAX || s <= 0) return; m4.makeScale(s, s, s).setPosition(x, y, z); marbles.setMatrixAt(used, m4); marbles.setColorAt(used++, c); };
  const mix = THREE.MathUtils.lerp;

  // Open and close, kept as timestamps so the pose stays a function of time.
  const toggles = Object.fromEntries(all.filter((n) => n.parts).map((n) => [n.id, []]));
  const openAt = (id, t) => {
    if (story) { const u = t % LOOP; let v = 0; for (const o of sys.open || []) if (o.node === id) v = Math.max(v, smooth(u, o.from, o.from + 0.9) * (1 - smooth(u, o.to, o.to + 0.8))); return v; }
    const l = toggles[id]; if (!l?.length) return 0;
    const e = smooth(t, l.at(-1), l.at(-1) + 0.8); return l.length % 2 ? e : 1 - e;
  };
  const deadAt = (id, t) => { let v = 0; for (const [a, b] of outages[id] || []) if (t >= a) v = smooth(t, a, a + 0.5) * (1 - smooth(t, b, b + 0.6)); return v; };

  const tags = [], tag = (text, pos, node, side) => { const el = document.createElement('div'); el.className = node ? 'tag part' : 'tag'; el.textContent = text; document.body.append(el); const g = { el, pos, node, side, dy: 0 }; tags.push(g); return g; };
  const names = {};
  for (const n of all) {
    const beside = plan.rows > 1 && !n.next.length;            // rows of machines carry their name on the free side
    // A tube in a back row carries its name above, clear of the row in front.
    const above = n.shape === 'tube' && all.some((o) => o.z > n.z + 1);
    // The camera measures the name before the first frame, so a tube starts with its longest text.
    names[n.id] = tag(n.shape === 'tube' ? `${n.label}: ${n.capacity} ${ui.of} ${n.capacity}` : n.label, () => above ? V(n.x, 2.25, n.z) : beside ? V(n.x + n.w + 0.25, 0.35, n.z + 0.5) : V(n.x, 0, n.z + (n.shape === 'tube' ? 0.8 : 1.5)), null, beside);
    names[n.id].front = !beside && !above;
    n.parts?.forEach((text, i) => tag(text, () => machines[n.id].partAt(i).add(machines[n.id].group.position), n.id, machines[n.id].side).dy = machines[n.id].list ? (i - (n.parts.length - 1) / 2) * 15 : 0);
  }

  // The camera backs off until every machine and label fits, at any window shape.
  const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 300), target = V(0, 1.4, 0), corners = [];
  for (const n of all) for (const x of [-n.w - 0.1, n.w + 0.1]) for (const z of [-1.1, 1.7]) for (const y of [0, n.parts ? machines[n.id].opened ?? 3.1 : machines[n.id].height]) corners.push(V(n.x + x, y, n.z + z));
  const p = new THREE.Vector3();
  const place = (az, el, d) => { camera.near = d * 0.2; camera.far = d + 150; camera.updateProjectionMatrix(); scene.fog.near = d + 8; scene.fog.far = d + 45; camera.position.set(target.x + Math.sin(az) * Math.cos(el) * d, target.y + Math.sin(el) * d, target.z + Math.cos(az) * Math.cos(el) * d); camera.lookAt(target); camera.updateMatrixWorld(); };
  const view = { az: 0.1, el: 0.34, d: 20 };
  const align = (g) => g.side ? 0 : g.front && tall() ? -1 : -0.5;
  const tall = () => innerWidth / innerHeight < 0.9;
  const fit = () => {
    view.az = tall() ? 0.95 : 0.1; view.el = plan.rows > 1 ? 0.6 : tall() ? 0.5 : 0.34;
    const swing = story ? [-0.12, 0, 0.12] : [0], wide = tags.filter((g) => !g.node || g.side).map((g) => [g, g.el.offsetWidth]);
    // Machines and names, in screen units, as [left, right, bottom, top].
    const box = () => {
      const b = [9, -9, 9, -9], grow = (x, y) => { b[0] = Math.min(b[0], x); b[1] = Math.max(b[1], x); b[2] = Math.min(b[2], y); b[3] = Math.max(b[3], y); };
      for (const c of corners) { p.copy(c).project(camera); grow(p.x, p.y); }
      for (const [g, px] of wide) { p.copy(g.pos()).project(camera); const w = px * 2 / innerWidth; grow(p.x + align(g) * w, p.y - 0.03); grow(p.x + (1 + align(g)) * w, p.y); }
      return b;
    };
    const top = 1 - 2 * ($('top').getBoundingClientRect().top + $('title').offsetHeight + 66) / innerHeight, floorY = story ? -0.92 : -0.74;
    const right = V(0, 0, 0), upward = V(0, 0, 0);
    // Aim at the middle of the free area under the title, then test the distance.
    const fits = (d) => {
      target.set(0, 1.4, 0);
      for (let k = 0; k < 3; k++) { place(view.az, view.el, d); const b = box(), h = Math.tan(13 * Math.PI / 180) * d; camera.matrixWorld.extractBasis(right, upward, p); target.addScaledVector(right, (b[0] + b[1]) / 2 * h * camera.aspect).addScaledVector(upward, ((b[2] + b[3]) / 2 - (top + floorY) / 2) * h); }
      return swing.every((s) => { place(view.az + s, view.el, d); const b = box(); return b[0] > -0.95 && b[1] < 0.95 && b[2] > floorY && b[3] < top; });
    };
    let lo = 6, hi = 150;
    for (let k = 0; k < 22; k++) { const m = (lo + hi) / 2; if (fits(m)) hi = m; else lo = m; }
    fits(hi); view.d = hi; place(view.az, view.el, hi); controls?.target.copy(target);
  };
  let controls = null;
  if (!story && mode.t === null) { controls = new OrbitControls(camera, renderer.domElement); controls.target.copy(target); Object.assign(controls, { enableDamping: true, enablePan: false, minDistance: 8, maxDistance: 150, maxPolarAngle: 1.45 }); }

  const up = LOOP - (F.to - F.from), tubes = all.filter((n) => n.shape === 'tube');
  let now = LOOP;                                              // the system is already busy at T = 0
  function update(T) {
    const t = now = T + LOOP, u = t % LOOP, list = sim.at(t);
    if (controls) controls.update(); else place(view.az + Math.sin(u / LOOP * Math.PI * 2) * 0.12, view.el, view.d);
    for (const n of all) {
      const m = machines[n.id]; m.open?.(openAt(n.id, t)); m.tint(deadAt(n.id, t));
      // Whole turns per loop, so a recording has no seam.
      const run = n.id === F.node ? up : LOOP; m.spin?.((t - sim.downtime(n.id, t)) * Math.PI * 2 * Math.round(run / 5.7) / run);
    }
    used = 0; let last = null;
    for (let k = Math.max(0, list.length - 220); k < list.length; k++) {
      const r = list[k];
      if (r.back && r.back.t1 <= t && (!last || r.back.t1 > last.t1)) last = r.back;
      if (r.end <= t) continue;
      for (const l of r.legs) {
        if (t < l.t0 || t >= l.t1) continue;
        const v = (t - l.t0) / (l.t1 - l.t0);
        if (l.kind === 'hold') { put(sim.slot(l.id, l.h, t), Y, nodes[l.id].z, C.go); continue; }
        if (l.kind === 'lost') { const n = nodes[l.id]; put(n.x - n.w - 0.12, Math.max(0.19, Y - 5 * v * v), n.z + 0.5 * v, C.no, 1 - smooth(v, 0.75, 1)); continue; }
        if (l.kind === 'in') { const n = nodes[l.id]; put(n.x - n.w + v * n.w * (l.half ? 1 : 2), Y, n.z, C.go, l.half ? 1 - smooth(v, 0.8, 1) : 1); continue; }
        const a = nodes[l.a], b = nodes[l.b], born = l.a === plan.root ? smooth(v, 0, 0.15) : 1;
        if (b.shape === 'stack') { const x0 = a.x + a.w - (a.shape === 'tube' ? 0.28 : 0); put(mix(x0, b.x, v), Y + (machines[l.b].mouth() - Y) * v + 3 * v * (1 - v), mix(a.z, b.z, v), C.go, born * (1 - smooth(v, 0.9, 1))); }
        else put(mix(a.x + a.w - (a.shape === 'tube' ? 0.28 * (1 - v) : 0), b.x - b.w, v), Y, mix(a.z, b.z, v), C.go, born);
      }
      if (r.back && t >= r.back.t0 && t < r.back.t1) {
        const { pts, len, t0, t1, ok } = r.back, v = (t - t0) / (t1 - t0); let left = v * len, i = 1;
        for (; i < pts.length - 1; i++) { const s = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); if (left <= s) break; left -= s; }
        const s = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]) || 1, w = Math.min(1, left / s);
        put(mix(pts[i - 1][0], pts[i][0], w), LANE_Y, mix(pts[i - 1][1], pts[i][1], w) + LANE_Z, ok ? C.ok : C.no, smooth(v, 0, 0.06) * (1 - smooth(v, 0.95, 1)));
      }
    }
    marbles.count = used; marbles.instanceMatrix.needsUpdate = true; if (marbles.instanceColor) marbles.instanceColor.needsUpdate = true;
    machines[plan.root].show(last ? last.ok : true);

    for (const n of tubes) { const w = sim.waiting(n.id, t); machines[n.id].full(w >= n.capacity); setText(names[n.id].el, `${n.label}: ${w} ${ui.of} ${n.capacity}`); }
    const line = caption(sys, sim, cuts, t);
    setText($('say'), sys.say[line] + (line === 'normal' && !story ? ' ' + ui.hint : ''));
    setText($('kill'), sim.isDown(F.node, t) ? F.restore : F.kill);
  }
  function after() {
    for (const g of tags) {
      p.copy(g.pos()).project(camera); g.el.style.opacity = g.node ? smooth(openAt(g.node, now), 0.6, 1) : 1;
      g.el.style.transform = `translate(${(p.x + 1) / 2 * innerWidth}px, ${(1 - p.y) / 2 * innerHeight + g.dy}px) translate(${align(g) * 100}%, -50%)`;
    }
  }

  if (story) $('kill').hidden = true;
  $('kill').onclick = () => { const o = cuts.at(-1); if (o && o[1] === Infinity) o[1] = now; else cuts.push([now, Infinity]); sim.reset(); };
  const ray = new THREE.Raycaster(), mouse = new THREE.Vector2(), el = renderer.domElement;
  const pick = (e) => {
    mouse.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); ray.setFromCamera(mouse, camera);
    let best = null; for (const id in toggles) { const h = ray.intersectObject(machines[id].group)[0]; if (h && (!best || h.distance < best.d)) best = { id, d: h.distance }; } return best?.id;
  };
  let from = null;
  el.addEventListener('pointerdown', (e) => { from = [e.clientX, e.clientY]; });
  el.addEventListener('pointerup', (e) => { if (!from || story || Math.hypot(e.clientX - from[0], e.clientY - from[1]) > 6) return; const id = pick(e); if (id) toggles[id].push(now); });
  el.addEventListener('pointermove', (e) => { if (!story && !e.buttons) el.style.cursor = pick(e) ? 'pointer' : 'grab'; });
  run({ renderer, scene, camera, update, after, resized: fit });
}
