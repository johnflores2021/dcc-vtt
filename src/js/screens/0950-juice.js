/* ---------- v.0064: juicy feedback — hit shake, death shatter, System notifications, button clicks ---------- */
// Everything here is read off state changes, so the GM screen, the TV and the decks all show it. Animations off (Toggles) skips it.
const JUICE = { hb: {}, dead: {}, init: false, celeb: null };
function juice() {
  const fx = !state.fxOff, first = !JUICE.init; JUICE.init = true;
  for (const t of state.tokens || []) {
    const cur = num(t.hb), prev = JUICE.hb[t.id], wasDead = JUICE.dead[t.id];
    JUICE.hb[t.id] = cur; JUICE.dead[t.id] = !!t.dead;
    if (first || !fx) continue;
    if (wasDead === false && t.dead) juiceDie(t); else if (prev != null && cur < prev) juiceHit(t);
  }
}
function juiceEl(t) { // the token on the board (in Explore the crawlers ride the party token)
  return document.querySelector(`.token[data-id="${CSS.escape(t.id)}"]`) || (t.kind === 'crawler' ? document.querySelector('.token[data-party]') : null);
}
function juiceClass(t, cls, ms) {
  const el = juiceEl(t); if (!el) return null;
  // v.0473 (smoothness): restart the effect without forcing a layout (reading offsetWidth made the browser lay out the whole
  // page mid-change); the class comes back on the next frame instead
  el.classList.remove(cls); requestAnimationFrame(() => { const e = juiceEl(t); if (e) e.classList.add(cls); });
  setTimeout(() => { const e = juiceEl(t); e && e.classList.remove(cls); }, ms); return el;
}
function juiceHit(t) { juiceClass(t, 'hbHit', 700); }
function juiceDie(t) { // the token flashes white and bursts into glowing shards
  const el = juiceClass(t, 'justDied', 900); if (!el || el.dataset.party) return;
  const box = $('#tokens'); if (!box) return;
  let layer = $('#floatLayer'); if (!layer) { layer = document.createElement('div'); layer.id = 'floatLayer'; box.after(layer); }
  const m = state.map, c = m.cell, sz = t.size || 1, lift = typeof hasElev === 'function' && hasElev() ? liftPx(elevOf(t), c) : 0;
  const cx = m.offX + (t.x + sz / 2) * c, cy = m.offY + (t.y + sz / 2) * c - lift, col = t.kind === 'mob' ? '#f43f5e' : (t.color || '#22d3ee');
  const frag = document.createDocumentFragment(), n = 14 + sz * 4;
  const ring = document.createElement('div'); ring.className = 'deathRing'; ring.style.cssText = `left:${cx}px;top:${cy}px;--c:${col};--R:${c * sz * 2.4}px`; frag.appendChild(ring);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + Math.random() * .5, d = c * sz * (.7 + Math.random() * .9), s = c * (.12 + Math.random() * .14);
    const sh = document.createElement('div'); sh.className = 'shard';
    sh.style.cssText = `left:${cx}px;top:${cy}px;--c:${i % 3 ? col : '#fde68a'};--s:${s}px;--dx:${Math.cos(a) * d}px;--dy:${Math.sin(a) * d}px;--r:${Math.random() * 360}deg;animation-delay:${Math.random() * 60}ms`;
    frag.appendChild(sh);
  }
  layer.appendChild(frag);
  setTimeout(() => layer.querySelectorAll('.shard,.deathRing').forEach(e => e.remove()), 1300);
}
// Celebration banners read as System notifications; rewards (loot, levels, pets) get light rays behind them
const JUICE_REWARD = /BOX|LEVEL UP|NEW PET|NEW CRAWLER|STAIRS|ACHIEVEMENT/i;
renderCelebrate = (orig => function () {
  orig(); const cb = state.celebrate, b = $('#celebBanner');
  if (!cb || !b || cb.id === JUICE.celeb || !b.classList.contains('on')) return;
  JUICE.celeb = cb.id;
  if (!b.querySelector('.ck')) b.insertAdjacentHTML('afterbegin', '<div class="ck">◈ New System notification</div>');
  b.classList.toggle('reward', JUICE_REWARD.test(cb.title || ''));
})(renderCelebrate);
// Fights and map switches announce themselves
startCombat = (orig => function (surprise) {
  const r = orig.apply(this, arguments);
  celebrate(surprise ? 'SURPRISE ROUND!' : 'FIGHT!', [surprise ? 'Each crawler gets 1 free Action' : 'Round 1 · Mobs act first'], surprise ? '#44c7e8' : '#f4b940');
  return r;
})(startCombat);
// A soft click on buttons (off when Roll sounds are off, or with Toggles → Button clicks)
function uiTick() {
  if (state.tickOff || sfxMode() === 'off' || (IS_PLAYER && !IS_DECK)) return;
  const ac = sfxAudio(); if (!ac || ac.state !== 'running') return;
  const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain(); o.type = 'triangle';
  o.frequency.setValueAtTime(2300, t); o.frequency.exponentialRampToValueAtTime(950, t + .03);
  g.gain.setValueAtTime(.045, t); g.gain.exponentialRampToValueAtTime(.0001, t + .05);
  o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + .06);
}
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('button,summary.tb-btn'); if (b && !b.disabled) try { uiTick(); } catch (err) {} }, true);

