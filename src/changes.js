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
  const add = (path, from, to) => out.push({ path, from, to });
  const walk = (x, y, path) => {
    if (JSON.stringify(x) === JSON.stringify(y)) return;
    if (isObj(x) && isObj(y)) { for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) walk(x[k], y[k], [...path, k]); return; }
    const list = v => Array.isArray(v) && v.length > 0 && v.every(isObj);
    if ((list(x) && (list(y) || y === undefined || y?.length === 0)) || (list(y) && (x === undefined || x?.length === 0))) return items(x || [], y || [], path);
    add(path, x, y);
  };
  // two lists of things: the same ones side by side, whatever their place in the list; the rest was added or removed
  const items = (x, y, path) => {
    const jx = x.map(v => JSON.stringify(v)), jy = y.map(v => JSON.stringify(v)), to = x.map(() => -1), used = new Set();
    const pass = same => x.forEach((o, i) => { if (to[i] >= 0) return; const at = [i, ...y.keys()].find(j => j < y.length && !used.has(j) && same(o, y[j], i, j)); if (at !== undefined) { to[i] = at; used.add(at); } });
    pass((o, p, i, j) => jx[i] === jy[j]);
    pass((o, p) => nameOf(o) !== undefined && nameOf(o) === nameOf(p) && o.type === p.type);
    pass((o, p) => o.type !== undefined && o.type === p.type);
    pass((o, p, i, j) => i === j && o.type === p.type);
    const at = (o, i) => [...path, label(o) || `${i + 1}`];
    x.forEach((o, i) => (to[i] >= 0 ? walk(o, y[to[i]], at(o, i)) : add(at(o, i), o, undefined)));
    y.forEach((o, j) => { if (!used.has(j)) add(at(o, j), undefined, o); });
    const kept = to.filter(j => j >= 0); if (kept.some((j, i) => i && j < kept[i - 1])) out.push({ path, order: true });
  };
  walk(a || {}, b || {}, []);
  return out;
}
