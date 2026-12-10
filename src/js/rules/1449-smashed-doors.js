/* ---------- v.0251 (GM request): a door that gets bashed in is smashed for good ----------
   When a Mob bashes a door open, or a crawler's 💥 Break through succeeds, the door doesn't swing open: it bursts into
   pieces that fly into the room it was bashed into, with a puff of dust (every screen). From then on it's just an open
   doorway: it can't be closed, locked, barricaded or held, the door art is gone, and players no longer see a door marker.
   GM: right-click the (faded 💥) marker for its settings; "🔧 Repair the door" puts a working door back. */
const doorBroken = w => !!(w && dInfoPeek(w).broken);
function doorSmash(w, by) {
  if (!w) return; w[4] = 'open'; const i = dInfo(w); i.broken = true; delete i.barricade; delete i.held; delete i.locked;
  pushDoorFx('shatter', w, by || null);
}
doorBash = (orig => function (m, w) { const r = orig.apply(this, arguments); if (r && r.ok) doorSmash(w, m); return r; })(doorBash);
doorAct = (orig => function (c, w, how) {
  if (doorBroken(w)) return 'The door is smashed to pieces: it’s just an open doorway now.';
  const was = w && w[4], r = orig.apply(this, arguments);
  if (how === 'breach' && was === 'door' && w[4] === 'open') doorSmash(w, c);
  return r;
})(doorAct);
doorActsFor = (orig => function (c, w) { return doorBroken(w) ? [] : orig.apply(this, arguments); })(doorActsFor);
doorFlip = (orig => function (w) { if (doorBroken(w)) { w[4] = 'open'; return true; } return orig.apply(this, arguments); })(doorFlip);
// no door art for a smashed door; players don't see a marker either (the GM keeps a faded one to repair it)
propHTML = (orig => function (p, cls) {
  const h = orig.apply(this, arguments); if (p.kind !== 'door') return h;
  const w = (state.walls || []).find(x => x[5] === p.id); return w && doorBroken(w) ? h.replace(/<img [^>]*>/, '') : h;
})(propHTML);
doorMarksHTML = (orig => function () {
  return orig.apply(this, arguments).replace(/<div class="doorMk([^"]*)" data-door="([^"]+)"([^>]*)>([\s\S]*?)<\/div>/g, (all, cls, k, rest, inner) => {
    const w = doorFind(k.split(',').map(Number)); if (!w || !doorBroken(w)) return all;
    return IS_PLAYER ? '' : `<div class="doorMk${cls} smashed" data-door="${k}"${rest.replace(/ title="[^"]*"/, '')} title="Smashed door (stays open). Right-click to repair.">💥</div>`;
  });
})(doorMarksHTML);
// GM door settings: repair
if (!IS_PLAYER) {
  wrap.addEventListener('contextmenu', e => {
    const el = e.target.closest && e.target.closest('.doorMk'); if (!el) return;
    setTimeout(() => { const w = doorFind(el.dataset.door.split(',').map(Number)), card = document.querySelector('#modal .mdl-card'); if (!w || !card || !doorBroken(w) || card.querySelector('[data-doorset="repair"]')) return;
      card.insertAdjacentHTML('beforeend', `<div class="row" style="margin-top:8px"><span class="grow">💥 Smashed: it's an open doorway.</span><button class="sm pri" data-doorset="repair" data-door="${el.dataset.door}">🔧 Repair the door</button></div>`); }, 0);
  });
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('button[data-doorset="repair"]'); if (!b) return; e.stopImmediatePropagation();
    const w = doorFind(b.dataset.door.split(',').map(Number)); if (!w) return;
    mutate(() => { delete dInfo(w).broken; w[4] = 'door'; log('🔧 The GM repairs a smashed door (closed).'); }); closeModal();
  }, true);
}
// the deck's 🌍 Around you: a smashed door has nothing to do
if (typeof envHTML === 'function') envHTML = (orig => function (me) { return orig.apply(this, arguments).replace(/<div class="envRow"><span class="grow">🚪 <b>Door<\/b>[\s\S]*?<button class="sm" data-envdoor="([^"]+)" data-how="close">Close<\/button><\/div>/g, (all, k) => { const w = doorFind(k.split(',').map(Number)); return w && doorBroken(w) ? `<div class="envRow"><span class="grow">💥 <b>Smashed doorway</b> <span class="muted small">nothing left to close</span></span></div>` : all; }); })(envHTML);
// the shatter animation: splinters fly away from whoever bashed it, into the room beyond
doorFxShow = (orig => function (e) {
  if (e.kind !== 'shatter') return orig.apply(this, arguments);
  const board = $('#board'); if (!board || !e.door) return;
  const m = state.map, c = m.cell, P = (x, y) => [m.offX + x * c, m.offY + y * c], [x1, y1] = P(e.door[0], e.door[1]), [x2, y2] = P(e.door[2], e.door[3]);
  const mx = (x1 + x2) / 2, my = (y1 + y2) / 2, len = Math.hypot(x2 - x1, y2 - y1) || 1, ux = (x2 - x1) / len, uy = (y2 - y1) / len;
  let nx = -uy, ny = ux; const by = e.by && tok(e.by);
  if (by) { const bx = m.offX + (by.x + (by.size || 1) / 2) * c, byy = m.offY + (by.y + (by.size || 1) / 2) * c; if ((bx - mx) * nx + (byy - my) * ny > 0) { nx = -nx; ny = -ny; } }
  const rnd = (a, b) => a + Math.random() * (b - a), base = Math.atan2(ny, nx), parts = [];
  for (let k = 0; k < 22; k++) {
    const t = rnd(-.45, .45), px = mx + ux * len * t, py = my + uy * len * t, a = base + rnd(-.9, .9), d = c * rnd(.7, 2.6), w = c * rnd(.16, .4), h = c * rnd(.07, .14);
    parts.push(`<rect class="dfxSplint" x="${px - w / 2}" y="${py - h / 2}" width="${w}" height="${h}" rx="1.5" fill="${['#9a6a3c', '#7c4f26', '#b07a46', '#5c3a1a'][k % 4]}" stroke="#2a1a08" stroke-width="1"
      style="transform-origin:${px}px ${py}px;--dx:${(Math.cos(a) * d).toFixed(1)}px;--dy:${(Math.sin(a) * d).toFixed(1)}px;--rot:${rnd(-720, 720).toFixed(0)}deg;animation-duration:${rnd(.75, 1.25).toFixed(2)}s;animation-delay:${rnd(0, .08).toFixed(2)}s"/>`);
  }
  const dust = [0, .12, .24].map(dl => `<circle class="dfxDust" cx="${mx + nx * c * .5}" cy="${my + ny * c * .5}" r="${c * .55}" fill="#d6c3a5" style="animation-delay:${dl}s;transform-origin:${mx + nx * c * .5}px ${my + ny * c * .5}px"/>`).join('');
  const flash = `<line class="dfxCrack" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#fde68a" stroke-width="${c * .3}" stroke-linecap="round"/>`;
  const el = document.createElement('div'); el.className = 'doorFx';
  el.innerHTML = `<svg width="${board.scrollWidth || board.offsetWidth}" height="${board.scrollHeight || board.offsetHeight}" style="position:absolute;left:0;top:0;overflow:visible">${dust}${flash}${parts.join('')}</svg>`;
  board.appendChild(el); setTimeout(() => el.remove(), 1800);
  try { doorFxSfx('knock'); } catch (x) {}
})(doorFxShow);
document.head.insertAdjacentHTML('beforeend', `<style>
  .dfxSplint { transform-box: view-box; animation: dfxSplint 1s cubic-bezier(.15,.7,.3,1) forwards }
  @keyframes dfxSplint { 0% { transform: translate(0,0) rotate(0) } 70% { opacity: 1 } 100% { transform: translate(var(--dx), var(--dy)) rotate(var(--rot)); opacity: 0 } }
  .dfxDust { transform-box: view-box; opacity: 0; animation: dfxDust 1.1s ease-out forwards } @keyframes dfxDust { 0% { opacity: .55; transform: scale(.3) } 100% { opacity: 0; transform: scale(1.8) } }
  .dfxCrack { animation: dfxCrack .35s ease-out forwards } @keyframes dfxCrack { 0% { opacity: .95 } 100% { opacity: 0 } }
  .doorMk.smashed { opacity: .45; filter: grayscale(.4) }
</style>`);
