/*
 * Sweet Home — heating in the 3D view: underfloor heating pipes laid in any shape of room, and radiators.
 * heatOf / pipeRuns are pure; the build functions get three.js as `T`.
 */
import { BAD } from './core.js';
import { inPoly } from './model.js';
import { runs } from './appliances.js';

export const HEAT = 0xff5a1f, WARM = 0xffb03a;

// 2: heating now, 1: switched on but not heating (the room is warm enough), 0: off or unavailable
export function heatOf(id, st) {
  if (!st || BAD.includes(st.state ?? '')) return 0;
  const d = String(id).split('.')[0];
  if (d === 'climate') {
    const act = st.attributes?.hvac_action;
    if (act) return act === 'heating' || act === 'preheating' ? 2 : act === 'off' || act === 'cooling' || act === 'drying' || act === 'fan' ? 0 : st.state === 'off' ? 0 : 1;
    return ['heat', 'heat_cool', 'auto'].includes(st.state) ? 2 : 0; // it does not say whether it heats right now
  }
  if (d === 'valve' || d === 'cover') return ['open', 'opening'].includes(st.state) ? 2 : 0;
  if (d === 'number' || (d === 'sensor' && st.attributes?.unit_of_measurement === '%')) return parseFloat(st.state) > 1 ? 2 : 0; // how far a valve is open
  return runs(id, st) ? 2 : 0;
}
export const heatOfAll = (ids, get) => ids.reduce((a, id) => Math.max(a, heatOf(id, get(id))), 0);

// The pipe's way through a room: back and forth, `gap` apart, `pad` from the walls, following slanted and curved walls.
// Returns one list of [x, z] points per circuit (a room in two halves gets more than one).
export function pipeRuns(room, area = null, gap = 0.28, pad = 0.2) {
  const inside = (x, z) => (!area || (x >= area[0] && x <= area[2] && z >= area[1] && z <= area[3]))
    && (room.poly ? inPoly(x, z, room.poly) : room.rects.some(([a, b, c, d]) => x >= a && x <= c && z >= b && z <= d))
    && !(room.holes || []).some(([a, b, c, d]) => x >= Math.min(a, c) && x <= Math.max(a, c) && z >= Math.min(b, d) && z <= Math.max(b, d));
  const RIM = [0, 1, 2, 3, 4, 5, 6, 7].map(k => [Math.cos(k * Math.PI / 4) * pad, Math.sin(k * Math.PI / 4) * pad]);
  const clear = (x, z) => inside(x, z) && RIM.every(([a, b]) => inside(x + a, z + b));
  const pts = room.poly ? room.poly : room.rects.flatMap(([a, b, c, d]) => [[a, b], [c, d]]);
  const x0 = Math.min(...pts.map(p => p[0])), x1 = Math.max(...pts.map(p => p[0])), z0 = Math.min(...pts.map(p => p[1])), z1 = Math.max(...pts.map(p => p[1]));
  const rows = Math.floor((z1 - z0 - 2 * pad) / gap + 1e-6), first = (z0 + z1 - rows * gap) / 2, STEP = 0.04, open = [], done = [];
  for (let i = 0; i <= rows; i++) {
    const z = first + i * gap, spans = []; let from = null;
    for (let x = x0; x <= x1 + STEP; x += STEP) {
      const ok = clear(x, z);
      if (ok && from == null) from = x;
      if (!ok && from != null) { if (x - STEP - from > gap) spans.push([from, x - STEP]); from = null; }
    }
    const next = [];
    for (const c of open) { // each circuit goes on in the stretch next to its end
      const k = spans.findIndex(([a, b]) => { const e = c.right ? b : a; return a < c.x + gap && b > c.x - gap && Math.abs(e - c.x) < gap * 4; });
      if (k < 0) { done.push(c.pts); continue; }
      const [a, b] = spans.splice(k, 1)[0], r = gap / 2, s = c.right ? 1 : -1, e0 = c.x - s * r, e1 = (c.right ? b : a) - s * r;
      c.pts[c.pts.length - 1] = [e0, z - gap];
      for (let q = 1; q <= 8; q++) { const w = (q / 8) * Math.PI; c.pts.push([e0 + (e1 - e0) * (q / 8) + s * r * Math.sin(w), z - gap + gap * (1 - Math.cos(w)) / 2]); }
      c.x = c.right ? a : b; c.right = !c.right; c.pts.push([c.x, z]); next.push(c);
    }
    for (const [a, b] of spans) next.push({ pts: [[a, z], [b, z]], x: b, right: true });
    open.splice(0, open.length, ...next);
  }
  return [...done, ...open.map(c => c.pts)];
}

// the same way with its corners rounded, `r` at most
export function roundCorners(P, r = 0.13) {
  const out = [P[0]];
  for (let i = 1; i < P.length - 1; i++) {
    const [a, b, c] = [P[i - 1], P[i], P[i + 1]], la = Math.hypot(a[0] - b[0], a[1] - b[1]), lc = Math.hypot(c[0] - b[0], c[1] - b[1]), q = Math.min(r, la / 2, lc / 2); if (q < 1e-6) continue;
    const p = [b[0] + (a[0] - b[0]) * q / la, b[1] + (a[1] - b[1]) * q / la], s = [b[0] + (c[0] - b[0]) * q / lc, b[1] + (c[1] - b[1]) * q / lc];
    for (let k = 0; k <= 5; k++) { const t = k / 5, u = 1 - t; out.push([u * u * p[0] + 2 * u * t * b[0] + t * t * s[0], u * u * p[1] + 2 * u * t * b[1] + t * t * s[1]]); }
  }
  out.push(P[P.length - 1]); return out;
}

// light and dark along the pipe, moving while it heats
function flowTexture(T) {
  const c = document.createElement('canvas'); c.width = 128; c.height = 2;
  const g = c.getContext('2d'), k = g.createLinearGradient(0, 0, 128, 0);
  k.addColorStop(0, '#ff3d08'); k.addColorStop(0.35, '#ff6a1a'); k.addColorStop(0.5, '#ffd27a'); k.addColorStop(0.65, '#ff6a1a'); k.addColorStop(1, '#ff3d08');
  g.fillStyle = k; g.fillRect(0, 0, 128, 2);
  const t = new T.CanvasTexture(c); t.wrapS = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; return t;
}
// a half-round pipe lying on the floor along the points; u runs along it in metres
function pipeGeometry(T, lines, r) {
  const pos = [], nor = [], uv = [], idx = [], K = 4;
  for (const P of lines) {
    const base = pos.length / 3; let len = 0;
    P.forEach(([x, z], i) => {
      const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / L, nz = (b[0] - a[0]) / L;
      if (i) len += Math.hypot(x - P[i - 1][0], z - P[i - 1][1]);
      for (let k = 0; k <= K; k++) { const w = (k / K) * Math.PI, c = Math.cos(w), s = Math.sin(w); pos.push(x + nx * c * r, s * r, z + nz * c * r); nor.push(nx * c, s, nz * c); uv.push(len / 1.6, k / K); }
      if (i) for (let k = 0; k < K; k++) { const p = base + (i - 1) * (K + 1) + k, q = p + K + 1; idx.push(p, q, p + 1, p + 1, q, q + 1); }
    });
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  return g;
}

// the warm floor along the pipes, soft at its edges: one picture, so it never adds up where pipes run close together
function warmPlane(T, lines, mat) {
  const all = lines.flat(), xs = all.map(p => p[0]), zs = all.map(p => p[1]), m = 0.35, x0 = Math.min(...xs) - m, z0 = Math.min(...zs) - m, W = Math.max(...xs) + m - x0, D = Math.max(...zs) + m - z0;
  const s = Math.min(64, 1024 / Math.max(W, D)), c = document.createElement('canvas'); c.width = Math.ceil(W * s); c.height = Math.ceil(D * s);
  const g = c.getContext('2d'); g.strokeStyle = '#fff'; g.lineCap = g.lineJoin = 'round'; g.shadowColor = '#fff'; g.shadowBlur = 0.12 * s; g.lineWidth = 0.34 * s;
  for (const P of lines) { g.beginPath(); P.forEach(([x, z], i) => g[i ? 'lineTo' : 'moveTo']((x - x0) * s, (z - z0) * s)); g.stroke(); }
  mat.map = new T.CanvasTexture(c);
  const o = new T.Mesh(new T.PlaneGeometry(W, D), mat); o.rotation.x = -Math.PI / 2; o.position.set(x0 + W / 2, 0.004, z0 + D / 2); o.raycast = () => {}; return o;
}

// Underfloor heating of a room (or of `area`, [x1, z1, x2, z2] on the plan), or along its own `pipes`. `w` turns plan metres into the scene's.
export function buildFloorHeat(T, room, area, w, color, pipes = []) {
  const g = new T.Group(), lines = (pipes.length ? pipes.map(P => roundCorners(P)) : pipeRuns(room, area)).map(P => P.map(([x, z]) => w(x, z)));
  const flow = flowTexture(T);
  const mat = new T.MeshStandardMaterial({ color, roughness: 0.45, metalness: 0.25, emissive: 0xffffff, emissiveMap: flow, emissiveIntensity: 0, side: T.DoubleSide });
  const pipe = new T.Mesh(pipeGeometry(T, lines, 0.032), mat); pipe.position.y = 0.006; pipe.receiveShadow = true; g.add(pipe);
  // the warm floor itself, in the room's own shape
  const glow = new T.MeshBasicMaterial({ color: HEAT, transparent: true, opacity: 0, depthWrite: false }), shapes = [];
  if (pipes.length) g.add(warmPlane(T, lines, glow));
  else if (room.poly && !area) {
    const s = new T.Shape(room.poly.map(([x, z]) => { const [a, b] = w(x, z); return new T.Vector2(a, -b); }));
    for (const [x1, z1, x2, z2] of room.holes || []) { const [a, b] = w(x1, z1), [c, d] = w(x2, z2); s.holes.push(new T.Path([new T.Vector2(a, -b), new T.Vector2(c, -b), new T.Vector2(c, -d), new T.Vector2(a, -d)])); }
    shapes.push(s);
  } else for (const [x1, z1, x2, z2] of area ? [area] : room.floorRects || room.rects) {
    const [a, b] = w(x1, z1), [c, d] = w(x2, z2); shapes.push(new T.Shape([new T.Vector2(a, -b), new T.Vector2(c, -b), new T.Vector2(c, -d), new T.Vector2(a, -d)]));
  }
  for (const s of shapes) { const m = new T.Mesh(new T.ShapeGeometry(s), glow); m.rotation.x = -Math.PI / 2; m.position.y = 0.004; m.raycast = () => {}; g.add(m); }
  pipe.visible = false;
  return { kind: 'floor', g, pipe, mat, glow, flow, t: 0, a: 0, base: new T.Color(color) };
}

let waveTex = null;
function waveTexture(T) {
  if (waveTex) return waveTex;
  const c = document.createElement('canvas'); c.width = 64; c.height = 128; const g = c.getContext('2d');
  g.strokeStyle = '#fff'; g.lineWidth = 9; g.lineCap = 'round'; g.shadowColor = '#fff'; g.shadowBlur = 8;
  g.beginPath(); g.moveTo(32, 114); g.bezierCurveTo(6, 88, 58, 66, 32, 40); g.bezierCurveTo(18, 27, 36, 20, 32, 14); g.stroke();
  return (waveTex = new T.CanvasTexture(c));
}
// A column radiator `len` long and `h` high, built facing south around 0,0 (its back at -z), standing on small feet.
export function buildRadiator(T, len, h, y, color) {
  const g = new T.Group(), n = Math.max(3, Math.round(len / 0.085)), p = len / n, meshes = [];
  const mat = new T.MeshStandardMaterial({ color, roughness: 0.35, metalness: 0.15, emissive: HEAT, emissiveIntensity: 0 });
  const add = (geo, x, yy, z, m = mat) => { const o = new T.Mesh(geo, m); o.position.set(x, yy, z); o.castShadow = true; o.receiveShadow = true; g.add(o); meshes.push(o); return o; };
  const col = new T.CapsuleGeometry(p * 0.3, h - p * 0.6, 4, 10), bar = new T.CylinderGeometry(0.02, 0.02, len, 12); bar.rotateZ(Math.PI / 2);
  for (let i = 0; i < n; i++) for (const z of [-0.032, 0.032]) add(col, -len / 2 + p * (i + 0.5), y + h / 2, z);
  for (const v of [0.12, 0.88]) add(bar, 0, y + h * v, 0);
  const metal = new T.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.3, metalness: 0.7 });
  if (y > 0.02) for (const s of [-1, 1]) add(new T.CylinderGeometry(0.012, 0.012, y + 0.04, 8), s * (len / 2 - p * 0.5), (y + 0.04) / 2, 0, metal);
  const valve = add(new T.CylinderGeometry(0.026, 0.026, 0.09, 14), len / 2 + 0.05, y + h * 0.12, 0, new T.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 })); valve.rotation.z = Math.PI / 2;
  const waves = [...Array(Math.max(2, Math.min(6, Math.round(len / 0.24))))].map((_, i, all) => {
    const s = new T.Sprite(new T.SpriteMaterial({ map: waveTexture(T), color: 0xff7a3a, transparent: true, opacity: 0, depthWrite: false }));
    s.scale.set(0.15, 0.32, 1); s.position.x = -len / 2 + len * (i + 0.5) / all.length; s.visible = false; s.raycast = () => {}; g.add(s); return s;
  });
  return { kind: 'radiator', g, meshes, mat, waves, top: y + h, t: 0, a: 0 };
}

// One frame. Returns { mv: how much still fades, alive: it needs the next frame }; `calm`: glow without movement
export function tendHeat(H, dt, tt, calm) {
  const want = H.t === 2 ? 1 : H.t === 1 ? 0.22 : 0, d = want - H.a; // waiting: a faint warmth, still
  H.a = Math.abs(d) < 0.004 ? want : H.a + d * Math.min(1, dt * 2.5);
  const moving = H.t === 2 && !calm, br = moving ? 0.5 + 0.5 * Math.sin(tt * 1.5) : 0.5;
  if (H.kind === 'floor') {
    H.mat.color.copy(H.base).multiplyScalar(1 - 0.92 * H.a); // lit from inside: daylight doesn't wash its color out
    const seen = Math.min(1, H.a / 0.22); H.pipe.visible = seen > 0; H.mat.opacity = seen; H.mat.transparent = seen < 1; // off: only the bare floor
    H.mat.emissiveIntensity = H.a * 1.25; H.glow.opacity = H.a * (0.13 + 0.09 * br); H.glow.visible = H.a > 0;
    if (moving) H.flow.offset.x = -(tt * 0.32) % 1;
  } else {
    H.mat.emissiveIntensity = H.a * (0.75 + 0.2 * br);
    if (H.pool) H.pool.material.opacity = H.a * 0.4;
    H.waves.forEach((s, i) => {
      s.visible = H.t === 2 && H.a > 0.3; if (!s.visible) return;
      const l = calm ? 0.45 : (tt * 0.38 + i * 0.37) % 1; s.position.y = H.top + 0.1 + l * 0.42; s.material.opacity = Math.sin(l * Math.PI) * 0.85 * H.a;
    });
  }
  return { mv: Math.abs(want - H.a), alive: moving };
}
