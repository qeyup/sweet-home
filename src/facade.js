/*
 * Sweet Home — what the outer walls look like from outside (`house.facade`): a colour, or brick.
 * facadeOf is pure; the rest gets three.js as `T`.
 */
export const BRICK = '#e8a088'; // salmon red

// `facade: brick`, `facade: '#rrggbb'`, or `facade: {material: brick, color: '#rrggbb'}` → { brick, color }, or null
export function facadeOf(v) {
  if (v == null || v === '' || v === false) return null;
  const o = typeof v === 'object' ? v : v === 'brick' ? { material: 'brick' } : { color: v }, brick = o.material === 'brick';
  return brick || o.color != null ? { brick, color: o.color ?? BRICK } : null;
}

// a metre of brickwork: four bricks across, sixteen courses up, light mortar
function brickTexture(T) {
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d');
  let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647; // the same wall every time
  g.fillStyle = '#d9cfc6'; g.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 4; x++) {
    const v = 205 + rnd() * 50 | 0, w = rnd() * 14 | 0, X = x * 128 + (y % 2 ? 64 : 0);
    g.fillStyle = `rgb(${v},${v - w},${v - w})`; g.fillRect(X + 3, y * 32 + 3, 122, 26); if (x === 3 && y % 2) g.fillRect(X - 509, y * 32 + 3, 122, 26); // the one that crosses the edge
  }
  const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
}
export function facadeMaterial(T, F, toColor) {
  return new T.MeshStandardMaterial({ color: toColor(F.color, 0xf3eee6), roughness: 0.92, ...(F.brick ? { map: brickTexture(T) } : {}) });
}
// a box's texture in metres: along the wall from `u0`, up from `v0`, so neighbouring pieces and floors line up
export function metreUV(g, h, u0 = 0, v0 = 0) {
  const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const nx = Math.abs(n.getX(i)) > 0.5, ny = Math.abs(n.getY(i)) > 0.5;
    uv.setXY(i, nx ? p.getZ(i) : u0 + p.getX(i), ny ? p.getZ(i) : v0 + p.getY(i) + h / 2);
  }
  uv.needsUpdate = true; return g;
}
