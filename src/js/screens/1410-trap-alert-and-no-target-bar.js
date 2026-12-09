/* ---------- v.0185 (GM request) ----------
   1) The deck's "🎯 Hotlist target" drop-down is gone: targets are picked on the map now. Tapping an attack Spell or Attack
      Skill on the ⚡ Hotlist starts the same map aiming as its icon (ghost lines to what it can hit, tap one).
   2) Trap detected: every screen (GM, TV, decks) pauses for a moment with a warning card: who spotted it and what it is.
      After a short beat, "📍 Show me" glides the map over to centre on the trap (an unhurried pan, about 1.5 s), or Continue. */
deckAtkHTML = (orig => function (t) { return orig.apply(this, arguments).replace(/<div class="deckTgt">[^]*?<\/select><\/div>/, ''); })(deckAtkHTML);
if (IS_DECK) document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('.deckHot [data-deck="hot"]'); if (!b || b.disabled) return;
  const t = tok(deckClaim()), h = t && (t.hotbar || [])[num(b.dataset.k)]; if (!h || h.type === 'item') return;
  const name = h.ref, icon = [...document.querySelectorAll('#deckApp .icWrap [data-ab]')].find(x => x.dataset.ab.endsWith(':atk:' + name) || x.dataset.ab.endsWith(':atk:' + name + ' (Spell)'));
  if (!icon) { if (crawlerAttacks(t).some(a => a.name === name || a.name === name + ' (Spell)')) { deckAtkTab = 'all'; renderDeck(); const i2 = [...document.querySelectorAll('#deckApp .icWrap [data-ab]')].find(x => /:atk:/.test(x.dataset.ab) && x.dataset.ab.split(':atk:')[1].replace(/ \(Spell\)$/, '') === name); if (i2) { e.stopImmediatePropagation(); e.preventDefault(); aimStart(i2); } } return; }
  e.stopImmediatePropagation(); e.preventDefault(); aimStart(icon);
}, true);
// ----- the trap alert -----
trapSpotted = (orig => function (c, o) { const r = orig.apply(this, arguments); try { if (o && o.trap) o.trap.spotBy = c && c.name; } catch (e) {} return r; })(trapSpotted);
playerState = (orig => function () {
  const s = orig.apply(this, arguments);
  (s.objects || []).forEach(o => { const src = o.trap && (state.objects || []).find(x => x.id === o.id); if (src && src.trap) { o.trap.spotAt = src.trap.spotAt; o.trap.spotBy = src.trap.spotBy; } });
  return s;
})(playerState);
const trapAlerted = new Set(); let trapAlertInit = false;
function trapAlertCheck() {
  const vis = (state.objects || []).filter(o => o.trap && !o.enc && o.trap.detected && (!IS_PLAYER || !o.hidden));
  if (!trapAlertInit) { vis.forEach(o => trapAlerted.add(o.id)); trapAlertInit = true; return; }
  for (const o of vis) {
    if (trapAlerted.has(o.id)) continue; trapAlerted.add(o.id);
    if (!o.trap.spotAt || Date.now() - o.trap.spotAt > 15000) continue; // only fresh finds
    trapAlertShow(o); break;
  }
  for (const id of [...trapAlerted]) if (!vis.some(o => o.id === id)) trapAlerted.delete(id);
}
function trapAlertShow(o) {
  let el = document.getElementById('trapAlert'); if (el) el.remove();
  el = document.createElement('div'); el.id = 'trapAlert';
  el.innerHTML = `<div class="taCard"><div class="taIcon">${esc(o.icon || '⚠️')}</div><div class="taK">⚠ TRAP DETECTED</div>
    <div class="taT">${o.trap.spotBy ? `<b>${esc(o.trap.spotBy)}</b> spots ` : 'Someone spots '}${esc(o.name || 'a trap')}!</div>
    <div class="taBar"><i></i></div><div class="taBtns"><button class="pri" data-ta="show" disabled>📍 Show me</button><button data-ta="ok" disabled>Continue</button></div></div>`;
  document.body.appendChild(el);
  setTimeout(() => { el.querySelectorAll('button').forEach(b => { b.disabled = false; }); el.classList.add('ready'); }, 1800); // a moment's pause for everyone
  el.addEventListener('click', e => { const b = e.target.closest('[data-ta]'); if (!b || b.disabled) return; e.stopPropagation(); el.classList.add('out'); setTimeout(() => el.remove(), 250); if (b.dataset.ta === 'show') trapGlide(o); });
}
function trapGlide(o) { // an unhurried pan (and a gentle zoom-in if the map is far out) to centre on the trap
  if (IS_DECK && typeof dkWide === 'function' && !dkWide()) { dkMapView = true; dkLayout(); }
  const wr = document.getElementById('wrap'); if (!wr) return; const r = wr.getBoundingClientRect(), m = state.map, c = m.cell;
  const s0 = view.s, s1 = Math.max(s0, .9), tx0 = view.tx, ty0 = view.ty, px = m.offX + (o.x + .5) * c, py = m.offY + (o.y + .5) * c;
  const tx1 = r.width / 2 - px * s1, ty1 = r.height / 2 - py * s1, T = 1500, t0 = performance.now(), ease = k => k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
  const step = now => { const k = Math.min(1, (now - t0) / T), e = ease(k); view.s = s0 + (s1 - s0) * e; view.tx = tx0 + (tx1 - tx0) * e; view.ty = ty0 + (ty1 - ty0) * e; applyView(); if (k < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}
renderBoard = (orig => function () { const r = orig.apply(this, arguments); try { trapAlertCheck(); } catch (e) { console.warn('trap alert', e); } return r; })(renderBoard);
document.head.insertAdjacentHTML('beforeend', `<style>
  #trapAlert { position: fixed; inset: 0; z-index: 200; display: flex; align-items: center; justify-content: center; background: rgba(3,6,12,.55); backdrop-filter: blur(1.5px); animation: taIn .35s ease-out }
  #trapAlert.out { opacity: 0; transition: opacity .25s }
  @keyframes taIn { from { opacity: 0 } to { opacity: 1 } }
  #trapAlert .taCard { width: min(380px, 92vw); padding: 18px 20px 16px; border-radius: 16px; text-align: center; background: linear-gradient(180deg, rgba(40,10,10,.97), rgba(14,10,14,.97));
    border: 1px solid rgba(248,113,113,.7); box-shadow: 0 0 0 1px rgba(0,0,0,.5), 0 18px 50px rgba(0,0,0,.6), 0 0 40px rgba(239,68,68,.25); animation: taPop .45s cubic-bezier(.2,1.4,.4,1) }
  @keyframes taPop { from { transform: scale(.85); opacity: 0 } to { transform: scale(1); opacity: 1 } }
  #trapAlert .taIcon { font-size: 46px; line-height: 1; filter: drop-shadow(0 0 10px rgba(239,68,68,.7)); animation: taPulse 1.6s ease-in-out infinite }
  @keyframes taPulse { 50% { transform: scale(1.08) } }
  #trapAlert .taK { margin-top: 6px; font: 800 13px var(--hud, monospace); letter-spacing: .18em; color: #f87171 }
  #trapAlert .taT { margin: 6px 0 12px; font-size: 16px; color: #fde2e2 } #trapAlert .taT b { color: #fff }
  #trapAlert .taBar { height: 3px; border-radius: 2px; background: rgba(248,113,113,.2); overflow: hidden; margin-bottom: 12px }
  #trapAlert .taBar i { display: block; height: 100%; width: 100%; background: #f87171; transform-origin: left; animation: taWait 1.8s linear forwards }
  @keyframes taWait { from { transform: scaleX(0) } to { transform: scaleX(1) } }
  #trapAlert.ready .taBar { opacity: 0; transition: opacity .3s }
  #trapAlert .taBtns { display: flex; gap: 8px; justify-content: center } #trapAlert .taBtns button { min-width: 120px; min-height: 38px }
</style>`);
