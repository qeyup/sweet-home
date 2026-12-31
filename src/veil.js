// The device the camera is on is always seen: while the 3D view is focused on a digital twin, whatever stands between the camera
// and a ball around it (a wall, a door, a piece of furniture, another device, a roof) turns translucent, whatever `wall_fade`
// says and with the see-through button off, and is itself again afterwards. The ball is `BALL` times as wide as the
// device's largest side. The scene keeps its own materials: the clear copies
// are put on just for drawing (`on` / `off` around each render), so nothing that changes a material has to know about them.
import { boxSeen, hitsOf } from './seenfar.js';

const CLEAR = 0.14, BALL = 3;
// where the ball is looked at: its middle and three rings, out to its edge
const SPOTS = [[0, 0], ...[0.34, 0.67, 0.98].flatMap((r, i) => Array.from({ length: 8 * (i + 1) }, (_, k) => { const a = k / (8 * (i + 1)) * Math.PI * 2; return [r * Math.cos(a), r * Math.sin(a)]; }))];


export class Veil {
  constructor(T, scene) { this.T = T; this.S = scene; this.units = new Map(); this.key = ''; }
  // what a mesh belongs to: its whole wall, door or piece turns clear, not only the part that was hit
  _groups() {
    if (this.of) return this.of; const S = this.S, of = this.of = new Map(), walls = new Map();
    const all = o => { const l = []; o?.traverse?.(m => { if (m.isMesh) l.push(m); }); return l; };
    S.scene.traverse(m => { const w = m.userData.wall; if (m.isMesh && w != null) (walls.get(w) || walls.set(w, []).get(w)).push(m); });
    for (const l of walls.values()) { const u = { meshes: l, wall: true }; for (const m of l) of.set(m, u); }
    for (const idx in S.fmov || {}) { const u = { meshes: (S.fmov[idx] || []).flatMap(all), idx: String(idx) }; for (const m of u.meshes) of.set(m, u); }
    for (const D of S.doors || []) { const u = { meshes: all(D.pivot && Object.values(S.lv).includes(D.pivot.parent) ? D.pivot : D.pivot?.parent), wall: true }; for (const m of u.meshes) if (!of.has(m)) of.set(m, u); }
    return of;
  }
  // the units in the way, from where the camera is going to be: what a ray to the ball meets before the ball's middle, when the
  // device is behind the side that is met (the wall it hangs on and the table it stands on are not in the way, nor are the top and the ends of that wall)
  _box(u) { return u.bb ||= u.meshes.reduce((a, m) => a.expandByObject(m), new this.T.Box3()); }
  _find(idx) {
    const S = this.S, T = this.T, ids = String(idx).split(','), L = (S.fpieces || []).filter(q => ids.includes(String(q.f.idx)) && q.bb && !q.bb.isEmpty()), out = new Set(); if (!L.length) return out;
    const of = this._groups(), g = S.goal, s = Math.sin(g.phi), C = new T.Vector3(g.target.x + g.radius * s * Math.sin(g.theta), g.target.y + g.radius * Math.cos(g.phi), g.target.z + g.radius * s * Math.cos(g.theta));
    const cand = [], see = o => { if (!o.visible) return; if (o.isMesh && !ids.includes(of.get(o)?.idx) && !ids.includes(String(o.userData.furn))) { const m = [o.material].flat()[0]; if (m && m.visible !== false && m.opacity > 0.15 && m.blending !== T.AdditiveBlending) cand.push(o); } for (const c of o.children) see(c); }; see(S.scene);
    const V = () => new T.Vector3(), ray = new T.Raycaster(), p = V(), d = V(), e = V(), nrm = V(), size = V(), mid = V(), fwd = V(), right = V(), up = V();
    const near = new T.Box3(), meets = far => { // the units a ray meets on its way, the device behind them
      const us = new Set(); ray.far = far; if (!(far > 0)) return us;
      for (const h of cand.flatMap(m => hitsOf(T, m, ray))) { if (!h.face) continue; nrm.copy(h.face.normal).transformDirection(h.object.matrixWorld); if (nrm.dot(ray.ray.direction) > 0) nrm.negate(); if (nrm.dot(e.subVectors(mid, h.point)) < -0.02) { const u = of.get(h.object) || of.set(h.object, { meshes: [h.object], wall: !!h.object.userData.shell }).get(h.object); if (!(u.wall && this._box(u).intersectsBox(near) && (nrm.y > 0.5 || (u.bb.max.x - u.bb.min.x > u.bb.max.z - u.bb.min.z ? Math.abs(nrm.x) : Math.abs(nrm.z)) > 0.7))) us.add(u); } }
      return us;
    };
    for (const q of L) {
      const bb = boxSeen(S, q);
      near.copy(bb).expandByScalar(0.03); bb.getCenter(mid); bb.getSize(size); const R = Math.max(size.x, size.y, size.z) * BALL / 2, n = new Map(), own = new Map(), fr = [0.1, 0.5, 0.9]; fwd.subVectors(mid, C).normalize(); right.crossVectors(fwd, Math.abs(fwd.y) > 0.99 ? up.set(0, 0, 1) : up.set(0, 1, 0)).normalize(); up.crossVectors(right, fwd);
      for (const [x, y] of SPOTS) { p.copy(mid).addScaledVector(right, x * R).addScaledVector(up, y * R); d.subVectors(p, C); const far = d.length(); ray.set(C, d.normalize()); for (const u of meets(far - 0.01)) n.set(u, (n.get(u) || 0) + 1); }
      for (const x of fr) for (const y of fr) for (const z of fr) {
        p.set(bb.min.x + size.x * x, bb.min.y + size.y * y, bb.min.z + size.z * z); d.subVectors(p, C).normalize(); ray.set(C, d);
        const at = ray.ray.intersectBox(bb, e), far = (at ? C.distanceTo(at) : C.distanceTo(p)) - 0.01; for (const u of meets(far)) { own.set(u, (own.get(u) || 0) + 1); n.set(u, (n.get(u) || 0) + 1); }
      }
      for (const [u, k] of n) { // what it stands on or in (a kitchen unit round an oven) only when it hides most of the device
        const b = u.idx != null && (S.fpieces.find(q => String(q.f.idx) === u.idx)?.bb || this._box(u));
        if (b && b.intersectsBox(near) ? (own.get(u) || 0) >= 14 : k >= 2) out.add(u);
      }
    }
    return out;
  }
  // each frame: who is in the way now, and each one's way there or back (returns how much is still changing)
  step(k) {
    const S = this.S, F = S._foc, on = F && F.back.level === S.level && !S.rooms[F.idx], g = S.goal, now = performance.now();
    const key = on ? [F.idx, g.theta, g.phi, g.radius, g.target.x, g.target.y, g.target.z].map(v => (typeof v === 'number' ? v.toFixed(2) : v)).join() + (S.doors || []).map(D => (D.a || 0).toFixed(1)).join() : '';
    let mv = 0;
    if (key !== this.key) {
      if (key && now - (this.t || 0) < 120) mv += 0.01; // the view is being turned: a few times a second
      else { this.key = key; this.t = now; const L = on ? this._find(F.idx) : new Set(); for (const u of L) if (!this.units.has(u)) this.units.set(u, { f: 0 }); for (const [u, v] of this.units) v.goal = L.has(u) ? 1 : 0; }
    }
    for (const [u, v] of this.units) {
      const d = v.goal - v.f, was = v.f > 0.4; if (!d) continue;
      if (Math.abs(d) < 0.01) v.f = v.goal; else { v.f += d * k; mv += Math.abs(d); }
      if (was !== v.f > 0.4) S.renderer.shadowMap.needsUpdate = true;
      if (!v.f && !v.goal) { for (const c of v.copies?.values() || []) c.dispose(); this.units.delete(u); mv += 0.01; }
    }
    return mv;
  }
  on() {
    if (!this.units.size) return; this.held = [];
    for (const [u, v] of this.units) {
      if (!v.f) continue; const op = 1 + (CLEAR - 1) * v.f, copies = v.copies ||= new Map();
      const clear = m => {
        let c = copies.get(m); if (!c) { c = m.clone(); c.transparent = true; copies.set(m, c); }
        if (m.color) c.color.copy(m.color); if (m.emissive) { c.emissive.copy(m.emissive); c.emissiveIntensity = m.emissiveIntensity; }
        c.map = m.map ?? null; c.opacity = Math.min(m.opacity, op); c.depthWrite = m.depthWrite && op > 0.6; return c;
      };
      for (const m of u.meshes) { this.held.push([m, m.material, m.castShadow]); m.material = Array.isArray(m.material) ? m.material.map(clear) : clear(m.material); if (v.f > 0.4) m.castShadow = false; }
    }
  }
  off() { for (const [m, mat, cast] of (this.held || []).reverse()) { m.material = mat; m.castShadow = cast; } this.held = null; }
  // is this mesh seen through now: a tap goes through it too
  clear(o) { if (!this.units.size) return false; const v = this.units.get(this.of?.get(o)); return !!v && v.goal === 1; }
}
