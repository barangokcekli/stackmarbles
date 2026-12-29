// The machines. Each builder returns { group, tint(dead), open(amount), partAt(i), height }.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { STEP } from './system.js';
export const Y = 1.5, LANE_Y = 0.59, LANE_Z = 0.55;
export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const mat = (color, roughness = 0.45, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });
export const shared = { ink: mat(0x17343a, 0.5), ivory: mat(0xf3ead6), steel: mat(0xc9d3d2, 0.25, { metalness: 0.8 }) };
export const add = (parent, geo, m, x = 0, y = 0, z = 0, shadow = true) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = shadow; o.receiveShadow = true; parent.add(o); return o; };
export const rod = (parent, a, b, r, m) => { const o = add(parent, new THREE.CylinderGeometry(r, r, a.distanceTo(b), 12), m); o.position.copy(a).lerp(b, 0.5); o.quaternion.setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize()); return o; };
const { ink, steel } = shared;
const DEAD = new THREE.Color(0x3a4650), DUST = new THREE.Color(0x9a9a92), RED = new THREE.Color(0xff2a18);

// A machine owns its paint, so one machine can lose its color alone.
function paint() {
  const all = [];
  const color = (hex, dead, r) => { const m = mat(hex, r); all.push([m.color, new THREE.Color(hex), dead]); return m; };
  const p = { ivory: color(0xf3ead6, DUST), blue: color(0x2b4f9e, DEAD, 0.4), coral: color(0xf26b4f, DEAD, 0.4), mint: color(0x6fc7c0, DUST, 0.4), yellow: color(0xffc21f, DUST, 0.35) };
  p.lamp = new THREE.MeshStandardMaterial({ color: 0x0c1a1c, emissive: 0x7dffb0 }); all.push([p.lamp.emissive, new THREE.Color(0x7dffb0), RED]);
  p.tint = (d) => { for (const [c, live, dead] of all) c.copy(live).lerp(dead, d); };
  return p;
}
const port = (parent, m, x) => { add(parent, new THREE.TorusGeometry(0.29, 0.07, 14, 36), m, x, Y, 0).rotation.y = Math.PI / 2; add(parent, new THREE.CircleGeometry(0.27, 32), ink, x * 1.008, Y, 0, false).rotation.y = Math.sign(x) * Math.PI / 2; };

function phone(n) {
  const group = new THREE.Group(), p = paint(); group.rotation.y = 0.12;
  add(group, new RoundedBoxGeometry(1.75, 0.22, 1.2, 4, 0.1), p.ivory, 0, 0.11, 0);
  const body = add(group, new RoundedBoxGeometry(1.5, 2.75, 0.2, 5, 0.1), ink, 0, 1.55, 0);
  const cv = Object.assign(document.createElement('canvas'), { width: 512, height: 960 }), cx = cv.getContext('2d');
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  add(body, new THREE.PlaneGeometry(1.34, 2.52), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }), 0, 0, 0.115, false).receiveShadow = false;
  let drawn = null;
  const show = (ok) => {
    if (drawn === ok) return; drawn = ok;
    cx.fillStyle = ok ? '#fff8e8' : '#d8402f'; cx.fillRect(0, 0, 512, 960);
    cx.strokeStyle = ok ? '#1f7a84' : '#fff8e8'; cx.lineWidth = 34; cx.lineCap = cx.lineJoin = 'round'; cx.beginPath();
    for (const l of ok ? [[150, 400, 230, 480, 370, 310]] : [[170, 310, 342, 482], [342, 310, 170, 482]]) { cx.moveTo(l[0], l[1]); for (let k = 2; k < l.length; k += 2) cx.lineTo(l[k], l[k + 1]); }
    cx.stroke();
    cx.fillStyle = ok ? '#17343a' : '#fff8e8'; cx.textAlign = 'center'; cx.font = '700 58px "Avenir Next", system-ui, sans-serif';
    cx.fillText((ok ? n.ok : n.fail) ?? '', 256, 650, 440); tex.needsUpdate = true;
  };
  return { group, show, tint: p.tint, height: 2.95 };
}

// Box: the shell lifts and shows three gates.
function box() {
  const group = new THREE.Group(), p = paint(), shell = new THREE.Group();
  add(group, new RoundedBoxGeometry(2, 0.7, 2, 5, 0.14), ink, 0, 0.35, 0); group.add(shell);
  add(shell, new RoundedBoxGeometry(2, 1.75, 2, 6, 0.2), p.ivory, 0, 1.6, 0);
  port(shell, p.yellow, -1); port(shell, p.yellow, 1);
  for (let i = 0; i < 4; i++) add(shell, new RoundedBoxGeometry(1, 0.07, 0.05, 2, 0.02), ink, 0, 1.75 - i * 0.17, 1, false);
  [p.coral, p.ivory, p.mint].forEach((m, i) => { const x = (i - 1) * 0.62; add(group, new THREE.TorusGeometry(0.42, 0.09, 16, 40), m, x, Y, 0).rotation.y = Math.PI / 2; add(group, new THREE.CylinderGeometry(0.05, 0.05, 0.45, 10), steel, x, 0.88, 0); });
  return { group, tint: p.tint, open: (o) => { shell.position.y = o * 1.35; }, partAt: () => V(0, 0.36, 1.02), list: true, height: 2.5, opened: 3.9 };
}

// Rack: a cabinet whose blades slide out to the front.
function rack() {
  const group = new THREE.Group(), p = paint();
  add(group, new RoundedBoxGeometry(1.8, 0.8, 1.7, 4, 0.1), ink, 0, 0.4, 0);
  add(group, new RoundedBoxGeometry(1.8, 0.22, 1.7, 4, 0.08), p.ivory, 0, 2.75, 0);
  for (const x of [-0.84, 0.84]) add(group, new RoundedBoxGeometry(0.12, 1.95, 1.7, 3, 0.04), p.ivory, x, 1.72, 0);
  add(group, new THREE.BoxGeometry(1.6, 1.9, 0.08), ink, 0, 1.72, -0.78);
  port(group, p.yellow, -0.9);
  const blades = [0, 1, 2].map((i) => {
    const g = new THREE.Group(); g.position.y = 1.1 + i * 0.6; group.add(g);
    add(g, new RoundedBoxGeometry(1.5, 0.48, 1.45, 3, 0.05), [p.blue, p.mint, p.coral][i], 0, 0, 0);
    for (let k = 0; k < 3; k++) add(g, new RoundedBoxGeometry(0.2, 0.06, 0.04, 2, 0.015), p.ivory, 0.1 + k * 0.24, 0, 0.73, false);
    add(g, new THREE.SphereGeometry(0.055, 16, 12), p.lamp, -0.55, 0, 0.73, false);
    return g;
  });
  return { group, tint: p.tint, open: (o) => blades.forEach((b, i) => { b.position.z = o * (0.95 - i * 0.3); }), partAt: (i) => V(1.0, blades[i].position.y, 0.75 + (blades[i].position.z)), side: true, height: 2.9 };
}

// Tray: shallow box of glowing cells under a lid.
function tray(n) {
  const group = new THREE.Group(), p = paint(), lid = new THREE.Group();
  add(group, new RoundedBoxGeometry(2, 1.15, 2, 5, 0.14), ink, 0, 0.575, 0);
  add(group, new RoundedBoxGeometry(2, 0.7, 2, 5, 0.12), p.coral, 0, 1.45, 0); port(group, p.yellow, -1); port(group, p.yellow, 1);
  add(group, new THREE.BoxGeometry(1.72, 0.04, 1.72), ink, 0, 1.8, 0, false);
  const cells = []; for (let i = 0; i < 9; i++) cells.push(add(group, new RoundedBoxGeometry(0.44, 0.2, 0.44, 3, 0.05), i % 2 ? p.ivory : p.yellow, (i % 3 - 1) * 0.55, 1.9, (Math.floor(i / 3) - 1) * 0.55));
  lid.position.set(0, 1.8, -0.98); group.add(lid);
  add(lid, new RoundedBoxGeometry(2, 0.42, 2, 5, 0.12), p.ivory, 0, 0.21, 0.98);
  add(lid, new RoundedBoxGeometry(0.7, 0.1, 0.1, 3, 0.03), p.lamp, 0, 0.2, 1.98, false);
  return { group, tint: p.tint, open: (o) => { lid.rotation.x = -o * 1.75; cells.forEach((c, i) => { c.position.y = 1.9 + o * 0.12 * (1 + (i * 5) % 3); }); }, partAt: (i) => V(1.2, 2.35 - i * 0.3, -0.3), side: true, height: 2.2, opened: 3.8 };
}

// Stack: platters that come apart. The mouth on top takes the marbles.
function stack() {
  const group = new THREE.Group(), p = paint(), cap = new THREE.Group(); let o = 0, d = 0;
  add(group, new THREE.CylinderGeometry(1.15, 1.2, 0.2, 64), ink, 0, 0.1, 0);
  const profile = new THREE.LatheGeometry([[0, 0], [1, 0], [1.06, 0.05], [1.06, 0.31], [1, 0.36], [0, 0.36]].map(([x, y]) => new THREE.Vector2(x, y)), 72);
  const discs = [0, 1, 2].map((i) => {
    const g = new THREE.Group(); group.add(g); add(g, profile, i === 1 ? p.ivory : p.blue);
    for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; add(g, new RoundedBoxGeometry(0.3, 0.09, 0.05, 2, 0.02), i === 1 ? p.blue : p.ivory, Math.sin(a) * 1.06, 0.18, Math.cos(a) * 1.06, false).rotation.y = a; }
    return g;
  });
  group.add(cap); add(cap, new THREE.CylinderGeometry(0.95, 1.06, 0.14, 64), p.ivory, 0, 0.07, 0);
  add(cap, new THREE.TorusGeometry(0.34, 0.08, 16, 48), p.yellow, 0, 0.15, 0).rotation.x = Math.PI / 2;
  add(cap, new THREE.CircleGeometry(0.32, 40), ink, 0, 0.146, 0, false).rotation.x = -Math.PI / 2;
  add(group, new THREE.TorusGeometry(1.17, 0.045, 12, 80), p.lamp, 0, 0.2, 0, false).rotation.x = Math.PI / 2;
  const top = () => 0.22 + 3 * (0.38 + o * 0.42);
  const pose = () => { discs.forEach((g, i) => { g.position.y = 0.22 + i * (0.38 + o * 0.42); }); cap.position.set(d * 0.35, top() + d * 0.1, 0); cap.rotation.z = -d * 0.3; };
  return { group, tint: (v) => { d = v; p.tint(v); pose(); }, open: (v) => { o = v; pose(); }, spin: (a) => discs.forEach((g, i) => { g.rotation.y = a * (i % 2 ? -1 : 1); }), mouth: () => top() + 0.1, partAt: (i) => V(1.22, discs[i].position.y + 0.18, 0), side: true, height: 1.8 };
}

function tube(n) {
  const group = new THREE.Group(), p = paint(), lamp = mat(0xffc21f, 0.4);
  const glass = mat(0xe6ffff, 0.05, { transparent: true, opacity: 0.14, depthWrite: false, side: THREE.DoubleSide });
  const t = add(group, new THREE.CylinderGeometry(0.29, 0.29, 2 * n.w, 40, 1, true), glass, 0, Y, 0, false); t.rotation.z = Math.PI / 2; t.receiveShadow = false; t.renderOrder = 2;
  for (const x of n.capacity * STEP > 3 ? [-n.w, 0, n.w] : [-n.w, n.w]) { add(group, new THREE.TorusGeometry(0.31, 0.055, 12, 40), lamp, x, Y, 0).rotation.y = Math.PI / 2; rod(group, V(x, 0, 0), V(x, Y - 0.33, 0), 0.06, p.ivory); add(group, new THREE.CylinderGeometry(0.26, 0.3, 0.1, 28), p.ivory, x, 0.05, 0); }
  return { group, tint: () => {}, full: (f) => lamp.color.setHex(f ? 0xe02a1c : 0xffc21f), height: 1.85 };
}
const builders = { phone, box, rack, tray, stack, tube };
export const build = (n) => { const m = builders[n.shape](n); m.group.position.set(n.x, 0, n.z); return m; };
