// The device the camera is on is always seen: while the 3D view is focused on a digital twin, whatever stands between the
// camera and it (a wall, a door, a piece of furniture, another device, a roof) turns almost clear, whatever `wall_fade` says
// and with the see-through button off, and is itself again afterwards. The scene keeps its own materials: the clear copies are
// put on just for drawing (`on` / `off` around each render), so nothing that changes a material has to know about them.
const CLEAR = 0.1;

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
  // the units in the way, from where the camera is going to be: what covers the device, and the walls and doors that stand between
  // both and fill part of the window, though the device shows over or beside them
  _find(idx) {
    const S = this.S, T = this.T, ids = String(idx).split(','), L = (S.fpieces || []).filter(q => ids.includes(String(q.f.idx)) && q.bb && !q.bb.isEmpty()), out = new Set(); if (!L.length) return out;
    const of = this._groups(), g = S.goal, s = Math.sin(g.phi), C = new T.Vector3(g.target.x + g.radius * s * Math.sin(g.theta), g.target.y + g.radius * Math.cos(g.phi), g.target.z + g.radius * s * Math.cos(g.theta));
    const cand = [], see = o => { if (!o.visible) return; if (o.isMesh && !ids.includes(of.get(o)?.idx)) { const m = [o.material].flat()[0]; if (m && m.visible !== false && m.opacity > 0.15 && m.blending !== T.AdditiveBlending) cand.push(o); } for (const c of o.children) see(c); }; see(S.scene);
    const ray = new T.Raycaster(), p = new T.Vector3(), d = new T.Vector3(), e = new T.Vector3(), size = new T.Vector3();
    for (const { bb } of L) {
      const n = new Map(), fr = [0.1, 0.5, 0.9]; bb.getSize(size);
      for (const x of fr) for (const y of fr) for (const z of fr) {
        p.set(bb.min.x + size.x * x, bb.min.y + size.y * y, bb.min.z + size.z * z); d.subVectors(p, C).normalize(); ray.set(C, d);
        const at = ray.ray.intersectBox(bb, e); ray.far = (at ? C.distanceTo(at) : C.distanceTo(p)) - 0.01; if (!(ray.far > 0)) continue;
        for (const u of new Set(ray.intersectObjects(cand, false).map(h => of.get(h.object) || of.set(h.object, { meshes: [h.object] }).get(h.object)))) n.set(u, (n.get(u) || 0) + 1);
      }
      for (const [u, k] of n) { // what it stands on or in (a kitchen unit round an oven) only when it hides most of it
        const b = u.idx != null && S.fpieces.find(q => String(q.f.idx) === u.idx)?.bb || (u.idx != null ? u.bb ||= u.meshes.reduce((a, m) => a.expandByObject(m), new T.Box3()) : null);
        if (k >= (b?.intersectsBox(bb.clone().expandByScalar(0.03)) ? 14 : 3)) out.add(u);
      }
    }
    if (S._base() !== S.level) return out; // the roof is closed: the walls under it are the house itself
    const cam = S.cam.clone(), box = S._foc?.box || { b: -1 }, q = new T.Vector3(), nrm = new T.Vector3(), xy = new T.Vector2(), n = new Map(), N = 9, near = cand.filter(m => of.get(m)?.wall && this._inside(m, S.lv[S.level]));
    cam.position.copy(C); cam.lookAt(g.target); cam.updateMatrixWorld(); const mid = L.reduce((b, x) => b.union(x.bb), new T.Box3()).getCenter(new T.Vector3()); ray.far = Infinity;
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
      ray.setFromCamera(xy.set(-0.95 + 1.9 * i / (N - 1), box.b + (0.95 - box.b) * j / (N - 1)), cam); const us = new Set();
      for (const h of ray.intersectObjects(near, false)) { nrm.copy(h.face.normal).transformDirection(h.object.matrixWorld); if (Math.abs(nrm.y) < 0.5 && nrm.dot(q.subVectors(mid, h.point)) < -0.1) us.add(of.get(h.object)); } // the device is behind the side that is seen
      for (const u of us) n.set(u, (n.get(u) || 0) + 1);
    }
    for (const [u, k] of n) if (k >= 3) out.add(u);
    return out;
  }
  _inside(m, top) { for (let o = m; o; o = o.parent) if (o === top) return true; return false; }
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
}
