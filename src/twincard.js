// Sweet Home — a digital twin's own card: what a tap on it opens. Its content is the twin's `card` (house.twins[].card): a
// title, 1 to 3 columns and a list of items, each an entity shown as a row, a large value, a graph or a bar, a heading, or any
// Home Assistant card. Without `card` it lists the twin's sensors and the rest of their devices. The same element shows it in
// the card's pop-up and, with nothing it does reaching a device, in the editor. Under the switches in the twin's `schedule`, a
// row turns them on or off later (schedules.js). What it lists (`cardOfTwin`, in twins.js) is unit-tested in test/model.test.mjs.
import { t as tr, isRTL, uiLang, dec, haSay } from './i18n.js';
import { esc, ic, pretty, domIcon, BAD, BIN_LABEL, stageSay } from './core.js';
import { stageOf, stateWord } from './appliances.js';
import { PIECE_KINDS } from './devcard.js';
import { cardOfTwin, domOf, SHOW_AS } from './twins.js';
import { SWITCHED, KIND_ICON, DAYS, MAX_MIN, canSchedule, hasSchedule, addData, dayOf, nextDay, zoned, scheduleKey, schedulesOf, replacedBy, reached } from './schedules.js';

const num = (v, d) => (v == null || v === '' || isNaN(Number(v)) ? d : Number(v));
const PRESSED = { button: 'press', input_button: 'press', scene: 'turn_on', script: 'turn_on' };

// an entity's name without its device's
function shortName(id, H) {
  const st = H.states[id], full = String(st?.attributes.friendly_name || id), D = H.devices?.[H.entities?.[id]?.device_id], n = D?.name_by_user || D?.name || '';
  const rest = n && full.toLowerCase().startsWith(n.toLowerCase() + ' ') ? full.slice(n.length + 1).trim() : full; return rest.charAt(0).toUpperCase() + rest.slice(1);
}
// `stage`: the status of an appliance, said by what it means when its own word has no translation
export function valueOf(st, H, stage) {
  if (!st) return '—'; const v = st.state, a = st.attributes, d = domOf(st.entity_id);
  if (v === 'unavailable') return tr('Unavailable'); if (v === 'unknown') return tr('Unknown');
  if (d === 'climate') return a.current_temperature != null ? `${dec(a.current_temperature)}°` : v === 'off' ? tr('Off') : pretty(v);
  if (a.unit_of_measurement && !isNaN(Number(v))) return `${Number(v).toLocaleString(uiLang(), { maximumFractionDigits: 2 })} ${a.unit_of_measurement}`;
  const s = haSay(H, st); if (s && s !== v && !(stage && stateWord(s) === stateWord(v))) return s;
  if (d === 'binary_sensor' && ['on', 'off'].includes(v)) { const L = BIN_LABEL[a.device_class]; return tr(L ? L[v === 'on' ? 0 : 1] : v === 'on' ? 'On' : 'Off'); }
  if (['on', 'off', 'open', 'closed'].includes(v)) return tr({ on: 'On', off: 'Off', open: 'Open', closed: 'Closed' }[v]);
  if (['button', 'input_button', 'scene'].includes(d)) return '';
  return stage ? stageSay(v, stageOf(v)) : pretty(v);
}

/* ---------- on or off later ---------- */
const clock = (ms, H, tz, o = { hour: '2-digit', minute: '2-digit' }) => { const f = H.locale?.time_format, h = f === '12' ? { hour12: true } : f === '24' ? { hourCycle: 'h23' } : {}; return new Date(ms).toLocaleTimeString(uiLang(), { timeZone: tz, ...o, ...h }); };
const atTime = (time, H) => clock(Date.parse(`1970-01-01T${time.slice(0, 5)}:00Z`), H, 'UTC');
const dayName = (k, w = 'short') => new Date(Date.UTC(2024, 0, 1 + DAYS.indexOf(k))).toLocaleDateString(uiLang(), { weekday: w, timeZone: 'UTC' }); // 1 January 2024 was a Monday
const daysSay = l => (!l.length || l.includes('daily') ? tr('Every day') : l.map(d => (d === 'workday' ? tr('Working days') : d === 'weekend' ? tr('Weekend') : dayName(d))).join(', '));
// one of the schedules of an entity, in words
function saySchedule(s, H, now) {
  const tz = H.config?.time_zone, act = on => tr(on == null ? 'Changes' : on ? 'Turn on' : 'Turn off'), at = x => (/^\d\d:\d\d/.test(x.start) ? atTime(x.start, H) : s.next ? clock(s.next, H, tz) : x.start);
  if (!s.once) return `${s.slots.map(x => `${act(x.on)} ${at(x)}`).join(' · ')} · ${daysSay(s.days)}`;
  const x = s.slots[0]; if (s.missed || !s.next) return s.missed ? tr('Not done: {0}', `${act(x.on)} ${at(x)}`) : `${act(x.on)} ${at(x)}`;
  const h = clock(s.next, H, tz), d = zoned(s.next, tz).date, today = zoned(now, tz).date; if (x.on == null || s.slots.length > 1) return `${s.slots.map(y => `${act(y.on)} ${at(y)}`).join(' · ')}`;
  return d === today ? tr(x.on ? 'Turns on at {0}' : 'Turns off at {0}', h) : d === nextDay(today) ? tr(x.on ? 'Turns on tomorrow at {0}' : 'Turns off tomorrow at {0}', h) : `${act(x.on)} ${new Date(s.next).toLocaleDateString(uiLang(), { timeZone: tz, weekday: 'short', day: 'numeric', month: 'short' })}, ${h}`;
}

/* ---------- its element ---------- */
const CSS = `:host{display:block;color:var(--tx);font-size:14px;text-align:start}
:host([look=dark]){--ink:255,255,255;--hi:#fff;--sheet:#0f172a;--panel2:rgba(255,255,255,.04);--line:rgba(255,255,255,.08);--tx:#e7ecf6;--mu:#8b97b2;--teal:#2dd4bf;--amber:#fbbf24}
:host([look=ha]){--ink:128,128,128;--hi:var(--primary-text-color);--sheet:var(--card-background-color,#fff);--panel2:rgba(128,128,128,.08);--line:var(--divider-color);--tx:var(--primary-text-color);--mu:var(--secondary-text-color);--teal:var(--primary-color);--amber:#c77700}
:host([look]) .box{background:var(--sheet);border:1px solid rgba(var(--ink),.12);border-radius:22px;padding:16px}
*{box-sizing:border-box}button{font:inherit;color:inherit;background:none;border:0;padding:0;cursor:pointer;text-align:start}button:focus-visible{outline:2px solid var(--teal);outline-offset:2px}
ha-icon{--mdc-icon-size:20px;flex:none}
.hd{display:flex;align-items:center;gap:10px;margin:var(--hd-in,0) var(--hd-in,0) 12px;padding:var(--hd-pad,0);position:var(--hd-pos,static);top:var(--hd-top,0);z-index:3;background:var(--sheet)}.hd>ha-icon{color:var(--teal);--mdc-icon-size:24px}.hd div{flex:1;min-width:0;display:flex;flex-direction:column;overflow-wrap:anywhere}.hd b{font-size:16px}.hd span{font-size:12px;color:var(--mu)}
.x{width:36px;height:36px;border-radius:12px;display:grid;place-items:center;background:var(--panel2);border:1px solid var(--line)}
.g{display:grid;gap:8px;grid-template-columns:repeat(var(--n),minmax(0,1fr))}.full{grid-column:1/-1}
.it{display:flex;align-items:center;flex-wrap:wrap;gap:8px;min-height:52px;padding:8px 10px 8px 12px;padding-inline:12px 10px;border-radius:14px;background:var(--panel2);border:1px solid var(--line);min-width:0}
.it.on{border-color:color-mix(in srgb,var(--amber) 45%,transparent)}.it.on .m>ha-icon{color:var(--amber)}
.m{display:flex;align-items:center;gap:10px;flex:1 1 0;min-width:0;min-height:34px}.m>ha-icon{color:var(--mu)}.m>span{flex:1;min-width:0;overflow-wrap:anywhere;line-height:1.25}.m>b{font-weight:600;color:var(--hi);max-width:60%;text-align:end;overflow-wrap:anywhere}
.g:not([style*="--n:1"]) .it:not(.full) .m{flex-wrap:wrap;gap:2px 8px}.g:not([style*="--n:1"]) .it:not(.full) .m>b{flex-basis:100%;max-width:100%;text-align:start}.g:not([style*="--n:1"]) .it:not(.full) .m>span{font-size:12.5px;color:var(--mu)}
.it.big,.it.graph{flex-direction:column;align-items:stretch;justify-content:center}.it.big .m,.it.graph .m{flex:none;flex-wrap:wrap;gap:4px 8px}.it.big .m>span,.it.graph .m>span{font-size:12.5px;color:var(--mu)}.it.big .m>b,.it.graph .m>b{flex-basis:100%!important;max-width:100%;text-align:start;font-size:24px;line-height:1.15}.it.graph .m>b{font-size:19px}
.it svg{display:block;width:100%;height:64px;overflow:visible}.it .nog{font-size:12px;color:var(--mu);min-height:20px}
.prog{flex:1 0 100%;height:8px;border-radius:4px;background:rgba(var(--ink),.12);overflow:hidden}.prog i{display:block;height:100%;border-radius:4px;background:var(--teal)}
.sw{width:46px;height:28px;border-radius:14px;background:rgba(var(--ink),.18);position:relative;flex:none;transition:background .2s}.sw::after{content:'';position:absolute;top:3px;inset-inline-start:3px;width:22px;height:22px;border-radius:50%;background:#fff;box-shadow:0 1px 3px #0006;transition:inset-inline-start .2s}.sw[aria-checked=true]{background:var(--teal)}.sw[aria-checked=true]::after{inset-inline-start:21px}
.c{display:flex;flex-wrap:wrap;gap:6px;align-items:center;flex:0 1 auto;max-width:100%}.c>button:not(.sw){min-width:38px;height:38px;padding:0 9px;border-radius:12px;display:grid;place-items:center;background:var(--panel2);border:1px solid var(--line);font-weight:600}.c>b{min-width:40px;text-align:center}
.h{grid-column:1/-1;margin:6px 2px 0;font-size:12px;font-weight:600;color:var(--mu)}.g>.h:first-child{margin-top:0}
.cam{padding:0;overflow:hidden}.cam img{display:block;width:100%;aspect-ratio:16/9;object-fit:cover}.cam .m{padding:8px 12px}.cam button.p{width:100%}
.own{min-width:0}.no{grid-column:1/-1;padding:14px;color:var(--mu);font-size:13px;display:flex;gap:8px;align-items:center}
.schs{display:grid;gap:8px;min-width:0}.sch{border-radius:14px;background:var(--panel2);border:1px solid var(--line);min-width:0}.sch>button{display:flex;align-items:center;gap:10px;width:100%;min-height:44px;padding:4px 12px}.sch>button span{flex:1}.sch ha-icon{color:var(--mu)}.sch>button .ar{transition:transform .2s}.sch>button[aria-expanded=true] .ar{transform:rotate(180deg)}
.sp{display:flex;align-items:center;gap:10px;min-height:44px;padding:2px 4px 2px 12px;padding-inline:12px 4px;border-top:1px solid var(--line)}.sp>ha-icon{color:var(--teal)}.sp.off>ha-icon{color:var(--mu)}.sp>span{flex:1;min-width:0;overflow-wrap:anywhere;line-height:1.3}.sp small{color:var(--mu)}.sp button{width:40px;height:40px;display:grid;place-items:center;flex:none}
.sf{display:grid;gap:8px;padding:10px 12px 12px;border-top:1px solid var(--line)}.sg{display:flex;gap:4px;padding:4px;border-radius:12px;background:rgba(var(--ink),.07)}.sg button{flex:1;min-width:0;min-height:38px;padding:4px 6px;border-radius:9px;text-align:center;font-size:13px;line-height:1.2;color:var(--mu)}.sg button[aria-pressed=true]{background:var(--sheet);color:var(--hi);font-weight:600;box-shadow:0 1px 3px #0003}
.sc{display:flex;flex-wrap:wrap;gap:6px;align-items:center}.sc button{flex:1 0 auto;min-width:40px;min-height:40px;padding:0 6px;border-radius:12px;border:1px solid var(--line);text-align:center;font-size:13px}.sc button[aria-pressed=true]{border-color:var(--teal);background:color-mix(in srgb,var(--teal) 18%,transparent);color:var(--hi);font-weight:600}
.sl{display:flex;align-items:center;justify-content:space-between;gap:10px;color:var(--mu)}.sl input{font:inherit;font-size:16px;color:var(--hi);background:var(--panel2);border:1px solid var(--line);border-radius:12px;min-height:42px;padding:4px 10px;width:128px}.sl input::-webkit-calendar-picker-indicator{display:none}.sl input:focus-visible{outline:2px solid var(--teal);outline-offset:1px}
.ok{min-height:46px;border-radius:12px;scroll-margin:14px;text-align:center;font-weight:600;background:color-mix(in srgb,var(--teal) 24%,transparent);border:1px solid var(--teal);color:var(--hi);padding:6px 10px}.ok:disabled{opacity:.45;cursor:default}
@media(prefers-reduced-motion:reduce){*{transition:none!important}}`;
const HIST = new Map(); // graphs read: id|hours → { at, pts }

export class SweetHomeTwinCard extends (globalThis.HTMLElement || Object) {
  // twin, name, icon, room, look: 'dark' / 'ha' (in the editor, outside the card), api: { call, more, cam, close }
  set data(d) { this._d = d; if (d.look) this.setAttribute('look', d.look); this._html = null; this._draw(); }
  set hass(h) { this._h = h; for (const e of this._cards?.values() || []) if (e) e.hass = h; this._draw(); }
  connectedCallback() {
    if (!this.shadowRoot) {
      const R = this.attachShadow({ mode: 'open' }); R.innerHTML = `<style>${CSS}</style><div class="box" dir="${isRTL() ? 'rtl' : 'ltr'}"></div>`;
      R.addEventListener('click', e => { const b = e.target.closest?.('[data-a]'); if (b && R.contains(b)) this._tap(b.dataset.a, b.dataset.id, b.dataset.v); });
      R.addEventListener('input', e => { const i = e.target.closest?.('[data-f]'); if (i) this._schType(i); });
    }
    this._draw();
  }
  _tap(a, id, v) {
    const A = this._d?.api || {}, st = this._h?.states[id], at = st?.attributes || {}, d = id && domOf(id), call = (dm, s, data = {}) => A.call?.(dm, s, { entity_id: id, ...data });
    if (a === 'close') return A.close?.(); if (!st) return;
    if (a[0] === 's' && a !== 'sw' && a !== 'stop') return this._schTap(a, id, v);
    if (a === 'more') return A.more?.(id); if (a === 'cam') return A.cam?.(id);
    if (a === 'sw' && canSchedule(id)) { const to = st.state === 'on' ? 'off' : 'on'; return Promise.resolve(call(d, `turn_${to}`)).then(ok => { if (ok) this._schDone(id, to); }); }
    if (a === 'sw') return call(d, d === 'climate' || d === 'media_player' ? (st.state === 'off' || st.state === 'standby' ? 'turn_on' : 'turn_off') : st.state === 'on' ? 'turn_off' : 'turn_on');
    if (a === 'press') return call(d, PRESSED[d]);
    if (a === 'play') return call(d, 'media_play_pause');
    if (a === '+' || a === '-') { const s = num(at.target_temp_step, 0.5), v = Math.round((num(at.temperature, 20) + (a === '+' ? s : -s)) * 100) / 100; return call(d, 'set_temperature', { temperature: Math.min(num(at.max_temp, 95), Math.max(num(at.min_temp, 0), v)) }); }
    call(d, `${a}_${d}`); // open, stop, close: a cover, a valve
  }
  _ctrl(id, st) {
    const d = domOf(id), at = st.attributes, B = (a, i, n) => `<button data-a="${a}" data-id="${esc(id)}" aria-label="${esc(n)}" title="${esc(n)}">${i.startsWith('mdi:') ? ic(i) : i}</button>`; if (BAD.includes(st.state) && !PRESSED[d]) return '';
    const sw = on => `<button class="sw" role="switch" data-a="sw" data-id="${esc(id)}" aria-checked="${on}" aria-label="${esc(shortName(id, this._h))}"></button>`;
    if (SWITCHED.includes(d)) return sw(st.state === 'on');
    if (d === 'climate') return `${at.temperature != null ? B('-', '−', tr('Lower')) + `<b>${dec(at.temperature)}°</b>` + B('+', '+', tr('Raise')) : ''}${sw(st.state !== 'off')}`;
    if (d === 'media_player') return `${['playing', 'paused'].includes(st.state) ? B('play', st.state === 'playing' ? 'mdi:pause' : 'mdi:play', tr(st.state === 'playing' ? 'Pause' : 'Play')) : ''}${sw(!['off', 'standby'].includes(st.state))}`;
    if (d === 'cover' || d === 'valve') return B('open', 'mdi:arrow-up', tr('Open')) + B('stop', 'mdi:stop', tr('Stop')) + B('close', 'mdi:arrow-down', tr('Close'));
    if (PRESSED[d]) return B('press', 'mdi:gesture-tap-button', tr('Press'));
    return '';
  }
  _graph(id, x) {
    const h = Math.min(168, Math.max(1, num(x.hours, 24))), key = `${id}|${h}`, G = HIST.get(key); if ((!G || Date.now() - G.at > 3e5) && !this._wait?.has(key)) this._load(id, h, key);
    if (!G) return `<div class="nog">${tr('Loading…')}</div>`; if (G.pts.length < 2) return `<div class="nog">${tr('No history yet')}</div>`;
    const now = Date.now(), P = [...G.pts, [now, num(this._h.states[id]?.state, G.pts.at(-1)[1])]], v = P.map(p => p[1]), lo = Math.min(...v), hi = Math.max(...v), k = hi - lo || 1, t0 = now - h * 36e5;
    const q = P.map(([t, y]) => [Math.max(0, (t - t0) / (now - t0)) * 100, 27 - ((y - lo) / k) * 24]), L = q.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(2)} ${p[1].toFixed(2)}`).join('');
    return `<svg viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden="true"><path d="${L}L100 30L${q[0][0].toFixed(2)} 30Z" fill="var(--teal)" opacity=".14"/><path d="${L}" fill="none" stroke="var(--teal)" stroke-width="2" vector-effect="non-scaling-stroke" stroke-linejoin="round"/></svg>`;
  }
  async _load(id, h, key) {
    (this._wait ||= new Set()).add(key); let pts = [];
    try {
      const r = await this._h.callWS({ type: 'history/history_during_period', start_time: new Date(Date.now() - h * 36e5).toISOString(), end_time: new Date().toISOString(), entity_ids: [id], minimal_response: true, no_attributes: true, significant_changes_only: false });
      pts = (r?.[id] || []).map(p => [(p.lu ?? p.lc) * 1000, p.s === '' ? NaN : Number(p.s)]).filter(p => !isNaN(p[1])); const n = Math.ceil(pts.length / 240); if (n > 1) pts = pts.filter((p, i) => !(i % n) || i === pts.length - 1);
    } catch (e) { /* no recorder: said under it */ }
    HIST.set(key, { at: Date.now(), pts }); this._wait.delete(key); this._draw();
  }
  _item(x, i) {
    if (x.heading != null) return `<div class="h">${esc(x.heading)}</div>`;
    const full = x.full ? ' full' : ''; if (x.card) return `<div class="own${x.full === false ? '' : ' full'}" data-own="${i}"></div>`;
    const id = x.entity, st = this._h.states[id]; if (!st) return `<div class="it${full}">${ic('mdi:alert-outline')}<span style="flex:1;overflow-wrap:anywhere">${esc(tr('Not found: {0}', id))}</span></div>`;
    const d = domOf(id), name = x.name || shortName(id, this._h), icon = x.icon || st.attributes.icon || domIcon(d, st.state, st.attributes) || 'mdi:shape-outline', show = SHOW_AS.some(([k]) => k === x.show) ? x.show : 'row';
    if (d === 'camera') return `<div class="it cam${full}"><button class="p" data-a="cam" data-id="${esc(id)}">${st.attributes.entity_picture ? `<img alt="" src="${esc(this._h.hassUrl?.(st.attributes.entity_picture) ?? st.attributes.entity_picture)}">` : ''}<div class="m">${ic(icon)}<span>${esc(name)}</span></div></button></div>`;
    const c = this._ctrl(id, st), on = SWITCHED.includes(d) && st.state === 'on', lo = num(x.min, 0), hi = num(x.max, 100), v = Number(st.state);
    const val = SWITCHED.includes(d) && show === 'row' ? '' : valueOf(st, this._h, PIECE_KINDS[this._d.twin.type] && this._d.twin.sensors?.state === id);
    return `<div class="it ${show}${on ? ' on' : ''}${full}"><button class="m" data-a="more" data-id="${esc(id)}">${ic(icon)}<span>${esc(name)}</span>${val ? `<b>${esc(val)}</b>` : ''}</button>${c ? `<div class="c">${c}</div>` : ''}${show === 'bar' ? `<div class="prog"><i style="width:${isNaN(v) ? 0 : Math.min(100, Math.max(0, (v - lo) / (hi - lo || 1) * 100)).toFixed(1)}%"></i></div>` : show === 'graph' ? this._graph(id, x) : ''}</div>`;
  }
  /* the two rows under a switch: its one pending order (the other way from now, in some minutes or at a time) and its weekly schedule */
  // what Scheduler has about these, read again when one of its entities changes
  _schSync(ids) {
    const H = this._h; if (!ids.length || (H.services && !H.services.scheduler)) { this._schL = null; this._schK = null; return; }
    const k = scheduleKey(H.states, ids); if (k === this._schK) return; this._schK = k;
    H.callWS({ type: 'scheduler' }).then(l => l, () => null).then(l => { if (this._schK === k) { this._schL = l; this._draw(); } });
  }
  // the switch was turned on or off here: the order that was to do just that goes. Changed in any other way, it stays
  _schDone(id, state) { const A = this._d?.api; if (A?.done && this._schL) for (const [k, x] of reached(this._schL, { ...this._h.states, [id]: { state } }, Date.now())) if (x === id) A.done(k); }
  // the form that is open: `week`, or the one order, which can only be the other way from how the switch is now
  _schForm(id) { const f = this._sch?.get(id); if (f && f.mode !== 'week') f.on = this._h.states[id]?.state !== 'on'; return f; }
  _schSay(id) { // what its button does
    const f = this._schForm(id), H = this._h, tz = H.config?.time_zone, now = Date.now(); if (!addData(id, f, now, tz) || (f.mode !== 'week' && !['on', 'off'].includes(H.states[id]?.state))) return '';
    if (f.mode === 'in') return tr(f.on ? 'Turn on in {0} min' : 'Turn off in {0} min', Math.round(Number(f.min)));
    const h = atTime(f.time, H); if (f.mode === 'week') return `${tr(f.on ? 'Turn on' : 'Turn off')} ${h} · ${daysSay(f.days.length === 7 ? ['daily'] : DAYS.filter(d => f.days.includes(d)))}`;
    return dayOf(f.time, now, tz) === zoned(now, tz).date ? tr(f.on ? 'Turn on at {0}' : 'Turn off at {0}', h) : tr(f.on ? 'Turn on tomorrow at {0}' : 'Turn off tomorrow at {0}', h);
  }
  _schTap(a, id, v) {
    const F = (this._sch ||= new Map()), A = this._d?.api || {}, H = this._h; let f = this._schForm(id);
    if (a === 'sdel') { if (this._busy) return; this._busy = true; Promise.resolve(A.schedule?.(id, 'remove', { entity_id: v })).finally(() => { this._busy = false; }); return; }
if (a === 'sopen') { const week = v === 'w'; if (f && (f.mode === 'week') === week) F.delete(id); else F.set(id, { mode: week ? 'week' : 'in', on: true, min: 30, time: zoned(Date.now() + 36e5, H.config?.time_zone).time.slice(0, 2) + ':00', days: [] }); this._draw(); return this._schSee(id); }
    if (!f) return;
    if (a === 'sadd') { const d = this._schSay(id) && addData(id, f, Date.now(), H.config?.time_zone); if (!d || this._busy) return; this._busy = true; Promise.resolve(A.schedule?.(id, 'add', d, replacedBy(this._schL, id, d, H.states, Date.now()))).then(ok => { if (ok && F.get(id) === f) { F.delete(id); this._draw(); } }).finally(() => { this._busy = false; }); return; }
    if (a === 'smode') f.mode = v; else if (a === 'son') f.on = v === '1'; else if (a === 'smin') f.min = Number(v); else if (a === 'sday') f.days = f.days.includes(v) ? f.days.filter(d => d !== v) : [...f.days, v];
    this._draw(); if (a === 'smode') this._schSee(id);
  }
  // all of the form in sight, in a pop-up that scrolls
  _schSee(id) { [...this.shadowRoot.querySelectorAll('.sf')].find(f => f.querySelector('[data-id]')?.dataset.id === id)?.lastElementChild.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); }
  // typing in it: the field is left alone, only what depends on it changes
  _schType(i) {
    const id = i.dataset.id, f = this._schForm(id); if (!f) return; f[i.dataset.f] = i.value; const box = i.closest('.sch'), b = box.querySelector('.ok'), say = this._schSay(id);
    b.textContent = say || tr('Save'); b.disabled = !say; box.querySelectorAll('[data-a=smin]').forEach(c => c.setAttribute('aria-pressed', String(Number(c.dataset.v) === Number(f.min))));
    const n = this._parts?.findIndex(p => p.sch === id); if (n >= 0) this._parts[n].html = this._schBox(id);
  }
  _schBox(id) {
    const H = this._h, f = this._schForm(id), now = Date.now(), I = `data-id="${esc(id)}"`, B = (a, v, on, n, x = '') => `<button data-a="${a}" ${I} data-v="${v}" aria-pressed="${!!on}"${x}>${esc(n)}</button>`;
    const P = this._schL ? schedulesOf(this._schL, id, H.states, now) : [], gone = (H.services && !H.services.scheduler) || (this._schL === null && this._schK != null);
    const list = L => L.map(s => { const n = saySchedule(s, H, now); return `<div class="sp${s.missed || s.paused ? ' off' : ''}">${ic(s.missed ? 'mdi:clock-alert-outline' : KIND_ICON[s.kind])}<span>${esc(n)}${s.paused ? ` <small>${tr('Paused')}</small>` : ''}</span>${s.own ? `<button data-a="sdel" ${I} data-v="${esc(s.key)}" aria-label="${esc(`${tr('Cancel')}: ${n}`)}" title="${esc(tr('Cancel'))}">${ic('mdi:close')}</button>` : ''}</div>`; }).join('');
    let form = ''; if (f && gone) form = `<div class="sf">${esc(tr('This needs the Scheduler integration: install it from HACS, restart Home Assistant and add it in Settings → Devices & services.'))}</div>`;
    else if (f) {
      const say = this._schSay(id);
      form = `<div class="sf"><div class="sg" role="group">${f.mode === 'week' ? `${B('son', '1', f.on, tr('Turn on'))}${B('son', '0', !f.on, tr('Turn off'))}` : `${B('smode', 'in', f.mode === 'in', tr('Countdown'))}${B('smode', 'at', f.mode === 'at', tr('At a time'))}`}</div>
        ${f.mode === 'in' ? `<div class="sc" role="group">${[15, 30, 60, 120].map(m => B('smin', m, Number(f.min) === m, `${m} min`)).join('')}</div><label class="sl"><span>${tr('Minutes')}</span><input type="number" inputmode="numeric" min="1" max="${MAX_MIN}" step="1" data-f="min" ${I} value="${esc(f.min)}"></label>`
        : `${f.mode === 'week' ? `<div class="sc" role="group">${DAYS.map(d => B('sday', d, f.days.includes(d), dayName(d), ` aria-label="${esc(dayName(d, 'long'))}"`)).join('')}</div>` : ''}<label class="sl"><span>${tr('Time')}</span><input type="time" data-f="time" ${I} value="${esc(f.time)}"></label>`}
        <button class="ok" data-a="sadd" ${I}${say ? '' : ' disabled'}>${esc(say || tr('Save'))}</button></div>`;
    }
    const row = (v, icon, name, open, L) => `<div class="sch"><button data-a="sopen" ${I} data-v="${v}" aria-expanded="${open}">${ic(icon)}<span>${esc(name)}</span>${ic('mdi:chevron-down', 'ar')}</button>${open ? form : ''}${list(L)}</div>`;
    return `<div class="schs full">${row('o', 'mdi:timer-outline', tr(H.states[id]?.state === 'on' ? 'Turn off in…' : 'Turn on in…'), !!f && f.mode !== 'week', P.filter(s => s.once))}${row('w', 'mdi:calendar-clock', tr('Weekly schedule'), f?.mode === 'week', P.filter(s => !s.once))}</div>`;
  }
  _draw() {
    const box = this.shadowRoot?.querySelector('.box'), D = this._d; if (!box || !D || !this._h) return;
    const C = cardOfTwin(D.twin, this._h), later = [...new Set(C.items.map(x => x.entity).filter(id => id && this._h.states[id] && hasSchedule(D.twin, id)))]; this._schSync(later);
    const head = `<div class="hd">${ic(D.icon || 'mdi:cube-scan')}<div><b>${esc(C.title || D.name || '')}</b><span>${esc(D.room || '')}</span></div><button class="x" data-a="close" aria-label="${tr('Close')}">${ic('mdi:close')}</button></div>`;
    const left = new Set(later), parts = C.items.flatMap((x, i) => [{ html: this._item(x, i) }, ...(left.delete(x.entity) ? [{ sch: x.entity, html: this._schBox(x.entity) }] : [])]);
    const shape = JSON.stringify([head, C.columns, parts.map(p => p.sch || 0)]), act = this.shadowRoot.activeElement, back = act && (act.dataset.a || act.dataset.f) && { ...act.dataset }, was = this._parts; this._parts = parts;
    if (this._html !== shape || !was) {
      this._html = shape; box.innerHTML = `${head}<div class="g" style="--n:${C.columns}">${parts.map(p => p.html).join('') || `<div class="no">${ic('mdi:information-outline')}${tr('Nothing to show yet: pick its sensors, or add something here.')}</div>`}</div>`; this._own(box, C.items);
    } else { // only what changed, so a field being filled in stays as it is
      const E = [...box.querySelector('.g').children]; let n = 0; parts.forEach((p, i) => { if (p.html !== was[i].html) { E[i].outerHTML = p.html; n++; } }); if (!n) return;
    }
    if (back && !this.shadowRoot.activeElement) [...box.querySelectorAll('[data-a],[data-f]')].find(b => ['a', 'f', 'id', 'v'].every(k => b.dataset[k] === back[k]))?.focus({ preventScroll: true });
  }
  // Home Assistant's cards among them: made once, kept while their settings are the same
  async _own(box, items) {
    const slots = [...box.querySelectorAll('[data-own]')], was = this._cards || new Map(), now = (this._cards = new Map()); if (!slots.length) return;
    const H = window.loadCardHelpers ? await (SweetHomeTwinCard.helpers ||= window.loadCardHelpers()) : null; if (now !== this._cards) { if (!this._cards.size) this._cards = was; return; }
    for (const s of slots) {
      const cfg = items[+s.dataset.own].card, key = JSON.stringify(cfg); let e = was.get(key) || now.get(key);
      if (!e) try { const tag = String(cfg.type || '').replace(/^custom:/, ''); if (H) e = H.createCardElement(cfg); else if (tag && customElements.get(tag)) { e = document.createElement(tag); e.setConfig(cfg); } if (e) e.addEventListener('ll-rebuild', ev => { ev.stopPropagation(); this._cards.delete(key); this._html = null; this._draw(); }); } catch (x) { e = null; }
      if (e) { e.hass = this._h; now.set(key, e); s.replaceChildren(e); } else s.innerHTML = `<div class="no">${ic('mdi:alert-outline')}${esc(tr('This card can’t be shown: {0}', String(cfg.type || '?')))}</div>`;
    }
  }
}
if (typeof customElements !== 'undefined' && !customElements.get('sweet-home-twin-card')) customElements.define('sweet-home-twin-card', SweetHomeTwinCard);
