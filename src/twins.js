/*
 * Sweet Home — digital twins (`house.twins`): each device of the home defined once, with its type and the sensors that
 * change its state, then placed on the plan as furniture (`twin: <id>` on a piece). What each type can tell, how a twin
 * becomes the links the 3D view reads, the turning of linked pieces into twins, and made-up states to try one out.
 * Pure (no DOM), unit-tested in test/model.test.mjs.
 */
import { cameraRoles } from './sensorart.js';
import { panelsOf } from './netart.js';

const arr = v => (v == null || v === '' ? [] : [].concat(v));
const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
const idOf = e => (typeof e === 'string' ? e : e?.entity || e?.id);
const linksOf = f => arr(f.entities ?? f.entity).map(idOf).filter(Boolean);
export const domOf = id => String(id).split('.')[0];

/* ---------- what each type can tell ---------- */
// a sensor of a twin: k: its key, label, d: the domains offered (the first one stands in when it is tried without a
// sensor), many: a list of them, own: kept out of the piece's linked entities (its own key says it: `to`), fit: which of
// a linked piece's entities it takes
const ONOFF = ['switch', 'binary_sensor', 'input_boolean'], BS = ['binary_sensor', 'input_boolean'];
const word = re => (id, a) => re.test(id.split('.')[1] || '') || re.test(a.device_class || '');
const isPower = (id, a) => domOf(id) === 'sensor' && (a.device_class ? a.device_class === 'power' : a.unit_of_measurement ? ['W', 'kW', 'MW'].includes(a.unit_of_measurement) : /(^|_)(power|potencia|watts?)(_|$)/.test(id.split('.')[1] || ''));
const S = (label, d, more = {}) => ({ k: 'state', label, d, ...more });
const POWER = { k: 'power', label: 'Power sensor (W)', d: ['sensor'], fit: isPower };
const DOOR = { k: 'door', to: 'door_sensor', label: 'Door sensor', d: ['binary_sensor', 'sensor', 'input_boolean'], fit: (id, a) => ['door', 'opening', 'window'].includes(a.device_class) || (domOf(id) === 'binary_sensor' && /(^|_)(door|puerta)(_|$)/.test(id)) };
const TEMP = { k: 'temperature', label: 'Temperature sensor', d: ['sensor'], fit: (id, a) => domOf(id) === 'sensor' && (a.device_class === 'temperature' || /temperatur/.test(id)) };
// `told`: only for its card, it changes nothing in the drawing
const PROGRAM = { k: 'program', told: true, label: 'Program or operation', d: ['select', 'input_select'], fit: id => /^(input_)?select\./.test(id) };
const TODAY = { k: 'energy', told: true, label: 'Energy made today', d: ['sensor'], fit: (id, a) => domOf(id) === 'sensor' && (a.device_class ? a.device_class === 'energy' : a.unit_of_measurement ? ['Wh', 'kWh', 'MWh'].includes(a.unit_of_measurement) : /energ|daily|diari|yield/.test(id)) };
const STATUS = 'Status, plug or switch (running or not)', RUN = ['sensor', ...ONOFF];
const seen = (k, label, re) => ({ k, label, d: BS, many: true, to: k, fit: (id, a) => word(re)(id, a) });
const part = (k, label, to) => ({ k, label, d: BS, own: true, to });
const rate = (k, label, re) => ({ k, told: true, label, d: ['sensor'], fit: (id, a) => domOf(id) === 'sensor' && (a.device_class === 'data_rate' || /[bB](it)?\/s$|bps$/.test(a.unit_of_measurement || '')) && re.test(id.split('.')[1]) });
const appliance = (...more) => ({ roles: [S(STATUS, RUN), ...more, POWER, PROGRAM] });

export const TWIN_KINDS = {
  lamp: { label: 'Lamp', roles: [S('State (says if it is on)', ['light', ...ONOFF]), { k: 'switch', label: 'Switch (turns it on and off)', d: ['light', 'switch', 'input_boolean'] }] },
  tv: { roles: [{ k: 'media', label: 'Media player', d: ['media_player'] }, POWER] },
  camera: { roles: [{ k: 'camera', label: 'Camera (its picture)', d: ['camera'] }, seen('motion', 'Motion', /(^|_)(motion|movimiento)(_|$)/), seen('person', 'Sees a person', /(^|_)(person|persona|people|human)(_|$)/), seen('dog', 'Sees a dog', /(^|_)(dog|perro)(_|$)/), seen('cat', 'Sees a cat', /(^|_)(cat|gato)(_|$)/)], opts: [['stream', 'Name of its live stream in go2rtc (Frigate)', 'text']] },
  thermometer: { roles: [{ k: 'temperature', label: 'Temperature sensor or thermostat', d: ['sensor', 'climate', 'weather'] }, { k: 'humidity', label: 'Humidity sensor', d: ['sensor'], fit: (id, a) => a.device_class === 'humidity' || a.unit_of_measurement === '%' || /(humidity|humedad)/.test(id) }] },
  ac: { roles: [S('Climate entity (empty: the room\'s own)', ['climate'])] },
  radiator: { roles: [S('Thermostat, switch or valve', ['climate', ...ONOFF, 'valve', 'number', 'sensor'])] },
  floorheat: { roles: [S('Thermostat, switch or valve', ['climate', ...ONOFF, 'valve', 'number', 'sensor'])] },
  boiler: { type: 'group', label: 'Boiler', icon: 'mdi:water-boiler' },
  fan: { roles: [S('Fan', ['fan'])] }, blinds: { roles: [S('Cover', ['cover'])] }, curtain: { roles: [S('Cover', ['cover'])] },
  fridge: appliance(DOOR, TEMP), freezer: appliance(DOOR, TEMP), oven: appliance(TEMP, DOOR), cooktop: appliance(), hood: { roles: [S('Fan, switch or status', ['fan', ...RUN]), { k: 'light', label: 'Its light', d: ['light'], fit: id => domOf(id) === 'light' }, POWER] },
  dishwasher: appliance(DOOR), washer: appliance(DOOR), dryer: appliance(DOOR), airfryer: appliance(), coffee: appliance(), kettle: { roles: [S(STATUS, [...RUN, 'water_heater']), POWER] },
  fireplace: { roles: [S('Its switch or thermostat', ['switch', 'climate', 'input_boolean', 'binary_sensor', 'light', 'fan'])] },
  vacuum: { roles: [S('Robot vacuum', ['vacuum'])] },
  pc: { roles: [S('Switch or tracker (says if it is on)', [...ONOFF, 'device_tracker', 'media_player', 'sensor']), POWER] },
  router: { roles: [S('Connection sensor or tracker', ['binary_sensor', 'device_tracker', 'sensor', 'switch'], { fit: (id, a) => !a.unit_of_measurement }), rate('download', 'Download speed', /down|descarga|bajada|(^|_)rx(_|$)/), rate('upload', 'Upload speed', /(^|_)(up|upload|uplink|upstream|subida|carga|tx)(_|$)/), { k: 'clients', told: true, label: 'Connected devices', d: ['sensor'], fit: (id, a) => domOf(id) === 'sensor' && /client|device|dispositivo/.test(id.split('.')[1]) }] },
  charger: { roles: [{ k: 'plug', label: 'Plug', d: ['switch', 'input_boolean'], own: true, to: 'plug' }, { k: 'power', label: 'Power sensor (found from the plug when empty)', d: ['sensor'], own: true, to: 'power' }], opts: [['charging_w', 'Charging above', 'watts']] },
  nightstand: { roles: [{ k: 'light', label: 'Light (its lamp glows)', d: ['light', 'switch'] }, { k: 'plug', label: 'Phone charger plug (the phone shows while it charges)', d: ['switch', 'input_boolean'], own: true, to: 'plug' }, { k: 'power', label: 'Charger power sensor (found from the plug when empty)', d: ['sensor'], own: true, to: 'power' }] },
  sink: { roles: [S('Mirror light', ['light', 'switch'])] }, shower: { roles: [S('Water heater, switch or humidity sensor', ['switch', 'water_heater', 'binary_sensor', 'sensor', 'input_boolean'])] }, towel: { roles: [S('Switch', ONOFF)] },
  irrigation: { roles: [{ k: 'zones', label: 'Valves or switches, one per zone', d: ['valve', ...ONOFF], many: true }] }, sprinkler: { roles: [S('Valve or switch', ['valve', 'switch', 'input_boolean'])] },
  solar: { label: 'String of solar panels', roles: [POWER], opts: [['panels', 'Number of panels', 'count']] }, inverter: { roles: [POWER, S('Status', ['sensor', 'binary_sensor', 'switch', 'select'], { fit: (id, a) => !a.unit_of_measurement && !/energ|daily|diari|yield/.test(id) }), TODAY] }, meter: { roles: [{ ...POWER, label: 'Grid power sensor (W)' }], opts: [['export_positive', 'Positive means exporting (off: importing)', 'bool']] },
  fusebox: { roles: [{ ...POWER, label: 'Home consumption sensor (W)' }, { ...TODAY, label: 'Energy used today' }] },
  car: { roles: [S('Parked or not', ['binary_sensor', 'device_tracker', 'person', 'sensor', 'input_boolean'], { to: 'parked' }), { ...part('plug', 'Plugged in', 'plug'), own: false }, { ...part('charging', 'Charging', 'charging'), own: false }, { k: 'lock', label: 'Lock', d: ['lock'] }, { k: 'climate', label: 'Climate', d: ['climate'] },
    ...[['door', 'Doors'], ['window', 'Car windows']].flatMap(([p, sec]) => [['front_left', 'Front left'], ['front_right', 'Front right'], ['rear_left', 'Rear left'], ['rear_right', 'Rear right']].map(([k, n]) => ({ ...part(`${p}_${k}`, `${n} ${p}`, `${p}s.${k}`), sec }))),
    ...[['boot', 'Boot'], ['bonnet', 'Bonnet'], ['sunroof', 'Sunroof']].map(([k, n]) => ({ ...part(k, n, k), sec: 'Boot, bonnet and sunroof' }))], opts: [['parked_state', 'State that means parked (empty: on, home, parked…)', 'text']] },
  marker: { label: 'Other device', roles: [S('State (says if it is on)', [...ONOFF, 'light', 'fan', 'lock', 'cover', 'climate', 'media_player', 'sensor']), { k: 'switch', label: 'Switch (turns it on and off)', d: ['switch', 'light', 'input_boolean', 'fan'] }] },
};
const ANY = { roles: [S('State (says if it is on)', [...ONOFF, 'light', 'climate', 'sensor']), { k: 'switch', label: 'Switch (turns it on and off)', d: ['switch', 'light', 'input_boolean'] }] };
TWIN_KINDS.group = TWIN_KINDS.boiler; Object.assign(TWIN_KINDS.boiler, ANY, { opts: [['on_state', 'State that means it is on (empty: on)', 'text']] });
const MORE = { k: 'more', label: 'More of its entities (shown when you tap it)', d: null, many: true };
export const kindOfTwin = type => TWIN_KINDS[type] || ANY;
export const rolesOfTwin = type => [...(kindOfTwin(type).roles || ANY.roles), MORE];
// the types offered when a twin is added, most used first
export const TWIN_TYPES = Object.keys(TWIN_KINDS).filter(k => k !== 'group');
const BOILER = { icon: 'mdi:water-boiler', parts: [{ type: 'box', x: 0, z: 0, w: 0.5, d: 0.38, y: 1.02, h: 0.72, color: '#f8fafc', roughness: 0.35 }, { type: 'box', x: 0, z: 0.195, w: 0.26, d: 0.012, y: 1.09, h: 0.09, color: '#0f172a', emissive: '#ff9a3d', emissive_intensity: 1.6 }, ...[-0.15, -0.05, 0.05, 0.15].map(x => ({ type: 'cylinder', x, z: -0.06, radius: 0.014, y: 0.9, h: 0.13, color: '#b87333', metalness: 0.6, roughness: 0.35 })), { type: 'cylinder', x: 0, z: 0, radius: 0.055, y: 1.74, h: 0.16, color: '#e5e7eb' }] };
// the types that are always a digital twin, with a sensor or without: not offered as furniture, and those drawn before become twins
export const ALWAYS_TWIN = ['router'];
export const newTwin = (kind, twins) => { const type = TWIN_KINDS[kind]?.type || kind; return { id: freeId(kind, twins), type, ...(kind === 'boiler' ? { on_state: 'on', look: JSON.parse(JSON.stringify(BOILER)) } : {}), ...(type === 'solar' ? { panels: 4 } : {}), sensors: {} }; };

const OPTS = ['stream', 'charging_w', 'export_positive', 'parked_state', 'on_state'];
const setAt = (o, path, v) => { const [a, b] = path.split('.'); if (b) (o[a] ||= {})[b] = v; else o[a] = v; };
const getAt = (o, path) => { const [a, b] = path.split('.'); return b ? o[a]?.[b] : o[a]; };

/* ---------- a state worked out from several sensors ---------- */
// Instead of a sensor, a twin's state can be conditions, written as Home Assistant's cards write them (`visibility`):
//   state: { condition: and | or | not, conditions: [{ entity, state | state_not | above | below, attribute }, …] }, groups inside groups too.
// What they say is read by the 3D view from an entity made up for it (`exprId`), which exists only inside the card.
const JOINS = ['and', 'or', 'not'], TESTS = ['state', 'state_not', 'above', 'below', 'attribute', 'condition', 'conditions', ...JOINS];
export const isExpr = v => isObj(v) && TESTS.some(k => k in v);
// a group → { join, list }; a condition → null
export const exprGroup = e => { if (!isObj(e)) return null; const j = JOINS.find(k => Array.isArray(e[k])); return j ? { join: j, list: e[j] } : Array.isArray(e.conditions) || JOINS.includes(e.condition) ? { join: JOINS.includes(e.condition) ? e.condition : 'and', list: arr(e.conditions) } : null; };
const yes = v => (v === true ? 'on' : v === false ? 'off' : String(v)), GONE = ['unavailable', 'unknown'], given = v => v != null && v !== '';
export const exprIds = e => { const g = exprGroup(e); return g ? [...new Set(g.list.flatMap(exprIds))] : [idOf(e)].filter(Boolean); };
// true, false, null (a sensor it depends on says nothing) or undefined (not finished: it does not count)
export function exprHolds(e, get) {
  const g = exprGroup(e);
  if (g) {
    const L = g.list.map(x => exprHolds(x, get)).filter(v => v !== undefined); if (!L.length) return undefined;
    if (g.join === 'and') return L.includes(false) ? false : L.includes(null) ? null : true;
    const any = L.includes(true) ? true : L.includes(null) ? null : false; return g.join === 'or' || any === null ? any : !any;
  }
  const id = idOf(e); if (!id) return undefined; const c = isObj(e) ? e : {}, st = get(id), num = given(c.above) || given(c.below);
  if (!num && ['above', 'below', 'state', 'state_not'].some(k => k in c) && !given(c.state) && !given(c.state_not)) return undefined;
  const v = c.attribute ? st?.attributes?.[c.attribute] : st?.state, want = arr(c.state).map(yes), not = arr(c.state_not).map(yes);
  if (v == null || (GONE.includes(String(v)) && !want.includes(String(v)) && !not.includes(String(v)))) return null;
  if (num) { const n = Number(v); return v === '' || isNaN(n) ? null : (!given(c.above) || n > Number(c.above)) && (!given(c.below) || n < Number(c.below)); }
  return not.length ? !not.includes(yes(v)) : (want.length ? want : ['on']).includes(yes(v));
}
const madeOf = t => rolesOfTwin(t?.type).filter(r => !r.many && isExpr(t?.sensors?.[r.k]));
export const hasExpr = t => madeOf(t).length > 0;
export const takesExpr = r => !r.many && (r.k === 'state' || r.k === 'media'); // the ones that say whether it is on
export const MADE = 'sweet_home_expr_', isMade = id => String(id).includes('.' + MADE);
const exprId = (t, r) => `${!r.d || r.d.includes('binary_sensor') ? 'binary_sensor' : r.d[0]}.${MADE}${slug(t.id)}${r.k === 'state' ? '' : '_' + r.k}`;
function exprState(t, r, get) {
  const id = exprId(t, r), d = domOf(id), v = exprHolds(t.sensors[r.k], get), [state, a] = v == null ? ['unavailable'] : d === 'climate' ? (v ? ['heat', { hvac_action: 'heating' }] : ['off', { hvac_action: 'off' }]) : WORDS[d]?.[v ? 'on' : 'off'] || [v ? 'on' : 'off'];
  return { entity_id: id, state, attributes: { friendly_name: t.name || '', ...a } };
}
// a twin with those entities in place of its conditions, which say `on` or `off` whatever state the sensors call on
export function flatTwin(t) {
  const M = madeOf(t); if (!M.length) return t;
  const { on_state, parked_state, ...o } = t; if (o.type === 'group') o.on_state = 'on'; else if (o.type === 'car') o.parked_state = 'on';
  return { ...o, sensors: { ...t.sensors, ...Object.fromEntries(M.map(r => [r.k, exprId(t, r)])) } };
}
// Home Assistant's states with those entities; out of the lists made from every entity (not enumerable). `was`: a Map kept
// between calls, so one that says the same is still the same object
export function withExprs(states, twins, was = new Map()) {
  const T = twins.filter(hasExpr); if (!T.length || !states) return states; const o = { ...states };
  for (const t of T) for (const r of madeOf(t)) {
    const n = exprState(t, r, id => states[id]), old = was.get(n.entity_id), st = old && old.state === n.state && old.attributes.friendly_name === n.attributes.friendly_name ? old : n;
    was.set(n.entity_id, st); Object.defineProperty(o, n.entity_id, { value: st, enumerable: false, configurable: true });
  }
  return o;
}
// every real entity of a twin, those of its conditions too
export const twinSensors = t => [...new Set(rolesOfTwin(t?.type).flatMap(r => arr(t?.sensors?.[r.k]).flatMap(v => (isExpr(v) ? exprIds(v) : idOf(v)))).filter(Boolean))];

/* ---------- a twin as the links of its piece ---------- */
export const twinLinks = raw => { const t = flatTwin(raw); // { entities, plug, doors… }: what the 3D view reads from a piece
  const s = isObj(t?.sensors) ? t.sensors : {}, o = {}, ids = [], ruled = t !== raw && t.type !== 'car';
  for (const r of rolesOfTwin(t?.type)) {
    if (ruled && ((r.k === 'switch' && t.type !== 'lamp') || (r.k === 'power' && t.type !== 'inverter' && !r.own) || r.k === 'more' || r.told)) continue; // its conditions alone say whether it is on
    const v = arr(s[r.k]).map(idOf).filter(Boolean); if (!r.own) ids.push(...v);
    if (r.to && (v.length || r.to === 'parked')) setAt(o, r.to, v.length ? (r.many ? v : v[0]) : false);
  }
  if (t?.type === 'camera' && ids.length) for (const k of ['motion', 'person', 'dog', 'cat']) o[k] ??= false;
  if (ids.length) o.entities = [...new Set(ids)];
  for (const k of OPTS) if (t?.[k] !== undefined && t[k] !== '') o[k] = t[k];
  return o;
};
// the keys of a piece of this type that its twin stands for
export const linkKeys = type => ['entity', 'entities', ...OPTS, ...(type === 'camera' ? ['camera'] : []), ...rolesOfTwin(type).filter(r => r.to).map(r => r.to.split('.')[0])];
export const twinsOf = cfg => arr(cfg?.house?.twins).filter(t => isObj(t) && t.id != null && typeof t.type === 'string');
// a piece with its twin's name, picture and links (a piece of its own, or with a twin that is gone, as it is)
export function withTwin(f, twins) {
  const t = f?.twin != null && twins.find(x => String(x.id) === String(f.twin)); if (!t) return f;
  const o = { ...f }; for (const k of linkKeys(t.type)) delete o[k];
  if (isObj(t.focus)) o.focus = t.focus; Object.assign(o, twinLinks(t)); if (!o.name && t.name) o.name = t.name; if (t.look) for (const [k, v] of Object.entries(t.look)) o[k] ??= v;
  return o;
}
// how the 3D view looks at it when it is tapped, set by turning its picture in the editor (`focus: { turn, height, size }`): degrees
// round it from its front (to the right of who stands before it), degrees over the floor, and how much of the window it fills.
// null: worked out by the view
export function focusView(F) {
  const n = v => (v == null || v === '' || isNaN(Number(v)) ? null : Number(v)), turn = n(F?.turn), h = n(F?.height), size = n(F?.size); if (turn == null) return null;
  return { turn: turn * Math.PI / 180, down: Math.min(1.55, Math.max(0.12, (90 - (h ?? 35)) * Math.PI / 180)), size: Math.min(4, Math.max(0.03, size ?? 0.6)) };
}
export const focusOf = (theta, phi, size) => ({ turn: Math.round(Math.atan2(Math.sin(theta), Math.cos(theta)) * 180 / Math.PI), height: Math.round(90 - phi * 180 / Math.PI), size: Math.round(size * 100) / 100 });
export function expandTwins(cfg) {
  const T = twinsOf(cfg), H = cfg?.house; if (!T.length) return cfg;
  const L = list => (Array.isArray(list) ? list.map(f => (isObj(f) ? withTwin(f, T) : f)) : list);
  return { ...cfg, house: { ...H, ...(H.furniture ? { furniture: L(H.furniture) } : {}), ...(Array.isArray(H.rooms) ? { rooms: H.rooms.map(r => (Array.isArray(r?.furniture) ? { ...r, furniture: L(r.furniture) } : r)) } : {}) } };
}

/* ---------- what its card shows (twincard.js draws it) ---------- */
export const SHOW_AS = [['row', 'Row'], ['big', 'Large value'], ['graph', 'Graph'], ['bar', 'Bar']];
// the entities of a twin, its own sensors first, then the rest of their devices (not the hidden ones, settings nor diagnostics)
export function twinIds(w, H) {
  if (['solar', 'fusebox'].includes(w.type)) return [...new Set(twinSensors(w))].filter(id => H?.states?.[id]); // a string of panels, the home's use: its own sensors, not all of the inverter that gives them
  const own = rolesOfTwin(w.type).flatMap(r => arr(w.sensors?.[r.k])).filter(v => !isExpr(v)).map(idOf).filter(Boolean), E = H?.entities || {}, D = new Set(own.map(id => E[id]?.device_id).filter(Boolean));
  return [...new Set([...twinSensors(w), ...(D.size ? Object.keys(E).filter(id => D.has(E[id].device_id) && !E[id].hidden && !E[id].entity_category) : [])])].filter(id => H?.states?.[id]);
}
export const autoItems = (w, H) => twinIds(w, H).map(entity => ({ entity, ...(domOf(entity) === 'camera' ? { full: true } : {}) }));
const cleanItem = x => (typeof x === 'string' ? { entity: x } : !isObj(x) ? null : x.heading != null ? { heading: String(x.heading) } : isObj(x.card) ? { ...x } : x.type ? { card: x } : typeof x.entity === 'string' && x.entity ? x : null);
// → { auto, title, columns, items }
export function cardOfTwin(w, H) {
  const c = isObj(w?.card) ? w.card : null, items = c && Array.isArray(c.items) ? c.items.map(cleanItem).filter(Boolean) : null;
  return { auto: !items, title: c?.title ? String(c.title) : '', columns: Math.min(3, Math.max(1, Math.round(Number(c?.columns) || 1))), items: items || autoItems(w, H) };
}

/* ---------- linked pieces into twins ---------- */
const slug = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 40);
export function freeId(name, twins) { const b = slug(name) || 'twin', has = new Set(arr(twins).map(t => String(t.id))); let id = b; for (let n = 2; has.has(id); n++) id = `${b}_${n}`; return id; }
// a linked piece as a twin (without its id), or null when it has nothing to link. `at(id)`: an entity's attributes
export function twinFrom(f, at = () => ({})) {
  const type = String(f.type || 'box').toLowerCase(), ids = linksOf(f), roles = rolesOfTwin(type), sensors = {}, left = [...new Set(ids)];
  const own = roles.filter(r => r.to && !['parked', 'door_sensor'].includes(r.to) && type !== 'camera'); // its own keys: `plug`, `doors`…
  if (!ids.length && !own.some(r => getAt(f, r.to)) && !(type === 'camera' && (f.stream || f.camera))) return null;
  const put = (r, id) => { if (r.many) (sensors[r.k] ||= []).push(id); else sensors[r.k] = id; };
  if (type === 'camera') {
    const C = cameraRoles({ ...f, entities: ids }), cam = [...arr(f.camera), ...ids].find(id => String(id).startsWith('camera.')); if (cam) sensors.camera = cam;
    for (const k of ['motion', 'person', 'dog', 'cat']) if (C[k].length) sensors[k] = [...C[k]];
    const told = new Set([cam, ...Object.values(C).flat()]); for (const id of ids) if (!told.has(id)) put(MORE, id);
  } else {
    if (type === 'car' && left.length) sensors.state = left[0]; // the first one says whether it is parked
    for (const r of own) { const v = idOf(getAt(f, r.to)); if (v) { sensors[r.k] = v; if (!r.own && v !== sensors.state) left.splice(0, left.length, ...left.filter(x => x !== v)); } }
    if (type === 'car') left.shift();
    const rest = roles.filter(r => r.k !== 'more' && (!r.to || r.k === 'door'));
    left.forEach(id => {
      const a = at(id) || {}, free = r => r.many || !sensors[r.k];
      const r = rest.find(x => x.fit && free(x) && x.fit(id, a)) || rest.find(x => !x.fit && free(x) && x.d.includes(domOf(id)));
      put(r || MORE, id);
    });
  }
  const t = { type, ...(f.name ? { name: f.name } : {}) }; for (const k of OPTS) if (f[k] !== undefined) t[k] = f[k];
  return { ...t, sensors };
}
// solar panels: a twin is a string of `panels` of them, each one a piece of its own on the plan (`panel`: its number in the
// string). A piece that holds several (`panels: [[x, z], …]`), as it was, comes apart
const arrayOf = f => f?.type === 'solar' && f.panel == null && Array.isArray(f.panels) && panelsOf(f).length > 0;
const r3 = v => Math.round(v * 1000) / 1000;
const apart = f => panelsOf(f).map((q, i) => ({ type: 'solar', twin: f.twin, panel: i + 1, x: r3((Number(f.x) || 0) + q.x), z: r3((Number(f.z) || 0) + q.z), panels: [q.lying ? [0, 0, 'h'] : [0, 0]], ...(f.panel_size ? { panel_size: f.panel_size } : {}), ...(f.y != null ? { y: f.y } : {}), ...(f.facing ? { facing: f.facing } : {}), ...(f.tilt != null ? { tilt: f.tilt } : {}) }));
// the numbers of a string that are not on the plan (`placed`: its pieces); null: not a string of panels one by one
export function panelsLeft(w, placed) {
  const n = w?.type === 'solar' ? Math.round(Number(w.panels)) || 0 : 0; if (n < 1 || placed.some(f => f.panel == null)) return null;
  const has = new Set(placed.map(f => Number(f.panel))); return Array.from({ length: n }, (_, i) => i + 1).filter(k => !has.has(k));
}

// every linked piece of a config as a twin of its own, placed there. A twin is in one place only: one that was put in several
// (heating of several rooms with one thermostat) becomes one for each, with the same sensors, called after its room.
// `called(type, room, index)`: what a piece is and the room it is in, in words. Returns the same config when there is nothing
// to do; `n`: linked pieces that became twins, `split`: places that got a twin of their own
// what a twin has among `more` and now has a field for goes to it (the oven's program, the energy an inverter made today)
function settled(w, at) {
  const m = arr(w.sensors?.more); if (!m.length) return w; const s = { ...w.sensors }, left = [];
  for (const id of m) { const r = rolesOfTwin(w.type).find(x => x.told && !s[x.k] && x.fit(idOf(id) || '', at(id) || {})); if (r) s[r.k] = id; else left.push(id); }
  if (left.length === m.length) return w; delete s.more; if (left.length) s.more = left; return { ...w, sensors: s };
}
export function linkTwins(cfg, at, called = (type, r) => [type, r?.name || '']) {
  const H = cfg?.house; if (!isObj(H)) return { config: cfg, n: 0, split: 0 };
  const T0 = twinsOf(cfg), T1 = T0.map(w => settled(w, at)); if (T1.some((w, i) => w !== T0[i])) return linkTwins({ ...cfg, house: { ...H, twins: T1 } }, at, called);
  let twins = [...T0], n = 0, split = 0; const lists = [...arr(H.rooms).map((r, i) => [r?.furniture, r, i]), [H.furniture, null, -1]].filter(x => Array.isArray(x[0]));
  const key = t => { const { id, look, ...k } = t; return JSON.stringify([k.type, k.name || '', k.sensors, OPTS.map(o => k[o])]); };
  // the pieces that share a twin, or the same links
  const own = new Map(), same = new Map(), join = (k, f, r, i, t) => { const g = same.get(k) || same.set(k, []).get(k); g.push(f); own.set(f, { g, t, r, i }); };
  for (const [L, r, i] of lists) for (const f of L) {
    if (!isObj(f)) continue;
    if (f.twin != null) { const t = twins.find(x => String(x.id) === String(f.twin)); if (t && f.panel == null) join('id:' + t.id, f, r, i, null); } else { const t = twinFrom(f, at) || (ALWAYS_TWIN.includes(f.type) ? { type: f.type, ...(f.name ? { name: f.name } : {}), sensors: {} } : null); if (t) join(key(t), f, r, i, t); }
  }
  if (![...own].some(([f, o]) => o.t || o.g.length > 1 || arrayOf(f))) return { config: cfg, n: 0, split: 0 };
  const used = new Set(twins.map(t => t.name).filter(Boolean)), named = (base, r, i) => {
    const [what, room] = called(base.type, r, i), b = base.name || what, x = room && !` ${b} `.toLowerCase().includes(` ${room} `.toLowerCase()) ? `${b} ${room}` : b; let q = x; for (let k = 2; used.has(q); k++) q = `${x} ${k}`; used.add(q); return q;
  };
  const turn = f => {
    const o = own.get(f); if (!o) return f; const { g, t, r, i } = o;
    if (!t) { // on the plan already
      if (g.length < 2) return f; const w = twins.find(x => String(x.id) === String(f.twin)), first = g[0] === f;
      if (first) { g.base = w; const x = { ...w, name: named(w, r, i) }; twins = twins.map(q => (q === w ? x : q)); return f; }
      split++; const { id, ...rest } = JSON.parse(JSON.stringify(g.base)), name = named(rest, r, i), x = { id: freeId(name, twins), ...rest, name }; twins.push(x); return { ...f, twin: x.id };
    }
    n++; const name = g.length > 1 ? named(t, r, i) : t.name, x = { id: freeId(name || (Object.values(t.sensors).flat()[0] || t.type).split('.').pop(), twins), ...t, ...(name ? { name } : {}) }; twins.push(x);
    const q = {}, gone = linkKeys(t.type); for (const [k, v] of Object.entries(f)) if (!gone.includes(k) && k !== 'name') q[k] = v; // in the same order, with the twin after its type
    const { type, ...rest } = q; return { ...(type !== undefined ? { type } : {}), twin: x.id, ...rest };
  };
  const each = f => { // a string: its panels one by one
    const q = turn(f); if (!arrayOf(q) || q.twin == null) return [q]; if (own.get(f)?.t == null) n++;
    const L = apart(q); twins = twins.map(w => (String(w.id) === String(q.twin) ? { ...w, panels: Math.max(L.length, Number(w.panels) || 0) } : w)); return L;
  };
  const rooms = Array.isArray(H.rooms) ? H.rooms.map(r => (Array.isArray(r?.furniture) ? { ...r, furniture: r.furniture.flatMap(each) } : r)) : null, loose = Array.isArray(H.furniture) ? H.furniture.flatMap(each) : null;
  return { config: { ...cfg, house: { ...H, ...(loose ? { furniture: loose } : {}), ...(rooms ? { rooms } : {}), twins } }, n, split };
}

/* ---------- trying a twin out ---------- */
// what can be tried on each type: [key, label, icon, { sensor: what it says }]. A sensor says: 'on' / 'off', a number, or a state with attributes
const OFF = ['off', 'Off', 'mdi:power-off'], ON = ['on', 'On', 'mdi:power'], one = (off = OFF, on = ON, k = 'state') => [[...off, { [k]: 'off' }], [...on, { [k]: 'on' }]];
const both = (lit, more = {}) => ({ state: lit, switch: lit === 'off' ? 'off' : 'on', ...more });
const RUNS = [[...OFF, { state: 'off', power: 0 }], ['run', 'Running', 'mdi:play', { state: 'on', power: 900 }]], COLD = [['closed', 'Door closed', 'mdi:door-closed', { door: 'off' }], ['open', 'Door open', 'mdi:door-open', { door: 'on' }]];
const HEATS = [[...OFF, { state: { climate: ['off', { hvac_action: 'off', current_temperature: 19 }], any: 'off' } }], ['idle', 'On, not heating', 'mdi:thermometer-check', { state: { climate: ['heat', { hvac_action: 'idle', current_temperature: 21.5 }] } }, 'climate'], ['heat', 'Heating', 'mdi:fire', { state: { climate: ['heat', { hvac_action: 'heating', current_temperature: 20 }], any: 'on' } }]];
const cool = (k, label, icon, act) => [k, label, icon, { state: { climate: [k, { hvac_action: act, current_temperature: 24, temperature: 22 }] } }];
const warm = (k, label, icon, t, h) => [k, label, icon, { temperature: { climate: [t < 20 ? 'heat' : 'off', { current_temperature: t, current_humidity: h, hvac_action: t < 20 ? 'heating' : 'off' }], weather: ['sunny', { temperature: t }], any: [t, '°C', 'temperature'] }, humidity: [h, '%', 'humidity'] }];
const lit = (rgb, b) => ({ light: ['on', { brightness: b, ...(rgb ? { rgb_color: rgb } : {}) }], any: 'on' });
const HERE = { state: 'on', plug: 'off', charging: 'off' };
const TRY = {
  lamp: [[...OFF, both('off')], [...ON, both(lit(null, 255))], ['dim', 'Dimmed', 'mdi:brightness-4', both(lit(null, 40)), 'light'], ['color', 'Colored', 'mdi:palette', both(lit([80, 120, 255], 230)), 'light']],
  tv: [[...OFF, { media: 'off', power: 0 }], [...ON, { media: 'on', power: 90 }]],
  camera: [['calm', 'Nothing', 'mdi:cctv', {}], ['motion', 'Motion', 'mdi:motion-sensor', { motion: 'on' }], ['person', 'A person', 'mdi:walk', { motion: 'on', person: 'on' }], ['dog', 'A dog', 'mdi:dog-side', { motion: 'on', dog: 'on' }], ['cat', 'A cat', 'mdi:cat', { motion: 'on', cat: 'on' }]],
  thermometer: [warm('cold', 'Cold', 'mdi:snowflake', 16, 55), warm('mild', 'Mild', 'mdi:thermometer', 21.5, 48), warm('hot', 'Hot', 'mdi:white-balance-sunny', 29, 35)],
  ac: [[...OFF, { state: { climate: ['off', { hvac_action: 'off' }] } }], cool('cool', 'Cooling', 'mdi:snowflake', 'cooling'), cool('heat', 'Heating', 'mdi:fire', 'heating'), cool('dry', 'Drying', 'mdi:water-percent', 'drying'), cool('fan_only', 'Fan only', 'mdi:fan', 'fan')],
  radiator: HEATS, floorheat: HEATS, fan: [[...OFF, { state: 'off' }], ['slow', 'Slow', 'mdi:fan-speed-1', { state: ['on', { percentage: 25 }] }], ['fast', 'Fast', 'mdi:fan-speed-3', { state: ['on', { percentage: 100 }] }]],
  fridge: COLD, freezer: COLD, oven: [RUNS[0], ['run', 'Running', 'mdi:play', { state: 'on', power: 900, temperature: [200, '°C', 'temperature'] }]], dishwasher: RUNS, washer: RUNS, dryer: RUNS,
  cooktop: RUNS, airfryer: RUNS, coffee: RUNS, kettle: RUNS, hood: [[...OFF, { state: 'off', light: 'off', power: 0 }], ['run', 'Running', 'mdi:fan', { state: 'on', light: 'off', power: 900 }], ['light', 'Light on', 'mdi:lightbulb', { state: 'off', light: 'on', power: 0 }]],
  vacuum: [['docked', 'Docked', 'mdi:home-import-outline', { state: ['docked'] }], ['cleaning', 'Cleaning', 'mdi:robot-vacuum', { state: ['cleaning'] }]],
  pc: [[...OFF, { state: 'off', power: 0 }], [...ON, { state: 'on', power: 180 }]],
  router: [['down', 'Offline', 'mdi:lan-disconnect', { state: 'off' }], ['up', 'Online', 'mdi:lan-connect', { state: 'on' }]],
  charger: [[...OFF, { plug: 'off', power: 0 }], ['idle', 'Plug on, not charging', 'mdi:power-plug', { plug: 'on', power: 0 }], ['on', 'Charging', 'mdi:battery-charging', { plug: 'on', power: 18 }]],
  nightstand: [[...OFF, { light: 'off', plug: 'off', power: 0 }], ['light', 'Light on', 'mdi:lightbulb', { light: 'on', plug: 'off', power: 0 }], ['on', 'Charging', 'mdi:battery-charging', { light: 'off', plug: 'on', power: 18 }]],
  shower: [[...OFF, { state: { sensor: [50, '%', 'humidity'], water_heater: ['off'], any: 'off' } }], [...ON, { state: { sensor: [90, '%', 'humidity'], water_heater: ['electric'], any: 'on' } }]],
  irrigation: [[...OFF, {}], ['one', 'One zone', 'mdi:sprinkler', { zones: 1 }], ['all', 'Every zone', 'mdi:sprinkler-variant', { zones: 3 }]],
  solar: [['night', 'No sun', 'mdi:weather-night', { power: 0 }], ['some', 'Some sun', 'mdi:weather-partly-cloudy', { power: 900 }], ['full', 'Full sun', 'mdi:weather-sunny', { power: 4500 }]],
  inverter: [['night', 'Stopped', 'mdi:power-off', { state: 'off', power: 0 }], ['some', 'Generating a little', 'mdi:solar-power', { state: 'on', power: 700 }], ['full', 'Generating a lot', 'mdi:solar-power-variant', { state: 'on', power: 4500 }]],
  meter: [['none', 'Nothing', 'mdi:minus', { power: 0 }], ['in', 'Importing', 'mdi:transmission-tower-import', { power: 1800 }], ['out', 'Exporting', 'mdi:transmission-tower-export', { power: -1800 }]],
  fusebox: [['low', 'Low use', 'mdi:flash-outline', { power: 300 }], ['some', 'Medium use', 'mdi:flash', { power: 3000 }], ['high', 'High use', 'mdi:flash-alert', { power: 5500 }]],
  car: [['away', 'Away', 'mdi:car-off', { ...HERE, state: 'off' }], ['here', 'Parked', 'mdi:car', HERE], ['plug', 'Plugged in', 'mdi:power-plug', { ...HERE, plug: 'on' }], ['charging', 'Charging', 'mdi:battery-charging', { ...HERE, plug: 'on', charging: 'on' }],
    ['doors', 'Doors open', 'mdi:car-door', { ...HERE, door_front_left: 'on', door_front_right: 'on', door_rear_left: 'on', door_rear_right: 'on' }], ['boot', 'Boot and bonnet open', 'mdi:car-back', { ...HERE, boot: 'on', bonnet: 'on' }]],
};
for (const k of ['blinds', 'curtain']) TRY[k] = [['open', 'Open', 'mdi:blinds-open', { state: ['open', { current_position: 100 }] }], ['half', 'Halfway', 'mdi:arrow-split-horizontal', { state: ['open', { current_position: 50 }] }], ['closed', 'Closed', 'mdi:blinds', { state: ['closed', { current_position: 0 }] }]];
TRY.marker = TRY.group = [[...OFF, both('off')], [...ON, both('on')]]; for (const k of ['sink', 'towel', 'sprinkler', 'fireplace']) TRY[k] = one();
export const triesOf = t => (TRY[t.type] || TRY.marker).filter(x => !x[4] || domains(flatTwin(t)).includes(x[4]));
const roleDom = (t, r) => { const v = arr(t.sensors?.[r.k]).map(idOf).find(Boolean); return v ? domOf(v) : r.d?.[0]; };
const domains = t => rolesOfTwin(t.type).filter(r => r.d).map(r => roleDom(t, r));

const WORDS = { climate: { on: ['heat', { hvac_action: 'heating', current_temperature: 20 }], off: ['off', { hvac_action: 'off' }] }, cover: { on: ['open', { current_position: 100 }], off: ['closed', { current_position: 0 }] }, valve: { on: ['open'], off: ['closed'] }, lock: { on: ['unlocked'], off: ['locked'] }, media_player: { on: ['playing'], off: ['off'] }, device_tracker: { on: ['home'], off: ['not_home'] }, person: { on: ['home'], off: ['not_home'] }, water_heater: { on: ['electric'], off: ['off'] }, vacuum: { on: ['cleaning'], off: ['docked'] }, number: { on: ['60'], off: ['0'] }, select: { on: ['on'], off: ['off'] }, light: { on: ['on', { brightness: 255 }], off: ['off'] } };
// `t` with sensors of its own that exist nowhere in Home Assistant, and their states: what `key` says (null: what the real
// sensors, read through `get`, say now). Nothing the 3D view does with them can reach a real device.
export function tryTwin(t0, key, read = () => null) {
  const t = flatTwin(t0), made = new Map(madeOf(t0).map(r => exprState(t0, r, read)).map(s => [s.entity_id, s])), get = id => made.get(id) || read(id);
  const want = key == null ? null : (triesOf(t).find(x => x[0] === key) || triesOf(t)[0])[3], sensors = {}, states = {};
  const say = (id, d, v, a0) => {
    if (typeof v === 'object' && !Array.isArray(v)) v = v[d] ?? v.any ?? 'on';
    let state, a = {};
    if (Array.isArray(v) && typeof v[0] === 'number') [state, a.unit_of_measurement, a.device_class] = v; else if (Array.isArray(v)) [state, a = {}] = v;
    else if (typeof v === 'number') { state = v; a = { unit_of_measurement: 'W', device_class: 'power' }; } else {
      const mean = t.type === 'group' ? t.on_state : t.type === 'car' && id.endsWith('_state') ? t.parked_state : null, exact = mean === true ? 'on' : mean === false ? 'off' : mean != null && mean !== '' ? String(mean).split(',')[0].trim() : null;
      if (exact != null) state = v === 'on' ? exact : exact === 'off' ? 'on' : 'off'; else if (d === 'sensor') state = a0?.unit_of_measurement ? (v === 'on' ? 900 : 0) : t.type === 'car' ? v: t.type === 'router' ? (v === 'on' ? 'connected' : 'disconnected') : v === 'on' ? 'running' : 'off'; else [state, a = {}] = WORDS[d]?.[v] || [v];
      if (d === 'sensor' && a0?.unit_of_measurement) a = { unit_of_measurement: a0.unit_of_measurement === 'kW' ? 'W' : a0.unit_of_measurement, device_class: a0.device_class };
    }
    states[id] = { entity_id: id, state: String(state), attributes: { friendly_name: ' ', ...a } };
  };
  for (const r of rolesOfTwin(t.type)) {
    const real = arr(t.sensors?.[r.k]).map(idOf).filter(Boolean), list = [];
    if (want) {
      if (r.k === 'more' || r.told) continue;
      let v = want[r.k]; if (v === undefined && !real.length) { if (!['camera', 'motion', 'zones'].includes(r.k)) continue; }
      if (r.k === 'power' && real.length === 0 && ['tv', 'pc', 'inverter'].includes(t.type) && t.type !== 'inverter') continue; // its state says enough
      if (r.k === 'temperature' && v === undefined) continue;
      const n = r.k === 'zones' ? Math.max(real.length, 3) : 1;
      for (let i = 0; i < n; i++) { const d = real[i] ? domOf(real[i]) : roleDom(t, r) || 'binary_sensor', id = `${d}.sweet_home_try_${i ? i + '_' : ''}${r.k}`; say(id, d, r.k === 'zones' ? (i < (v || 0) ? 'on' : 'off') : v ?? 'off', real[i] ? get(real[i])?.attributes : null); if (t.type === 'meter' && t.export_positive && typeof v === 'number') states[id].state = String(-v || 0); list.push(id); }
    } else real.forEach((x, i) => { const st = get(x), id = `${domOf(x)}.sweet_home_try_${i ? i + '_' : ''}${r.k}`; if (st) { const { entity_picture, ...a } = st.attributes || {}; states[id] = { ...st, entity_id: id, attributes: a }; } list.push(id); });
    if (list.length) sensors[r.k] = r.many ? list : list[0];
  }
  const { stream, ...rest } = t; return { twin: { ...rest, id: 'try', sensors }, states };
}
// a piece made of parts whose lit part (a boiler's screen) looks sideways or back: its parts turned, so it looks at the viewer
function partsToFront(parts) {
  const lit = parts.find(q => isObj(q) && q.emissive), x = Number(lit?.x) || 0, z = Number(lit?.z) || 0; if (!lit || (z > 0 && z >= Math.abs(x)) || (!x && !z)) return parts;
  const turn = q => { const o = { ...q, x: -(Number(q.z) || 0), z: Number(q.x) || 0 }; for (const [a, b] of [['w', 'd'], ['d', 'w']]) if (q[b] !== undefined) o[a] = q[b]; else delete o[a]; return o; };
  let L = parts; for (let n = Math.abs(x) > Math.abs(z) ? (x > 0 ? 1 : 3) : 2; n; n--) L = L.map(q => (isObj(q) ? turn(q) : q)); return L;
}
// the little house a twin is tried in: a floor with the piece on it, facing the viewer, and no walls. `look`: a piece placed
// with this twin (its size, colors, type), or a new one's settings. `fronted`: turned sideways, its width and depth swap
export function tryHouse(t, look = {}, fronted = false) {
  const f0 = look || {};
  const type = t.type, num = (v, d) => (v == null || v === '' || isNaN(Number(v)) ? d : Number(v)), out = ['car', 'solar', 'sprinkler', 'tree', 'pool'].includes(type);
  // a string of panels: as many as it has, in one to three rows
  const N = type === 'solar' ? Math.min(60, Math.max(0, Math.round(num(t.panels, 0)))) : 0, rows = N <= 4 ? 1 : N <= 12 ? 2 : 3, cols = Math.ceil(N / rows), [pw, ph] = Array.isArray(f0.panel_size) ? f0.panel_size : [1, 1.7];
  const [W, D] = { car: [6.4, 6], solar: N ? [cols * (pw + 0.05) + 1, rows * ph * 0.87 + 1.2] : [3.6, 3], floorheat: [3, 2.6], camera: [3, 3.4], sprinkler: [5, 5], vacuum: [2.2, 2] }[type] || [2.6, 2.2];
  const f = { ...look, type, twin: 'try' }, span = f._span ? 2 * f._span[0] : f.from && f.to ? Math.hypot(f.to[0] - f.from[0], f.to[1] - f.from[1]) : null, turned = ['e', 'w'].includes(f.facing);
  for (const k of ['from', 'to', '_span', 'x', 'z', 'x0', 'x1', 'z0', 'z1', 'level', 'room', 'wallbox', 'bay', 'panels', 'panel', 'pipes', 'name', 'badge']) delete f[k];
  if (fronted && turned) [f.w, f.d] = [f.d, f.w]; for (const k of ['w', 'd']) if (f[k] === undefined) delete f[k]; if (f.facing !== undefined) f.facing = 's'; if (type === 'camera') { delete f.aim; f.y ??= 1.25; }
  if (N) { delete f.w; delete f.d; delete f.y; delete f.tilt; f.facing = 's'; f.panels = Array.from({ length: N }, (_, i) => { const row = Math.floor(i / cols), n = Math.min(cols, N - row * cols); return [r3((i % cols - (n - 1) / 2) * (pw + 0.05)), r3((row - (rows - 1) / 2) * (ph + 0.05))]; }); }
  if (type === 'group' && Array.isArray(f.parts)) f.parts = partsToFront(f.parts);
  const house = { rooms: [{ id: 'try', name: ' ', rects: [[0, 0, W, D]], label: false, outdoor: out, floor: out ? (type === 'car' ? 'asphalt' : 'grass') : 'wood', walls: false, stairs: false, furniture: [f] }], walls: [], twins: [t] };
  if (type === 'blinds' || type === 'curtain') { const s = Math.min(2.2, span || 1.4); f.from = [W / 2 - s / 2, D / 2]; f.to = [W / 2 + s / 2, D / 2]; } else {
    f.x = W / 2; f.z = D / 2;
  }
  if (type === 'car' && (t.sensors?.plug || t.sensors?.charging)) f.wallbox = [W / 2 + 1.7, D / 2 + 1.6, 1, 'w'];
  if (type === 'charger' || type === 'kettle') house.rooms[0].furniture.push({ type: 'table', x: W / 2, z: D / 2, w: 0.8, d: 0.6 });
  if (['cooktop', 'coffee', 'airfryer'].includes(type) && f.y == null) house.rooms[0].furniture.push({ type: 'block', x: W / 2, z: D / 2, w: 1.3, d: 0.6, h: 0.9 }); // on a counter
  return house;
}
