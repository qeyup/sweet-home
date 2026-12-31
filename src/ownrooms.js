/*
 * Sweet Home 3D — a room owns what is placed on the plan, and nothing else: its Home Assistant area brings no devices.
 * `ownRooms` turns a configuration written while it did (`area`, `area_devices`) into one that says it all itself: what the
 * area gave the room to measure is written in the room, and what it had drawn on the plan becomes a digital twin placed there.
 * Pure (no DOM), unit-tested in test/model.test.mjs.
 */
import { buildModel, isPlaced, zonePoint, inPoly, roomIdOf, READINGS } from './model.js';
import { twinFrom, twinsOf, twinSensors, freeId, linkKeys } from './twins.js';

const arr = v => (v == null || v === '' ? [] : [].concat(v));
const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
const r2 = v => Math.round(v * 100) / 100;
const side = (dx, dz) => (Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? 'e' : 'w') : dz > 0 ? 's' : 'n');

export function ownRooms(cfg, hass) {
  const rooms = arr(cfg?.house?.rooms); if (!isPlaced(cfg) || !rooms.length) return cfg;
  if (cfg.area_devices === undefined && !rooms.some(r => isObj(r) && r.area !== undefined)) return cfg;
  if (!Object.keys(hass?.areas || {}).length) return cfg; // Home Assistant's areas are not there yet: nothing to read
  const M = buildModel({ ...cfg, type: undefined }, hass), at = id => hass.states[id]?.attributes; // the home as its areas had it
  const twins = [...twinsOf(cfg)], names = new Set(twins.map(t => t.name).filter(Boolean)), title = id => at(id)?.friendly_name || id;
  const box = rooms.flatMap(r => [...arr(r?.points), ...arr(r?.rects || (r?.rect ? [r.rect] : [])).flatMap(([a, b, c, d]) => [[a, b], [c, d]])]);
  const ox = Math.min(...box.map(p => Number(p[0]))), oz = Math.min(...box.map(p => Number(p[1])));
  const had = new Set([...M.furniture.flatMap(f => (f.src || f.room == null ? f.entities : [])), ...twins.flatMap(twinSensors)]); // a piece or a twin has it already (a car's air conditioner)
  const add = (f, name) => { // a new twin for what the piece is linked to
    const t = twinFrom(f, at); if (!t) return null; let n = t.name || name; for (let k = 2; names.has(n); k++) n = `${t.name || name} ${k}`;
    names.add(n); const w = { id: freeId(n, twins), ...t, name: n }; twins.push(w); return w.id;
  };
  const out = rooms.map((rc0, i) => {
    if (!isObj(rc0)) return rc0; const r = M.rooms.find(x => x.ci === i), { area, ...rc } = rc0; if (!r) return rc;
    if (!rc.name) rc.name = r.name;
    if (rc.id == null && r.id !== roomIdOf(rc, i)) rc.id = r.id; // what names the room by its ID still finds it
    if (!r.area || !hass.areas[r.area]) return rc;
    // what it measures
    const put = (k, v) => { if (rc[k] === undefined && (Array.isArray(v) ? v.length : v)) rc[k] = v; };
    put('temperature', r.temp || (!r.outdoor && rc.climate === undefined && r.climate)); put('humidity', r.hum);
    for (const k of Object.keys(READINGS)) put(k, r.readings.find(x => x[0] === k)?.[1]);
    put('motion', r.motion); put('count', r.count);
    const more = [];
    // its lights: lamps on the ceiling, where they were drawn; the ones with a look of their own (a strip, spots…) stay as they are
    if (rc.lights === undefined) {
      const fx = rc.light_fx || rc.lightFx || {}, own = r.lights.filter(l => fx[l]), here = r.lights.filter(l => !fx[l] && !had.has(l)); if (own.length) rc.lights = own;
      const inside = ([x, z]) => (r.poly ? inPoly(x, z, r.poly) : r.rects.some(([a, b, c, d]) => x > a && x < c && z > b && z < d)), mid = r.anchor || zonePoint(r.rects, r.poly, 'c');
      here.forEach(l => {
        const p = r.places?.center?.find(q => q.id === l), q = p && p.zone !== 'c' && p.pts?.[0];
        const [x, z] = q || [[0.7, 0], [-0.7, 0], [0, 0.7], [0, -0.7], [0.45, 0]].map(([a, b]) => [mid[0] + a, mid[1] + b]).find(inside) || mid; // beside the room's ball, not on it
        const twin = add({ type: 'lamp', entity: l }, title(l)); if (twin) more.push({ type: 'lamp', twin, style: 'ceiling', x: r2(x + ox), z: r2(z + oz) });
      });
    }
    // its air conditioner, on the wall
    if (rc.climate === undefined && r.climate && !had.has(r.climate) && isObj(r.ac)) { const twin = add({ type: 'ac', entity: r.climate }, title(r.climate)); if (twin) more.push({ type: 'ac', twin, x: r2(r.ac.x + ox), z: r2(r.ac.z + oz), facing: side(r.ac.dx || 0, r.ac.dz ?? 1) }); }
    // the pieces that followed the only device of their kind in the area
    const F = Array.isArray(rc.furniture) ? rc.furniture.map((f, k) => {
      if (!isObj(f) || f.twin != null) return f; const m = M.furniture.find(q => q.src?.room === i && q.src.i === k); if (!m?.entities?.length || twinFrom(f, at)) return f;
      const { name, ...rest } = f, twin = add({ ...f, entities: m.entities }, title(m.entities[0])); if (!twin) return f; for (const q of linkKeys(f.type)) delete rest[q]; const { type, ...x } = rest; return { type, twin, ...x };
    }) : rc.furniture;
    if (more.length || F) rc.furniture = [...arr(F), ...more];
    return rc;
  });
  const { area_devices, ...c } = cfg, was = c.room != null && rooms.findIndex(r => isObj(r) && r.area === c.room);
  if (was !== false && was >= 0) c.room = out[was].id; // the only room it shows
  return { ...c, house: { ...cfg.house, rooms: out, ...(twins.length ? { twins } : {}) } };
}
