// The devices of the other floors that are in sight from the shown one: under an upper floor or a roof (`floors_below`) the house
// stands whole, with its garden, its street and its rooms behind the windows, and what is seen of it can be tapped without going to its floor.
// The lower floors are drawn as copies (floorsbelow.js), so what a ray meets is told from the pieces themselves, moved to where they are drawn.

// how far below its own height floor `l` is drawn now, or null when it isn't
export function dropOf(S, l) {
  const base = S._base(); if (l === S.level || l === base) return 0; const L = S.below?.levels || [], d = L.indexOf(base) - L.indexOf(l);
  return S.below && S._belowOn() && L.includes(l) && d > 0 ? d * S.below.height : null;
}
const drawn = (S, idx) => (S.below?.copies[idx] || []).flatMap(o => { const l = []; o.traverse(m => { if (m.isMesh && m.userData.furn != null) l.push(m); }); return l; });
// the box of a piece where it is seen now (a ceiling camera's copy hangs higher than the piece itself)
export function boxSeen(S, P) {
  const d = dropOf(S, P.f.level ?? 0); if (!d) return P.bb; const l = drawn(S, P.f.idx); if (!l.length) return P.bb.clone().translate(new S.T.Vector3(0, -d, 0));
  return l.reduce((b, m) => { m.updateWorldMatrix(true, false); return b.expandByObject(m); }, new S.T.Box3());
}
// the device of another floor that a ray from the camera meets first (its index), or null: glass and what is seen through don't hide it
export function seenFar(S, ray) {
  const T = S.T, cast = (m, r) => { const l = []; (m.isInstancedMesh ? T.InstancedMesh : T.Mesh).prototype.raycast.call(m, r, l); return l.reduce((d, h) => Math.min(d, h.distance), Infinity); }; // the copies take no taps themselves
  let best = null, near = Infinity; const low = new T.Raycaster();
  for (const P of S.fpieces || []) {
    const l = P.f.level ?? 0, d = l === S.level ? null : dropOf(S, l); if (d == null || !P.bb || P.bb.isEmpty() || !ray.ray.intersectsBox(boxSeen(S, P))) continue;
    const own = d ? drawn(S, P.f.idx) : []; low.ray.copy(ray.ray); if (!own.length) low.ray.origin.y += d;
    for (const m of own.length ? own : P.meshes) { const at = cast(m, low); if (at < near) { near = at; best = P.f.idx; } }
  }
  if (best == null) return null; let free = true;
  const see = o => {
    if (!free || !o.visible) return;
    if (o.isMesh && o.userData.furn !== best && !S.veil?.clear(o) && [o.material].flat().some(m => m.visible !== false && !(m.transparent && m.opacity < 0.9) && m.blending !== T.AdditiveBlending) && cast(o, ray) < near - 0.03) free = false;
    for (const c of o.children) see(c);
  };
  see(S.scene); return free ? best : null;
}
