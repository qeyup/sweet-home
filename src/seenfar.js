// The devices of the other floors that are in sight from the shown one: under an upper floor or a roof (`floors_below`) the house
// stands whole, with its garden, its street and its rooms behind the windows, and what is seen of it can be tapped without going to its floor.
// The lower floors are drawn as copies (floorsbelow.js), so what a ray meets is told from the pieces themselves, moved to where they are drawn.

// how far below its own height floor `l` is drawn now, or null when it isn't
export function dropOf(S, l) {
  const base = S._base(); if (l === S.level || l === base) return 0; const L = S.below?.levels || [], d = L.indexOf(base) - L.indexOf(l);
  return S.below && S._belowOn() && L.includes(l) && d > 0 ? d * S.below.height : null;
}
// the meshes of a piece that are drawn now (a parked car's only while it is there), and how far below them the ones drawn are
const live = (m, top) => { for (let n = m; n && n !== top; n = n.parent) if (!n.visible) return false; return true; };
function drawn(S, P, d) {
  const L = d ? S.below.copies[P.f.idx] || [] : [], own = []; for (const o of L) o.traverse(m => { if (m.isMesh && m.userData.furn != null && live(m, o.parent)) own.push(m); });
  return L.length ? { list: own, d: 0 } : { list: [...P.meshes, ...(P.extra || [])].filter(m => live(m, S.lv[P.f.level ?? 0])), d };
}
const boxOf = (S, l) => l.reduce((b, m) => { m.updateWorldMatrix(true, false); return b.expandByObject(m); }, new S.T.Box3());
// the box of a piece where it is seen now (a ceiling camera's copy hangs higher than the piece itself)
export function boxSeen(S, P) {
  const d = dropOf(S, P.f.level ?? 0); if (!d) return P.bb; const D = drawn(S, P, d), l = D.list.filter(m => !m.userData.extra);
  return D.d || !l.length ? P.bb.clone().translate(new S.T.Vector3(0, -d, 0)) : boxOf(S, l);
}
// what a ray meets of a mesh, also of the lower floors' ones: they take no taps themselves (their own `raycast` does nothing)
export const hitsOf = (T, m, r) => { const l = []; (m.isInstancedMesh ? T.InstancedMesh : T.Mesh).prototype.raycast.call(m, r, l); return l; };
const cast = (S, m, r) => hitsOf(S.T, m, r).reduce((d, h) => Math.min(d, h.distance), Infinity);
// how far along the ray a piece is met (Infinity: not at all); its parts are given, as `drawn` tells them
const meets = (S, D, ray) => { const r = new S.T.Raycaster(); r.ray.copy(ray.ray); r.ray.origin.y += D.d; return D.list.reduce((d, m) => Math.min(d, cast(S, m, r)), Infinity); };
// does nothing solid stand before that point of the ray? Glass and what is seen through hide nothing
function free(S, ray, idx, near) {
  const T = S.T, see = o => !o.visible || (!(o.isMesh && o.userData.furn !== idx && !S.veil?.clear(o) && [o.material].flat().some(m => m.visible !== false && !(m.transparent && m.opacity < 0.9) && m.blending !== T.AdditiveBlending) && cast(S, o, ray) < near - 0.03) && o.children.every(see));
  return see(S.scene);
}
const far = S => (S.fpieces || []).filter(P => (P.f.level ?? 0) !== S.level && P.bb && !P.bb.isEmpty() && dropOf(S, P.f.level ?? 0) != null);
// the device of another floor that a ray from the camera meets first (its index), or null
export function seenFar(S, ray) {
  let best = null, near = Infinity;
  for (const P of far(S)) { const at = meets(S, drawn(S, P, dropOf(S, P.f.level ?? 0)), ray); if (at < near) { near = at; best = P.f.idx; } }
  return best != null && free(S, ray, best, near) ? best : null;
}
// The balls of those devices: only the ones in sight have one. Worked out a ray at a time (each `next()`), a few in each frame,
// again whenever the view changes: `P.far` is where the ball of `P` goes, or null
const BESIDE = 0.4; // m
export function* findBalls(S) {
  const V = S.T.Vector3, ray = new S.T.Raycaster(), p = new V(), c = new V(), up = 0.15;
  for (const P of far(S)) {
    if (!P.el) continue; const d = dropOf(S, P.f.level ?? 0), D = drawn(S, P, d), bb = boxSeen(S, P), low = new V(0, -D.d, 0), mid = m => boxOf(S, [m]).translate(low).getCenter(new V());
    // over it; with that place hidden (a floor under a skylight), on what is seen of it
    const top = P.spot ? new V(P.spot[0], P.spot[1] - d, P.spot[2]) : new V((bb.min.x + bb.max.x) / 2, bb.max.y + up, (bb.min.z + bb.max.z) / 2);
    if ([top, bb.getCenter(new V())].every(q => { c.copy(q).project(S.cam); return c.z > 1 || Math.abs(c.x) > 1.2 || Math.abs(c.y) > 1.2; })) { P.far = null; continue; } // out of the picture
    ray.setFromCamera(p.copy(top).project(S.cam), S.cam);
    const open = free(S, ray, P.f.idx, ray.ray.origin.distanceTo(top)), big = D.list.map(m => [m, m.geometry.boundingSphere?.radius || 0]).sort((a, b) => b[1] - a[1]).slice(0, 12).map(q => q[0]); yield;
    const spots = [...[...(P.extra ? D.list.filter(m => m.userData.extra) : []), ...big].map(mid), ...[0.5, 0.2, 0.8].flatMap(x => (x === 0.5 ? [[0.5, 0.5]] : [[0.2, 0.2], [0.8, 0.8], [0.2, 0.8], [0.8, 0.2]]).map(([y, z]) => new V(bb.min.x + (bb.max.x - bb.min.x) * x, bb.min.y + (bb.max.y - bb.min.y) * y, bb.min.z + (bb.max.z - bb.min.z) * z)))];
    let best = null; for (const q of spots) {
      ray.setFromCamera(p.copy(q).project(S.cam), S.cam); const at = meets(S, D, ray);
      if (at < Infinity && free(S, ray, P.f.idx, at)) { const h = ray.ray.at(at, new V()); if (!best || h.distanceTo(top) < best.distanceTo(top)) best = h; if (open) break; } yield;
    }
    // outside, one just behind an edge (a camera under the upper floor, seen from above) has its ball too: the air beside it is in sight
    if (!best && S.rooms[P.f.room]?.r.outdoor) for (const o of [[0, -1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]]) {
      const q = bb.getCenter(new V()).add(new V(...o).multiply(bb.getSize(new V()).multiplyScalar(0.5).addScalar(BESIDE))); ray.setFromCamera(p.copy(q).project(S.cam), S.cam);
      if (free(S, ray, P.f.idx, ray.ray.origin.distanceTo(q))) { best = bb.getCenter(new V()); break; } yield;
    }
    P.far = best && (open ? top : best);
  }
}
