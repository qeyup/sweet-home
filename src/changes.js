// Sweet Home — what the editor changed since it was opened: a list of { path, from, to } between two configs. Pure (no
// DOM), unit-tested in test/model.test.mjs; shown over Home Assistant's Save button by editor.js (`_syncChanges`).
const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
const nameOf = o => o.id ?? o.name ?? o.title ?? o.entity ?? (Array.isArray(o.entities) ? o.entities[0] : undefined);

// a value on one line, as YAML would show it; undefined: not there
export function valueText(v, max = 140) {
  const f = x => (Array.isArray(x) ? `[${x.map(f).join(', ')}]` : isObj(x) ? `{${Object.entries(x).map(([k, y]) => `${k}: ${f(y)}`).join(', ')}}` : String(x));
  const s = f(v); return s.length > max ? s.slice(0, max - 1) + '…' : s;
}
// `label(item)`: what a list's item is called (a room, a piece), or nothing: its key and number
export function configChanges(a, b, label = () => '') {
  const out = [];
  // `at`: where it is in `b` (its keys and places in the lists), for `discardChange`
  const add = (path, from, to, at, more) => out.push({ path, from, to, at, ...more });
  const walk = (x, y, path, at) => {
    if (JSON.stringify(x) === JSON.stringify(y)) return;
    if (isObj(x) && isObj(y)) { for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) walk(x[k], y[k], [...path, k], [...at, k]); return; }
    const list = v => Array.isArray(v) && v.length > 0 && v.every(isObj);
    if ((list(x) && (list(y) || y === undefined || y?.length === 0)) || (list(y) && (x === undefined || x?.length === 0))) return items(x || [], y || [], path, at);
    add(path, x, y, at);
  };
  // two lists of things: the same ones side by side, whatever their place in the list; the rest was added or removed
  const items = (x, y, path, at) => {
    const jx = x.map(v => JSON.stringify(v)), jy = y.map(v => JSON.stringify(v)), to = x.map(() => -1), used = new Set();
    const pass = same => x.forEach((o, i) => { if (to[i] >= 0) return; const at = [i, ...y.keys()].find(j => j < y.length && !used.has(j) && same(o, y[j], i, j)); if (at !== undefined) { to[i] = at; used.add(at); } });
    pass((o, p, i, j) => jx[i] === jy[j]);
    pass((o, p) => nameOf(o) !== undefined && nameOf(o) === nameOf(p) && o.type === p.type);
    pass((o, p) => o.type !== undefined && o.type === p.type);
    pass((o, p, i, j) => i === j && o.type === p.type);
    const nm = (o, i) => [...path, label(o) || `${i + 1}`];
    // one taken out goes back after the one it followed
    x.forEach((o, i) => { if (to[i] >= 0) return walk(o, y[to[i]], nm(o, i), [...at, to[i]]); let k = i - 1; while (k >= 0 && to[k] < 0) k--; add(nm(o, i), o, undefined, [...at, k < 0 ? 0 : to[k] + 1], { item: true }); });
    y.forEach((o, j) => { if (!used.has(j)) add(nm(o, j), undefined, o, [...at, j], { item: true }); });
    const kept = to.filter(j => j >= 0); if (kept.some((j, i) => i && j < kept[i - 1])) out.push({ path, order: true, at, to: kept });
  };
  walk(a || {}, b || {}, [], []);
  return out;
}
// `b` with one of its changes taken back, the others as they are (a new object)
export function discardChange(b, c) {
  const o = JSON.parse(JSON.stringify(b || {})), k = c.at[c.at.length - 1], copy = v => JSON.parse(JSON.stringify(v));
  let p = o; for (const [i, q] of c.at.slice(0, c.order ? undefined : -1).entries()) p = p[q] ??= typeof c.at[i + 1] === 'number' ? [] : {};
  if (c.order) { const was = c.to.map(j => p[j]); [...c.to].sort((x, y) => x - y).forEach((j, i) => { p[j] = was[i]; }); }
  else if (c.item) { if (c.from === undefined) p.splice(k, 1); else p.splice(k, 0, copy(c.from)); }
  else if (c.from === undefined) delete p[k]; else p[k] = copy(c.from);
  return o;
}
