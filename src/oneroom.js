/*
 * One room alone (the card editor's preview while a room is being edited): the built model with only that room, its
 * furniture and the walls, windows and doors around it. Everything keeps its place on the plan.
 */
import { inPoly } from './model.js';

const NEAR = 0.3; // how far from the room's edge a wall may stand and still be its wall (two rooms drawn with a gap between them)
const edgesOf = r => (r.poly ? [r.poly] : r.rects.map(([a, b, c, d]) => [[a, b], [c, b], [c, d], [a, d]])).flatMap(P => P.map((p, i) => [...p.slice(0, 2), ...P[(i + 1) % P.length].slice(0, 2)]));
const within = (r, x, z) => (r.poly ? inPoly(x, z, r.poly) : r.rects.some(([a, b, c, d]) => x >= a && x <= c && z >= b && z <= d));
const distTo = (x, z, [x1, z1, x2, z2]) => { const dx = x2 - x1, dz = z2 - z1, L = dx * dx + dz * dz, t = L ? Math.max(0, Math.min(1, ((x - x1) * dx + (z - z1) * dz) / L)) : 0; return Math.hypot(x - x1 - dx * t, z - z1 - dz * t); };

// the parts of a wall [x1, z1, x2, z2] that belong to the room: along one of its edges, or standing inside it
export function wallParts(r, [x1, z1, x2, z2]) {
  const len = Math.hypot(x2 - x1, z2 - z1); if (len < 1e-6) return [];
  const ux = (x2 - x1) / len, uz = (z2 - z1) / len, spans = [];
  for (const [a, b, c, d] of edgesOf(r)) {
    const el = Math.hypot(c - a, d - b); if (el < 1e-6 || Math.abs(ux * (d - b) - uz * (c - a)) / el > 0.26) continue; // another direction (over ~15°)
    const s = (a - x1) * ux + (b - z1) * uz, e = (c - x1) * ux + (d - z1) * uz, lo = Math.max(0, Math.min(s, e)), hi = Math.min(len, Math.max(s, e));
    if (hi - lo < 0.02) continue;
    const m = (lo + hi) / 2; if (distTo(x1 + ux * m, z1 + uz * m, [a, b, c, d]) <= NEAR) spans.push([lo, hi]);
  }
  const n = Math.max(1, Math.ceil(len / 0.05)); // …and what stands inside the room
  for (let i = 0; i < n; i++) if (within(r, x1 + ux * len * (i + 0.5) / n, z1 + uz * len * (i + 0.5) / n)) spans.push([len * i / n, len * (i + 1) / n]);
  spans.sort((p, q) => p[0] - q[0]);
  const out = []; for (const s of spans) { const l = out[out.length - 1]; if (l && s[0] <= l[1] + 0.02) l[1] = Math.max(l[1], s[1]); else out.push([...s]); }
  return out.filter(([a, b]) => b - a >= Math.min(0.12, len * 0.5)).map(([a, b]) => (a < 0.02 && b > len - 0.02 ? [x1, z1, x2, z2] : [x1 + ux * a, z1 + uz * a, x1 + ux * b, z1 + uz * b]));
}
// a door, opening or lamp line is the room's when most of it is
const mine = (r, [x1, z1, x2, z2]) => [0.1, 0.25, 0.5, 0.75, 0.9].filter(t => { const x = x1 + (x2 - x1) * t, z = z1 + (z2 - z1) * t; return within(r, x, z) || edgesOf(r).some(e => distTo(x, z, e) <= NEAR); }).length >= 3;

// heating pipes drawn on the way to the manifold in another room: only their part in this one
const pipesIn = (r, P) => {
  const ok = (x, z) => within(r, x, z) || edgesOf(r).some(e => distTo(x, z, e) <= 0.1), out = []; let run = null;
  P.forEach(([x, z], i) => {
    const [px, pz] = P[i - 1] || [x, z], n = Math.max(1, Math.ceil(Math.hypot(x - px, z - pz) / 0.05));
    for (let k = i ? 1 : 0; k <= (i ? n : 0); k++) {
      const q = [px + (x - px) * k / n, pz + (z - pz) * k / n];
      if (!ok(...q)) { if (run?.last) run.push(run.last); run = null; continue; }
      if (!run) out.push(run = [q]); else if (k === n) { run.push(q); run.last = null; } else run.last = q;
    }
  });
  return out.filter(q => q.length > 1).map(q => [...q]);
};

// `ci`: the room's place in the config's list; the model as it is when there is no such room
export function onlyRoom(m, ci) {
  const r = ci == null || m.gltf ? null : m.rooms.find(q => q.ci === ci); if (!r) return m;
  const on = q => (q ?? 0) === (r.level ?? 0);
  const at = f => (f.room ? f.room === r.id : on(f.level) && within(r, f.x ?? (f.x0 + f.x1) / 2, f.z ?? (f.z0 + f.z1) / 2));
  return {
    ...m, only: r.id, allRooms: m.rooms, rooms: [r],
    walls: m.walls.filter(w => on(w[5])).flatMap(w => wallParts(r, w).map(p => [...p, ...w.slice(4)])),
    doors: m.doors.filter(d => on(d.level) && mine(r, d.seg)),
    furniture: m.furniture.filter(at).map((f, idx) => ({ ...f, idx, ...(f.type === 'floorheat' && f.pipes?.length ? { pipes: f.pipes.flatMap(P => pipesIn(r, P)) } : {}) })), // `idx` is its place in this list
    badges: m.badges.filter(b => on(b.level) && mine(r, [b.x, b.z, b.x, b.z])),
    levels: (m.levels || []).filter(l => on(l.level)), leanTos: [],
    roofs: (m.roofs || []).filter(R => on(R.level) && !r.outdoor),
  };
}
