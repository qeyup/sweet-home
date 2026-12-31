// A garden wall's panels and gate in dark iron with coloured glass: waves of blue, violet and green pieces set in the plate, seen from both sides.
const R = (a, b, t) => a + (b - a) * t, wave = (p, t) => { const i = Math.min(p.length - 2, Math.floor(t * (p.length - 1))), f = t * (p.length - 1) - i, s = f * f * (3 - 2 * f); return R(p[i], p[i + 1], s); };
// the bands of glass, from the top: their upper and lower edge from left to right (0 … 1 of the height), where bars cut them, their colours
const BANDS = [
  { a: [0.05, 0.05, 0.05, 0.05], b: [0.3, 0.24, 0.2, 0.17], cut: [0.17, 0.4, 0.64, 0.86], c: ['#1f7fe0', '#2b95ee', '#1c6fd6', '#38a8f2', '#1f7fe0'] },
  { a: [0.56, 0.44, 0.27, 0.24], b: [0.7, 0.5, 0.5, 0.56], cut: [0.24, 0.52, 0.76], c: ['#2ea3ee', '#45b9f4', '#5cc8f7', '#36a9ee'] },
  { a: [0.94, 0.84, 0.66, 0.6], b: [0.965, 0.965, 0.87, 0.72], cut: [0.3, 0.58, 0.8], c: ['#17803a', '#1f9a48', '#27ad55', '#1c8c40'] },
];
const LENS = { x0: 0.06, x1: 0.46, y0: 0.78, y1: 0.55, k: 0.1, c: '#3b32c8' }; // the violet leaf between two of them: its two tips, its half height
function draw(x, W, H, flip, glass) {
  x.clearRect(0, 0, W, H); x.fillStyle = glass ? '#000' : '#40332d'; x.fillRect(0, 0, W, H);
  if (!glass) { for (let i = 0; i < 40; i++) { x.fillStyle = i % 2 ? 'rgba(255,220,200,.03)' : 'rgba(0,0,0,.06)'; x.fillRect(0, i * H / 40, W, H / 80); } }
  x.save(); if (flip) { x.translate(W, 0); x.scale(-1, 1); }
  const e = Math.max(3, H * 0.012), piece = (path, c) => {
    if (!glass) { x.globalCompositeOperation = 'destination-out'; path(); x.fill(); x.globalCompositeOperation = 'source-over'; x.globalAlpha = 0.82; }
    const g = x.createLinearGradient(0, 0, W * 0.3, H); g.addColorStop(0, c); g.addColorStop(0.5, c + 'd8'); g.addColorStop(1, c); x.fillStyle = g; path(); x.fill(); x.globalAlpha = 1;
    if (!glass) { x.strokeStyle = '#120d0c'; x.lineWidth = e * 0.7; path(); x.stroke(); }
  };
  for (const B of BANDS) {
    const at = [0.025, ...B.cut, 0.975], bar = e / W;
    for (let i = 0; i + 1 < at.length; i++) piece(() => {
      x.beginPath(); const l = at[i] + (i ? bar : 0), r = at[i + 1] - (i + 2 < at.length ? bar : 0), n = 14, tilt = 0.02;
      for (let k = 0; k <= n; k++) { const t = R(l, r, k / n) + (k === 0 && i ? tilt : k === n && i + 2 < at.length ? tilt : 0); x.lineTo(t * W, wave(B.a, t) * H); }
      for (let k = n; k >= 0; k--) { const t = R(l, r, k / n) - (k === 0 && i ? tilt : k === n && i + 2 < at.length ? tilt : 0); x.lineTo(t * W, wave(B.b, t) * H); }
      x.closePath();
    }, B.c[i]);
  }
  const L = LENS, mx = (L.x0 + L.x1) / 2, my = (L.y0 + L.y1) / 2;
  piece(() => { x.beginPath(); x.moveTo(L.x0 * W, L.y0 * H); x.quadraticCurveTo((mx - 0.08) * W, (my - L.k * 1.5) * H, L.x1 * W, L.y1 * H); x.quadraticCurveTo((mx + 0.08) * W, (my + L.k * 1.5) * H, L.x0 * W, L.y0 * H); x.closePath(); }, L.c);
  x.restore();
}
// the plate and its frame, `w` × `h` m, its lower left corner at 0, 0; `flip`: the drawing the other way round
export function ironPanel(T, w, h, flip = false, color = 0x40332d) {
  const tex = glass => { const cn = document.createElement('canvas'), H = h > w ? 640 : 384; cn.height = H; cn.width = Math.max(128, Math.min(1280, Math.round(H * w / h))); draw(cn.getContext('2d'), cn.width, cn.height, flip, glass); const t = new T.CanvasTexture(cn); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; };
  const plate = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshStandardMaterial({ map: tex(false), transparent: true, side: T.DoubleSide, roughness: 0.45, metalness: 0.2, emissive: 0xffffff, emissiveMap: tex(true), emissiveIntensity: 0.45 })); plate.position.set(w / 2, h / 2, 0);
  const iron = new T.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0.4 }), list = [plate];
  for (const [x, y, a, b] of [[w / 2, 0.015, w, 0.03], [w / 2, h - 0.015, w, 0.03], [0.015, h / 2, 0.03, h], [w - 0.015, h / 2, 0.03, h]]) { const m = new T.Mesh(new T.BoxGeometry(a, b, 0.045), iron); m.position.set(x, y, 0); list.push(m); }
  for (const m of list) { m.castShadow = true; m.receiveShadow = true; }
  return list;
}
// a wall's parts along its length: the ones that `cuts` ([from, to] in metres) leave
export function leftOf(len, cuts) {
  let out = [[0, len]]; for (const [a, b] of cuts) out = out.flatMap(([p, q]) => (b <= p || a >= q ? [[p, q]] : [[p, a], [b, q]].filter(([s, e]) => e - s > 0.02))); return out;
}
