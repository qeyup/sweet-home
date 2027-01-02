// Sweet Home — My view: how the 3D view opens, saved from what it shows. While the dashboard is being edited, the 📷
// button in the 3D view's header opens the Start view sheet: "Save what I see" keeps the view (floor plan or 3D), the
// floor and, in 3D, the camera's angle and zoom, for this device only (this browser: devGet('myview'), the default; a copy
// goes to the person's Home Assistant user data, which brings it back once the browser's cache was cleared) or,
// for admins, for every device of this kind (`my_view.<phone|tablet|pc>` in the card's config; Look → Start on shows it
// as My view). This device's own wins; "Back to automatic" forgets the chosen one. Read by the card's _defView /
// _defFloor and by scene.js through _startAngle (the angle's zoom is against the fitted framing, so it suits any window).
// Methods of the card (installed on SweetHomeCard.prototype in card.js): `this` is the card.
import { keepSky, showSky } from '../skyart.js';
import { PHOTO_W, configMark, photoOk } from '../photo.js';
import { t as tr } from '../i18n.js';
import { devType, esc, ic, MODEL } from '../core.js';
import { angleOk, myViewOk, lastViewOk, devGet, devSet, ownView, forgetOwn, loadUserViews, saveUserView } from '../myview.js';

const KIND = { phone: 'phones', tablet: 'tablets', pc: 'computers' };
const ONE = { phone: 'this phone', tablet: 'this tablet', pc: 'this computer' };

export class StartViewPanels {
  // My view on this device: { view, floor?, angle?, by: 'device' | 'all' }, or null (the Look settings decide)
  _myView() {
    const own = ownView();
    if (own) return { ...own, by: 'device' };
    const d = devType(), C = this._config || {};
    const cfg = myViewOk(C.my_view?.[d]) || (angleOk(C.default_angle?.[d]) ? myViewOk({ view: '3d', floor: C.default_floor?.[d], angle: C.default_angle[d] }) : null);
    return cfg ? { ...cfg, by: 'all' } : null;
  }
  // My view's copy in Home Assistant (the signed-in person's user data), read once per person (set hass): with this browser's
  // own gone (cache cleared), the 3D view opens on it, or turns to it if it is already shown and nobody has moved it yet
  _syncUserViews(h) {
    const uid = h?.user?.id || ''; if (!h?.callWS || this._uvFor === uid) return;
    this._uvFor = uid; const was = this._startSig();
    loadUserViews(h).then(() => { const T = this._three; if (T && this._startSig() !== was && !T.touched && !this._sel && !this._focus) this._startReframe(); });
  }
  // the 3D angle the view opens on (scene.js), from My view
  _startAngle() { return this._myView()?.angle || null; }
  _startPlan() { const m = this._myView(); return m?.view === 'top' ? m.plan || null : null; } // the floor plan's saved turn and zoom
  // what the 3D view's start depends on: changed → shown again the new way (_startReframe)
  _startSig() { return JSON.stringify([this._config?.fit_view === true, this._myView()]); }
  _startReframe() {
    const L = MODEL?.levels || [{ level: 0 }], f = this._defFloor(L);
    if (!this._focus && !this._sel && f !== this._level) this._setLevel(f);
    if (this._three) { this._three.refit(); this._three.view(this._defView() === 'top' ? 'top' : 'reset'); this._three._fitWas = this._startSig(); }
  }
  // The last view seen on this device (`remember_view`): kept by this browser, one per dashboard view and room shown alone. Not for
  // the editor and its preview, one device's picture, or a card set on one room.
  _lastKey() {
    const C = this._config || {}; if (C.remember_view === false || this.constructor.ALONE || MODEL?.only || MODEL?.gltf || this._focus || C.room || this._previewProp || window.__sweetHomeEditor?.isConnected || this._inDialog(this)) return null;
    return (this._lastK ||= `sweet-home:${location.pathname}:last`); // the address it was opened at: leaving changes it before the card is gone
  }
  _lastSig() { const C = this._config || {}; return JSON.stringify([C.fit_view, C.my_view, C.default_view, C.default_floor, C.default_angle, devGet('myview')].map(v => v ?? null)); }
  _lastView() {
    const k = this._lastKey(); if (!k) return null; let m = null; try { m = lastViewOk(JSON.parse(localStorage.getItem(k) || 'null'), this._lastSig()); } catch (e) { /* none */ }
    const L = MODEL?.levels || []; return m && (L.length < 2 || L.some(l => l.level === m.floor)) ? m : null;
  }
  // once a second, and when the card or the app is left: what is seen now, when it changed. With a room's controls or a
  // device's card open it is the view from before
  _lastSave() {
    const T = this._three, k = T && this._lastKey(); if (!k || this._sel || T.spin || !T.lastNow) return;
    const m = T.lastNow(); if (!m) return;
    const s = JSON.stringify({ ...m, floor: this._level, mode: this._mode, pick: this._pick || undefined, sig: this._lastSig() }); if (s === this._lastS) return;
    this._lastS = s; try { localStorage.setItem(k, s); } catch (e) { /* storage off or full */ }
  }
  // The picture of that view (photo.js), shown the next time at once while the house is built. Taken once the view has been still
  // for a few seconds, and when it is left (`leaving`: the lights as they are then). Never with a room or a device open.
  _photoTake(leaving) {
    const T = this._three, k = T && this._lastKey(), v = this._lastS;
    if (!k || !v || !T.renderer || T.lost || !T.cv?.width || !T.vp?.clientWidth && !leaving || this._sel || this._half || this._info || T._foc || T.spin || this._arrange) return;
    const now = performance.now(), g = T.goal, o = T.orbit;
    if (!leaving && (this._photoOf === v || now - T.lastInput < 3000 || now - (this._liveAt ?? now) < 3000)) return;
    if (Math.abs(g.theta - o.theta) + Math.abs(g.phi - o.phi) > 0.01 || Math.abs(g.radius - o.radius) > 0.05 || g.target.distanceTo(o.target) > 0.05) return; // still moving
    try {
      T.renderer.render(T.scene, T.cam); // read in the same task as drawn
      const c = document.createElement('canvas'), s = Math.min(1, PHOTO_W / T.cv.width), sky = keepSky(T.sky); c.width = Math.round(T.cv.width * s); c.height = Math.round(T.cv.height * s);
      c.getContext('2d').drawImage(T.cv, 0, 0, c.width, c.height); this._photoOf = v;
      const p = { mark: configMark(this._cfgJSON), view: v, shape: c.width / c.height, sky: sky && structuredClone(sky) };
      c.toBlob(b => { // a browser that can't write WebP (it gives a PNG, far larger) goes without
        if (b?.type !== 'image/webp') return; const r = new FileReader();
        r.onload = () => { try { localStorage.setItem(`${k}:photo`, JSON.stringify({ ...p, img: r.result })); } catch (e) { try { localStorage.removeItem(`${k}:photo`); } catch (e2) { /* storage off */ } } };
        r.readAsDataURL(b);
      }, 'image/webp', 0.8);
    } catch (e) { /* no picture */ }
  }
  _photoShow() {
    const k = this._lastKey(), L = this.$('loading'), vp = this.$('viewport'); if (!k || !L || !this._lastView()) return;
    let p = null; try { p = photoOk(localStorage.getItem(`${k}:photo`), { mark: configMark(this._cfgJSON), view: localStorage.getItem(k), shape: vp.clientHeight ? vp.clientWidth / vp.clientHeight : 0 }); } catch (e) { /* storage off */ }
    if (!p) return;
    const d = document.createElement('div'), img = new Image(); d.className = 'photo'; d.setAttribute('aria-hidden', 'true'); showSky(vp, p.sky);
    img.alt = ''; img.src = p.img; d.append(img); L.prepend(d); L.classList.add('pic');
  }
  // the house is there: the picture goes once the first image of it has been drawn, with its lights and walls already as they are now
  // (they don't come up from dark), under the sky of the picture, which turns into today's from there
  _photoOff() {
    const L = this.$('loading'); this._liveAt = performance.now(); if (!L?.classList.contains('pic')) { L?.classList.add('gone'); return; }
    const T = this._three, S = T?.sky?.on ? T.sky : null, goal = S?.goal;
    try { if (S) S.goal = S.m; T._frame(1); } catch (e) { /* the next frame */ } finally { if (S) { S.goal = goal; S.tt = null; } if (T) T._dirty = true; }
    const vp = this.$('viewport'); if (vp?._sky) { vp._sky.el.remove(); vp._sky = null; } // no sky today
    requestAnimationFrame(() => requestAnimationFrame(() => { L.classList.add('gone'); setTimeout(() => { L.querySelector('.photo')?.remove(); L.classList.remove('pic'); }, 700); }));
  }
  // what the 3D view shows now, as a saved view
  _viewNow() {
    const T = this._three; if (!T) return null;
    const top = T.planNow ? T.planNow() : T.vmode === 'top'; // a plan tilted by a drag is saved as the 3D view it shows
    return myViewOk({ view: top ? 'top' : '3d', floor: (MODEL?.levels?.length || 0) > 1 ? this._level : undefined, angle: top ? null : T.angleNow?.(), plan: top ? T.planAngleNow?.() : null });
  }
  // a saved view in words: "3D · Ground floor · your angle and zoom"
  _viewWords(m) {
    if (!m) return tr('Automatic');
    const l = m.floor != null ? (MODEL?.levels || []).find(x => x.level === m.floor) : null;
    const fl = l ? (l.name.startsWith('Floor ') ? tr('Floor {0}', l.level) : tr(l.name)) : null;
    return [m.view === 'top' ? tr('Floor plan') : '3D', fl, m.angle || m.plan ? tr('your angle and zoom') : null].filter(Boolean).join(' · ');
  }
  // the 3D view as a small picture for the sheet ('' when the browser can't)
  _viewShot() {
    const T = this._three; if (!T?.renderer || !T.cv?.width) return '';
    try {
      T.renderer.render(T.scene, T.cam); // read in the same task as drawn: no preserveDrawingBuffer needed
      const c = document.createElement('canvas'), w = 148; c.width = w; c.height = Math.round(w * T.cv.height / T.cv.width);
      c.getContext('2d').drawImage(T.cv, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', 0.7);
    } catch (e) { return ''; }
  }
  _openStartView() { this._svShot = this._viewShot(); this._svScope = 'device'; this._openInfo('startview'); }
  _svSheet(head) {
    const d = devType(), admin = !!this._hass?.user?.is_admin, scope = this._svScope === 'all' && admin ? 'all' : 'device';
    const now = this._viewNow(), mine = this._myView(), shot = this._svShot || '';
    const has = scope === 'device' ? mine?.by === 'device' : !!(myViewOk(this._config?.my_view?.[d]) || angleOk(this._config?.default_angle?.[d]));
    const cur = mine ? `${tr('My view')} (${mine.by === 'device' ? tr(ONE[d]) : tr('all {0}', tr(KIND[d]))}): ${this._viewWords(mine)}` : tr('Automatic');
    const opt = (v, label, off) => `<button role="radio" aria-checked="${scope === v}" class="${scope === v ? 'on' : ''}" data-act="sv" data-do="scope:${v}"${off ? ' disabled' : ''}>${esc(label)}</button>`;
    return head('mdi:camera-outline', tr('Start view'), tr('How the 3D view opens'))
      + `<div class="svshot">${shot ? `<img src="${shot}" alt="">` : `<i>${ic('mdi:image-outline')}</i>`}<div><b>${esc(tr('What you see now'))}</b><span>${esc(this._viewWords(now))}</span></div></div>`
      + `<div class="dsec">${esc(tr('Save it for'))}</div>`
      + `<div class="svseg" role="radiogroup" aria-label="${esc(tr('Save it for'))}">${opt('device', tr('Only {0}', tr(ONE[d])))}${opt('all', tr('All {0}', tr(KIND[d])), !admin)}</div>`
      + (scope === 'device' && this._hass?.callWS ? `<div class="svnote">${ic('mdi:cloud-check-outline')}<span>${esc(tr('Kept in your Home Assistant profile too: clearing the browser\'s cache doesn\'t lose it'))}</span></div>` : '')
      + `<button class="svsave" data-act="sv" data-do="save"${now ? '' : ' disabled'}>${ic('mdi:check')}<span>${esc(tr('Save what I see'))}</span></button>`
      + `<button class="svback" data-act="sv" data-do="auto"${has ? '' : ' disabled'}>${ic('mdi:backup-restore')}<span>${esc(tr('Back to automatic ({0})', scope === 'device' ? tr(ONE[d]) : tr('all {0}', tr(KIND[d]))))}</span></button>`
      + `<div class="svnow">${esc(tr('Now'))}: ${esc(cur)}</div>`;
  }
  async _svAct(t) {
    const [what, how] = (t.dataset.do || '').split(':'), d = devType(), admin = !!this._hass?.user?.is_admin;
    if (what === 'scope') { this._svScope = how; this._renderInfo(); return; }
    if (what !== 'save' && what !== 'auto') return;
    const scope = this._svScope === 'all' && admin ? 'all' : 'device', m = what === 'save' ? this._viewNow() : null;
    if (what === 'save' && !m) return;
    if (scope === 'device') {
      forgetOwn();
      if (m) devSet('myview', JSON.stringify(m));
      saveUserView(this._hass, m); // its copy in Home Assistant (the shown view changes at once; stored in the background)
      this._startReframe();
    } else {
      const cfg = JSON.parse(JSON.stringify(this._config || {}));
      for (const k of ['my_view', 'default_view', 'default_floor', 'default_angle']) if (cfg[k]) { delete cfg[k][d]; if (!Object.keys(cfg[k]).length) delete cfg[k]; }
      if (m) cfg.my_view = { ...(cfg.my_view || {}), [d]: m };
      if (!(await this._applyConfig(cfg))) return;
    }
    this._closeSheet(); this.haptic('success');
    const who = scope === 'device' ? tr(ONE[d]) : tr('all {0}', tr(KIND[d]));
    this._toast(m ? tr('Saved: {0} will open like this', who) : tr('Back to automatic ({0})', who));
  }
  // The editor's preview while Look & access is open: a bar under its 3D view sets the view and floor the card opens with, on
  // every device. The 3D view is locked on it until Adjust; Save hands what it shows to the editor (takeView), Cancel goes back.
  _vsSync(on) {
    if (!on) { if (this._vsAdj && this._three) this._startReframe(); this._vsAdj = false; }
    this.toggleAttribute('viewset', on); this.toggleAttribute('viewadj', on && !!this._vsAdj);
    const el = this.$?.('vset'); if (!el) return;
    el.hidden = !on; if (!on) { el.innerHTML = ''; return; }
    const mine = this._myView(), adj = !!this._vsAdj, b = (what, icon, label, cls = '') => `<button class="${cls}" data-act="vset" data-do="${what}">${ic(icon)}<span>${esc(label)}</span></button>`;
    const html = `<div class="vsh"><b>${esc(tr('View the card opens with'))}</b><span>${esc(adj ? tr('Turn, move and zoom the 3D view and pick the floor. Then tap Save view.') : this._viewWords(mine))}</span></div>`
      + `<div class="vsb">${adj ? b('no', 'mdi:close', tr('Cancel')) + b('save', 'mdi:check', tr('Save view'), 'on') : (mine ? b('auto', 'mdi:backup-restore', tr('Back to automatic')) : '') + b('adjust', 'mdi:tune-variant', tr('Adjust'), 'on')}</div>`;
    if (el._html !== html || !el.firstChild) { el._html = html; el.innerHTML = html; }
  }
  _vsAct(what) {
    const ed = window.__sweetHomeEditor;
    if (what === 'adjust') { this._vsAdj = true; this._startReframe(); }
    else if (what === 'no') { this._vsAdj = false; this._startReframe(); }
    else {
      const m = what === 'save' ? this._viewNow() : null; if (what === 'save' && !m) return;
      this._vsAdj = false; ed?.takeView?.(m); this.haptic('success');
    }
    this._vsSync(true);
    this.$('vset')?.querySelector('button.on')?.focus({ preventScroll: true });
  }
}
