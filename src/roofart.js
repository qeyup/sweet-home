/*
 * Sweet Home — a sloped roof over a floor (`house.roofs`) in the 3D view: two slopes with their skylights, the rafters
 * and the gable walls. Whatever stands between the camera and the rooms turns see-through; the rest stays solid.
 * roofOf / roofEdge are pure; buildRoof gets three.js as `T`.
 */

// The roof's measures from its YAML (`sx`, `sz` shift plan coordinates). `lo`-`hi`: along the ridge, `mid` ± `half`: across it.
// `y0`: the height of the underside at the ridge; it comes down `tan` per metre.
export function roofOf(f, sx = v => v, sz = v => v, level = 0) {
  const num = (v, d) => (v == null || v === '' || !Number.isFinite(Number(v)) ? d : Number(v));
  if (![f.from, f.to].every(p => Array.isArray(p) && p.length > 1 && p.every(v => Number.isFinite(Number(v))))) return null;
  const x = [sx(Number(f.from[0])), sx(Number(f.to[0]))].sort((a, b) => a - b), z = [sz(Number(f.from[1])), sz(Number(f.to[1]))].sort((a, b) => a - b);
  if (x[1] - x[0] < 0.5 || z[1] - z[0] < 0.5) return null;
  const ridge = f.ridge === 'x' || f.ridge === 'z' ? f.ridge : x[1] - x[0] >= z[1] - z[0] ? 'x' : 'z', [A, B] = ridge === 'x' ? [x, z] : [z, x];
  const pitch = Math.min(75, Math.max(5, num(f.pitch, 45))), eave = Math.max(0.1, num(f.eave, 0.7)), tan = Math.tan(pitch * Math.PI / 180), half = (B[1] - B[0]) / 2, y0 = eave + half * tan;
  const sides = ridge === 'x' ? ['n', 's'] : ['w', 'e'], back = ridge === 'x' ? sx(0) : sz(0);
  return {
    level, ridge, lo: A[0], hi: A[1], mid: (B[0] + B[1]) / 2, half, pitch, eave, tan, y0, ceiling: f.ceiling != null ? Math.min(y0, Math.max(eave, num(f.ceiling, y0))) : null,
    overhang: Math.max(0, num(f.overhang, 0.3)), thick: Math.max(0.05, num(f.thickness, 0.25)), color: f.color, entities: [],
    // skylights: from `from` to `to` along the ridge, their glass between the heights `low` and `high`
    windows: (Array.isArray(f.windows) ? f.windows : []).filter(w => w && sides.includes(w.side) && Number.isFinite(Number(w.from)) && Number.isFinite(Number(w.to))).map(w => {
      const a = [Number(w.from) + back, Number(w.to) + back].sort((p, q) => p - q), lim = v => Math.min(y0 - 0.1, Math.max(0.1, v)), h = [lim(num(w.low, eave + 0.2)), lim(num(w.high, eave + 1.4))].sort((p, q) => p - q);
      return { s: w.side === sides[0] ? -1 : 1, a, d: [(y0 - h[1]) / tan, (y0 - h[0]) / tan] };
    }),
  };
}
// a wall on the edge of a roof: 'eave' (under the low side) or 'gable' (under the end), or null
export function roofEdge(R, x1, z1, x2, z2) {
  const [a1, b1, a2, b2] = R.ridge === 'x' ? [x1, z1, x2, z2] : [z1, x1, z2, x2], near = (v, w) => Math.abs(v - w) < 0.06;
  const inA = a => a > R.lo - 0.06 && a < R.hi + 0.06, inB = b => Math.abs(b - R.mid) < R.half + 0.06;
  if (near(b1, b2) && near(Math.abs(b1 - R.mid), R.half) && inA(a1) && inA(a2)) return 'eave';
  if (near(a1, a2) && (near(a1, R.lo) || near(a1, R.hi)) && inB(b1) && inB(b2)) return 'gable';
  return null;
}

// rows of tiles, 32 cm apart down the slope
function tileTexture(T) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, 128, 128);
  for (const [y, off] of [[0, 0], [64, 16]]) {
    const k = g.createLinearGradient(0, y, 0, y + 64); k.addColorStop(0, 'rgba(0,0,0,.05)'); k.addColorStop(0.85, 'rgba(0,0,0,.18)'); k.addColorStop(1, 'rgba(0,0,0,.55)'); g.fillStyle = k; g.fillRect(0, y, 128, 64);
    g.fillStyle = 'rgba(0,0,0,.28)'; for (let x = off; x < 128; x += 32) g.fillRect(x, y, 2, 64);
  }
  const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(1 / 0.64, 1 / 0.64); t.colorSpace = T.SRGBColorSpace; return t;
}

// Returns { g, parts }: each part has its outward direction `n` (scene x, y, z) and its meshes, for tendRoof.
export function buildRoof(T, R, w, color, facade = null) {
  const g = new T.Group(), th = R.pitch * Math.PI / 180, cos = Math.cos(th), sin = Math.sin(th), parts = [];
  const at = (a, b) => (R.ridge === 'x' ? w(a, b) : w(b, a));
  const flat = (a, b) => (R.ridge === 'x' ? [a, b] : [b, a]);
  // geometry made as (along the ridge, down the slope from the ridge, out of the underside) put in its place on side `s`
  const lay = (geo, s) => {
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) { const a = p.getX(i), v = p.getY(i), o = p.getZ(i), [x, z] = at(a, R.mid + s * (v * cos + o * sin)); p.setXYZ(i, x, R.y0 - v * sin + o * cos, z); }
    const q = geo.index ? geo.toNonIndexed() : geo; q.computeVertexNormals(); return q;
  };
  const part = n => { const P = { n, meshes: [], op: 1 }; parts.push(P); return P; };
  const mesh = (P, geo, mat, ghost) => { const m = new T.Mesh(geo, mat); m.userData.op0 = mat.opacity; m.userData.ghost = ghost; m.raycast = () => {}; g.add(m); P.meshes.push(m); return m; };
  const std = (c, o) => new T.MeshStandardMaterial({ color: c, roughness: 0.85, side: T.DoubleSide, ...o });
  const rect = (S, x1, y1, x2, y2) => { S.moveTo(x1, y1); S.lineTo(x2, y1); S.lineTo(x2, y2); S.lineTo(x1, y2); S.lineTo(x1, y1); return S; };
  const tiles = tileTexture(T), end = R.half / cos + R.overhang, n = Math.max(1, Math.round((R.hi - R.lo) / 1.5));
  for (const s of [-1, 1]) {
    const [nx, nz] = flat(0, s * sin), P = part([nx, cos, nz]), W = R.windows.filter(v => v.s === s).map(v => [v.a[0], v.d[0] / cos, v.a[1], v.d[1] / cos]);
    const slab = (z, h, mat, top, ghost) => {
      const S = rect(new T.Shape(), R.lo - 0.15, top, R.hi + 0.15, end); for (const q of W) S.holes.push(rect(new T.Path(), ...q));
      const e = new T.ExtrudeGeometry(S, { depth: h, bevelEnabled: false }); e.translate(0, 0, z); mesh(P, lay(e, s), mat, ghost);
    };
    // both slopes meet at the ridge: the outer layer starts higher up than the underside does
    slab(0.02, R.thick - 0.07, std(0xf3eee6, { emissive: 0xf3eee6, emissiveIntensity: 0.12 }), 0, 0); slab(R.thick - 0.05, 0.05, std(color, { map: tiles }), -R.thick * Math.tan(th), 0.1);
    const wood = std(0xb98a5a, { roughness: 0.7 }), dark = std(0x334155, { roughness: 0.5, metalness: 0.3 });
    const bar = (a1, v1, a2, v2, o, h, mat) => { const b = new T.BoxGeometry(a2 - a1, v2 - v1, h); b.translate((a1 + a2) / 2, (v1 + v2) / 2, o + h / 2); mesh(P, lay(b, s), mat, 0.55); };
    for (let i = 0; i <= n; i++) { // the rafters, cut where a skylight is
      const a = R.lo + 0.06 + (R.hi - R.lo - 0.12) * i / n; let from = 0;
      for (const [a1, v1, a2, v2] of [...W].sort((p, q) => p[1] - q[1])) if (a > a1 - 0.05 && a < a2 + 0.05) { bar(a - 0.04, from, a + 0.04, v1, -0.08, 0.1, wood); from = v2; }
      bar(a - 0.04, from, a + 0.04, R.half / cos, -0.08, 0.1, wood);
    }
    const glass = new T.MeshPhysicalMaterial({ color: 0x9ad7ff, transparent: true, opacity: 0.3, roughness: 0.05, metalness: 0.1, emissive: 0x1d4ed8, emissiveIntensity: 0.15, depthWrite: false, side: T.DoubleSide });
    for (const [a1, v1, a2, v2] of W) {
      const t = 0.06, o = R.thick - 0.06, am = (a1 + a2) / 2, vm = (v1 + v2) / 2;
      for (const q of [[a1, v1, a2, v1 + t], [a1, v2 - t, a2, v2], [a1, v1, a1 + t, v2], [a2 - t, v1, a2, v2], [am - t / 2, v1, am + t / 2, v2], [a1, vm - t / 2, a2, vm + t / 2]]) bar(...q, o, 0.09, dark);
      const p = new T.PlaneGeometry(a2 - a1, v2 - v1); p.translate(am, vm, R.thick - 0.02); mesh(P, lay(p, s), glass, 0.2);
    }
    // the tie beams, where the flat ceiling hangs: half of each belongs to each slope
    if (R.ceiling != null && R.y0 - R.ceiling > 0.15) for (let i = 0; i <= n; i++) {
      const a = R.lo + 0.06 + (R.hi - R.lo - 0.12) * i / n, l = (R.y0 - R.ceiling) / R.tan, [x, z] = at(a, R.mid + s * l / 2), [bx, bz] = flat(0.08, l), b = new T.BoxGeometry(bx, 0.1, bz);
      b.translate(x, R.ceiling + 0.05, z); mesh(P, b, wood, 0.55);
    }
  }
  for (const e of [-1, 1]) { // the gables, above the walls (which end at the eaves)
    const S = new T.Shape(); S.moveTo(-R.half - 0.11, R.eave); S.lineTo(R.half + 0.11, R.eave); S.lineTo(0, R.y0 + 0.11 * R.tan); S.lineTo(-R.half - 0.11, R.eave);
    const [nx, nz] = flat(e, 0), P = part([nx, 0, nz]), a0 = e < 0 ? R.lo : R.hi;
    const layer = (o, depth, mat) => { // `o`: from the middle of the wall outwards
      const geo = new T.ExtrudeGeometry(S, { depth, bevelEnabled: false }), p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) { const [x, z] = at(a0 + e * (o + p.getZ(i)), R.mid + p.getX(i)); p.setXYZ(i, x, p.getY(i), z); }
      geo.computeVertexNormals(); mesh(P, geo, mat, 0.07);
    };
    layer(-0.12, 0.24, std(0xf3eee6)); if (facade) { const m = facade.clone(); m.side = T.DoubleSide; layer(0.12, 0.02, m); } // the facade's skin outside
  }
  for (const P of parts) for (const m of P.meshes) { m.material = m.material.clone(); m.receiveShadow = false; }
  return { g, parts, level: R.level };
}

// One frame: `v` is the direction towards the camera. A part whose outside faces it fades; from straight above the roof is gone.
export function tendRoof(R, v, k) {
  let mv = 0; const top = v[1] > 0.96;
  for (const P of R.parts) {
    const face = P.n[0] * v[0] + P.n[1] * v[1] + P.n[2] * v[2], goal = top ? -1 : 1 - Math.min(1, Math.max(0, (face + 0.02) / 0.12)), d = goal - P.op;
    if (Math.abs(d) < 0.003 && P.done) continue;
    P.op = Math.abs(d) < 0.003 ? goal : P.op + d * k; P.done = P.op === goal; mv += Math.abs(d);
    for (const m of P.meshes) {
      const { op0, ghost } = m.userData, g = Math.min(op0, ghost), op = P.op >= 0 ? g + (op0 - g) * P.op : g * (1 + P.op), mat = m.material, see = op < 0.999;
      m.visible = op > 0.01; mat.opacity = op; if (mat.transparent !== see) { mat.transparent = see; mat.needsUpdate = true; } mat.depthWrite = op > 0.6;
    }
  }
  return mv;
}
