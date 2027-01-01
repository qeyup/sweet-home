/*
 * Sweet Home — sensors as objects in the 3D view: security cameras (a person, a dog or a cat they see stands in front of
 * them), wall thermometers / thermostats with their reading, and what a car says about itself (doors, windows, boot,
 * bonnet, sunroof, its charging cable). cameraRoles / reading / carLive are pure; the build functions get three.js as `T`.
 */
import { fix } from './i18n.js';
import { BAD } from './core.js';
import { tendNet } from './netart.js';

const on = st => !!st && ['on', 'open', 'opening', 'unlocked', 'detected', 'true', 'charging', 'plugged', 'connected'].includes(String(st.state).toLowerCase());
const arr = v => (v == null || v === '' ? [] : [].concat(v));
const isNum = v => v != null && v !== '' && !isNaN(Number(v));

/* ---------- pure ---------- */
// the entity that says a TV is on, or null: its media player (anything but off / standby), another player of the same device
// (a TV that is also a Chromecast) that is on, or one more linked entity that runs (its plug's power, above 5 W)
export function tvSource(ids, states, ents = {}, runs = () => false) {
  const OFF = ['off', 'standby', 'unavailable', 'unknown'], mp = id => id.startsWith('media_player.'), own = ids.filter(id => states[id]), lead = own.find(id => mp(id) && !OFF.includes(states[id].state)); if (lead) return lead;
  const devs = new Set(own.filter(mp).map(id => ents[id]?.device_id).filter(Boolean));
  const twin = devs.size ? Object.keys(ents).find(id => mp(id) && !own.includes(id) && devs.has(ents[id]?.device_id) && ['on', 'playing', 'paused', 'buffering'].includes(states[id]?.state)) : null;
  return twin || own.find(id => !mp(id) && runs(id, states[id])) || null;
}
// what each entity of a camera piece tells: `person`, `dog`, `cat`, `motion` as given, else worked out from the ids
export function cameraRoles(f) {
  const ids = arr(f.entities), of = (k, re) => (f[k] === false ? [] : f[k] != null ? arr(f[k]) : ids.filter(id => re.test(id.split('.')[1] || '')));
  return { person: of('person', /(^|_)(person|persona|people|human)(_|$)/), dog: of('dog', /(^|_)(dog|perro)(_|$)/), cat: of('cat', /(^|_)(cat|gato)(_|$)/), motion: of('motion', /(^|_)(motion|movimiento)(_|$)/) };
}
// the camera entity of a camera piece: `camera`, one among its entities, else found from its sensors: `camera.patio` for
// `binary_sensor.patio_motion`, `binary_sensor.patio_person_occupancy`…, or the only camera on their device
export function cameraOf(f, states, ents = {}) {
  const ids = arr(f.entities), given = [...arr(f.camera), ...ids].find(id => String(id).startsWith('camera.')); if (given) return states[given] ? given : null;
  const own = ids.filter(id => !id.startsWith('camera.')).map(id => id.split('.')[1] || ''), cams = Object.keys(states).filter(id => id.startsWith('camera.')); if (!own.length) return null;
  const named = cams.filter(c => own.every(o => o === c.slice(7) || o.startsWith(c.slice(7) + '_'))).sort((a, b) => b.length - a.length); if (named.length) return named[0];
  const devs = new Set(ids.map(id => ents[id]?.device_id).filter(Boolean)), near = cams.filter(c => devs.has(ents[c]?.device_id)); return near.length === 1 ? near[0] : null;
}
// which way it points: a side (n / e / s / w) or degrees like a compass (0 north, 90 east) → the turn from +z, or null
export const turnOf = v => { const k = { s: 0, n: Math.PI, e: Math.PI / 2, w: -Math.PI / 2 }[v]; return k ?? (isNum(v) ? Math.PI - Number(v) * Math.PI / 180 : null); };
export const anyOn = (ids, s) => (ids.some(id => on(s(id))) ? 1 : 0);
// what a thermometer shows: { t, unit, h, heat (2 heating, 1 switched on, 0), bad }. A thermostat gives its current temperature
export function reading(ids, s) {
  const r = { t: null, unit: '°', h: null, heat: 0 };
  for (const id of ids) {
    const st = s(id), d = id.split('.')[0], a = st?.attributes || {}; if (!st) continue;
    if (d === 'climate') {
      if (r.t == null && isNum(a.current_temperature)) r.t = Number(a.current_temperature);
      if (r.h == null && isNum(a.current_humidity)) r.h = Number(a.current_humidity);
      if (!['off', ...BAD].includes(st.state)) r.heat = Math.max(r.heat, a.hvac_action === 'heating' || a.hvac_action == null && st.state === 'heat' ? 2 : 1);
    } else if (isNum(st.state)) {
      if (a.device_class === 'humidity' || a.unit_of_measurement === '%') r.h = Number(st.state); else { r.t = Number(st.state); }
    }
  }
  return r;
}
const DOORS = ['front_left', 'front_right', 'rear_left', 'rear_right'];
// what is open on a car: { front_left: 1, …, boot, bonnet, sunroof, w_front_left… (its windows), plug (1 plugged in, 2 charging) }
export function carLive(f, s) {
  const r = {}, D = f.doors || {}, W = f.windows || {};
  for (const k of DOORS) { r[k] = anyOn(arr(D[k]), s); r['w_' + k] = anyOn(arr(W[k]), s); }
  for (const k of ['boot', 'bonnet', 'sunroof']) r[k] = anyOn(arr(f[k]), s);
  const ch = anyOn(arr(f.charging), s); r.plug = ch ? 2 : anyOn(arr(f.plug), s);
  return r;
}

/* ---------- three.js ---------- */
const DARK = 0x0b0f16;
const ease = (v, to, dt, k = 4) => (Math.abs(to - v) < 0.002 ? to : v + (to - v) * Math.min(1, dt * k));

// a figure a camera sees, standing on the floor and looking to +z
function figure(T, kind) {
  const g = new T.Group(), mats = [], M = (c, r = 0.8) => { const m = new T.MeshStandardMaterial({ color: c, roughness: r }); mats.push(m); return m; };
  const cap = (mat, r, len, x, y, z, rx = 0, rz = 0) => { const m = new T.Mesh(new T.CapsuleGeometry(r, len, 5, 14), mat); m.position.set(x, y, z); m.rotation.set(rx, 0, rz); m.castShadow = true; g.add(m); return m; };
  const ball = (mat, r, x, y, z, sx = 1, sy = 1, sz = 1) => { const m = new T.Mesh(new T.SphereGeometry(r, 18, 14), mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = true; g.add(m); return m; };
  const move = [];
  if (kind === 'person') {
    const top = M(0x14b8a6), legs = M(0x334155), skin = M(0xe0ac87), hair = M(0x3f2d20);
    const limb = (mat, r, len, x, y) => { const p = new T.Group(); p.position.set(x, y, 0); const m = new T.Mesh(new T.CapsuleGeometry(r, len, 5, 12), mat); m.position.y = -len / 2; m.castShadow = true; p.add(m); g.add(p); return p; };
    move.push([limb(legs, 0.075, 0.68, -0.1, 0.78), 1], [limb(legs, 0.075, 0.68, 0.1, 0.78), -1], [limb(top, 0.055, 0.5, -0.24, 1.36), -0.8], [limb(top, 0.055, 0.5, 0.24, 1.36), 0.8]);
    cap(top, 0.17, 0.34, 0, 1.13, 0).scale.z = 0.72; cap(skin, 0.05, 0.05, 0, 1.47, 0); ball(skin, 0.115, 0, 1.6, 0, 0.92, 1.1, 1); ball(hair, 0.12, 0, 1.635, -0.022, 0.95, 0.95, 1);
  } else {
    const dog = kind === 'dog', k = dog ? 1 : 0.62, fur = M(dog ? 0xa9713f : 0x6b7280), dark = M(0x1f2937);
    cap(fur, 0.12 * k, 0.4 * k, 0, 0.42 * k, 0, Math.PI / 2); ball(fur, 0.115 * k, 0, 0.62 * k, 0.33 * k);
    if (dog) { cap(fur, 0.05, 0.07, 0, 0.58, 0.45, Math.PI / 2); ball(dark, 0.025, 0, 0.6, 0.53); }
    for (const s of [-1, 1]) {
      const e = new T.Mesh(dog ? new T.SphereGeometry(0.05, 10, 8) : new T.ConeGeometry(0.035, 0.07, 8), fur); e.position.set(s * 0.085 * k, (dog ? 0.67 : 0.78) * k, 0.31 * k); if (dog) e.scale.set(0.5, 1.5, 0.8); e.castShadow = true; g.add(e);
      for (const z of [-0.2, 0.2]) cap(fur, 0.035 * k, 0.26 * k, s * 0.075 * k, 0.17 * k, z * k);
    }
    const tail = new T.Group(); tail.position.set(0, 0.48 * k, -0.3 * k); const tm = new T.Mesh(new T.CapsuleGeometry(0.025 * k, (dog ? 0.22 : 0.42) * k, 4, 8), fur); tm.position.y = (dog ? 0.12 : 0.2) * k; tm.castShadow = true; tail.add(tm); tail.rotation.x = dog ? -0.7 : -0.25; g.add(tail); move.push([tail, 0]);
  }
  g.visible = false;
  return { g, kind, move, a: 0, t: 0 };
}

// a camera on its wall, looking to +z (`turn`: its head turned from there), or hung from a ceiling at `y` (`mount: ceiling`); `reach`: how far it sees, `fov`: how wide, in degrees. The floor in front of it glows while it sees motion
export function buildCamera(T, f, y, reach, turn = 0) {
  const M = (color, roughness = 0.4, metalness = 0, o = {}) => new T.MeshStandardMaterial({ color, roughness, metalness, ...o });
  const white = M(0xf4f6f8, 0.36, 0.04), shade = M(0xe3e8ee, 0.42, 0.04, { side: T.DoubleSide }), rubber = M(0x20262e, 0.75), glass = M(0x07090d, 0.1, 0.35), metal = M(0x6b7684, 0.28, 0.85), lens = M(0x14294d, 0.05, 0.6, { emissive: 0x2b5ea8, emissiveIntensity: 0.22 }), ir = M(0x3b1420, 0.25, 0.2), glint = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8 });
  const led = M(0x1f2937, 0.4, 0, { emissive: 0xff1414, emissiveIntensity: 0.1 }), meshes = [], P = Math.PI, hung = f.mount === 'ceiling', down = (isNum(f.tilt) ? Math.min(80, Math.max(-20, Number(f.tilt))) : 15) * P / 180; // `tilt`: how far down it looks, in degrees
  // `rig`: the camera itself, on its base; `body`: what turns on the joint; `tube`: the housing, along z and tilted down; `head`: what it sees, on the floor
  const g = new T.Group(), head = new T.Group(), rig = new T.Group(), base = new T.Group(), body = new T.Group(), tube = new T.Group(); rig.add(base, body); body.add(tube); g.add(head, rig); head.rotation.y = body.rotation.y = turn;
  const add = (to, geo, mat, x, yy, z, rx = 0) => { const m = new T.Mesh(geo, mat); m.position.set(x, yy, z); m.rotation.x = rx; m.castShadow = true; to.add(m); meshes.push(m); return m; };
  const spun = (pts, n = 40) => { const q = new T.LatheGeometry(pts.map(([r, z]) => new T.Vector2(r, z)), n); q.rotateX(P / 2); return q; }; // a turned part, its axis along z
  // the base: a round plate with a bevel and its screws, a neck and the ball of the joint. Built out from a wall; from a ceiling, down
  const out = hung ? 0.12 : 0.1; if (hung) { rig.userData.ceil = y; base.rotation.x = P / 2; } base.position.y = y;
  add(base, spun([[0.062, 0], [0.062, 0.012], [0.056, 0.02], [0.03, 0.024], [0.024, 0.03], [0.019, out - 0.012]]), white, 0, 0, 0);
  for (const a of [0, 1, 2]) add(base, new T.CylinderGeometry(0.006, 0.006, 0.004, 12), metal, Math.sin(a * P * 2 / 3) * 0.046, Math.cos(a * P * 2 / 3) * 0.046, 0.022, P / 2);
  add(base, new T.SphereGeometry(0.027, 24, 16), rubber, 0, 0, out);
  if (hung) body.position.set(0, y - out, 0); else body.position.set(0, y, out);
  // the housing: a shell with rounded edges, its seams, the foot on the joint and the hood over it
  const R = 0.064, L = 0.27, up = hung ? -0.1 : 0.092, z0 = hung ? -0.14 : -0.03; tube.rotation.x = down; tube.position.set(0, 0, 0);
  const axis = new T.Group(); axis.position.set(0, up, z0); tube.add(axis);
  add(tube, new T.CylinderGeometry(0.019, 0.024, Math.abs(up) - R + 0.014, 20), white, 0, Math.sign(up) * (Math.abs(up) - R + 0.004) / 2, 0, hung ? P : 0);
  add(axis, spun([[0.0005, 0], [0.036, 0.001], [0.052, 0.006], [0.061, 0.017], [R, 0.034], [R, L - 0.01], [R - 0.003, L - 0.002], [R - 0.008, L], [R - 0.01, L - 0.004], [R - 0.01, L - 0.016]]), white, 0, 0, 0);
  for (const z of [0.052, L - 0.034]) add(axis, new T.TorusGeometry(R, 0.0014, 8, 48), rubber, 0, 0, z);
  const wide = 1.72, hood = new T.CylinderGeometry(R + 0.0075, R + 0.0075, L + 0.012, 40, 1, true, P - wide, wide * 2); hood.rotateX(P / 2); add(axis, hood, shade, 0, 0, L / 2 + 0.03);
  for (const z of [0.024, L + 0.036]) add(axis, new T.TorusGeometry(R + 0.0075, 0.0026, 8, 40, wide * 2), white, 0, 0, z).rotation.z = P / 2 - wide;
  add(axis, new T.BoxGeometry(0.026, 0.009, L * 0.6), white, 0, R + 0.0035, L / 2);
  // its face: dark glass set back, the lens in its rings, the night lights around it, and a ring and a dot that light up red on motion
  const face = L - 0.012, disc = (r, mat, z, n = 40) => add(axis, new T.CircleGeometry(r, n), mat, 0, 0, z); disc(R - 0.0095, glass, face);
  add(axis, spun([[0.031, 0], [0.031, 0.007], [0.027, 0.01], [0.023, 0.005], [0.021, 0.001]]), metal, 0, 0, face);
  add(axis, new T.TorusGeometry(0.0345, 0.0032, 10, 48), led, 0, 0, face + 0.002);
  disc(0.0215, glass, face + 0.0012); add(axis, new T.SphereGeometry(0.0165, 28, 16), lens, 0, 0, face + 0.001).scale.z = 0.5;
  add(axis, new T.CircleGeometry(0.0038, 14), glint, -0.006, 0.007, face + 0.0092);
  for (let i = 0; i < 10; i++) { const a = (i + 0.5) * P / 5; add(axis, new T.SphereGeometry(0.0046, 12, 8), ir, Math.sin(a) * 0.0458, Math.cos(a) * 0.0458, face + 0.0005).scale.z = 0.6; }
  add(axis, new T.SphereGeometry(0.0042, 12, 8), led, 0, -0.0458, face + 0.001);
  // the cable: out of the back through its gland, in a loop to the base
  add(axis, new T.CylinderGeometry(0.0125, 0.0145, 0.022, 16), rubber, 0, -0.018, -0.009, P / 2);
  const c = Math.cos(down), sn = Math.sin(down), back = z => new T.Vector3(0, (up - 0.018) * c - (z0 + z) * sn, (up - 0.018) * sn + (z0 + z) * c), end = hung ? [0.03, out - 0.004, 0] : [0.03, -0.03, 0.016 - out], ct = Math.cos(turn), st = Math.sin(turn);
  const e = new T.Vector3(end[0] * ct - end[2] * st, end[1], end[0] * st + end[2] * ct), s0 = back(-0.016), s1 = back(-0.034), m = s1.clone().lerp(e, 0.55); m.x += 0.022; m.y += hung ? 0 : -0.016; if (!hung) s1.z = Math.max(s1.z, 0.022 - out);
  add(body, new T.TubeGeometry(new T.CatmullRomCurve3([s0, s1, m, e]), 28, 0.0058, 10), rubber, 0, 0, 0);
  const half = isNum(f.fov) ? Math.min(170, Math.max(10, Number(f.fov))) * Math.PI / 360 : 0.62, near = Math.min(reach, 3.6), beam = new T.MeshBasicMaterial({ color: 0x2dd4bf, transparent: true, opacity: 0, depthWrite: false, side: T.DoubleSide });
  const fan = new T.Mesh(new T.CircleGeometry(reach, 40, -Math.PI / 2 - half, half * 2), beam); fan.rotation.x = -Math.PI / 2; fan.position.set(0, 0.03, 0.15); fan.visible = false; head.add(fan);
  const figs = {}; for (const [k, x, z] of [['person', 0, 0.62], ['dog', 0.62, 0.7], ['cat', -0.6, 0.66]]) { const F = figs[k] = figure(T, k); F.x = x; F.g.position.set(x, 0, z * near); F.g.rotation.y = k === 'person' ? Math.PI : k === 'dog' ? -2.2 : 2.2; head.add(F.g); }
  g.userData.live = true;
  return { kind: 'camera', g, meshes, led, beam, fan, figs, roles: cameraRoles(f), a: 0, t: 0 };
}

// a wall thermometer or thermostat, looking to +z: a screen with the temperature (and humidity)
export function buildThermo(T, w, h, y) {
  const g = new T.Group(), frame = new T.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4, emissive: 0xff5a1f, emissiveIntensity: 0 });
  const c = document.createElement('canvas'); c.width = 256; c.height = Math.round(256 * h / w);
  const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace;
  const body = new T.Mesh(new T.BoxGeometry(w + 0.05, h + 0.05, 0.035), frame); body.position.set(0, y, 0.0175); body.castShadow = true;
  const scr = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: tex, toneMapped: false })); scr.position.set(0, y, 0.037);
  g.add(body, scr); g.userData.live = true;
  return { kind: 'thermo', g, meshes: [body, scr], frame, c, tex, sig: null, a: 0, t: 0 };
}
function drawThermo(S) {
  const { c, r } = S, x = c.getContext('2d'), W = c.width, H = c.height, hot = r.heat === 2;
  x.fillStyle = hot ? '#7c2d12' : '#0f172a'; x.fillRect(0, 0, W, H); x.textAlign = 'center'; x.textBaseline = 'middle';
  const two = r.h != null; x.fillStyle = r.t == null ? '#64748b' : hot ? '#fdba74' : r.t < 18 ? '#93c5fd' : r.t > 25 ? '#fca5a5' : '#86efac';
  x.font = `700 ${Math.round(H * (two ? 0.5 : 0.62))}px system-ui, sans-serif`; x.fillText(r.t == null ? '--' : `${fix(r.t)}°`, W / 2, H * (two ? 0.38 : 0.53), W * 0.92);
  if (two) { x.fillStyle = '#cbd5e1'; x.font = `600 ${Math.round(H * 0.26)}px system-ui, sans-serif`; x.fillText(`${Math.round(r.h)} %`, W / 2, H * 0.8); }
  S.tex.needsUpdate = true;
}

/* what opens on the car. The car looks to -z, its left side is -x. `K`: its measures from the scene */
export function buildCarLive(T, car, K, mats) {
  const { L, Wd, belt, top, F0, F1, B0, B1, axle, Ra } = K, h2 = L / 2, up = k => belt + (top - belt) * k, at = (a, b, k) => a + (b - a) * k;
  const dark = new T.MeshStandardMaterial({ color: DARK, roughness: 0.95, side: T.DoubleSide }), paint = mats.body.clone(), glass = mats.glass.clone(); paint.side = glass.side = T.DoubleSide;
  // half the car's width at height y: straight up to the belt line, then narrower towards the roof
  const wide = y => (y <= belt ? Wd / 2 : (Wd * 0.9 / 2) * (1 - 0.2 * (y - belt) / (top - belt)));
  const poly = (pts, mat) => { const g = new T.BufferGeometry(), v = []; for (let i = 1; i < pts.length - 1; i++) v.push(...pts[0], ...pts[i], ...pts[i + 1]); g.setAttribute('position', new T.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); const m = new T.Mesh(g, mat); m.castShadow = true; return m; };
  const parts = {}, put = (k, g, turn) => { g.visible = false; car.add(g); parts[k] = { g, turn, a: 0, t: 0 }; };
  const low = K.low + 0.12, split = at(F0, B0, 0.44), end = Math.min(axle - Ra + 0.12, at(F0, B0, 0.76)), z0 = F0 + 0.24;
  for (const [k, sx, a, b] of [['front_left', -1, z0, split], ['front_right', 1, z0, split], ['rear_left', -1, split, end], ['rear_right', 1, split, end]]) {
    const front = k[0] === 'f', lo = up(0.16), hi = up(0.86), slopeA = z => (front ? Math.max(z, at(F0, F1, 0.86) + 0.1) : z);
    const g = new T.Group(), out = 0.012, X = (y, o) => sx * (wide(y) + o);
    g.add(poly([[X(low, out), low, a], [X(low, out), low, b], [X(belt, out), belt, b], [X(belt, out), belt, a]], dark), poly([[X(belt + 0.01, out), belt, a], [X(belt + 0.01, out), belt, b], [X(hi, out), hi, b], [X(hi, out), hi, slopeA(a)]], dark));
    const leaf = new T.Group(); leaf.position.set(sx * Wd / 2, 0, a); const q = (y, z, o = 0) => [X(y, o) - sx * Wd / 2, y, z - a];
    const slab = new T.Mesh(new T.BoxGeometry(0.06, belt - low, b - a), paint); slab.position.set(sx * 0.02, (belt + low) / 2, (b - a) / 2); slab.castShadow = true; leaf.add(slab);
    const inner = new T.Mesh(new T.BoxGeometry(0.01, belt - low - 0.1, b - a - 0.1), dark); inner.position.set(-sx * 0.015, (belt + low) / 2, (b - a) / 2); leaf.add(inner);
    leaf.add(poly([q(belt, a), q(belt, b), q(hi, b), q(hi, slopeA(a))], glass)); g.add(leaf);
    const max = Math.min(75, Math.max(5, Number([].concat(K.angle ?? 60)[sx < 0 ? 0 : [].concat(K.angle ?? 60).length - 1]) || 60)) * Math.PI / 180; put(k, g, v => { leaf.rotation.y = sx * v * max; });
    // its window, let down: the dark inside, and the edge of the glass
    const w = new T.Group(), a1 = front ? at(F0, F1, 0.2) + 0.2 : a + 0.05, a2 = front ? at(F0, F1, 0.82) + 0.14 : a + 0.05, o2 = 0.02;
    w.add(poly([[X(lo, o2), lo, a1], [X(lo, o2), lo, b - 0.03], [X(up(0.8), o2), up(0.8), b - 0.03], [X(up(0.8), o2), up(0.8), a2]], dark));
    w.add(poly([[X(lo, 0.03), lo, a1], [X(lo, 0.03), lo, b - 0.03], [X(up(0.3), 0.03), up(0.3), b - 0.03], [X(up(0.3), 0.03), up(0.3), at(a1, a2, 0.16)]], new T.MeshStandardMaterial({ color: 0xbfe3ff, emissive: 0x7dd3fc, emissiveIntensity: 0.35, side: T.DoubleSide })));
    put('w_' + k, w, null);
  }
  { // the boot: from the roof's rear edge to the bumper, lifted
    const g = new T.Group(), hy = top - 0.05, hz = B1 + 0.02, by = 0.62, bz = h2 + 0.012, w = Wd * 0.4, m = belt, mz = at(B0, B1, 0) + 0.03;
    g.add(poly([[-w, hy, hz + 0.02], [w, hy, hz + 0.02], [w, m, mz], [-w, m, mz]], dark), poly([[-w, m, mz], [w, m, mz], [w, by, bz], [-w, by, bz]], dark));
    const leaf = new T.Group(); leaf.position.set(0, hy, hz); const q = (x, y, z) => [x, y - hy, z - hz + 0.03];
    leaf.add(poly([q(-w, hy, hz), q(w, hy, hz), q(w, m, mz), q(-w, m, mz)], glass), poly([q(-w, m, mz), q(w, m, mz), q(w, by, bz), q(-w, by, bz)], paint)); g.add(leaf);
    put('boot', g, v => { leaf.rotation.x = -v * 1.2; });
  }
  { // the bonnet
    const g = new T.Group(), w = Wd * 0.42, hz = F0 - 0.04, hy = belt + 0.045, ez = -h2 + 0.2, ey = belt - 0.02;
    g.add(poly([[-w, hy, hz], [w, hy, hz], [w, ey + 0.03, ez], [-w, ey + 0.03, ez]], dark));
    const leaf = new T.Group(); leaf.position.set(0, hy + 0.01, hz); leaf.add(poly([[-w, 0, 0], [w, 0, 0], [w, ey - hy + 0.03, ez - hz], [-w, ey - hy + 0.03, ez - hz]], paint)); g.add(leaf);
    put('bonnet', g, v => { leaf.rotation.x = v * 0.95; });
  }
  { // the sunroof
    const g = new T.Group(), a = F1 + 0.15, b = F1 + 0.85, y = top + 0.012, w = Wd * 0.27, p = new T.Mesh(new T.BoxGeometry(w * 2, 0.015, 0.6), glass); p.castShadow = true;
    g.add(poly([[-w, y, a], [w, y, a], [w, y, b], [-w, y, b]], dark), p); put('sunroof', g, v => { p.position.set(0, y + 0.02 + v * 0.02, (a + b) / 2 + v * 0.55); });
  }
  return parts;
}

// the charger on the wall and the cable to the car: `box` and `port` are points of the scene, `out` the way the wall looks
export function buildCable(T, box, port, out) {
  const V = (x, y, z) => new T.Vector3(x, y, z), g = new T.Group(), meshes = [];
  const shell = new T.Mesh(new T.BoxGeometry(out[0] ? 0.12 : 0.26, 0.38, out[0] ? 0.26 : 0.12), new T.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.4 })); shell.position.set(...box); shell.castShadow = true;
  const led = new T.MeshStandardMaterial({ color: 0x1f2937, emissive: 0x38bdf8, emissiveIntensity: 0.15 }), lamp = new T.Mesh(new T.BoxGeometry(out[0] ? 0.02 : 0.16, 0.05, out[0] ? 0.16 : 0.02), led); lamp.position.set(box[0] + out[0] * 0.065, box[1] + 0.1, box[2] + out[1] * 0.065);
  g.add(shell, lamp); meshes.push(shell, lamp);
  const s = V(box[0] + out[0] * 0.04, box[1] - 0.2, box[2] + out[1] * 0.04), e = V(...port), low = Math.min(s.y, e.y) * 0.22, mid = (k, y) => V(s.x + (e.x - s.x) * k, y, s.z + (e.z - s.z) * k + out[1] * 0.05);
  const curve = new T.CatmullRomCurve3([s, V(s.x, s.y - 0.25, s.z + out[1] * 0.02), mid(0.3, low), mid(0.65, low), mid(0.92, e.y - 0.16), e]);
  const cable = new T.Group(), wire = new T.MeshStandardMaterial({ color: 0x111827, roughness: 0.6, emissive: 0x22c55e, emissiveIntensity: 0 });
  const tube = new T.Mesh(new T.TubeGeometry(curve, 48, 0.028, 8), wire); tube.castShadow = true; cable.add(tube);
  const plug = new T.Mesh(new T.CylinderGeometry(0.05, 0.05, 0.13, 14), new T.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.5 })); plug.position.copy(e); plug.rotation.x = Math.PI / 2; cable.add(plug);
  const bead = new T.MeshBasicMaterial({ color: 0x86efac, toneMapped: false }), beads = [0, 1, 2, 3, 4].map(() => { const m = new T.Mesh(new T.SphereGeometry(0.045, 10, 8), bead); m.visible = false; cable.add(m); return m; });
  cable.visible = false; g.add(cable); g.userData.live = true;
  return { kind: 'cable', g, meshes, led, wire, cable, curve, beads, p: 0, a: 0, t: 0 };
}

/* ---------- live ---------- */
// the state of a camera, a thermometer or a car's parts, from the entities; `s(id)`: an entity's state
export function syncSensor(S, s) {
  if (S.kind === 'camera') { S.t = anyOn(S.roles.motion, s); for (const k in S.figs) S.figs[k].t = anyOn(S.roles[k], s); }
  else if (S.kind === 'thermo') { S.r = reading(S.ents, s); S.t = S.r.heat === 2 ? 1 : 0; const q = JSON.stringify(S.r); if (q !== S.sig) { S.sig = q; drawThermo(S); } }
  else if (S.kind === 'net') { const t = S.sync(s); if (t !== S.t) S.drawn = false; S.t = t; }
  else if (S.kind === 'car') { const r = carLive(S.f, s); for (const k in S.parts) S.parts[k].t = r[k]; if (S.cable) S.cable.p = S.parked() ? r.plug : 0; }
}
export const sensorSig = S => [S.t, S.sig, S.figs && Object.values(S.figs).map(F => F.t), S.parts && Object.values(S.parts).map(P => P.t), S.cable?.p].join();
// one step of its movement: { mv: what changed, alive: it keeps moving, shade: the shadows changed }
export function tendSensor(S, dt, tt, calm) {
  if (S.kind === 'net') return tendNet(S, dt, tt, calm);
  let mv = 0, alive = false, shade = false; const step = (o, k) => { const a = ease(o.a, o.t, dt, k), d = Math.abs(a - o.a); o.a = a; mv += d; if (d) shade = true; return d > 0; };
  if (S.kind === 'camera') {
    const d = ease(S.a, S.t, dt); mv += Math.abs(d - S.a); S.a = d; S.led.emissiveIntensity = 0.1 + d * 2; S.fan.visible = d > 0.01;
    S.beam.opacity = d * (calm ? 0.22 : 0.2 + 0.08 * Math.sin(tt * 3)); if (d > 0.01) alive = true;
    for (const F of Object.values(S.figs)) {
      step(F, 5); F.g.visible = F.a > 0.01; if (!F.g.visible) continue; F.g.scale.setScalar(Math.max(0.01, F.a)); if (calm) continue; alive = true;
      for (const [p, k] of F.move) if (k) p.rotation.x = Math.sin(tt * 3.2) * 0.32 * k; else p.rotation.z = Math.sin(tt * (F.kind === 'dog' ? 11 : 2)) * (F.kind === 'dog' ? 0.5 : 0.3);
    }
  } else if (S.kind === 'thermo') { const a = ease(S.a, S.t, dt); mv += Math.abs(a - S.a); S.a = a; S.frame.emissiveIntensity = a * 0.9; }
  else if (S.kind === 'car') {
    for (const P of Object.values(S.parts)) { step(P, 3); P.g.visible = P.a > 0.01; P.turn?.(P.a); }
    const C = S.cable; if (C) {
      const vis = C.p > 0; if (C.cable.visible !== vis) { C.cable.visible = vis; mv += 1; shade = true; }
      const go = C.p === 2; C.led.emissive.setHex(go ? 0x22c55e : 0x38bdf8); C.led.emissiveIntensity = C.p ? 1.6 : 0.15; C.wire.emissiveIntensity = go ? 0.45 : 0;
      C.beads.forEach((b, i) => { b.visible = go; if (go) b.position.copy(C.curve.getPointAt(((calm ? 0 : tt * 0.3) + i / C.beads.length) % 1)); }); if (go && !calm) alive = true;
    }
  }
  return { mv, alive, shade };
}
// the copy of a live object under an upper floor does as the object does
export function follow(o, c) { c.visible = o.visible; c.position.copy(o.position); c.position.y += c.userData.lift || 0; c.quaternion.copy(o.quaternion); c.scale.copy(o.scale); for (let i = 0; i < o.children.length; i++) if (c.children[i]) follow(o.children[i], c.children[i]); }
