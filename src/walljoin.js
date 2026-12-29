/*
 * How walls meet: each wall is drawn as its own piece, and where two or more meet its end is cut to fit theirs, at any
 * angle, so nothing sticks out of a corner. Pure functions on plan lines [x1, z1, x2, z2] with a thickness.
 */
const NEAR = 0.02; // ends this close (metres) are the same corner

// how far along wall `a` (leaving the corner in direction a, half as thick as ha) its side `s` meets the facing side of
// the wall leaving in direction b (half as thick as hb): under 0 it goes on past the corner
function cutAt(a, ha, b, hb, s) {
  const cross = a[0] * b[1] - a[1] * b[0], dot = a[0] * b[0] + a[1] * b[1];
  if (Math.abs(cross) < 0.05) return 0; // one straight on from the other
  return Math.max(-3 * ha, s * (hb + dot * ha) / cross); // a very sharp corner is cut short
}

// segs: [{ q: [x1, z1, x2, z2], t }] of one floor → for each, what meets it at its start and its end: null (nothing: a
// free end) or the walls leaving that corner, [{ d: [dx, dz], t }], itself left out
export function wallMeets(segs) {
  const D = segs.map(({ q: [x1, z1, x2, z2] }) => { const l = Math.hypot(x2 - x1, z2 - z1) || 1; return { l, d: [(x2 - x1) / l, (z2 - z1) / l] }; });
  return segs.map(({ q }, i) => [0, 1].map(k => {
    const x = q[k * 2], z = q[k * 2 + 1], out = [];
    segs.forEach(({ q: p, t }, j) => {
      if (j === i || D[j].l < 1e-3) return; const [dx, dz] = D[j].d, back = [-dx, -dz];
      const s = Math.hypot(p[0] - x, p[1] - z) <= NEAR, e = Math.hypot(p[2] - x, p[3] - z) <= NEAR;
      if (s || e) { out.push({ d: s ? [dx, dz] : back, t }); return; }
      const m = (x - p[0]) * dx + (z - p[1]) * dz; // it ends against the side of a longer wall
      if (m > 0 && m < D[j].l && Math.abs((x - p[0]) * dz - (z - p[1]) * dx) <= NEAR) out.push({ d: [dx, dz], t }, { d: back, t });
    });
    return out.length ? out : null;
  }));
}

// the outline of a wall seen from above, in its own axes (x along it from its middle, z to its right-hand side), as
// points in order. `t`: the wall's thickness; `from`, `to`: the piece's sides across it (default: the whole wall);
// `free`: how far an end with nothing on it goes on
export function wallOutline([x1, z1, x2, z2], t, meets, { from = -t / 2, to = t / 2, free = t / 2 } = {}) {
  const len = Math.hypot(x2 - x1, z2 - z1) || 1, ux = (x2 - x1) / len, uz = (z2 - z1) / len;
  const end = (k, z) => { // where the line `z` across the wall stops at this end, measured into the wall
    const M = meets?.[k]; if (!M) return -free;
    const a = k ? [-ux, -uz] : [ux, uz], s = (z < 0 ? -1 : 1) * (k ? -1 : 1), h = Math.abs(z); // s: which side of `a` (1: the side of (-az, ax))
    if (M.some(m => a[0] * m.d[0] + a[1] * m.d[1] < -0.998)) return 0; // it goes straight on: whole, whatever ends against it (that one may be cut down lower)
    const turn = b => { const w = Math.atan2(a[0] * b[1] - a[1] * b[0], a[0] * b[0] + a[1] * b[1]) * s; return w <= 1e-3 ? w + 2 * Math.PI : w; }; // the first wall met going round on that side
    const n = M.reduce((p, m) => (p && turn(p.d) <= turn(m.d) ? p : m), null);
    return Math.min(len, cutAt(a, h, n.d, n.t / 2 + h - t / 2, s));
  };
  const a = [end(0, from), end(0, to)], b = [end(1, from), end(1, to)], H = len / 2;
  const mid = from < 0 && to > 0, P = [[a[0] - H, from], [H - b[0], from]]; // the corner itself is a point of the outline
  if (mid && meets?.[1]) P.push([H, 0]);
  P.push([H - b[1], to], [a[1] - H, to]);
  if (mid && meets?.[0]) P.push([-H, 0]);
  return P;
}

// an upright solid `h` high on that outline, centred on its height like a box
export function wallSolid(T, P, h) {
  const pos = [], nor = [], tri = (a, b, c, n) => { pos.push(...a, ...b, ...c); nor.push(...n, ...n, ...n); }, y = h / 2;
  const c = P.reduce((s, p) => [s[0] + p[0] / P.length, s[1] + p[1] / P.length], [0, 0]);
  P.forEach((p, i) => {
    const q = P[(i + 1) % P.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l < 1e-6) return;
    const n = [(q[1] - p[1]) / l, 0, -(q[0] - p[0]) / l]; // outwards: the outline runs from -z to +z at the +x end
    tri([p[0], -y, p[1]], [p[0], y, p[1]], [q[0], y, q[1]], n); tri([p[0], -y, p[1]], [q[0], y, q[1]], [q[0], -y, q[1]], n);
    tri([c[0], y, c[1]], [q[0], y, q[1]], [p[0], y, p[1]], [0, 1, 0]); tri([c[0], -y, c[1]], [p[0], -y, p[1]], [q[0], -y, q[1]], [0, -1, 0]);
  });
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(new Array(pos.length / 3 * 2).fill(0), 2));
  return g;
}

// How much a wall (`seg` [x1, z1, x2, z2], `top` high) stands in the way of a camera at `C` [x, y, z]: 0 not at all … 1. It
// does when a strip of floor behind it, as `inside(x, z)` tells, is hidden from there, or one of `spots` ({ x, y, z }).
export function wallHides([x1, z1, x2, z2], top, [cx, cy, cz], inside, spots = []) {
  const len = Math.hypot(x2 - x1, z2 - z1); if (len < 0.01) return 0;
  const nx = -(z2 - z1) / len, nz = (x2 - x1) / len, far = Math.abs((cx - x1) * nx + (cz - z1) * nz); let hid = 0;
  const deep = cy > top + 0.05 ? Math.min(3, far * top / (cy - top)) : 3; // how far behind it the floor is hidden
  if (far > 0.05) for (const s of [0.08, 0.3, 0.5, 0.7, 0.92]) {
    const px = x1 + (x2 - x1) * s, pz = z1 + (z2 - z1) * s;
    for (const d of [0.2, 0.6, 1.2, 2]) if (d < deep && inside(px + (px - cx) * d / far, pz + (pz - cz) * d / far)) { hid = Math.max(hid, deep - d + 0.2); break; }
  }
  for (const p of spots) { // the sight line to it crosses the wall below its top
    const a = (cx - x1) * nx + (cz - z1) * nz, b = (p.x - x1) * nx + (p.z - z1) * nz; if (a * b >= 0) continue;
    const u = a / (a - b), x = cx + (p.x - cx) * u, z = cz + (p.z - cz) * u, w = ((x - x1) * (x2 - x1) + (z - z1) * (z2 - z1)) / len; if (w > -0.05 && w < len + 0.05 && cy + (p.y - cy) * u < top) return 1;
  }
  return Math.min(1, Math.max(0, (hid - 0.2) / 0.2));
}

// The same for a piece of furniture, a box { x0, z0, x1, z1, y0, y1 }: 1 when it hides one of `spots`, or a good stretch of
// floor behind it (1.25 m deep or more, by a piece at least half a metre wide), else 0.
export function pieceHides(b, [cx, cy, cz], inside, spots = []) {
  const e = 0.02;
  for (const p of spots) {
    if (p.x > b.x0 && p.x < b.x1 && p.z > b.z0 && p.z < b.z1 && p.y > b.y0 && p.y < b.y1) continue; // it stands inside it
    let u0 = 0, u1 = 1; for (const [c, q, lo, hi] of [[cx, p.x, b.x0 + e, b.x1 - e], [cy, p.y, b.y0, b.y1 - e], [cz, p.z, b.z0 + e, b.z1 - e]]) {
      const d = q - c; if (Math.abs(d) < 1e-6) { if (c < lo || c > hi) u1 = -1; continue; }
      const s = (lo - c) / d, t = (hi - c) / d; u0 = Math.max(u0, Math.min(s, t)); u1 = Math.min(u1, Math.max(s, t));
    }
    if (u1 > u0) return 1;
  }
  const mx = (b.x0 + b.x1) / 2, mz = (b.z0 + b.z1) / 2, hw = (b.x1 - b.x0) / 2, hd = (b.z1 - b.z0) / 2, D = Math.hypot(mx - cx, mz - cz); if (D < 0.05) return 0;
  const dx = (mx - cx) / D, dz = (mz - cz) / D, half = Math.min(Math.abs(dx) > 1e-6 ? hw / Math.abs(dx) : 1e9, Math.abs(dz) > 1e-6 ? hd / Math.abs(dz) : 1e9);
  if (2 * (Math.abs(dz) * hw + Math.abs(dx) * hd) < 0.5) return 0;
  const deep = cy > b.y1 + 0.05 ? Math.min(3, (D + half) * b.y1 / (cy - b.y1)) : 3; let n = 0;
  for (let d = 0.25; d <= deep; d += 0.25) if (inside(mx + dx * (half + d), mz + dz * (half + d))) n++;
  return n >= 5 ? 1 : 0;
}
