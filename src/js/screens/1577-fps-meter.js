/* ---------- v.0474 (GM request): 📈 frame-rate meter, to measure smoothness on the real table hardware ----------
   A small read-out in the bottom-left corner of the screen: frames per second right now, the slowest frame of the last
   5 seconds, how many stutters (frames over 50 ms) there were in the last 10 seconds, and a little bar graph of recent frame
   times (green = smooth, yellow = a dropped frame or two, red = a stutter). Buttery smooth = ~60 fps with no red bars.
   • GM: ⚙️ Toggles → 📈 Frame-rate meter turns it on for every screen at once (GM, TV and every deck), so the numbers on the
     players' devices can be read too.
   • Any screen: Shift + F turns it on or off for that screen only (remembered on that device).
   It only runs while it's showing, and it draws a tiny graph a few times a second, so it barely costs anything itself. */
const FPS_KEY = 'dccvtt.fpsMeter';
let fpsLocal = (() => { try { return localStorage.getItem(FPS_KEY); } catch (e) { return null; } })(); // 'on' / 'off' / null (follow the GM)
const fpsOn = () => fpsLocal === 'on' || (fpsLocal !== 'off' && !!(state && state.fpsMeter));
const FPS = { el: null, cv: null, raf: 0, last: 0, frames: [], shown: false, drawAt: 0 };
function fpsLoop(now) {
  FPS.raf = requestAnimationFrame(fpsLoop);
  if (FPS.last) FPS.frames.push([now, now - FPS.last]);
  FPS.last = now;
  while (FPS.frames.length && now - FPS.frames[0][0] > 10000) FPS.frames.shift(); // keep 10 s
  if (now - FPS.drawAt < 250) return; FPS.drawAt = now;
  const f1 = FPS.frames.filter(([t]) => now - t <= 1000), fps = f1.length ? Math.round(1000 * f1.length / Math.max(1, f1.reduce((a, [, d]) => a + d, 0))) : 0;
  const worst5 = Math.round(Math.max(0, ...FPS.frames.filter(([t]) => now - t <= 5000).map(([, d]) => d)));
  const stut = FPS.frames.filter(([, d]) => d > 50).length;
  const col = fps >= 55 && worst5 < 50 ? '#4ade80' : fps >= 40 ? '#facc15' : '#f87171';
  FPS.el.querySelector('.fpsN').textContent = fps; FPS.el.querySelector('.fpsN').style.color = col;
  FPS.el.querySelector('.fpsW').textContent = worst5 + ' ms';
  FPS.el.querySelector('.fpsS').textContent = stut;
  FPS.el.querySelector('.fpsQ').textContent = v25AutoNote(); // v.0534: graphics chip and ⚡ auto quality step
  const g = FPS.cv.getContext('2d'), W = FPS.cv.width, H = FPS.cv.height, last = FPS.frames.slice(-W / 2);
  g.clearRect(0, 0, W, H);
  last.forEach(([, d], i) => { // one bar per frame; 16.7 ms (60 fps) is a third of the height, 50 ms+ is full
    const h = Math.min(H, Math.round(H * d / 50)); g.fillStyle = d > 50 ? '#f87171' : d > 20 ? '#facc15' : '#4ade80';
    g.fillRect(W - (last.length - i) * 2, H - h, 1.5, h); });
  g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(0, H - Math.round(H * 16.7 / 50), W, 1);
}
function fpsShow(on) {
  if (on === FPS.shown) return; FPS.shown = on;
  if (on) {
    if (!FPS.el) {
      FPS.el = document.createElement('div'); FPS.el.id = 'fpsMeter'; FPS.el.dataset.noemo = '1';
      FPS.el.innerHTML = `<div class="fpsRow"><b class="fpsN">–</b><span>fps</span></div><div class="fpsMini">slowest <b class="fpsW">–</b> · stutters <b class="fpsS">–</b></div><canvas width="160" height="30"></canvas><div class="fpsMini fpsQ"></div>`;
      FPS.cv = FPS.el.querySelector('canvas'); document.body.appendChild(FPS.el);
    }
    FPS.el.hidden = false; FPS.frames = []; FPS.last = 0; FPS.raf = requestAnimationFrame(fpsLoop);
  } else { cancelAnimationFrame(FPS.raf); FPS.raf = 0; if (FPS.el) FPS.el.hidden = true; }
}
let fpsGM = null;
function fpsSync() {
  const gm = !!(state && state.fpsMeter);
  if (fpsGM !== null && gm !== fpsGM && fpsLocal !== null) { fpsLocal = null; try { localStorage.removeItem(FPS_KEY); } catch (e) {} } // the GM flipped it: everyone follows again
  fpsGM = gm; fpsShow(fpsOn());
}
document.addEventListener('keydown', e => {
  if (!(e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey && (e.key === 'F' || e.key === 'f'))) return;
  const t = e.target; if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
  fpsLocal = fpsOn() ? 'off' : 'on'; try { localStorage.setItem(FPS_KEY, fpsLocal); } catch (x) {} fpsSync();
  toast(fpsLocal === 'on' ? '📈 Frame-rate meter on (Shift+F hides it)' : '📈 Frame-rate meter off');
});
setInterval(fpsSync, 500); // follows the GM's switch on every screen (and a reload)
fpsSync();
document.head.insertAdjacentHTML('beforeend', `<style>
  #fpsMeter { position: fixed; left: 8px; bottom: 8px; z-index: 9999; pointer-events: none; padding: 5px 7px 4px; border-radius: 8px;
    background: rgba(5,8,14,.82); border: 1px solid rgba(34,211,238,.35); font: 11px/1.2 var(--hud, ui-monospace, monospace); color: #cbd5e1 }
  #fpsMeter .fpsRow { display: flex; align-items: baseline; gap: 4px } #fpsMeter .fpsN { font-size: 18px }
  #fpsMeter .fpsQ { max-width: 220px; margin-top: 3px }
  #fpsMeter canvas { display: block; margin-top: 3px; width: 160px; height: 30px }
</style>`);
