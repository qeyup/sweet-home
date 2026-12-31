/*
 * Sweet Home — the floors under the shown one (`floors_below: true`): each lower floor as a closed house at its real
 * height, with its outer walls, windows (its rooms show through them), outside doors and garden, so an upper floor sits on the house instead of floating.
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

// the point beside the middle of a line on the plan, `d` metres to one side
const side = ([x1, z1, x2, z2], d) => { const len = Math.hypot(x2 - x1, z2 - z1) || 1; return [(x1 + x2) / 2 - (z2 - z1) / len * d, (z1 + z2) / 2 + (x2 - x1) / len * d]; };
// many plain wall pieces [line, from height, to height, thickness, [moved x, z]] as one mesh: drawn in one go
function boxes(T, S, list, mat) {
  const pos = [], nor = [];
  for (const [[x1, z1, x2, z2], y0, y1, t, [ox, oz]] of list) {
    const len = Math.hypot(x2 - x1, z2 - z1); if (len < 0.01 || y1 - y0 < 0.01) continue;
    const b = new T.BoxGeometry(len, y1 - y0, t).toNonIndexed(), [cx, cz] = S.w((x1 + x2) / 2 + ox, (z1 + z2) / 2 + oz); b.rotateY(-Math.atan2(z2 - z1, x2 - x1)); b.translate(cx, (y0 + y1) / 2, cz);
    for (const v of b.attributes.position.array) pos.push(v); for (const v of b.attributes.normal.array) nor.push(v); b.dispose();
  }
  if (!pos.length) return null;
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); return new T.Mesh(g, mat);
}

// pieces as they stand, as one mesh per material (the piece's own, so it keeps its colours): drawn in a few goes. Nothing smaller than 6 cm.
function baked(T, list) {
  const by = new Map(), v = new T.Vector3(), nm = new T.Matrix4(), out = [];
  const add = m => {
    if (!m.visible) return; for (const c of m.children) add(c);
    if (!m.isMesh || m.isInstancedMesh || Array.isArray(m.material) || m.material.visible === false || !m.geometry.attributes.normal) return;
    if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere(); m.updateWorldMatrix(true, false);
    if (m.geometry.boundingSphere.radius * m.matrixWorld.getMaxScaleOnAxis() < 0.03) return;
    const key = m.material.userData.key || m.material; let B = by.get(key); if (!B) by.set(key, B = { mat: m.material, pos: [], nor: [], uv: [] });
    const { position: P, normal: N, uv: U } = m.geometry.attributes, I = m.geometry.index, n = I ? I.count : P.count; nm.copy(m.matrixWorld).invert().transpose();
    for (let i = 0; i < n; i++) { const k = I ? I.getX(i) : i; v.fromBufferAttribute(P, k).applyMatrix4(m.matrixWorld); B.pos.push(v.x, v.y, v.z); v.fromBufferAttribute(N, k).transformDirection(nm); B.nor.push(v.x, v.y, v.z); B.uv.push(U ? U.getX(k) : 0, U ? U.getY(k) : 0); }
  };
  list.forEach(add);
  for (const { mat, ...B } of by.values()) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(B.pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(B.nor, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(B.uv, 2)); out.push(new T.Mesh(g, mat)); }
  return out;
}

// Returns { shells: {level: group}, skirts: {level: group}, height, copies: {piece: its copies} }. A shell stands from its floor up to the next one;
// a skirt closes the gap under an upper floor that sticks out over the one below.
export function buildBelow(S, { rooms, walls, doors, furn, height, leans = [] }) {
  const T = S.T, levels = [...new Set(rooms.map(r => r.level ?? 0))].sort((a, b) => a - b), shells = {}, skirts = {}, copies = {}, SLAB = 0.3, brim = S.ghostOp != null ? -0.02 : 0; // under walls that turn clear its top shows: just below the floor's
  const wall = S.facade || new T.MeshStandardMaterial({ color: 0xf3eee6, roughness: 0.9 }), roof = new T.MeshStandardMaterial({ color: 0x9a948b, roughness: 0.95, side: T.DoubleSide });
  const pane = new T.MeshPhysicalMaterial({ color: 0x9ad7ff, transparent: true, opacity: 0.2, roughness: 0.05, metalness: 0.1, emissive: 0x1d4ed8, emissiveIntensity: 0.12, depthWrite: false }), frame = S.winMat, plaster = new T.MeshStandardMaterial({ color: 0xf3eee6, roughness: 0.9 });
  const wells = l => furn.filter(f => f.type === 'stairs' && f.well && (rooms.find(r => r.id === f.room)?.level ?? 0) === l).map(f => f.well);
  const put = (g, m, cast = true) => { m.castShadow = cast; m.receiveShadow = true; m.raycast = () => {}; g.add(m); return m; };
  const box = (g, mat, [x1, z1, x2, z2], y0, y1, t, over = 0, [ox, oz] = [0, 0], meets = null) => {
    if (y1 - y0 < 0.01) return; const len = Math.hypot(x2 - x1, z2 - z1), b = meets ? wallSolid(T, wallOutline([x1, z1, x2, z2], t, meets, { free: over / 2 }), y1 - y0) : new T.BoxGeometry(len + over, y1 - y0, t), m = put(g, new T.Mesh(b, mat)), [cx, cz] = S.w((x1 + x2) / 2 + ox, (z1 + z2) / 2 + oz);
    m.position.set(cx, (y0 + y1) / 2, cz); m.rotation.y = -Math.atan2(z2 - z1, x2 - x1);
    m.userData.shell = mat === wall; if (mat === S.facade) metreUV(b, y1 - y0, ((x1 + x2) * (x2 - x1) + (z1 + z2) * (z2 - z1)) / 2 / (len || 1), y0);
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
      const g = skirts[l] = new T.Group(); outside.forEach(([q], k) => box(g, wall, q, -SLAB, brim, 0.224, 0.22, at0, joins[k])); for (const [, s] of gates) box(g, wall, s, -SLAB, brim, 0.22);
      lid(g, l, -SLAB, wells(l));
    }
    if (i === levels.length - 1) return;
    const g = shells[l] = new T.Group(), foot = Math.min(low, i ? brim : 0), full = height - 0.05, own = leans.filter(L => L.level === l);
    // inside, seen through the windows: plastered walls, the walls between the rooms, the floors and the furniture
    const under = height - 0.08, eaveOf = q => Math.min(under, ...own.filter(L => [0, 2].every(k => q[k] > L.box[0] - 0.1 && q[k] < L.box[2] + 0.1 && q[k + 1] > L.box[1] - 0.1 && q[k + 1] < L.box[3] + 0.3)).map(L => L.eave - 0.02));
    const rough = [], line = (q, [ox, oz], y0, y1) => rough.push([q, y0, Math.min(y1, eaveOf(q)), 0.02, [-ox * 0.12, -oz * 0.12]]);
    const isOut = new Set(outside.map(([q]) => q)), inDoors = here.filter(r => !r.outdoor);
    for (const q of walls) if ((q[5] ?? 0) === l && (!q[4] || q[4] === 'w') && !q[6] && !isOut.has(q) && inDoors.some(r => inRoom(r, ...side(q, 0.3)) || inRoom(r, ...side(q, -0.3)))) rough.push([q, 0, eaveOf(q), 0.12, at0]);
    for (const d of doors) if ((d.level ?? 0) === l && !d.gate && !gates.some(([o]) => o === d)) { const q = [d.x, d.z, d.x + d.vx * d.w, d.z + d.vz * d.w]; rough.push([q, 2.05, eaveOf(q), 0.12, at0]); }
    for (const [k, [q, out]] of outside.entries()) {
      const lean = own.find(L => [0, 2].every(k => q[k] > L.box[0] - 0.1 && q[k] < L.box[2] + 0.1 && q[k + 1] > L.box[1] - 0.1 && q[k + 1] < L.box[3] + 0.3)), top = lean ? lean.eave : full; // under a lean-to roof the walls end at its eave
      const opt = q[4] === 'win' ? q[6] : null, o = [out[0] * 0.02, out[1] * 0.02];
      if (q[4] !== 'win') { box(g, wall, q, foot, top, 0.22, 0.22, at0, joins[k]); line(q, out, 0, top); continue; }
      const s = opt?.sill === 0 ? 0 : opt?.sill ?? 0.9, t = Math.min(top - 0.2, Math.max(s + 0.4, opt?.top ?? 2.1)), [x1, z1, x2, z2] = q, len = Math.hypot(x2 - x1, z2 - z1), ux = (x2 - x1) / len, uz = (z2 - z1) / len;
      box(g, wall, q, foot, s, 0.22, 0, at0, joins[k]); box(g, wall, q, t, top, 0.22, 0, at0, joins[k]); box(g, pane, q, s, t, 0.04); line(q, out, 0, s); line(q, out, t, top);
      box(g, frame, q, s, s + 0.08, 0.2, 0, o); box(g, frame, q, t - 0.08, t, 0.2, 0, o);
      const n = Math.max(1, Math.round(len / 1.1)); for (let k = 0; k <= n; k++) { const c = 0.035 + (len - 0.07) * k / n; box(g, frame, [x1 + ux * (c - 0.035), z1 + uz * (c - 0.035), x1 + ux * (c + 0.035), z1 + uz * (c + 0.035)], s, t, 0.19, 0, o); }
    }
    for (const [d, s, out] of gates) {
      line(s, out, 2.05, full);
      if (d.style) { // a glass door: a pane in its frame
        const m = d.color != null ? S._doorMat(d, 0.5, 0) : frame, [x1, z1, x2, z2] = s, kx = (x2 - x1) / d.w * 0.08, kz = (z2 - z1) / d.w * 0.08;
        box(g, pane, s, 0, 2.05, 0.06); box(g, m, s, 0, 0.12, 0.16); box(g, m, s, 1.95, 2.05, 0.16); box(g, m, [x1, z1, x1 + kx, z1 + kz], 0, 2.05, 0.16); box(g, m, [x2 - kx, z2 - kz, x2, z2], 0, 2.05, 0.16);
      } else if (d.garage) box(g, S._doorMat(d, 0.5, 0), s, 0, 2.05, 0.08);
      else { const D = S._woodDoor(d, S._doorMat(d, 0.5, 0), null, 2.05, 0.22), [px, pz] = S.w(d.x, d.z); D.position.set(px, 0, pz); D.rotation.y = -Math.atan2(d.vz, d.vx); D.traverse(m => { m.raycast = () => {}; }); g.add(D); }
      box(g, wall, s, 2.05, full, 0.22); box(g, wall, s, foot, 0, 0.22); }
    { const m = boxes(T, S, rough, plaster); if (m) put(g, m, false); }
    lid(g, l, height - 0.06, [...wells(levels[i + 1]), ...own.map(L => L.box)]);
    for (const L of own) g.add(buildLean(T, L, (x, z) => S.w(x, z), L.tint, wall));
    const still = []; // the furniture inside, which only shows through the windows
    // the garden and the rooms as they are drawn on their own floor
    const copy = o => { const c = o.clone(true); c.traverse(m => { m.raycast = () => {}; if (m.userData.uv) m.geometry = m.geometry.clone(); if (m.userData.ceil != null) m.position.y += m.userData.lift = height - SLAB - o.position.y - m.userData.ceil; }); g.add(c); if (o.userData.live) (S.twins ||= []).push([o, c]); return c; };
    for (const r of here) { const R = S.rooms[r.id]; for (const m of R.floors || []) { const c = m.clone(); c.position.y += r.elev || 0; c.raycast = () => {}; g.add(c); } }
    for (const m of S.yard?.[l] || []) copy(m);
    for (const f of furn) if (f.type !== 'floorheat') { const r = here.find(q => q.id === f.room); if (r) for (const o of S.fmov[f.idx] || []) if (r.outdoor || o.userData.live) (copies[f.idx] ||= []).push(copy(o)); else still.push(o); }
    for (const m of baked(T, still)) put(g, m, false);
    for (const D of S.doors) if (D.d.gate && (D.d.level ?? 0) === l) copy(D.pivot.parent === S.lv[l] ? D.pivot : D.pivot.parent);
  });
  for (const g of [...Object.values(shells), ...Object.values(skirts)]) { g.visible = false; S.scene.add(g); }
  return { shells, skirts, levels, height, copies };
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
