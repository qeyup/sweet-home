/*
 * Sweet Home — a wooden door as it is made: a frame in the wall, and a leaf with stiles, rails and raised panels, hinges
 * and a handle. The main entrance has a pull bar and a lock, and can have a second, narrow leaf (`side_leaf`).
 * Everything runs from 0 (the hinge) along +x to the door's width; one mesh a material.
 */
const JAMB = 0.045;

// several geometries as one (position, normal, uv)
export function fuse(T, list) {
  const parts = list.map(g => (g.index ? g.toNonIndexed() : g)), out = new T.BufferGeometry();
  for (const [k, n] of [['position', 3], ['normal', 3], ['uv', 2]]) {
    const a = new Float32Array(parts.reduce((s, g) => s + g.attributes[k].count * n, 0)); let i = 0;
    for (const g of parts) { a.set(g.attributes[k].array, i); i += g.attributes[k].count * n; }
    out.setAttribute(k, new T.BufferAttribute(a, n));
  }
  return out;
}

// how the leaves share the opening: [start, end] of the one that opens and, with `side_leaf`, of the fixed one
export function leafSpans(w, side = 0) {
  const a = JAMB + 0.004, b = w - JAMB - 0.004, s = side > 0 ? Math.min(side, (b - a) * 0.5) : 0;
  return s >= 0.15 ? [[a, b - s - 0.004], [b - s, b]] : [[a, b]];
}
// a leaf's panels, [x0, y0, x1, y1] inside it: an entrance has three rows, an inside door a tall one over a low one
export function panels(w, h, main) {
  const st = Math.min(main ? 0.1 : 0.085, w * 0.2), cols = w > 0.62 ? 2 : 1, cw = (w - st * (cols + 1)) / cols, rail = st * 0.9, foot = st * 1.35, out = [];
  const rows = main ? [0.4, 0.4, 0.2] : [0.36, 0.64], room = h - foot - st - rail * (rows.length - 1); let y = foot;
  for (const r of rows) { for (let c = 0; c < cols; c++) { const x = st + c * (cw + st); out.push([x, y, x + cw, y + room * r]); } y += room * r + rail; }
  return out;
}

// `box(w, h, d, along, x, y)`: a box with the wood's grain. Returns { frame, leaf, fixed } groups (`fixed`: null without a second leaf)
export function buildDoor(T, { w, h, wall, main, side, mat, box }) {
  const shade = k => { const m = mat.clone(); m.color.multiplyScalar(k); m.emissiveIntensity = 0; return m; };
  const trim = shade(0.92), groove = shade(0.55), metal = new T.MeshStandardMaterial({ color: main ? 0x30343b : 0xc3c8cf, roughness: 0.3, metalness: main ? 0.4 : 0.6 });
  const at = (g, x, y, z) => g.translate(x, y, z), put = (grp, list, m) => { if (!list.length) return; const o = new T.Mesh(fuse(T, list), m); o.castShadow = true; o.receiveShadow = true; grp.add(o); };
  const bar = (x0, y0, x1, y1, z, d) => at(box(x1 - x0, y1 - y0, d, x1 - x0 > y1 - y0 ? 'x' : 'y', x0, y0), (x0 + x1) / 2, (y0 + y1) / 2, z);

  // the frame: jambs and head through the wall, and a flat trim around them on both faces
  const frame = new T.Group(), dep = wall + 0.03, F = [bar(0, 0, JAMB, h, 0, dep), bar(w - JAMB, 0, w, h, 0, dep), bar(JAMB, h - JAMB, w - JAMB, h, 0, dep)];
  for (const s of [1, -1]) { const z = s * (dep / 2 + 0.006), o = 0.035; F.push(bar(-o, 0, JAMB * 0.6, h + o, z, 0.018), bar(w - JAMB * 0.6, 0, w + o, h + o, z, 0.018), bar(JAMB * 0.6, h - JAMB * 0.4, w - JAMB * 0.6, h + o, z, 0.018)); }
  put(frame, F, trim);

  const spans = leafSpans(w, side), y0 = 0.012, lh = h - JAMB - 0.006 - y0;
  const leaf = ([a, b], opens) => {
    const wood = opens ? mat : shade(1); // the fixed leaf does not glow with the open one
    const g = new T.Group(), lw = b - a, P = panels(lw, lh, main), W = [], D = [bar(a + 0.01, y0 + 0.01, b - 0.01, y0 + lh - 0.01, 0, 0.026)], M = [];
    const xs = [...new Set(P.map(p => p[0]))], st = xs[0], ys = [...new Set(P.map(p => p[1]))];
    W.push(bar(a, y0, a + st, y0 + lh, 0, 0.056), bar(b - st, y0, b, y0 + lh, 0, 0.056)); // stiles
    const tops = [0, ...ys.map(y => P.find(p => p[1] === y)[3])], bots = [...ys, lh];
    tops.forEach((t, i) => W.push(bar(a + st, y0 + t, b - st, y0 + bots[i], 0, 0.054))); // rails
    if (xs.length > 1) for (const y of ys) { const p = P.find(q => q[1] === y); W.push(bar(a + p[2], y0 + y, a + xs[1], y0 + p[3], 0, 0.052)); }
    for (const [x0, p0, x1, p1] of P) { const e = 0.016; W.push(bar(a + x0 + e, y0 + p0 + e, a + x1 - e, y0 + p1 - e, 0, 0.038)); if (Math.min(x1 - x0, p1 - p0) > 0.14) { const i = 0.045; W.push(bar(a + x0 + i, y0 + p0 + i, a + x1 - i, y0 + p1 - i, 0, 0.048)); } }
    const cyl = (r, len, x, y, z, turn) => { const c = new T.CylinderGeometry(r, r, len, 16); if (turn === 'z') c.rotateX(Math.PI / 2); else if (turn === 'x') c.rotateZ(Math.PI / 2); return at(c, x, y, z); };
    const hx = opens ? a : b; for (const k of [0.13, 0.5, 0.87]) M.push(cyl(0.011, 0.075, hx, y0 + lh * k, 0.032), cyl(0.011, 0.075, hx, y0 + lh * k, -0.032));
    if (opens) for (const s of [1, -1]) {
      const x = b - st / 2, y = y0 + lh * 0.49;
      if (main) { // a pull bar on two feet, and the lock beside it
        const l = lh * 0.36; M.push(cyl(0.012, l, x, y + 0.06, s * 0.075)); for (const k of [-0.38, 0.38]) M.push(cyl(0.008, 0.05, x, y + 0.06 + l * k, s * 0.05, 'z'));
        M.push(cyl(0.022, 0.012, x, y - l * 0.5 - 0.02, s * 0.034, 'z'));
      } else M.push(cyl(0.026, 0.012, x, y, s * 0.033, 'z'), cyl(0.009, 0.04, x, y, s * 0.052, 'z'), cyl(0.01, 0.11, x - 0.045, y, s * 0.07, 'x'), cyl(0.015, 0.01, x, y - 0.075, s * 0.031, 'z')); // a lever on its rose, and the keyhole
    }
    put(g, D, groove); put(g, W, wood); put(g, M, metal); return g;
  };
  return { frame, leaf: leaf(spans[0], true), fixed: spans[1] ? leaf(spans[1], false) : null };
}
