// The surfaces of floors, paths and raised beds: each a texture (wood, tiles, grass…), in its own colour or in any other
// (`floor_color`, `surface_color`, `fill_color`). The 3D view and the editor's swatches draw them with the same code.
export const FLOOR_SURFACES = [['wood', 'Wood'], ['tile', 'Tiles'], ['marble', 'Marble'], ['carpet', 'Carpet'], ['stone', 'Stone'], ['grass', 'Grass'], ['asphalt', 'Parking (asphalt)'], ['patio', 'Patio tiles'], ['pavers', 'Pavers'], ['slabs', 'Paving slabs'], ['gravel', 'Gravel'], ['bark', 'Bark'], ['soil', 'Soil'], ['decking', 'Decking'], ['terracotta', 'Terracotta tiles']];
// the colours offered beside "its own" and any other one
export const SURFACE_COLORS = ['#f4f4f2', '#ecd3a0', '#c9b79c', '#b08a62', '#7a4f36', '#4a3224', '#b4b8be', '#6b7280', '#2b2f36', '#a84a32', '#e0637f', '#e0b040', '#5f8f4a', '#5b9bc4', '#1b2f5e'];
export const hexColor = c => (/^#[0-9a-f]{6}$/i.test(c || '') ? c.toLowerCase() : undefined);

// a texture in another colour: each pixel keeps how much lighter or darker it is than the whole, so its joints, boards and blades stay
// (lighter goes towards white, so a joint never turns into a glaring colour)
export function tint(g, w, h, color) {
  const img = g.getImageData(0, 0, w, h), p = img.data, n = parseInt(color.slice(1), 16), rgb = [n >> 16, (n >> 8) & 255, n & 255];
  const lum = i => 0.3 * p[i] + 0.59 * p[i + 1] + 0.11 * p[i + 2]; let sum = 0;
  for (let i = 0; i < p.length; i += 4) sum += lum(i);
  const mean = sum / (p.length / 4) || 1;
  for (let i = 0; i < p.length; i += 4) { const k = lum(i) / mean; for (let j = 0; j < 3; j++) p[i + j] = k > 1 ? rgb[j] + (255 - rgb[j]) * (1 - 1 / k) : rgb[j] * k; }
  g.putImageData(img, 0, 0);
}

// 256 px of a surface, which repeats
export function drawSurface(kind, color) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  const rnd = (a, b) => a + Math.random() * (b - a);
  if (kind === 'marble') {
    g.fillStyle = '#e8dfcf'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 14; i++) { g.strokeStyle = `rgba(160,140,115,${rnd(.05, .14)})`; g.lineWidth = rnd(.5, 2); g.beginPath(); g.moveTo(rnd(0, 256), rnd(0, 256)); g.bezierCurveTo(rnd(0, 256), rnd(0, 256), rnd(0, 256), rnd(0, 256), rnd(0, 256), rnd(0, 256)); g.stroke(); }
    g.strokeStyle = 'rgba(120,100,80,.18)'; g.lineWidth = 1.5;
    for (let i = 0; i <= 256; i += 128) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 256); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(256, i); g.stroke(); }
  } else if (kind === 'carpet') {
    g.fillStyle = '#9097a1'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 9000; i++) { const v = rnd(110, 175) | 0; g.fillStyle = `rgba(${v},${v + 4},${v + 10},.35)`; g.fillRect(rnd(0, 256), rnd(0, 256), 1.5, 1.5); }
  } else if (kind === 'wood') {
    g.fillStyle = '#b08a62'; g.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 32) { g.fillStyle = `rgba(${rnd(90, 130) | 0},${rnd(60, 90) | 0},${rnd(30, 50) | 0},.25)`; g.fillRect(0, y, 256, 31); g.fillStyle = 'rgba(60,40,20,.35)'; g.fillRect(0, y + 31, 256, 1); g.fillRect(rnd(0, 256), y, 1, 31); }
    for (let i = 0; i < 400; i++) { g.strokeStyle = `rgba(80,55,30,${rnd(.04, .1)})`; g.beginPath(); const yy = rnd(0, 256); g.moveTo(0, yy); g.lineTo(256, yy + rnd(-3, 3)); g.stroke(); }
  } else if (kind === 'grass') {
    g.fillStyle = '#4d7c3a'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 7000; i++) { g.fillStyle = `rgba(${rnd(40, 110) | 0},${rnd(110, 170) | 0},${rnd(30, 70) | 0},.45)`; g.fillRect(rnd(0, 256), rnd(0, 256), 1.2, rnd(2, 5)); }
  } else if (kind === 'asphalt') {
    g.fillStyle = '#565c66'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 9000; i++) { const v = rnd(62, 128) | 0; g.fillStyle = `rgba(${v},${v + 2},${v + 6},.5)`; g.fillRect(rnd(0, 256), rnd(0, 256), 1.4, 1.4); }
  } else if (kind === 'tile') {
    g.fillStyle = color || '#eef2f6'; g.fillRect(0, 0, 256, 256); g.strokeStyle = color ? 'rgba(203,213,225,.55)' : 'rgba(100,116,139,.25)'; g.lineWidth = color ? 3 : 2;
    if (color) for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const v = rnd(-1, 1); g.fillStyle = v > 0 ? `rgba(255,255,255,${0.07 * v})` : `rgba(0,0,0,${-0.14 * v})`; g.fillRect(i * 64, j * 64, 64, 64); }
    for (let i = 0; i <= 256; i += 64) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 256); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(256, i); g.stroke(); }
  } else if (kind === 'patio') { // garden surfaces. Patio: 60 cm grey stone tiles, 4 × 4 on one repeat
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const v = rnd(118, 150) | 0; g.fillStyle = `rgb(${v},${v + 3},${v + 6})`; g.fillRect(i * 64, j * 64, 64, 64); for (let k = 0; k < 260; k++) { const u = rnd(-28, 28) | 0; g.fillStyle = `rgba(${v + u},${v + u + 3},${v + u + 6},.55)`; g.fillRect(i * 64 + rnd(0, 64), j * 64 + rnd(0, 64), 2, 2); } }
    g.strokeStyle = 'rgba(55,60,66,.55)'; g.lineWidth = 2; for (let i = 0; i <= 256; i += 64) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 256); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(256, i); g.stroke(); }
  } else if (kind === 'slabs') { // paving slabs: warm sandstone rectangles, laid in a stretcher bond
    g.fillStyle = '#6f6658'; g.fillRect(0, 0, 256, 256);
    for (let j = 0; j < 8; j++) for (let i = -1; i < 3; i++) { const v = rnd(170, 215) | 0, x = i * 128 + (j % 2) * 64; g.fillStyle = `rgb(${v},${v - 12 | 0},${v - 30 | 0})`; g.fillRect(x + 1, j * 32 + 1, 126, 30); }
  } else if (kind === 'gravel') {
    g.fillStyle = '#a39886'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 5200; i++) { const v = rnd(120, 225) | 0, r = rnd(1, 2.6); g.fillStyle = `rgb(${v},${v - rnd(4, 14) | 0},${v - rnd(12, 30) | 0})`; g.beginPath(); g.arc(rnd(0, 256), rnd(0, 256), r, 0, 7); g.fill(); }
  } else if (kind === 'bark') {
    g.fillStyle = '#4a2f20'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 1400; i++) { const v = rnd(0.6, 1.25); g.fillStyle = `rgb(${130 * v | 0},${82 * v | 0},${58 * v | 0})`; g.save(); g.translate(rnd(0, 256), rnd(0, 256)); g.rotate(rnd(0, 3.2)); g.fillRect(-rnd(3, 7), -1.5, rnd(6, 14), rnd(2, 4)); g.restore(); }
  } else if (kind === 'soil') {
    g.fillStyle = '#4a3627'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 6000; i++) { const v = rnd(0.6, 1.3); g.fillStyle = `rgba(${92 * v | 0},${68 * v | 0},${48 * v | 0},.6)`; g.fillRect(rnd(0, 256), rnd(0, 256), 2, 2); }
  } else if (kind === 'pavers') { // grey concrete blocks, 20 × 10 cm, half a block apart from row to row
    g.fillStyle = '#4d5055'; g.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 16; y++) for (let x = 0; x < 8; x++) {
      const v = rnd(112, 156) | 0, X = x * 32 + (y % 2 ? 16 : 0); g.fillStyle = `rgb(${v},${v + 1},${v + 4})`; g.fillRect(X + 1, y * 16 + 1, 30, 14); if (X > 224) g.fillRect(X - 255, y * 16 + 1, 30, 14);
    }
    for (let i = 0; i < 3000; i++) { const v = rnd(80, 180) | 0; g.fillStyle = `rgba(${v},${v},${v + 4},.25)`; g.fillRect(rnd(0, 256), rnd(0, 256), 1.4, 1.4); }
  } else if (kind === 'terracotta') { // red clay tiles, about 33 cm, each fired a little differently, with pale joints
    g.fillStyle = '#a99a8c'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      const v = rnd(0.86, 1.1); g.fillStyle = `rgb(${168 * v | 0},${74 * v | 0},${50 * v | 0})`; g.fillRect(i * 64 + 1.5, j * 64 + 1.5, 61, 61);
      for (let k = 0; k < 160; k++) { const u = rnd(0.8, 1.2) * v; g.fillStyle = `rgba(${168 * u | 0},${74 * u | 0},${50 * u | 0},.5)`; g.fillRect(i * 64 + rnd(2, 60), j * 64 + rnd(2, 60), 2, 2); }
    }
  } else if (kind === 'decking') { // decking boards, about 14 cm wide
    g.fillStyle = '#5a3d27'; g.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 16) { const v = rnd(0.85, 1.1); g.fillStyle = `rgb(${170 * v | 0},${118 * v | 0},${78 * v | 0})`; g.fillRect(0, y + 1, 256, 14); for (let k = 0; k < 6; k++) { g.fillStyle = 'rgba(70,45,25,.18)'; g.fillRect(0, y + rnd(2, 14), 256, 1); } }
  } else {
    g.fillStyle = '#b8b1a5'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 4000; i++) { const v = rnd(150, 200) | 0; g.fillStyle = `rgba(${v},${v - 5},${v - 12},.4)`; g.fillRect(rnd(0, 256), rnd(0, 256), 2, 2); }
  }
  if (color && kind !== 'tile') tint(g, 256, 256, color);
  return c;
}

// a small picture of it, for a button (drawn once)
const pics = new Map(), plain = new Map();
export function surfacePic(kind, color) {
  const key = `${kind}|${color || ''}`; if (pics.has(key)) return pics.get(key);
  const own = color && kind === 'tile' ? drawSurface(kind, color) : plain.get(kind) || plain.set(kind, drawSurface(kind)).get(kind);
  const c = document.createElement('canvas'); c.width = c.height = 88; const g = c.getContext('2d'); g.drawImage(own, 0, 0, 128, 128, 0, 0, 88, 88);
  if (color && kind !== 'tile') tint(g, 88, 88, color);
  if (pics.size > 300) pics.clear();
  const url = c.toDataURL('image/png'); pics.set(key, url); return url;
}
