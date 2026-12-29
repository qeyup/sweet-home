/*
 * Sweet Home — the floors under the shown one (`floors_below: true`): each lower floor as a closed house at its real
 * height, with its outer walls, windows, outside doors and garden, so an upper floor sits on the house instead of floating.
 * outerSide / lidParts are pure; buildBelow gets the scene.
 */
import { clipBox, inPoly } from './model.js';
import { buildLean } from './roofart.js';
import { metreUV } from './facade.js';
import { wallMeets, wallOutline, wallSolid } from './walljoin.js';

const inRoom = (r, x, z) => (r.poly ? inPoly(x, z, r.poly) : r.rects.some(([a, b, c, d]) => x > a && x < c && z > b && z < d));
// which way the outside is from a line on the plan: [x, z] of length 1, or null (rooms on both sides, or none)
export function outerSide(rooms, x1, z1, x2, z2) {
  const len = Math.hypot(x2 - x1, z2 - z1) || 1, nx = -(z2 - z1) / len, nz = (x2 - x1) / len, mx = (x1 + x2) / 2, mz = (z1 + z2) / 2;
  const at = s => rooms.some(r => !r.outdoor && inRoom(r, mx + s * nx * 0.3, mz + s * nz * 0.3)), a = at(1), b = at(-1);
  return a === b ? null : a ? [-nx, -nz] : [nx, nz];
}
// a room's outline without the stairwells `wells` of the floor above: a list of outlines
export function lidParts(r, wells = []) {
  let parts = r.poly ? [r.poly] : r.rects.map(([a, b, c, d]) => [[a, b], [c, b], [c, d], [a, d]]);
  const I = 1e4;
  for (const [x0, z0, x1, z1] of wells) parts = parts.flatMap(P => [[-I, -I, x0, I], [x1, -I, I, I], [x0, -I, x1, z0], [x0, z1, x1, I]].map(b => clipBox(P, b)).filter(q => q.length > 2 && Math.abs(q.reduce((s, [a, b2], i) => { const [c, d] = q[(i + 1) % q.length]; return s + a * d - c * b2; }, 0)) > 1e-4));
  return parts;
}

// Returns { shells: {level: group}, skirts: {level: group}, height }. A shell stands from its floor up to the next one;
// a skirt closes the gap under an upper floor that sticks out over the one below.
export function buildBelow(S, { rooms, walls, doors, furn, height, leans = [] }) {
  const T = S.T, levels = [...new Set(rooms.map(r => r.level ?? 0))].sort((a, b) => a - b), shells = {}, skirts = {}, SLAB = 0.3;
  const wall = S.facade || new T.MeshStandardMaterial({ color: 0xf3eee6, roughness: 0.9 }), roof = new T.MeshStandardMaterial({ color: 0x9a948b, roughness: 0.95, side: T.DoubleSide });
  const pane = new T.MeshStandardMaterial({ color: 0x3d5878, roughness: 0.25, metalness: 0.2 }), frame = S.winMat;
  const wells = l => furn.filter(f => f.type === 'stairs' && f.well && (rooms.find(r => r.id === f.room)?.level ?? 0) === l).map(f => f.well);
  const put = (g, m, cast = true) => { m.castShadow = cast; m.receiveShadow = true; m.raycast = () => {}; g.add(m); return m; };
  const box = (g, mat, [x1, z1, x2, z2], y0, y1, t, over = 0, [ox, oz] = [0, 0], meets = null) => {
    if (y1 - y0 < 0.01) return; const len = Math.hypot(x2 - x1, z2 - z1), b = meets ? wallSolid(T, wallOutline([x1, z1, x2, z2], t, meets, { free: over / 2 }), y1 - y0) : new T.BoxGeometry(len + over, y1 - y0, t), m = put(g, new T.Mesh(b, mat)), [cx, cz] = S.w((x1 + x2) / 2 + ox, (z1 + z2) / 2 + oz);
    m.position.set(cx, (y0 + y1) / 2, cz); m.rotation.y = -Math.atan2(z2 - z1, x2 - x1);
    if (mat === S.facade) metreUV(b, y1 - y0, ((x1 + x2) * (x2 - x1) + (z1 + z2) * (z2 - z1)) / 2 / (len || 1), y0);
  };
  const lid = (g, l, y, holes) => { for (const r of rooms) if ((r.level ?? 0) === l && !r.outdoor) for (const P of lidParts(r, holes)) {
    const m = put(g, new T.Mesh(new T.ShapeGeometry(new T.Shape(P.map(([x, z]) => { const [a, b] = S.w(x, z); return new T.Vector2(a, -b); }))), roof), false); m.rotation.x = -Math.PI / 2; m.position.y = y;
  } };
  levels.forEach((l, i) => {
    const here = rooms.filter(r => (r.level ?? 0) === l), low = S._low(l);
    const outside = walls.filter(q => (q[5] ?? 0) === l && (!q[4] || q[4] === 'w' || q[4] === 'win') && !(q[4] !== 'win' && q[6])).map(q => [q, outerSide(here, ...q)]).filter(q => q[1]);
    const gates = doors.filter(d => (d.level ?? 0) === l && !d.gate).map(d => [d, [d.x, d.z, d.x + d.vx * d.w, d.z + d.vz * d.w]]).map(([d, s]) => [d, s, outerSide(here, ...s)]).filter(q => q[2]);
    const joins = wallMeets(outside.map(([q]) => ({ q, t: 0.22 }))), at0 = [0, 0]; // where they meet, their ends are cut to fit
    if (i) { // under an upper floor: its slab, seen from outside
      const g = skirts[l] = new T.Group(); outside.forEach(([q], k) => box(g, wall, q, -SLAB, 0, 0.22, 0.22, at0, joins[k])); for (const [, s] of gates) box(g, wall, s, -SLAB, 0, 0.22);
      lid(g, l, -SLAB, wells(l));
    }
    if (i === levels.length - 1) return;
    const g = shells[l] = new T.Group(), foot = Math.min(low, 0), full = height - 0.05, own = leans.filter(L => L.level === l);
    for (const [k, [q, out]] of outside.entries()) {
      const lean = own.find(L => [0, 2].every(k => q[k] > L.box[0] - 0.1 && q[k] < L.box[2] + 0.1 && q[k + 1] > L.box[1] - 0.1 && q[k + 1] < L.box[3] + 0.3)), top = lean ? lean.eave : full; // under a lean-to roof the walls end at its eave
      const opt = q[4] === 'win' ? q[6] : null, o = [out[0] * 0.02, out[1] * 0.02];
      if (q[4] !== 'win') { box(g, wall, q, foot, top, 0.22, 0.22, at0, joins[k]); continue; }
      const s = opt?.sill === 0 ? 0 : opt?.sill ?? 0.9, t = Math.min(top - 0.2, Math.max(s + 0.4, opt?.top ?? 2.1)), [x1, z1, x2, z2] = q, len = Math.hypot(x2 - x1, z2 - z1), ux = (x2 - x1) / len, uz = (z2 - z1) / len;
      box(g, wall, q, foot, s, 0.22, 0, at0, joins[k]); box(g, wall, q, t, top, 0.22, 0, at0, joins[k]); box(g, pane, q, s, t, 0.08);
      box(g, frame, q, s, s + 0.08, 0.2, 0, o); box(g, frame, q, t - 0.08, t, 0.2, 0, o);
      const n = Math.max(1, Math.round(len / 1.1)); for (let k = 0; k <= n; k++) { const c = 0.035 + (len - 0.07) * k / n; box(g, frame, [x1 + ux * (c - 0.035), z1 + uz * (c - 0.035), x1 + ux * (c + 0.035), z1 + uz * (c + 0.035)], s, t, 0.19, 0, o); }
    }
    for (const [d, s] of gates) {
      if (d.style) { // a glass door: a pane in its frame
        const m = d.color != null ? S._doorMat(d, 0.5, 0) : frame, [x1, z1, x2, z2] = s, kx = (x2 - x1) / d.w * 0.08, kz = (z2 - z1) / d.w * 0.08;
        box(g, pane, s, 0, 2.05, 0.06); box(g, m, s, 0, 0.12, 0.16); box(g, m, s, 1.95, 2.05, 0.16); box(g, m, [x1, z1, x1 + kx, z1 + kz], 0, 2.05, 0.16); box(g, m, [x2 - kx, z2 - kz, x2, z2], 0, 2.05, 0.16);
      } else if (d.garage) box(g, S._doorMat(d, 0.5, 0), s, 0, 2.05, 0.08);
      else { const D = S._woodDoor(d, S._doorMat(d, 0.5, 0), null, 2.05, 0.22), [px, pz] = S.w(d.x, d.z); D.position.set(px, 0, pz); D.rotation.y = -Math.atan2(d.vz, d.vx); D.traverse(m => { m.raycast = () => {}; }); g.add(D); }
      box(g, wall, s, 2.05, full, 0.22); box(g, wall, s, foot, 0, 0.22); }
    lid(g, l, height - 0.06, [...wells(levels[i + 1]), ...own.map(L => L.box)]);
    for (const L of own) g.add(buildLean(T, L, (x, z) => S.w(x, z), L.tint, wall));
    // the garden as it is drawn on its own floor
    const copy = o => { const c = o.clone(true); c.traverse(m => { m.raycast = () => {}; if (m.userData.uv) m.geometry = m.geometry.clone(); }); g.add(c); if (o.userData.live) (S.twins ||= []).push([o, c]); };
    for (const r of here) if (r.outdoor) { const R = S.rooms[r.id]; for (const m of R.floors || []) { const c = m.clone(); c.position.y += r.elev || 0; c.raycast = () => {}; g.add(c); } }
    for (const m of S.yard?.[l] || []) copy(m);
    for (const f of furn) if (f.type !== 'floorheat' && here.some(r => r.outdoor && r.id === f.room)) for (const o of S.fmov[f.idx] || []) copy(o);
    for (const D of S.doors) if (D.d.gate && (D.d.level ?? 0) === l) copy(D.pivot.parent === S.lv[l] ? D.pivot : D.pivot.parent);
  });
  for (const g of [...Object.values(shells), ...Object.values(skirts)]) { g.visible = false; S.scene.add(g); }
  return { shells, skirts, levels, height };
}

// shows what lies under floor `l` (nothing when it is off or in the floor plan); returns how deep the house goes below it
export function showBelow(B, l, on) {
  if (!B) return 0;
  const at = B.levels.indexOf(l);
  B.levels.forEach((k, i) => {
    const y = -(at - i) * B.height, below = on && i < at;
    if (B.shells[k]) { B.shells[k].visible = below; B.shells[k].position.y = y; }
    if (B.skirts[k]) { B.skirts[k].visible = on && i <= at; B.skirts[k].position.y = y; }
  });
  return on ? Math.max(0, at) * B.height : 0;
}
