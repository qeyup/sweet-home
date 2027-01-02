// What is around the house follows the real sky (`environment`, on unless it is `false`): the time of day from Home Assistant's
// sun (its height and its compass direction, turned by the way the house faces: `house.facing`) and the weather entity.
// The sky is a picture behind the transparent 3D view, the light and the shadows are the scene's own sun; rain and snow move
// in the graphics card, so a frame costs no more than without them. Nothing extra is drawn while nothing falls.

const mix = (a, b, k) => (Array.isArray(a) ? a.map((v, i) => v + (b[i] - v) * k) : a + (b - a) * k);
const step = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const hex = h => [h >> 16 & 255, h >> 8 & 255, h & 255].map(v => v / 255);

// the sky without a cloud by the sun's height in degrees: its top, its middle, near the ground
const SKY = [[-18, 0x050a18, 0x0a1430, 0x142044], [-8, 0x0d1738, 0x232c5c, 0x4a4470], [-3, 0x1d3468, 0x75588a, 0xd07a5c], [1, 0x2c5590, 0xb08a98, 0xf59a55],
  [7, 0x3870b0, 0x8fa8c0, 0xf2c48c], [18, 0x2f74b8, 0x5f9ace, 0xa4cbe4], [90, 0x2a70b8, 0x5798d0, 0x9cc8e6]].map(([e, ...c]) => [e, c.map(hex)]);
// what each state of a weather entity brings: clouds, rain, snow, fog, storm, wind (0 … 1)
export const WEATHER = {
  sunny: {}, 'clear-night': {}, partlycloudy: { cloud: 0.4 }, cloudy: { cloud: 0.9 }, fog: { cloud: 0.85, fog: 1 }, windy: { cloud: 0.25, wind: 1 }, 'windy-variant': { cloud: 0.65, wind: 1 },
  rainy: { cloud: 0.9, rain: 0.55 }, pouring: { cloud: 1, rain: 1, fog: 0.3, wind: 0.5 }, lightning: { cloud: 1, storm: 1 }, 'lightning-rainy': { cloud: 1, storm: 1, rain: 0.8, wind: 0.5 },
  snowy: { cloud: 0.8, snow: 1, fog: 0.3 }, 'snowy-rainy': { cloud: 0.9, snow: 0.45, rain: 0.4 }, hail: { cloud: 1, rain: 0.7, snow: 0.3 }, exceptional: { cloud: 0.5 },
};
// the light and the sky for a sun `el` degrees high and a weather state
export function moodOf(el, state) {
  const { cloud = 0, rain = 0, snow = 0, fog = 0, storm = 0, wind = 0 } = WEATHER[state] || {};
  let i = SKY.findIndex(s => s[0] >= el); if (i < 0) i = SKY.length - 1; const a = SKY[Math.max(0, i - 1)], b = SKY[i], k = a === b ? 0 : (el - a[0]) / (b[0] - a[0]);
  const day = step(-8, 14, el), up = step(-1.5, 12, el), moon = step(-4, -10, el), low = 1 - step(0, 22, el), dark = 1 - 0.35 * storm - 0.18 * rain;
  const grey = [mix(hex(0x0b0f19), hex(0x66758a), day), mix(hex(0x141a28), hex(0x8f9dae), day), mix(hex(0x1e2636), hex(0xb4bfca), day)].map(c => c.map(v => v * dark));
  const [top, mid, low3] = a[1].map((c, n) => mix(mix(c, b[1][n], k), grey[n], cloud * (0.35 + 0.6 * cloud)));
  return { top, mid, low: low3, day, night: el < -3 ? 1 : 0,
    sun: up * (3.1 + 0.8 * day) * (1 - 0.86 * cloud) + moon * 0.75 * (1 - 0.75 * cloud), sunC: moon > up ? [0.56, 0.68, 1] : mix([1, 0.96, 0.89], [1, 0.6, 0.34], low * 0.9),
    hemi: 0.62 + 0.12 * day + 0.45 * cloud * day - 0.2 * storm, hemiC: mix(mix([0.5, 0.6, 0.95], [0.78, 0.87, 1], day), [0.85, 0.89, 0.95], cloud * day), earthC: mix([0.08, 0.1, 0.18], [0.36, 0.34, 0.31], day),
    exp: 0.92 + 0.13 * day, shadow: 1 - 0.8 * cloud, stars: step(-5, -12, el) * (1 - Math.min(1, cloud * 1.25)), orb: 1 - step(0.35, 0.85, cloud),
    cloud, white: snow, wet: Math.max(rain, storm * 0.3), rain, snow, fog, storm, wind };
}
// from the house towards something at a compass direction `az`, `el` degrees high, in the plan's own axes; the bottom of the plan looks towards `facing`
export function dirOf(az, el, facing = 180) {
  const a = (az - facing) * Math.PI / 180, e = el * Math.PI / 180;
  return [-Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)];
}
const rnd = seed => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const LAND = [0.159, 0.254, 0.091], PALE = [0.36, 0.4, 0.38]; // the land round the house (linear), and in fog
const css = c => `rgb(${c.map(v => Math.round(Math.min(1, Math.max(0, v)) * 255)).join()})`;

// a strip of clouds that can be repeated sideways, drawn once
function cloudPicture() {
  const W = 1024, H = 320, c = document.createElement('canvas'), r = rnd(11); c.width = W; c.height = H; const g = c.getContext('2d');
  for (let n = 0; n < 11; n++) {
    const x = (n + r() * 0.7) * W / 11, y = 40 + r() * 170, s = 0.6 + r() * 0.9;
    for (let i = 0; i < 26; i++) {
      const t = r() * 2 - 1, px = x + t * 95 * s, R = (14 + (1 - t * t) * 30 * r()) * s, py = y - r() * (1 - t * t) * 34 * s;
      for (const X of [px, px - W, px + W]) { const q = g.createRadialGradient(X, py, 0, X, py, R); q.addColorStop(0, 'rgba(255,255,255,.34)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(X - R, py - R, R * 2, R * 2); }
    }
  }
  return `url(${c.toDataURL()})`;
}
function starPicture() {
  const c = document.createElement('canvas'), r = rnd(5); c.width = c.height = 512; const g = c.getContext('2d');
  for (let i = 0; i < 150; i++) { g.fillStyle = `rgba(${r() < 0.3 ? '255,232,205' : '225,235,255'},${(0.25 + r() * 0.75).toFixed(2)})`; g.beginPath(); g.arc(r() * 512, r() * 512, 0.4 + r() * r() * 1.1, 0, 7); g.fill(); }
  return `url(${c.toDataURL()})`;
}
// a jagged flash from the top of the sky down
const bolt = () => { let x = 50, d = 'M50 0'; const go = (X, y0, y1) => { let s = ''; for (let y = y0; y < y1; y += 9) { X += (Math.random() - 0.5) * 18; s += `L${X.toFixed(1)} ${y + 9}`; if (y === 45) x = X; } return s; }; d += go(50, 0, 150); return d + `M${x.toFixed(1)} 54` + go(x + 8, 54, 110); };

const FALL = `attribute vec4 seed; uniform float t, top, inn, amt, k, wind; varying float a;
void main() {
  float H = top; float v = SPEED; float y = H - mod(seed.x * H + t * v * (0.8 + 0.4 * seed.y), H);
  vec3 p = position; p.y = y; float gone = (seed.z > 0.5 && inn > 0.5) || fract(seed.y * 7.31) > amt ? 0.0 : 1.0;
  MOVE
  a = gone * smoothstep(0.0, 0.6, y) * smoothstep(0.0, 1.5, H - y);
  vec4 q = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * q; POINT
  if (gone < 0.5) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}`;

// the sky's own layer, under the 3D view: stars, the sun or the moon, clouds, a lightning bolt and its flash
const skyLayer = () => {
  const el = document.createElement('div'); el.className = 'sky'; el.setAttribute('aria-hidden', 'true');
  el.innerHTML = '<i class="st"></i><i class="orb"></i><i class="cl"></i><svg viewBox="0 0 100 150" preserveAspectRatio="none"><path/></svg><i class="fl"></i>';
  el.children[0].style.backgroundImage = starPicture(); el.children[2].style.backgroundImage = cloudPicture(); return el;
};
const KEPT = ['background', 'opacity', 'filter', 'backgroundPositionX', 'left', 'top'];
// the sky as it looks now, for the picture a card opens with (photo.js); and that sky again in the view `vp`, which the real one goes
// on from (Sky.set): the same clouds where they were, and the light of then turning into today's
export const keepSky = sky => (sky?.on && sky.m ? { m: sky.m, x: sky.x || 0, moon: sky.orb.className, css: [sky.el, sky.st, sky.orb, sky.cl].map(e => KEPT.map(k => e.style[k] || '')) } : null);
export const showSky = (vp, k) => {
  if (!k?.m || !Array.isArray(k.css)) return; const el = skyLayer(), [st, orb, cl] = el.children;
  [el, st, orb, cl].forEach((e, i) => KEPT.forEach((n, j) => { const v = k.css[i]?.[j]; if (v) e.style[n] = String(v); })); orb.className = String(k.moon);
  vp.insertBefore(el, vp.firstChild); vp._sky = { el, m: k.m, x: Number(k.x) || 0 };
};

export class Sky {
  // `house(x, z)`: is that spot of the scene under a roof? `size`: [width, depth] of the plan; `few`: a phone
  constructor(T, S, { size, house, few, calm }) {
    Object.assign(this, { T, S, size, house, few, calm, on: false, m: null, goal: null, flash: 0, next: 0 });
    this.was = { pos: S.sun.position.clone(), hemi: S.hemi.color.clone(), earth: S.hemi.groundColor.clone() };
  }
  _make() { // built the first time it is needed
    if (this.el) return; const T = this.T, S = this.S, K = S.vp._sky, el = this.el = K?.el || skyLayer(); S.vp._sky = null; this.from = K?.m; this.x = K?.x || 0;
    [this.st, this.orb, this.cl, this.bolt, this.fl] = el.children; if (!K) S.vp.insertBefore(el, S.vp.firstChild);
    // the ground: a round piece of land that melts into the sky
    const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), q = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(0.72, 'rgba(255,255,255,1)'); q.addColorStop(0.88, 'rgba(255,255,255,.55)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 256, 256);
    const map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace; const w = Math.max(...this.size) * 3.4;
    const land = this.land = new T.Mesh(new T.PlaneGeometry(w, w), new T.MeshStandardMaterial({ map,  roughness: 1, transparent: true, depthWrite: false }));
    land.material.userData.sky = true; land.rotation.x = -Math.PI / 2; land.position.y = land.userData.y = -0.04; /* up to the floors: the house stands on the land, not on a slab over it */ land.renderOrder = -3; land.receiveShadow = true; land.raycast = () => {};
    land.position.y += S.under[0].position.y - S.under[0].userData.y; S.scene.add(land); S.under.push(land);
  }
  _falling(kind) { // rain (short lines) or snow (soft dots) over the plan and a little around it
    const T = this.T, snow = kind === 'snow', r = rnd(snow ? 3 : 9), n = Math.round((snow ? 900 : 1000) * (this.few ? 0.5 : 1)), W = this.size[0] + 14, D = this.size[1] + 14, pos = [], seed = [];
    for (let i = 0; i < n; i++) { const x = (r() - 0.5) * W, z = (r() - 0.5) * D, s = [r(), r(), this.house(x, z) ? 1 : 0]; for (const e of snow ? [0] : [0, 1]) { pos.push(x, 0, z); seed.push(...s, e); } }
    const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.setAttribute('seed', new T.Float32BufferAttribute(seed, 4));
    const u = { t: { value: 0 }, top: { value: 14 }, inn: { value: 0 }, amt: { value: 0 }, k: { value: 1 }, wind: { value: 0 }, px: { value: 1 } };
    const mat = new T.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false,
      vertexShader: (snow ? 'uniform float px; ' : '') + FALL.replace('SPEED', snow ? '1.1' : '11.0').replace('MOVE', snow ? 'p.x += sin(t * 0.7 + seed.y * 40.0) * 0.35 + wind * (H - y) * 0.15; p.z += cos(t * 0.5 + seed.x * 40.0) * 0.3;' : 'p.y += seed.w * 0.5; p.x += wind * (H - p.y) * 0.12;').replace('POINT', snow ? 'gl_PointSize = clamp(px * (0.05 + 0.05 * seed.y) / -q.z, 1.5, 9.0);' : ''),
      fragmentShader: snow ? 'uniform float k; varying float a; void main() { float d = length(gl_PointCoord - 0.5); gl_FragColor = vec4(vec3(0.97, 0.98, 1.0) * k, a * 0.9 * smoothstep(0.5, 0.2, d)); }' : 'uniform float k; varying float a; void main() { gl_FragColor = vec4(vec3(0.8, 0.88, 0.98) * k, a * 0.42); }' });
    const o = new (snow ? T.Points : T.LineSegments)(geo, mat); o.frustumCulled = false; o.renderOrder = 6; o.raycast = () => {}; o.userData.y = -0.2; o.position.y = this.land.position.y; this.S.scene.add(o); this.S.under.push(o); return o;
  }
  // the state of Home Assistant's sun and of the weather entity (`on` false, or no sun: the card's own blue background)
  set({ on, el, az, weather, facing }) {
    if (el == null) on = false;
    const key = on ? [Math.round(el * 5), Math.round((az ?? 180) * 2), weather, facing].join() : ''; if (key === this.key) return; this.key = key;
    if (!on) { if (this.on) this._off(); return; }
    this._make(); const S = this.S, first = !this.on; this.on = true; this.el.hidden = false; S.vp.classList.add('sky-on'); this.goal = moodOf(el, weather); if (first || !this.m) { const g = structuredClone(this.goal), f = this.from; this.from = null; this.m = f && Object.keys(g).every(n => typeof f[n] === typeof g[n]) ? { ...g, ...f } : g; }
    for (const o of S.under.slice(0, 3)) o.visible = false; this.land.visible = true;
    az ??= 180; this.sunAt = { az: el < -3 ? (az + 180) % 360 : az, el: el < -3 ? 48 : el }; this.facing = facing;
    const d = dirOf(this.sunAt.az, Math.max(12, this.sunAt.el), facing), l = this.was.pos.length(); S.sun.position.set(d[0] * l, d[1] * l, d[2] * l); S.renderer.shadowMap.needsUpdate = true; S._dirty = true; this.set3 = false;
  }
  _off() {
    const S = this.S; this.on = false; this.m = null; this.el.hidden = true; S.vp.classList.remove('sky-on'); for (const o of S.under.slice(0, 3)) o.visible = true; this.land.visible = false;
    for (const o of [this.rainO, this.snowO]) if (o) o.visible = false;
    S.sun.position.copy(this.was.pos); S.sun.shadow.intensity = 1; S.hemi.color.copy(this.was.hemi); S.hemi.groundColor.copy(this.was.earth); S.skyU.value.set(0, 0); S.renderer.shadowMap.needsUpdate = true; S._dirty = true;
  }
  // each frame: how much is still changing, and whether something keeps moving (`fast`: rain, a flash; `slow`: snow)
  step(dt, tt) {
    const none = { mv: 0, fast: false, slow: false }; if (!this.on) return none;
    const S = this.S, T = this.T, m = this.m, G = this.goal, k = 1 - Math.exp(-dt * 2.2); let mv = 0;
    for (const n in G) { const d = Array.isArray(G[n]) ? Math.max(...G[n].map((v, i) => Math.abs(v - m[n][i]))) : Math.abs(G[n] - m[n]); if (d < 0.004) m[n] = G[n]; else { m[n] = mix(m[n], G[n], k); mv += d; } }
    // a storm: now and then a flash of two soft pulses (never for someone who asked for less motion)
    let f = 0;
    if (G.storm && !this.calm) {
      if (!this.next) this.next = tt + 2 + Math.random() * 4; const q = tt - this.next;
      if (q >= 0) { if (!this.hit) { this.hit = true; this.bolt.style.left = 10 + Math.random() * 70 + '%'; this.bolt.firstChild.setAttribute('d', bolt()); }
        f = q < 0.14 ? 1 : q < 0.26 ? 0.25 : q < 0.42 ? 0.75 : Math.max(0, 0.75 * (1 - (q - 0.42) / 0.5)); if (q > 0.95) { this.next = tt + 6 + Math.random() * 10; this.hit = false; f = 0; } }
    } else { this.next = 0; this.hit = false; }
    const lit = f !== this.flash; this.flash = f;
    if (lit) { this.bolt.style.opacity = f > 0.5 ? 1 : 0; this.fl.style.opacity = f * 0.4; }
    const c = (o, [r, g, b]) => o.setRGB(r, g, b);
    S.hemi.intensity = m.hemi * 0.9 + f * 1.3; S.fill.intensity = 0.3 + 0.18 * m.day; c(S.hemi.color, m.hemiC); c(S.hemi.groundColor, m.earthC); S.sun.intensity = m.sun; c(S.sun.color, m.sunC); S.sun.shadow.intensity = m.shadow; S.renderer.toneMappingExposure = m.exp;
    S.skyU.value.set(Math.min(1, m.white), m.wet);
    // fog takes the land around the house, never the house itself: that stays as clear as on any other day
    { const k = Math.min(1, m.fog); this.land.material.opacity = 1 - 0.3 * k; c(this.land.material.color, mix(LAND, PALE, 0.6 * k)); }
    for (const [n, o] of [['rain', 'rainO'], ['snow', 'snowO']]) {
      if (m[n] > 0.01) this[o] ||= this._falling(n); const O = this[o]; if (!O) continue; O.visible = m[n] > 0.01; if (!O.visible) continue; const u = O.material.uniforms;
      u.t.value = this.calm ? 7 : tt % 3600; u.amt.value = m[n]; u.wind.value = m.wind; u.k.value = 0.45 + 0.55 * m.day + f * 0.4; u.inn.value = S._base() === S.level ? 1 : 0; u.top.value = 13 + (S.deep || 0);
      if (u.px) u.px.value = S.renderer.domElement.height / 2 / Math.tan(S.cam.fov * Math.PI / 360);
    }
    // the picture behind: only what changed is written
    const o = S.orbit, put = (e, n, v) => { const K = e._sk ||= {}; if (K[n] !== v) { K[n] = v; e.style[n] = v; } };
    put(this.el, 'background', `linear-gradient(${css(m.top)},${css(m.mid)} 45%,${css(m.low)})`); put(this.st, 'opacity', m.stars.toFixed(2)); put(this.cl, 'opacity', (Math.min(1, m.cloud * 1.5) * (0.35 + 0.55 * m.day) * (1 - 0.6 * m.fog)).toFixed(2));
    put(this.cl, 'filter', `brightness(${(1 - 0.32 * Math.max(0, m.cloud * 1.4 - 0.4)).toFixed(2)})`);
    this.x = (this.x + (this.calm ? 0 : Math.min(1, tt - (this.tt ?? tt)) * (3 + 9 * m.wind))) % 1024; this.tt = tt; // the clouds go on from where they are
    const turn = o.theta * 180 / Math.PI, px = -turn * 6; put(this.st, 'backgroundPositionX', `${px.toFixed(0)}px`); put(this.cl, 'backgroundPositionX', `${(px + this.x).toFixed(0)}px`);
    // the sun or the moon, when the view looks its way (not from straight above)
    const [dx, , dz] = dirOf(this.sunAt.az, 0, this.facing); let rel = Math.atan2(dx, dz) - (o.theta + Math.PI); rel = -Math.atan2(Math.sin(rel), Math.cos(rel)) * 180 / Math.PI;
    const seen = Math.abs(rel) < 50 && this.sunAt.el > -2 ? m.orb * step(0.98, 1.15, o.phi) : 0; put(this.orb, 'opacity', seen.toFixed(2)); put(this.orb, 'left', `${(50 + rel * 1.1).toFixed(1)}%`); put(this.orb, 'top', `${(30 - Math.min(50, this.sunAt.el) * 0.42).toFixed(1)}%`); const moon = G.night ? 'orb moon' : 'orb'; if (this.orb.className !== moon) this.orb.className = moon;
    const falls = !this.calm && (m.rain > 0.01 || m.snow > 0.01); return { mv: mv > 0.02 ? 0.01 : mv ? 0.001 : 0, fast: mv > 0 || f > 0 || lit || (falls && m.rain > 0.01 && !this.few), slow: falls || (G.storm > 0 && !this.calm) };
  }
}
