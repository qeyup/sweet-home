/*
 * Sweet Home — a computer, a router, an irrigation controller, solar panels and an inverter in the 3D view. pcOn / netState / wetOf /
 * powerOf / inverterOf / onRoof / gridOf are pure; the
 * build functions get three.js as `T`. All look to +z and are live objects of sensorart.js (`kind`, `sync`, `tend`).
 */
import { fix } from './i18n.js';
import { BAD } from './core.js';
import { runs } from './appliances.js';

export const NET_SIZE = { pc: [1, 0.45], router: [0.32, 0.2], irrigation: [0.5, 0.14], 'router.wall': [0.32, 0.06], 'pc.tower': [0.2, 0.4], solar: [2.1, 1.25], inverter: [0.46, 0.16], meter: [0.6, 0.14], fusebox: [0.34, 0.1] }; // [along its front, depth]
const word = st => String(st?.state ?? '').toLowerCase().trim(), dom = id => String(id).split('.')[0];
const UP = ['on', 'home', 'online', 'connected', 'up', 'active', 'running', 'ok', 'true'], DOWN = ['off', 'not_home', 'offline', 'disconnected', 'down', 'inactive', 'false', 'error', 'no_connection'];
const STATEFUL = ['binary_sensor', 'device_tracker', 'switch', 'input_boolean', 'sensor', 'media_player', 'remote', 'light'];
const watts = st => ['W', 'kW'].includes(st?.attributes?.unit_of_measurement) && !isNaN(parseFloat(st.state));

// a computer is on: its power reading says so when it has one (a plug stays on with the computer off), else its switch, its
// tracker or a status word
export function pcOn(ids, s) {
  const got = ids.filter(id => s(id) && !BAD.includes(word(s(id)))), pw = got.filter(id => watts(s(id)));
  if (pw.length) return pw.some(id => runs(id, s(id)));
  return got.some(id => STATEFUL.includes(dom(id)) && (UP.includes(word(s(id))) || (dom(id) === 'media_player' && !DOWN.includes(word(s(id))) && word(s(id)) !== 'standby')));
}
// a router: 1 online, -1 down (what tells its connection says so, or none of its entities answers), 0 nothing linked
export function netState(ids, s) {
  const all = ids.filter(id => s(id) && !['button', 'update', 'event'].includes(dom(id))); if (!all.length) return 0;
  const got = all.filter(id => !BAD.includes(word(s(id)))); if (!got.length) return -1;
  const tells = got.filter(id => dom(id) === 'device_tracker' || s(id).attributes?.device_class === 'connectivity' || (dom(id) === 'sensor' && [...UP, ...DOWN].includes(word(s(id)))));
  const use = tells.length ? tells : got.filter(id => ['switch', 'binary_sensor', 'input_boolean'].includes(dom(id)) && got.length === 1);
  return use.some(id => DOWN.includes(word(s(id)))) ? -1 : 1;
}
// an irrigation controller: which of its zones water now, one entry per valve / switch / program (true: watering). Switches
// that only set it up (a rain delay, a schedule, "enabled") are no zones
const SETUP = /enable|rain|lluvia|delay|schedul|program|season|auto|smart|child|lock|led|frost|weather|skip|pause|hibernat|stop/;
export function wetOf(ids, s) {
  const z = ids.filter(id => { const d = dom(id); return d === 'valve' || (['switch', 'input_boolean'].includes(d) && !SETUP.test(id)); });
  const more = z.length ? [] : ids.filter(id => ['binary_sensor', 'sensor', 'cover'].includes(dom(id)) && (dom(id) !== 'binary_sensor' || !SETUP.test(id)) && !['battery', 'connectivity', 'problem', 'moisture', 'plug'].includes(s(id)?.attributes?.device_class));
  return [...z, ...more].map(id => { const v = word(s(id)); return ['on', 'open', 'opening', 'watering', 'irrigating', 'running', 'regando'].includes(v); });
}

const mat = (T, c, o = {}) => new T.MeshStandardMaterial({ color: c, roughness: o.r ?? 0.5, metalness: o.m ?? 0, emissive: o.e ?? 0, emissiveIntensity: o.ei ?? 0 });
function maker(T, k) {
  const g = new T.Group(), meshes = []; g.userData.live = true;
  const put = (geo, m, x, y, z, cast = true) => { const o = new T.Mesh(geo, m); o.position.set(x * k, y * k, z * k); o.scale.setScalar(k); o.castShadow = cast; o.receiveShadow = cast; g.add(o); meshes.push(o); return o; };
  return { g, meshes, put, box: (w, h, d, m, x, y, z, cast) => put(new T.BoxGeometry(w, h, d), m, x, y + h / 2, z, cast) };
}
const ease = (v, to, dt, r = 4) => (Math.abs(to - v) < 0.002 ? to : v + (to - v) * Math.min(1, dt * r));

// a monitor on its stand, a keyboard, a mouse and the tower; the screen and the tower's lights shine while it is on
// `tower`: only the tower, to stand on the floor
export function buildPc(T, k, color, tower = false) {
  const { g, meshes, put, box } = maker(T, k), body = mat(T, color, { r: 0.45, m: 0.25 }), dark = mat(T, 0x111827, { r: 0.4 }), key = mat(T, 0x374151, { r: 0.7 });
  const c = document.createElement('canvas'); c.width = 320; c.height = 180; const x = c.getContext('2d'), G = x.createLinearGradient(0, 0, 320, 180);
  G.addColorStop(0, '#1d4ed8'); G.addColorStop(0.55, '#0ea5e9'); G.addColorStop(1, '#7c3aed'); x.fillStyle = G; x.fillRect(0, 0, 320, 180);
  x.fillStyle = '#f8fafc'; x.fillRect(34, 24, 150, 104); x.fillStyle = '#cbd5e1'; x.fillRect(34, 24, 150, 13); x.fillStyle = '#64748b'; for (const [i, w] of [96, 120, 70, 110, 84].entries()) x.fillRect(46, 48 + i * 15, w, 6);
  x.fillStyle = '#0f172a'; x.fillRect(200, 44, 92, 72); x.fillStyle = '#34d399'; for (let i = 0; i < 7; i++) { const h = [18, 30, 24, 44, 36, 52, 40][i]; x.fillRect(208 + i * 11, 110 - h, 7, h); }
  x.fillStyle = 'rgba(15,23,42,.75)'; x.fillRect(0, 164, 320, 16);
  const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace;
  const scr = new T.MeshStandardMaterial({ color: 0x05070c, roughness: 0.3, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0 }), led = mat(T, 0x0b1220, { e: 0x22d3ee });
  if (!tower) {
    box(0.24, 0.015, 0.17, body, -0.14, 0, -0.08); box(0.05, 0.14, 0.03, body, -0.14, 0.01, -0.12); box(0.62, 0.37, 0.03, dark, -0.14, 0.11, -0.09);
    put(new T.PlaneGeometry(0.59, 0.335), scr, -0.14, 0.297, -0.073, false);
    box(0.4, 0.018, 0.13, key, -0.16, 0, 0.13); for (const z of [0.095, 0.13, 0.165]) box(0.37, 0.006, 0.022, dark, -0.16, 0.018, z, false);
    box(0.055, 0.025, 0.09, key, 0.12, 0, 0.13);
  }
  const X = tower ? 0 : 0.385;
  box(0.19, 0.42, 0.4, body, X, 0, 0); box(0.165, 0.39, 0.004, dark, X, 0.015, 0.201, false);
  for (const y of [0.12, 0.29]) put(new T.TorusGeometry(0.055, 0.009, 10, 32), led, X, y, 0.206, false);
  // the case lights up too: a strip along its edges, its two glass sides, and a glow on the floor and around it
  for (const sx of [-1, 1]) { box(0.008, 0.4, 0.008, led, X + sx * 0.093, 0.01, 0.2, false); box(0.008, 0.008, 0.39, led, X + sx * 0.093, 0.416, 0, false); }
  const sc = document.createElement('canvas'); sc.width = sc.height = 128; const q = sc.getContext('2d'), F = q.createLinearGradient(0, 0, 128, 128);
  F.addColorStop(0, '#22d3ee'); F.addColorStop(0.5, '#6366f1'); F.addColorStop(1, '#d946ef'); q.fillStyle = F; q.fillRect(0, 0, 128, 128); q.fillStyle = 'rgba(2,6,23,.72)'; q.fillRect(14, 74, 84, 14); q.fillRect(40, 14, 58, 50);
  q.strokeStyle = '#e0f2fe'; q.lineWidth = 5; q.beginPath(); q.arc(69, 39, 18, 0, 7); q.stroke();
  const stx = new T.CanvasTexture(sc); stx.colorSpace = T.SRGBColorSpace; const glass = new T.MeshStandardMaterial({ color: 0x0b1220, roughness: 0.2, emissive: 0xffffff, emissiveMap: stx, emissiveIntensity: 0 });
  for (const sx of [-1, 1]) put(new T.PlaneGeometry(0.35, 0.36), glass, X + sx * 0.0965, 0.21, 0, false).rotation.y = sx * Math.PI / 2;
  const hc = document.createElement('canvas'); hc.width = hc.height = 64; const hx = hc.getContext('2d'), H = hx.createRadialGradient(32, 32, 2, 32, 32, 32); H.addColorStop(0, 'rgba(255,255,255,1)'); H.addColorStop(0.4, 'rgba(255,255,255,.45)'); H.addColorStop(1, 'rgba(255,255,255,0)'); hx.fillStyle = H; hx.fillRect(0, 0, 64, 64);
  const htx = new T.CanvasTexture(hc), glow = { map: htx, color: 0x38bdf8, transparent: true, opacity: 0, depthWrite: false }, pool = new T.MeshBasicMaterial(glow), air = new T.SpriteMaterial(glow);
  const floor = new T.Mesh(new T.PlaneGeometry(1.3 * k, 1.5 * k), pool); floor.rotation.x = -Math.PI / 2; floor.position.set(X * k, 0.012, 0); g.add(floor);
  const halo = new T.Sprite(air); halo.scale.set(0.95 * k, 1.05 * k, 1); halo.position.set(X * k, 0.24 * k, 0); g.add(halo);
  return { kind: 'net', g, meshes, a: 0, t: 0, sync: s => pcOn(g.userData.ents, s) ? 1 : 0, draw: a => { scr.emissiveIntensity = a * 0.95; led.emissiveIntensity = a * 2.4; glass.emissiveIntensity = a * 1.1; pool.opacity = a * 0.75; air.opacity = a * 0.7; floor.visible = halo.visible = a > 0.01; } };
}

// a router with its antennas: green lights and radio waves while it is online, a red light that blinks while it is down
// `wall`: the height it hangs at, upright on a wall; null: it lies on a table
export function buildRouter(T, k, color, wall = null) {
  const { g, meshes, put, box } = maker(T, k), body = mat(T, color, { r: 0.4 }), dark = mat(T, 0x1f2937), led = mat(T, 0x0b1220, { e: 0x22c55e });
  const W = wall == null ? null : wall / k;
  if (W == null) {
    box(0.32, 0.045, 0.19, body, 0, 0.008, 0); box(0.29, 0.008, 0.16, dark, 0, 0, 0); box(0.3, 0.018, 0.004, dark, 0, 0.02, 0.095, false);
    for (const x of [-0.14, -0.05, 0.05, 0.14]) { const m = put(new T.CapsuleGeometry(0.0095, 0.17, 4, 10), dark, x * 1.08, 0.13, -0.085); m.rotation.z = -x * 1.1; }
    for (let i = 0; i < 5; i++) put(new T.SphereGeometry(0.0085, 10, 8), led, -0.1 + i * 0.05, 0.029, 0.098, false);
  } else {
    box(0.32, 0.2, 0.045, body, 0, W, 0.0225); box(0.3, 0.018, 0.004, dark, 0, W + 0.025, 0.046, false);
    for (const x of [-0.14, -0.05, 0.05, 0.14]) { const m = put(new T.CapsuleGeometry(0.0095, 0.17, 4, 10), dark, x * 1.08, W + 0.27, 0.02); m.rotation.z = -x * 1.1; }
    for (let i = 0; i < 5; i++) put(new T.SphereGeometry(0.0085, 10, 8), led, -0.1 + i * 0.05, W + 0.034, 0.049, false);
  }
  const air = new T.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0, depthWrite: false, side: T.DoubleSide }), arcs = [];
  for (const [i, r] of [0.07, 0.13, 0.19].entries()) { const m = new T.Mesh(new T.RingGeometry(r - 0.011, r + 0.011, 28, 1, Math.PI / 4, Math.PI / 2), air); m.position.set(0, (W == null ? 0.23 : W + 0.37) * k, (W == null ? -0.02 : 0.03) * k); m.scale.setScalar(k); m.userData.i = i; g.add(m); arcs.push(m); }
  const S = { kind: 'net', g, meshes, a: 0, t: 0, sync: s => netState(g.userData.ents, s) };
  S.draw = (a, tt, calm) => {
    const down = S.t < 0; led.emissive.setHex(down ? 0xef4444 : 0x22c55e); led.emissiveIntensity = down ? (calm ? 1.8 : 1.1 + 0.9 * Math.sin(tt * 4)) : Math.max(0, a) * 1.8;
    air.opacity = Math.max(0, a) * 0.6; for (const m of arcs) m.visible = a > 0.02;
  };
  S.lively = () => S.t < 0; // online it stays still: a router is online all day, and the view would never rest
  return S;
}

// an irrigation controller on a wall: a screen with a drop, a light per zone, and three pipes water runs down while it waters
export function buildIrrigation(T, k, y, color) {
  const { g, meshes, put, box } = maker(T, k), body = mat(T, color, { r: 0.45 }), dark = mat(T, 0x1f2937), pipe = mat(T, 0x475569, { r: 0.6 }), brass = mat(T, 0xb08d3c, { r: 0.35, m: 0.7 }), Y = Math.max(0.35, y / k), DY = 0.17;
  const cn = document.createElement('canvas'); cn.width = 192; cn.height = 120; const tex = new T.CanvasTexture(cn); tex.colorSpace = T.SRGBColorSpace;
  box(0.44, 0.32, 0.14, body, 0, Y, 0.02); box(0.4, 0.28, 0.006, dark, 0, Y + 0.02, 0.091, false);
  put(new T.PlaneGeometry(0.24, 0.15), new T.MeshBasicMaterial({ map: tex, toneMapped: false }), -0.05, Y + 0.2, 0.096, false);
  const knob = put(new T.CylinderGeometry(0.036, 0.036, 0.03, 24), body, 0.135, Y + 0.2, 0.105); knob.rotation.x = Math.PI / 2;
  const leds = []; for (let i = 0; i < 6; i++) { const m = mat(T, 0x334155, { e: 0x38bdf8 }); put(new T.SphereGeometry(0.014, 12, 8), m, -0.15 + i * 0.06, Y + 0.075, 0.097, false); leds.push(m); }
  for (const x of [-DY, 0, DY]) { put(new T.CylinderGeometry(0.017, 0.017, Y, 12), pipe, x, Y / 2, 0.045); box(0.07, 0.07, 0.07, brass, x, Y * 0.5, 0.05); }
  const water = new T.MeshStandardMaterial({ color: 0x7dd3fc, emissive: 0x0ea5e9, emissiveIntensity: 0.9, transparent: true, opacity: 0, roughness: 0.2 }), pool = new T.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0, depthWrite: false }), drops = [];
  const wet = new T.Mesh(new T.CircleGeometry(0.42 * k, 36), pool); wet.rotation.x = -Math.PI / 2; wet.position.set(0, 0.02, 0.3 * k); wet.scale.set(1, 0.6, 1); g.add(wet);
  for (const x of [-DY, 0, DY]) for (let i = 0; i < 4; i++) { const m = new T.Mesh(new T.SphereGeometry(0.03 * k, 10, 8), water); m.userData.p = [x * k, i / 4]; g.add(m); drops.push(m); }
  const S = { kind: 'net', g, meshes, a: 0, t: 0 }; let sig = null;
  const paint = z => {
    const x = cn.getContext('2d'), n = z.filter(Boolean).length; x.fillStyle = n ? '#075985' : '#c7d2b4'; x.fillRect(0, 0, 192, 120);
    x.fillStyle = n ? '#7dd3fc' : '#52604a'; x.beginPath(); x.moveTo(62, 18); x.bezierCurveTo(74, 44, 90, 56, 90, 76); x.arc(62, 76, 28, 0, Math.PI); x.bezierCurveTo(34, 56, 50, 44, 62, 18); x.fill();
    x.font = '700 60px system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(n ? String(n) : '–', 140, 64); tex.needsUpdate = true;
    leds.forEach((m, i) => { m.emissiveIntensity = z[i] ? 2 : 0; });
  };
  S.sync = s => { const z = wetOf(g.userData.ents, s), q = z.map(Number).join(''); if (q !== sig) { S.sig = sig = q; paint(z); } return z.some(Boolean) ? 1 : 0; };
  S.draw = (a, tt, calm) => {
    water.opacity = a * 0.9; pool.opacity = a * 0.35; wet.visible = a > 0.01; const h = Y * k;
    for (const m of drops) { m.visible = a > 0.01; const [x, o] = m.userData.p, l = ((calm ? 0 : tt * 0.7) + o) % 1; m.position.set(x, h * 0.42 * (1 - l) + 0.02, 0.045 * k + (0.03 + l * 0.24) * k); }
  };
  S.lively = () => S.t > 0 || S.a > 0.01;
  return S;
}
export function tendNet(S, dt, tt, calm) {
  const a = ease(S.a, S.t, dt), mv = Math.abs(a - S.a), alive = !calm && !!S.lively?.(tt); S.a = a;
  if (mv || alive || !S.drawn) { S.drawn = true; S.draw(a, tt, calm); }
  return { mv, alive, shade: false };
}

/* ---------- solar panels, inverter ---------- */
// the power a piece shows, in W: its first power sensor (null: none, or not answering), and whether one is linked
export function powerOf(ids, s) {
  for (const id of ids) { const st = s(id), u = st?.attributes?.unit_of_measurement, k = { W: 1, kW: 1000, MW: 1e6 }[u]; if (!k && st?.attributes?.device_class !== 'power') continue; const n = parseFloat(st.state); return { has: true, w: isNaN(n) ? null : Math.max(0, n * (k || 1)) }; }
  return { has: false, w: null };
}
export const powerText = w => (w == null ? '–' : w >= 9995 ? `${fix(w / 1000)} kW` : w >= 1000 ? `${fix(w / 1000, 2)} kW` : `${Math.round(w)} W`);
// an inverter: its power, and 1 working / 0 resting (at night, or no answer) / -1 it says it has a fault
export function inverterOf(ids, s) {
  const p = powerOf(ids, s), bad = ids.some(id => { const st = s(id); return st && !BAD.includes(word(st)) && ((dom(id) === 'binary_sensor' && st.attributes?.device_class === 'problem' && word(st) === 'on') || (dom(id) === 'sensor' && /fault|error|alarm|fallo|averia/.test(word(st)) && !/^(no|sin|0)[ _]/.test(word(st)))); });
  const on = p.w != null ? p.w > 0 : !p.has && ids.some(id => ['on', 'running', 'normal', 'producing', 'generating', 'on_grid', 'on-grid', 'grid connected', 'connected', 'mppt', 'online'].includes(word(s(id))));
  return { w: p.w, has: p.has, t: bad ? -1 : on ? 1 : 0 };
}
// Where solar panels lie on a sloped roof (roofOf), or null: `f` as on the plan (its middle, `w` along x, `d` along z). `s`:
// which slope; `a`: the middle along the ridge, `v`: down the slope from the ridge; `len`, `run`: their size on the slope
export function onRoof(R, f) {
  const x = R.ridge === 'x', a = x ? f.x : f.z, b = x ? f.z : f.x, L = x ? f.w : f.d, D = x ? f.d : f.w, cos = Math.cos(Math.atan(R.tan)), far = Math.abs(b - R.mid);
  if (a < R.lo - 0.05 || a > R.hi + 0.05 || far > R.half + R.overhang * cos) return null;
  const len = Math.min(L, R.hi - R.lo), run = Math.min(D / cos, R.half / cos + R.overhang - 0.15), at = Math.min(R.hi - len / 2, Math.max(R.lo + len / 2, a));
  return { s: b < R.mid ? -1 : 1, a: at, v: Math.min(R.half / cos + R.overhang - 0.05 - run / 2, Math.max(0.1 + run / 2, far / cos)), len, run };
}
// how many panels fill an area: about 1 x 1.7 m each, standing
export const panelGrid = (len, run) => [Math.max(1, Math.round(len / 1.05)), Math.max(1, Math.round(run / 1.7))];

// the panels of an area, each { x, y, w, h } from its middle
const fillOf = (len, run) => { const [nx, ny] = panelGrid(len, run), w = len / nx, h = run / ny, out = []; for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) out.push({ x: (i + 0.5) * w - len / 2, y: (j + 0.5) * h - run / 2, w, h }); return out; };
// `panels` of a piece: one by one, as [x, z] or [x, z, 'h'] (lying on its long side) from the piece's own x and z, in plan metres
const panelSize = f => { const [w, h] = (Array.isArray(f.panel_size) ? f.panel_size : []).map(Number); return w > 0.2 && h > 0.2 ? [w, h] : [1, 1.7]; };
export const panelsOf = f => (Array.isArray(f.panels) ? f.panels : []).filter(p => Array.isArray(p) && [p[0], p[1]].every(v => Number.isFinite(Number(v)))).map(p => ({ x: Number(p[0]), z: Number(p[1]), lying: p[2] === 'h', size: p[2] === 'h' ? panelSize(f).reverse() : panelSize(f) }));
// the same on the ground or a flat roof: { len, run, list } in the plane they are tilted in
export function panelsFlat(f) {
  const L = panelsOf(f); if (!L.length) return null; const len = 2 * Math.max(...L.map(p => Math.abs(p.x) + p.size[0] / 2)), slope = 2 * Math.max(...L.map(p => Math.abs(p.z) + p.size[1] / 2));
  return { len, slope, list: L.map(p => ({ x: p.x, y: -p.z, w: p.size[0], h: p.size[1] })) };
}
// the same on a roof: { s, a, v } of the piece's middle, and each panel around it (x along, y up the slope); null when none lies on it
export function panelsOnRoof(R, f) {
  const X = R.ridge === 'x', cos = Math.cos(Math.atan(R.tan)), b = X ? f.z : f.x, a = X ? f.x : f.z, s = b < R.mid ? -1 : 1, v = Math.abs(b - R.mid) / cos, list = [];
  for (const p of panelsOf(f)) {
    const [w, h] = p.size, q = onRoof(R, X ? { x: a + p.x, z: b + p.z, w, d: h * cos } : { x: b + p.x, z: a + p.z, w: h * cos, d: w }); if (q && q.s === s) list.push({ x: (q.a - a) * (X ? s : -s), y: v - q.v, w: q.len, h: q.run });
  }
  return list.length ? { s, a, v, list } : null;
}

// panels in a frame, lying in x (along) and y (up the slope), looking to +z; the light runs over them while they make power
function panels(T, list) {
  const g = new T.Group(), meshes = [], C = 6, W = 180, H = 300, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
  const G = x.createLinearGradient(0, 0, W, H); G.addColorStop(0, '#1e3a8a'); G.addColorStop(0.5, '#1d4ed8'); G.addColorStop(1, '#172554'); x.fillStyle = G; x.fillRect(0, 0, W, H);
  x.strokeStyle = 'rgba(203,213,225,.75)'; x.lineWidth = 2; for (let i = 1; i < C; i++) { x.beginPath(); x.moveTo(i * W / C, 0); x.lineTo(i * W / C, H); x.stroke(); } for (let i = 1; i < 10; i++) { x.beginPath(); x.moveTo(0, i * H / 10); x.lineTo(W, i * H / 10); x.stroke(); }
  const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 8;
  const cell = new T.MeshStandardMaterial({ map: tex, roughness: 0.22, metalness: 0.25, emissive: 0x2563eb, emissiveMap: tex, emissiveIntensity: 0 }), frame = mat(T, 0xcbd5e1, { r: 0.35, m: 0.6 }), shine = new T.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0, depthWrite: false });
  const put = (geo, m, px, py, pz) => { const o = new T.Mesh(geo, m); o.position.set(px, py, pz); g.add(o); meshes.push(o); return o; };
  for (const { x: px, y: py, w: pw, h: ph } of list) {
    put(new T.BoxGeometry(pw - 0.03, ph - 0.03, 0.04), frame, px, py, 0.02); const face = new T.PlaneGeometry(pw - 0.09, ph - 0.09);
    if (pw > ph) { const uv = face.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i), uv.getX(i)); } // on its long side: so are its cells
    put(face, cell, px, py, 0.043);
  }
  // the glint: one bar per panel, so it never crosses what lies between them (a skylight)
  const bars = list.map(q => { const m = new T.Mesh(new T.PlaneGeometry(0.12, q.h - 0.1), shine); m.position.set(q.x, q.y, 0.048); m.visible = false; g.add(m); return [m, q]; });
  return { g, meshes, cell, frame, shine, bars, n: list.length };
}
// `lie`: null for panels on the ground or a flat roof (tilted by `tilt` degrees, on two legs), else their place on a slope
export function buildSolar(T, len, run, tilt, y, list = null) {
  const g = new T.Group(), th = tilt * Math.PI / 180, slope = tilt == null ? run : run / Math.max(0.2, Math.cos(th)), P = panels(T, list || fillOf(len, slope)), meshes = [...P.meshes]; g.userData.live = true; g.add(P.g);
  if (tilt != null) {
    const low = y + 0.08, high = low + slope * Math.sin(th); P.g.rotation.x = th - Math.PI / 2; P.g.position.set(0, (low + high) / 2, 0);
    for (const m of P.meshes) m.castShadow = true;
    const leg = (x, z, h) => { if (h < 0.03) return; const o = new T.Mesh(new T.BoxGeometry(0.05, h, 0.05), P.frame); o.position.set(x, y + h / 2, z); o.castShadow = true; g.add(o); meshes.push(o); };
    const zz = slope * Math.cos(th) / 2 - 0.06; for (const x of [-len / 2 + 0.12, len / 2 - 0.12]) { leg(x, -zz, high - y - 0.05); leg(x, zz, 0.06); }
  }
  const S = { kind: 'net', g, meshes, a: 0, t: 0, panels: P };
  S.sync = s => { const p = powerOf(g.userData.ents, s), on = p.has ? p.w || 0 : g.userData.ents.some(id => ['on', 'home'].includes(word(s(id)))) ? (P.of || P.n) * 200 : 0; return on > 0 ? Math.min(1, 0.25 + 0.75 * on / ((P.of || P.n) * 400)) : 0; }; // brighter the more they make: about 400 W a panel at its best
  // a glint every 6 s, so the view can rest in between
  S.draw = (a, tt, calm) => { const l = (tt % 6) / 1.4, go = !calm && a > 0.02 && l < 1; P.cell.emissiveIntensity = a * 0.4; for (const [m, q] of P.bars) { m.visible = go; if (go) m.position.x = q.x + (l - 0.5) * (q.w - 0.22); } if (go) P.shine.opacity = Math.sin(Math.PI * l) * 0.55 * (S.fade?.() ?? 1); };
  S.lively = tt => S.t > 0 && (tt % 6 < 1.4 || P.bars[0]?.[0].visible);
  return S;
}

// a wall inverter: its power on a screen, a bar that fills with it, a green light at work, a red one that blinks on a fault
export function buildInverter(T, k, y, color) {
  const { g, meshes, put, box } = maker(T, k), Y = y / k, body = mat(T, color, { r: 0.4 }), dark = mat(T, 0x1f2937), led = mat(T, 0x0b1220, { e: 0x22c55e }), grey = mat(T, 0x64748b, { r: 0.6 });
  const cn = document.createElement('canvas'); cn.width = 256; cn.height = 128; const tex = new T.CanvasTexture(cn); tex.colorSpace = T.SRGBColorSpace;
  box(0.46, 0.56, 0.16, body, 0, Y, 0); box(0.46, 0.05, 0.004, mat(T, 0xf59e0b), 0, Y + 0.12, 0.081, false); box(0.38, 0.2, 0.004, dark, 0, Y + 0.27, 0.081, false);
  put(new T.PlaneGeometry(0.35, 0.175), new T.MeshBasicMaterial({ map: tex, toneMapped: false }), 0, Y + 0.37, 0.085, false);
  put(new T.SphereGeometry(0.014, 12, 8), led, 0.17, Y + 0.51, 0.083, false);
  for (const x of [-0.13, 0, 0.13]) put(new T.CylinderGeometry(0.016, 0.016, 0.1, 10), grey, x, Y - 0.05, 0);
  for (let i = 0; i < 7; i++) box(0.008, 0.4, 0.12, grey, i % 2 ? 0.232 : -0.232, Y + 0.08, 0, false);
  const S = { kind: 'net', g, meshes, a: 0, t: 0 };
  S.sync = s => {
    const r = inverterOf(g.userData.ents, s), q = powerText(r.w) + r.t; if (q !== S.sig) {
      S.sig = q; const x = cn.getContext('2d'); x.fillStyle = r.t < 0 ? '#7f1d1d' : r.t ? '#064e3b' : '#0f172a'; x.fillRect(0, 0, 256, 128); x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillStyle = r.t < 0 ? '#fecaca' : r.t ? '#a7f3d0' : '#94a3b8'; x.font = '700 56px system-ui, sans-serif'; x.fillText(r.t < 0 && r.w == null ? '!' : !r.has && r.t > 0 ? 'ON' : powerText(r.w), 128, 52, 236);
      x.fillStyle = 'rgba(255,255,255,.18)'; x.fillRect(16, 98, 224, 12); if (r.w) { x.fillStyle = '#fbbf24'; x.fillRect(16, 98, 224 * Math.min(1, r.w / 5000), 12); } tex.needsUpdate = true;
    }
    return r.t;
  };
  S.draw = (a, tt, calm) => { const f = S.t < 0; led.emissive.setHex(f ? 0xef4444 : 0x22c55e); led.emissiveIntensity = f ? (calm ? 1.8 : 1.1 + 0.9 * Math.sin(tt * 4)) : Math.max(0, a) * 2; };
  S.lively = () => S.t < 0;
  return S;
}

/* ---------- the electricity coming in ---------- */
const WATT = { W: 1, kW: 1000, MW: 1e6 };
const watt = st => { const n = parseFloat(st?.state), k = WATT[st?.attributes?.unit_of_measurement] ?? (st?.attributes?.device_class === 'power' ? 1 : null); return k == null || isNaN(n) ? null : n * k; };
// what comes from the grid in W, + importing, − exporting; `exportPositive`: the meter counts the other way round. null: unknown
export function gridOf(ids, s, exportPositive) { for (const id of ids) { const w = watt(s(id)); if (w != null) return exportPositive ? -w || 0 : w; } return null; }
export const FLOWS = 15; // W: less than this is a meter's noise, not a flow

// an electricity box on an outside wall: its screen says how much comes in (blue) or goes out (green), and so do the lights
// that run along its cable, towards the house or away from it
export function buildMeter(T, k, y, color, exportPositive) {
  const { g, meshes, put, box } = maker(T, k), Y = y / k, body = mat(T, color, { r: 0.55 }), dark = mat(T, 0x111827), grey = mat(T, 0x6b7280, { r: 0.5, m: 0.4 }), led = mat(T, 0x0b1220, { e: 0x60a5fa });
  const cn = document.createElement('canvas'); cn.width = 256; cn.height = 128; const tex = new T.CanvasTexture(cn); tex.colorSpace = T.SRGBColorSpace;
  box(0.6, 0.6, 0.12, body, 0, Y, 0); box(0.54, 0.54, 0.008, mat(T, 0xdfe4ea, { r: 0.5 }), 0, Y + 0.03, 0.062, false); box(0.46, 0.24, 0.008, dark, 0, Y + 0.29, 0.067, false);
  put(new T.PlaneGeometry(0.43, 0.215), new T.MeshBasicMaterial({ map: tex, toneMapped: false }), 0, Y + 0.41, 0.073, false);
  const tri = new T.Shape([new T.Vector2(-0.075, 0), new T.Vector2(0.075, 0), new T.Vector2(0, 0.13)]); put(new T.ShapeGeometry(tri), mat(T, 0xfacc15), -0.13, Y + 0.1, 0.068, false);
  const bolt = new T.Shape([[0.012, 0.095], [-0.022, 0.042], [-0.002, 0.042], [-0.012, 0.01], [0.022, 0.056], [0.002, 0.056]].map(([a, b]) => new T.Vector2(a, b))); put(new T.ShapeGeometry(bolt), dark, -0.13, Y + 0.1, 0.07, false);
  put(new T.SphereGeometry(0.02, 12, 8), led, 0.12, Y + 0.16, 0.068, false); box(0.025, 0.09, 0.02, grey, 0.22, Y + 0.12, 0.07, false);
  const V = (x, h, z) => new T.Vector3(x * k, h * k, z * k), curve = new T.CatmullRomCurve3([V(0, Y, 0.03), V(0, Y * 0.5, 0.03), V(0, 0.05, 0.06), V(0, 0.035, 0.35), V(0, 0.035, 1.5)]);
  const wire = mat(T, 0x1f2937, { r: 0.6, e: 0x60a5fa }), tube = new T.Mesh(new T.TubeGeometry(curve, 40, 0.026 * k, 8), wire); g.add(tube); meshes.push(tube);
  const bead = new T.MeshBasicMaterial({ color: 0x93c5fd, toneMapped: false }), beads = [0, 1, 2, 3, 4].map(() => { const m = new T.Mesh(new T.SphereGeometry(0.05 * k, 10, 8), bead); m.visible = false; g.add(m); return m; });
  const S = { kind: 'net', g, meshes, a: 0, t: 0 };
  S.sync = s => {
    const w = gridOf(g.userData.ents, s, exportPositive), t = w == null || Math.abs(w) < FLOWS ? 0 : w > 0 ? 1 : -1, q = `${w == null ? '' : Math.round(w)}|${t}`; if (q !== S.sig) {
      S.sig = q; const x = cn.getContext('2d'); x.fillStyle = t < 0 ? '#064e3b' : t ? '#172554' : '#0f172a'; x.fillRect(0, 0, 256, 128); x.fillStyle = t < 0 ? '#6ee7b7' : t ? '#93c5fd' : '#94a3b8';
      x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '700 52px system-ui, sans-serif'; x.fillText(powerText(w == null ? null : Math.abs(w)), 128, 42, 240);
      if (t) { x.beginPath(); for (let i = 0; i < 3; i++) { const p = 78 + i * 50, d = t < 0 ? 1 : -1; x.moveTo(p - 14 * d, 78); x.lineTo(p + 14 * d, 97); x.lineTo(p - 14 * d, 116); x.closePath(); } x.fill(); } tex.needsUpdate = true;
    }
    return t;
  };
  // the lights run for a moment every 4 s, so the view can rest in between
  S.draw = (a, tt, calm) => {
    const out = S.t < 0, c = out ? 0x34d399 : 0x60a5fa, on = Math.abs(a), l = (tt % 4) / 2, go = !calm && S.t && l < 1; led.emissive.setHex(c); wire.emissive.setHex(c); bead.color.setHex(out ? 0x6ee7b7 : 0x93c5fd); led.emissiveIntensity = on * 2; wire.emissiveIntensity = on * 0.5;
    beads.forEach((b, i) => { const p = l * 1.4 - i * 0.1; b.visible = !!go && p > 0 && p < 1; if (b.visible) b.position.copy(curve.getPointAt(out ? p : 1 - p)); });
  };
  S.lively = tt => !!S.t && (tt % 4 < 2 || beads.some(b => b.visible));
  return S;
}

// a home's electrical panel: its switches behind a window and a screen with what the home uses now, whose bar grows and turns
// from green to amber and red with it (`FULL`: a full bar)
const FULL = 5000;
export const loadOf = w => (w == null ? 0 : Math.min(1, Math.max(0, w / FULL)));
export function buildFusebox(T, k, y, color) {
  const { g, meshes, put, box } = maker(T, k), Y = y / k, body = mat(T, color, { r: 0.45 }), edge = mat(T, 0xcbd5e1, { r: 0.5 }), dark = mat(T, 0x1f2937), sw = mat(T, 0xe5e7eb, { r: 0.4 }), tog = mat(T, 0x2563eb, { r: 0.4 }), led = mat(T, 0x0b1220, { e: 0x22c55e });
  const cn = document.createElement('canvas'); cn.width = 256; cn.height = 128; const tex = new T.CanvasTexture(cn); tex.colorSpace = T.SRGBColorSpace;
  box(0.34, 0.46, 0.08, body, 0, Y, 0); box(0.3, 0.42, 0.012, edge, 0, Y + 0.02, 0.043, false); box(0.285, 0.405, 0.012, body, 0, Y + 0.0275, 0.047, false);
  box(0.26, 0.135, 0.008, dark, 0, Y + 0.27, 0.052, false); put(new T.PlaneGeometry(0.245, 0.1225), new T.MeshBasicMaterial({ map: tex, toneMapped: false }), 0, Y + 0.3375, 0.0575, false);
  for (const h of [0.155, 0.055]) { box(0.26, 0.08, 0.004, dark, 0, Y + h, 0.052, false); for (let i = 0; i < 7; i++) { const x = -0.108 + i * 0.036; box(0.031, 0.066, 0.008, sw, x, Y + h + 0.007, 0.054, false); box(0.014, 0.022, 0.01, i || h < 0.1 ? dark : tog, x, Y + h + 0.036, 0.06, false); } }
  put(new T.SphereGeometry(0.007, 10, 8), led, 0.125, Y + 0.256, 0.055, false);
  const S = { kind: 'net', g, meshes, a: 0, t: 0 };
  S.sync = s => {
    const w = gridOf(g.userData.ents, s), use = w == null ? null : Math.abs(w), p = loadOf(use), hue = p < 0.5 ? 142 : p < 0.8 ? 38 : 0, q = powerText(use); if (q !== S.sig) {
      S.sig = q; const x = cn.getContext('2d'); x.fillStyle = '#0b1220'; x.fillRect(0, 0, 256, 128); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = use == null ? '#94a3b8' : '#f8fafc'; x.font = '700 58px system-ui, sans-serif'; x.fillText(q, 128, 48, 240);
      for (let i = 0; i < 10; i++) { x.fillStyle = use != null && i < Math.max(use >= FLOWS ? 1 : 0, Math.round(p * 10)) ? `hsl(${hue} 80% 55%)` : '#1e293b'; x.fillRect(16 + i * 22.8, 92, 18, 22); } tex.needsUpdate = true;
    }
    led.emissive.setHex(p < 0.5 ? 0x22c55e : p < 0.8 ? 0xf59e0b : 0xef4444); return use == null ? 0 : 1;
  };
  S.draw = a => { led.emissiveIntensity = Math.abs(a) * 2; };
  S.lively = () => false;
  return S;
}
