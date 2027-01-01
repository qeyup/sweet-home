/*
 * Sweet Home — turning a switch on or off later: in some minutes, once at a time, or every week. Home Assistant's Scheduler
 * integration (github.com/nielsfaber/scheduler-component, from HACS) keeps them and does them, with this card closed too:
 * here, what is sent to it (`scheduler.add`) and what its list of schedules says about one entity. Times are Home
 * Assistant's, not the phone's. Pure (no DOM), unit-tested in test/model.test.mjs; twincard.js draws it.
 */
const arr = v => (v == null || v === '' ? [] : [].concat(v)), pad = n => String(n).padStart(2, '0');
export const DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
export const MAX_MIN = 1440;
// what can be scheduled: what has a plain switch in its row
export const SWITCHED = ['light', 'switch', 'input_boolean', 'fan', 'humidifier', 'siren'];
export const canSchedule = id => SWITCHED.includes(String(id).split('.')[0]);
// does this twin have the row for that entity? `schedule`: a list of entities, or true for all of its switches
export const hasSchedule = (w, id) => canSchedule(id) && (w?.schedule === true || arr(w?.schedule).includes(id));

// a moment as the clock of a time zone says it: { date: '2027-01-31', time: '22:30:05' }
export function zoned(ms, tz) {
  const say = timeZone => Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(new Date(ms)).map(p => [p.type, p.value]));
  let p; try { p = say(tz || undefined); } catch (e) { p = say(undefined); }
  return { date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}:${p.second}` };
}
export const nextDay = d => new Date(Date.parse(d + 'T00:00:00Z') + 864e5).toISOString().slice(0, 10);
const TIME = /^([01]\d|2[0-3]):[0-5]\d/;
// the day a time comes next: today, or tomorrow when it has passed
export const dayOf = (time, now, tz) => { const n = zoned(now, tz); return `${time.slice(0, 5)}:00` > n.time ? n.date : nextDay(n.date); };

// what to send: f: { mode: 'in' | 'at' | 'week', on, min, time: 'HH:MM', days }; null while it is not complete.
// Once: only on its day, so one that Home Assistant missed (it was off) is not done a day late
export function addData(id, f, now, tz) {
  let at; const once = (date, start) => ({ weekdays: ['daily'], start_date: date, end_date: date, repeat_type: 'single', start });
  if (f.mode === 'in') { const m = Math.round(Number(f.min)); if (!(m >= 1 && m <= MAX_MIN)) return null; const z = zoned(now + m * 6e4, tz); at = once(z.date, z.time); }
  else if (!TIME.test(f.time || '')) return null;
  else if (f.mode === 'at') at = once(dayOf(f.time, now, tz), `${f.time.slice(0, 5)}:00`);
  else { const d = DAYS.filter(x => arr(f.days).includes(x)); if (!d.length) return null; at = { weekdays: d.length === 7 ? ['daily'] : d, repeat_type: 'repeat', start: `${f.time.slice(0, 5)}:00` }; }
  const { start, ...rest } = at; return { ...rest, timeslots: [{ start, actions: [{ service: `${id.split('.')[0]}.turn_${f.on ? 'on' : 'off'}`, entity_id: id }] }] };
}

// Scheduler's own entities about one of these, in Home Assistant's states: they say when its list has to be read again
export const scheduleKey = (states, ids) => Object.values(states || {}).filter(s => s?.attributes?.timeslots && arr(s.attributes.entities).some(e => ids.includes(e))).map(s => `${s.entity_id}|${s.state}|${s.last_updated || ''}|${s.attributes.next_trigger || ''}`).sort().join();

// what its list says about an entity, the soonest first:
// { key: its own entity, once, days, slots: [{ on, start }], next (ms), missed, paused, own: about nothing else }
export function schedulesOf(list, id, states, now) {
  const out = [];
  for (const s of arr(list)) {
    const T = arr(s?.timeslots), mine = a => a?.entity_id === id, once = s?.repeat_type === 'single', st = states?.[s?.entity_id]?.state;
    const slots = T.flatMap((t, i) => arr(t.actions).filter(mine).map(a => ({ i, start: String(t.start || ''), on: /\.turn_on$/.test(a.service) ? true : /\.turn_off$/.test(a.service) ? false : null }))); if (!slots.length) continue;
    if (once && st === 'triggered') continue; // done: Scheduler takes it away within a minute
    const stamps = arr(s.timestamps).map(x => Date.parse(x)), soon = slots.map(x => stamps[x.i]).filter(x => x > now), next = soon.length ? Math.min(...soon) : null, past = slots.map(x => stamps[x.i]).filter(x => x <= now);
    if (once && next == null && past.some(x => now - x < 9e4)) continue; // being done now
    out.push({ key: s.entity_id, once, days: arr(s.weekdays), slots: slots.map(({ on, start }) => ({ on, start })), next, missed: once && next == null && past.length > 0, paused: s.enabled === false, own: T.every(t => arr(t.actions).every(mine)) });
  }
  return out.sort((a, b) => (a.next ?? Infinity) - (b.next ?? Infinity));
}
