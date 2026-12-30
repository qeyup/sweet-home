/*
 * Sweet Home — a camera's live video in a window of its own, straight from Frigate's go2rtc through Frigate's Home Assistant
 * integration: the way the Frigate card gets it. It needs no port besides Home Assistant's own, and the piece's `stream` says
 * which of go2rtc's streams to show (the full-quality one). go2rtc's MSE protocol: we say which codecs the browser plays, it
 * answers with the type of the video, then sends it in pieces.
 */
const CODECS = ['avc1.640029', 'avc1.64002A', 'avc1.640033', 'hvc1.1.6.L153.B0', 'mp4a.40.2', 'mp4a.40.5', 'flac', 'opus'];

// the addresses of a stream, the one the Frigate card uses first (both need a signature: `auth/sign_path`)
export const streamPaths = (client, stream) => ['mse/api/ws', 'go2rtc/ws/api/ws'].map(p => `/api/frigate/${client ? encodeURIComponent(client) + '/' : ''}${p}?src=${encodeURIComponent(stream)}`);

// why it failed, short and without the camera's user and password (go2rtc's errors can carry its address)
export const tidy = L => [...new Set(L.map(x => String(x).replace(/:\/\/[^\s/]*@/g, '://***@').slice(0, 220)))].join(' · ');

// plays go2rtc's stream in `video`; `sign(path)` → its full address. → { stop }. onFail(why): it never got to play
export function playLive(video, paths, sign, onFail) {
  const MS = window.ManagedMediaSource || window.MediaSource; let ws, url, timer, stopped = false, played = false, tries = 0, run = 0; const why = [];
  if (!MS) { onFail('no MediaSource'); return { stop() {} }; }
  if (window.ManagedMediaSource) video.disableRemotePlayback = true;
  const clean = () => { run++; clearTimeout(timer); if (ws) { ws.onclose = ws.onmessage = null; ws.close(); ws = null; } if (url) { URL.revokeObjectURL(url); url = null; } };
  const stop = () => { stopped = true; clean(); document.removeEventListener('visibilitychange', vis); video.removeAttribute('src'); video.load(); };
  // it broke off: once more (another address while none has worked), giving up if it never played
  const again = r => { if (stopped) return; clean(); if (!played) why.push(r); if (!played && ++tries >= paths.length) { stop(); onFail(tidy(why)); return; } timer = setTimeout(start, played ? 2000 : 0); };
  const start = async () => {
    const me = ++run; timer = setTimeout(() => { if (me === run) again('12 s'); }, 12000); // no picture in 12 s
    try {
      const addr = await sign(paths[played ? tries : tries % paths.length]); if (stopped || me !== run) return;
      const ms = new MS(), queue = []; let sb = null;
      const feed = () => { // the next piece; what was seen long ago is dropped, and it stays close to now
        if (!sb || sb.updating || me !== run) return;
        try {
          const B = sb.buffered, end = B.length ? B.end(B.length - 1) : 0;
          if (B.length) {
            if (video.currentTime < B.start(0) || end - video.currentTime > 4 && !video.paused) video.currentTime = Math.max(B.start(0), end - 0.4);
            if (end - B.start(0) > 40) { sb.remove(0, end - 15); return; }
          }
          if (queue.length) sb.appendBuffer(queue.shift());
        } catch (e) { again(e.name); }
      };
      ms.addEventListener('sourceopen', () => {
        if (me !== run) return;
        ws = new WebSocket(addr.replace(/^http/, 'ws')); ws.binaryType = 'arraybuffer';
        ws.onopen = () => ws.send(JSON.stringify({ type: 'mse', value: CODECS.filter(c => MS.isTypeSupported(`video/mp4; codecs="${c}"`)).join() }));
        ws.onclose = ev => again(`ws ${ev.code}`);
        ws.onmessage = ev => {
          if (typeof ev.data !== 'string') { queue.push(ev.data); if (queue.length > 400) again('queue'); else feed(); return; }
          let m; try { m = JSON.parse(ev.data); } catch (e) { return; }
          if (m.type === 'error') again(String(m.value)); else if (m.type === 'mse' && !sb) { try { sb = ms.addSourceBuffer(m.value); sb.mode = 'segments'; sb.addEventListener('updateend', feed); feed(); } catch (e) { again(`${e.name} ${m.value}`); } }
        };
      }, { once: true });
      if (window.ManagedMediaSource) video.srcObject = null;
      video.src = url = URL.createObjectURL(ms); video.play().catch(() => {});
    } catch (e) { if (me === run) again(e?.message || String(e?.code || e)); }
  };
  const vis = () => { if (stopped) return; if (document.hidden) clean(); else { clean(); start(); } }; // nothing is fetched behind another app
  video.addEventListener('playing', () => { played = true; clearTimeout(timer); });
  video.addEventListener('error', () => { if (!stopped && video.getAttribute('src')) again(`video ${video.error?.code || ''} ${video.error?.message || ''}`.trim()); });
  document.addEventListener('visibilitychange', vis); start();
  return { stop };
}

const CSS = `dialog.shcam{border:0;padding:0;margin:auto;background:#0b0f16;color:#f1f5f9;border-radius:18px;overflow:hidden;width:min(1280px,calc(100vw - 16px),calc((100dvh - 110px)*var(--ar,1.7778)));max-width:none;max-height:none;font:600 15px/1.3 var(--ha-font-family-body,Roboto,system-ui,sans-serif);box-shadow:0 24px 70px rgba(0,0,0,.6)}
dialog.shcam.half{position:fixed;inset:auto 0 0;margin:0 auto;z-index:60;border-radius:18px 18px 0 0;max-height:50vh;max-height:50dvh;overflow:auto;width:min(1280px,100vw,calc((50dvh - 56px)*var(--ar,1.7778)));padding-bottom:env(safe-area-inset-bottom,0px);box-shadow:0 -12px 50px -12px rgba(0,0,0,.8)}.shcam::backdrop{background:rgba(2,6,16,.72)}.shcam header{display:flex;align-items:center;gap:4px;padding:6px 6px 6px 16px}.shcam b{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.shcam button{all:unset;display:grid;place-items:center;width:44px;height:44px;border-radius:50%;cursor:pointer;font-size:22px}.shcam button:focus-visible{outline:2px solid #2dd4bf}
.shcam small{font-weight:400;font-size:12px;opacity:.75;white-space:nowrap}.shcam .f{padding:18px 16px;display:grid;gap:10px;justify-items:start}.shcam .f[hidden]{display:none}.shcam p{margin:0}.shcam code{font-size:12px;opacity:.8;overflow-wrap:anywhere;user-select:text}.shcam .f button{width:auto;height:44px;padding:0 18px;border-radius:12px;background:#1e293b;font-size:14px}
.shcam .v{position:relative;aspect-ratio:var(--ar,1.7778);background:#000 center/contain no-repeat}.shcam video{display:block;width:100%;height:100%;object-fit:contain}
.shcam .v:not(.on)::after{content:'';position:absolute;left:50%;top:50%;width:34px;height:34px;margin:-19px;border-radius:50%;border:3px solid rgba(255,255,255,.3);border-top-color:#fff;animation:shcam 1s linear infinite}@keyframes shcam{to{transform:rotate(1turn)}}`;
// `half`: at most half the window high, at the bottom, over a page still in use; `fit(el)` each time its size changes, `gone()` once closed
// the window: { title, poster, stream, paths, sign, failed (its text), other (opens Home Assistant's own window), close (its word), icon }. → { close }
export function openLive(o) {
  const d = document.createElement('dialog'); d.className = 'shcam'; d.setAttribute('aria-label', o.title);
  d.innerHTML = `<style>${CSS}</style><header><b></b><small></small><button type="button">${o.icon}</button></header><div class="v"><video controls autoplay muted playsinline></video></div><div class="f" hidden><p></p><code></code><button type="button">Home Assistant</button></div>`;
  const video = d.querySelector('video'), box = d.querySelector('.v'), btn = d.querySelector('button'), info = d.querySelector('small'), F = d.querySelector('.f'); info.textContent = o.stream; d.querySelector('b').textContent = o.title; btn.title = o.close; btn.setAttribute('aria-label', o.close); video.muted = true;
  if (o.poster) box.style.backgroundImage = `url(${JSON.stringify(o.poster)})`;
  document.body.appendChild(d); let P = null; const key = e => { if (e.key === 'Escape') d.close(); }, ro = o.half && window.ResizeObserver ? new ResizeObserver(() => o.fit?.(d)) : null; if (o.half) d.classList.add('half');
  let done = false; const end = () => { if (done) return; done = true; P?.stop(); ro?.disconnect(); window.removeEventListener('keydown', key); d.remove(); o.gone?.(); }; d.addEventListener('close', end); btn.onclick = () => d.close(); d.addEventListener('click', e => { if (e.target === d) d.close(); });
  video.addEventListener('playing', () => { box.classList.add('on'); if (video.videoWidth) info.textContent = `${o.stream} · ${video.videoWidth}×${video.videoHeight}`; if (video.videoWidth) d.style.setProperty('--ar', video.videoWidth / video.videoHeight); });
  if (o.half) { d.show(); o.fit?.(d); ro?.observe(d); window.addEventListener('keydown', key); } else d.showModal();
  P = playLive(video, o.paths, o.sign, why => { box.remove(); F.hidden = false; F.querySelector('p').textContent = o.failed; F.querySelector('code').textContent = `${o.stream}: ${why}`; F.querySelector('button').onclick = () => { d.close(); o.other(); }; });
  return { close: () => { if (d.open) d.close(); end(); } }; // at once: the event comes a moment later
}
