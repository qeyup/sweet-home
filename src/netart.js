/*
 * Sweet Home — a computer, a router and an irrigation controller in the 3D view. pcOn / netState / wetOf are pure; the
 * build functions get three.js as `T`. All look to +z and are live objects of sensorart.js (`kind`, `sync`, `tend`).
 */
import { BAD } from './core.js';
import { runs } from './appliances.js';

export const NET_SIZE = { pc: [1, 0.45], router: [0.32, 0.2], irrigation: [0.5, 0.14] }; // [along its front, depth]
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
export function buildPc(T, k, color) {
  const { g, meshes, put, box } = maker(T, k), body = mat(T, color, { r: 0.45, m: 0.25 }), dark = mat(T, 0x111827, { r: 0.4 }), key = mat(T, 0x374151, { r: 0.7 });
  const c = document.createElement('canvas'); c.width = 320; c.height = 180; const x = c.getContext('2d'), G = x.createLinearGradient(0, 0, 320, 180);
  G.addColorStop(0, '#1d4ed8'); G.addColorStop(0.55, '#0ea5e9'); G.addColorStop(1, '#7c3aed'); x.fillStyle = G; x.fillRect(0, 0, 320, 180);
  x.fillStyle = '#f8fafc'; x.fillRect(34, 24, 150, 104); x.fillStyle = '#cbd5e1'; x.fillRect(34, 24, 150, 13); x.fillStyle = '#64748b'; for (const [i, w] of [96, 120, 70, 110, 84].entries()) x.fillRect(46, 48 + i * 15, w, 6);
  x.fillStyle = '#0f172a'; x.fillRect(200, 44, 92, 72); x.fillStyle = '#34d399'; for (let i = 0; i < 7; i++) { const h = [18, 30, 24, 44, 36, 52, 40][i]; x.fillRect(208 + i * 11, 110 - h, 7, h); }
  x.fillStyle = 'rgba(15,23,42,.75)'; x.fillRect(0, 164, 320, 16);
  const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace;
  const scr = new T.MeshStandardMaterial({ color: 0x05070c, roughness: 0.3, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0 }), led = mat(T, 0x0b1220, { e: 0x22d3ee });
  box(0.24, 0.015, 0.17, body, -0.14, 0, -0.08); box(0.05, 0.14, 0.03, body, -0.14, 0.01, -0.12); box(0.62, 0.37, 0.03, dark, -0.14, 0.11, -0.09);
  put(new T.PlaneGeometry(0.59, 0.335), scr, -0.14, 0.297, -0.073, false);
  box(0.4, 0.018, 0.13, key, -0.16, 0, 0.13); for (const z of [0.095, 0.13, 0.165]) box(0.37, 0.006, 0.022, dark, -0.16, 0.018, z, false);
  box(0.055, 0.025, 0.09, key, 0.12, 0, 0.13);
  box(0.19, 0.42, 0.4, body, 0.385, 0, 0); box(0.165, 0.39, 0.004, dark, 0.385, 0.015, 0.201, false);
  for (const y of [0.12, 0.29]) put(new T.TorusGeometry(0.055, 0.009, 10, 32), led, 0.385, y, 0.206, false);
  return { kind: 'net', g, meshes, a: 0, t: 0, sync: s => pcOn(g.userData.ents, s) ? 1 : 0, draw: a => { scr.emissiveIntensity = a * 0.95; led.emissiveIntensity = a * 1.8; } };
}

// a router with its antennas: green lights and radio waves while it is online, a red light that blinks while it is down
export function buildRouter(T, k, color) {
  const { g, meshes, put, box } = maker(T, k), body = mat(T, color, { r: 0.4 }), dark = mat(T, 0x1f2937), led = mat(T, 0x0b1220, { e: 0x22c55e });
  box(0.32, 0.045, 0.19, body, 0, 0.008, 0); box(0.29, 0.008, 0.16, dark, 0, 0, 0); box(0.3, 0.018, 0.004, dark, 0, 0.02, 0.095, false);
  for (const x of [-0.14, -0.05, 0.05, 0.14]) { const m = put(new T.CapsuleGeometry(0.0095, 0.17, 4, 10), dark, x * 1.08, 0.13, -0.085); m.rotation.z = -x * 1.1; }
  for (let i = 0; i < 5; i++) put(new T.SphereGeometry(0.0085, 10, 8), led, -0.1 + i * 0.05, 0.029, 0.098, false);
  const air = new T.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0, depthWrite: false, side: T.DoubleSide }), arcs = [];
  for (const [i, r] of [0.07, 0.13, 0.19].entries()) { const m = new T.Mesh(new T.RingGeometry(r - 0.011, r + 0.011, 28, 1, Math.PI / 4, Math.PI / 2), air); m.position.set(0, 0.23 * k, -0.02 * k); m.scale.setScalar(k); m.userData.i = i; g.add(m); arcs.push(m); }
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
  const a = ease(S.a, S.t, dt), mv = Math.abs(a - S.a), alive = !calm && !!S.lively?.(); S.a = a;
  if (mv || alive || !S.drawn) { S.drawn = true; S.draw(a, tt, calm); }
  return { mv, alive, shade: false };
}
