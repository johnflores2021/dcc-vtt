/* ---------- v.0534 (GM: "it's better now but still chugging pretty hard on the laptop"): ⚡ auto quality for the 3D board ----------
   Nearly all of the 3D board's cost is how many pixels are lit and smoothed, so a machine with weak graphics needs fewer of them.
   Each screen now watches its own frame rate and, when it can't keep up, takes one step down at a time until it can:
     0  as chosen in ⚙️ Toggles
     1  the screen's plain resolution (no ✨ sharp picture)
     2  💡 Light 3D (v.0536, 1584): painted torchlight, no live lights, relief, haze or glow; ~20 draws a second while nothing moves.
        Drawn sharp again (v.0538)
     3  Light 3D at the screen's plain resolution
     4  Light 3D drawn at 3/4 size and stretched, lighter edge smoothing, ~15 draws a second while nothing moves
     5  Light 3D at 60% size, no edge smoothing
   Look only, and only on that screen: a fast PC stays at 0. The step is remembered per device and kind of screen (GM, TV, deck), so
   the next start is smooth from the off. If two steps in a row don't help (a browser capped at 30 fps on battery, or something
   else hogging the PC), the picture goes back to how it was and is left alone. ⚙️ Toggles → ⚡ 3D auto quality turns it off, or off
   and on again to start over from full quality. The 📈 frame-rate meter shows the step and which graphics chip is drawing. */
const V25A_KEY = 'dccvtt.auto25d', V25A_LV = 'dccvtt.auto25dLevel3.' + // v.0536, v.0538: the steps changed, so every screen starts over
   (IS_DECK ? 'deck' : IS_PLAYER ? 'tv' : 'gm');
const V25A_MAX = 5, V25A_LOW = 45; // steps; below this many frames a second it steps down
const v25AutoWanted = () => { try { return localStorage.getItem(V25A_KEY) !== 'off'; } catch (e) { return true; } };
const V25A = { on: v25AutoWanted(), level: 0, hold: false, n: 0, ms: 0, last: 0, wait: 0, map: null, hist: [] };
try { if (V25A.on) V25A.level = Math.min(V25A_MAX, Math.max(0, num(localStorage.getItem(V25A_LV)))); } catch (e) {}
function v25AutoSet(level, now) {
  V25A.level = level; V25A.n = V25A.ms = 0; V25A.wait = now + 1200; // let it settle before judging the new step
  try { localStorage.setItem(V25A_LV, level); } catch (e) {}
  if (V25.r) { V25.r.setPixelRatio(v25Ratio()); v25Size(); }
}
function v25Auto(now) { // called at the start of every 3D frame
  const A = V25A, d = now - A.last; A.last = now; if (!A.on || A.hold || A.level >= V25A_MAX) return;
  if (A.map !== V25.floorSrc) { A.map = V25.floorSrc; A.wait = now + 5000; } // starting up or a new map: pictures and shaders are still loading
  if (d > 1000) A.wait = Math.max(A.wait, now + 1000); // the window was in the background
  if (now < A.wait) { A.n = A.ms = 0; return; }
  A.n++; A.ms += d; if (A.ms < 2500) return;
  const fps = 1000 * A.n / A.ms; A.n = A.ms = 0;
  if (fps >= V25A_LOW) { A.hist = []; return; }
  A.hist.push({ level: A.level, fps }); const was = A.hist[A.hist.length - 3];
  if (was && fps < was.fps * 1.1) { A.hold = true; v25AutoSet(was.level, now); return; } // two steps gained nothing: not the picture's fault
  const next = A.level + (fps < 15 ? 2 : 1); v25AutoSet(Math.min(V25A_MAX, v25LightWanted() ? Math.max(3, next) : next), now); // already on Light 3D by choice: steps 1 and 2 would change nothing
}
function v25AutoToggle() {
  const on = !V25A.on; try { localStorage.setItem(V25A_KEY, on ? 'on' : 'off'); } catch (e) {}
  Object.assign(V25A, { on, hold: false, hist: [] }); v25AutoSet(0, performance.now());
  toast(on ? '⚡ 3D auto quality on (this screen)' : '⚡ 3D auto quality off: full picture (this screen)');
  if (!IS_PLAYER) try { renderChrome(); } catch (e) {}
}
// which graphics chip the browser is really using; without one the processor draws everything, which no setting can make smooth
function v25Gpu() {
  if (V25A.gpu != null || !V25.r) return V25A.gpu || '';
  let s = ''; try { const gl = V25.r.getContext(), x = gl.getExtension('WEBGL_debug_renderer_info'); s = String(gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER)); } catch (e) {}
  V25A.soft = /swiftshader|llvmpipe|basic render|software/i.test(s);
  const m = s.match(/^ANGLE \([^,]*,\s*(.+?)(?:\s*\(0x[^)]*\))?(?:\s+Direct3D.*|\s+vs_.*|,.*)?\)$/); // "ANGLE (Intel, Intel(R) UHD Graphics (0x9A60) Direct3D11 vs_5_0 …, D3D11)"
  return (V25A.gpu = (m ? m[1] : s).replace(/\((R|TM)\)/gi, '').slice(0, 40));
}
const v25AutoNote = () => !V25.on ? '' : (V25L.on ? '💡 Light 3D · ' : '') + (V25A.soft ? '⚠ no graphics chip in use' : v25Gpu()) + (V25A.on ? ` · auto quality ${V25A.level ? '−' + V25A.level : 'full'}` : ' · auto quality off');
