/* ---------- v.0065: the TV as a broadcast — LIVE viewer count, kill feed, "Now acting" lower-third, camera that follows the action ---------- */
// TV window only (not the GM screen or the decks). The viewer count is flavor made up on the TV: it climbs on kills and big moments.
const IS_TV = IS_PLAYER && !IS_DECK;
const bcOn = () => !state.bcastOff, camOn = () => !state.camOff;
const BC = { shown: 0, target: 0, key: null, cam: null, userT: 0, anim: 0, celeb: null };
function bcEl() {
  let el = $('#bcast'); if (el) return el;
  el = document.createElement('div'); el.id = 'bcast';
  el.innerHTML = '<div class="bc-live"><i></i>LIVE<span class="bc-v"></span></div><div class="bc-feed"></div><div class="bc-third"></div>';
  $('#wrap').appendChild(el); return el;
}
const bcBase = () => 1.1e6 * Math.pow(Math.max(1, F()), 1.7) * (state.combat && state.combat.active ? 1.3 : 1);
const bcFmt = n => n >= 1e9 ? (n / 1e9).toFixed(2) + 'B' : n >= 1e6 ? (n / 1e6).toFixed(2) + 'M' : Math.round(n / 1e3) + 'K';
function bcBump(f) { // a spike in viewers, shown as a green "+123K" under the counter
  if (!BC.target) return; const add = BC.target * f; BC.target += add;
  const p = document.createElement('div'); p.className = 'bc-pop'; p.textContent = '+' + bcFmt(add); bcEl().appendChild(p); setTimeout(() => p.remove(), 1700);
}
function bcFeed(text, cls = '') {
  const feed = bcEl().querySelector('.bc-feed'), d = document.createElement('div'); d.className = cls; d.textContent = text;
  feed.prepend(d); while (feed.children.length > 4) feed.lastChild.remove(); setTimeout(() => d.remove(), 7100);
}
function bcTick() {
  if (!IS_TV) return; const el = bcEl(); el.style.display = bcOn() ? '' : 'none'; if (!bcOn()) return;
  const base = bcBase(); if (!BC.target) BC.target = BC.shown = base;
  BC.target += (base - BC.target) * .015 + BC.target * (Math.random() - .45) * .003; // slow drift back toward the floor's audience
  BC.shown += (BC.target - BC.shown) * .3; el.querySelector('.bc-v').textContent = bcFmt(BC.shown) + ' watching';
}
if (IS_TV) setInterval(() => { try { bcTick(); } catch (e) {} }, 1000);
juiceDie = (orig => function (t) {
  orig(t); if (!IS_TV || !bcOn()) return;
  if (t.kind === 'mob') { const boss = isBoss(t); bcFeed(`💀 ${t.name} ${boss ? 'is slain!' : 'eliminated'}`, boss ? 'gold' : ''); bcBump(boss ? .12 : .02 + Math.random() * .02); }
  else { bcFeed(`☠ ${t.name} has died`, 'red'); bcBump(.08); }
})(juiceDie);
renderCelebrate = (orig => function () {
  orig(); const cb = state.celebrate; if (!IS_TV || !bcOn() || !cb || cb.id === BC.celeb || Date.now() - cb.t > 8000) return;
  BC.celeb = cb.id; bcFeed(`◈ ${cb.title}`, 'cyan'); bcBump(.01 + Math.random() * .01);
})(renderCelebrate);
// "Now acting": a lower-third for whoever the GM has selected in combat, with their target
function bcThird() {
  const c = state.combat || {}, a0 = c.active ? tok(state.sel.attacker) : null, a = a0 && !a0.dead ? a0 : null, tg = a ? tok(state.sel.target) : null; // a fallen actor leaves the screen
  const key = a ? a.id + '|' + (tg ? tg.id : '') + '|' + a.name : null; if (key === BC.key) return a; BC.key = key;
  const el = bcEl().querySelector('.bc-third');
  if (!a || !bcOn()) { el.classList.remove('on'); return a; }
  const sub = a.kind === 'mob' ? (isBoss(a) ? a.tier + ' Boss' : a.tier === 'elite' ? 'Elite' : 'Mob') : `Crawler · Level ${a.level}${a.race ? ' · ' + a.race : ''}${a.cls ? ' ' + a.cls : ''}`;
  const art = artFor(a), col = a.kind === 'mob' ? '#f43f5e' : (a.color || '#22d3ee');
  el.style.setProperty('--tc', col);
  el.innerHTML = `<div class="p" style="${art ? `background-image:url(${art})` : `background:${esc(col)}`}"></div><div><div class="k">Now acting</div><div class="n">${esc(a.name)}</div>
    <div class="s">${esc(sub)}${tg ? ` · <b>▸ ${esc(tg.name)}</b>` : ''}</div></div>`;
  el.classList.remove('on'); void el.offsetWidth; el.classList.add('on'); return a;
}
// The camera eases in on whoever is acting and back out to the whole map; touching the map pauses it for 20 s
function camFitTo() {
  const r = $('#wrap').getBoundingClientRect(), W = boardW(), H = boardH(); if (!W || !H || !r.width) return null;
  const top = 96, s = Math.min(r.width / W, (r.height - top) / H) * 0.96;
  return { s, tx: (r.width - W * s) / 2, ty: top + (r.height - top - H * s) / 2 };
}
function camTween(to) {
  if (!to) return; const from = { s: view.s, tx: view.tx, ty: view.ty }, t0 = performance.now(), run = ++BC.anim, dur = 750;
  const step = now => {
    if (run !== BC.anim) return; const p = Math.min(1, (now - t0) / dur), e = p < .5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
    view.s = from.s + (to.s - from.s) * e; view.tx = from.tx + (to.tx - from.tx) * e; view.ty = from.ty + (to.ty - from.ty) * e; applyView();
    if (p < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
function camFollow(a) {
  const key = a ? a.id : null; if (key === BC.cam) return; BC.cam = key;
  if (!camOn() || state.fxOff || Date.now() - BC.userT < 20000) return;
  const fit = camFitTo(); if (!fit) return;
  if (!a) return camTween(fit);
  const r = $('#wrap').getBoundingClientRect(), m = state.map, c = m.cell, sz = a.size || 1;
  const s = Math.max(fit.s, Math.min(fit.s * 1.8, 130 / c)), cx = m.offX + (a.x + sz / 2) * c, cy = m.offY + (a.y + sz / 2) * c;
  camTween({ s, tx: r.width / 2 - cx * s, ty: (r.height + 96) / 2 - cy * s });
}
if (IS_TV) ['wheel', 'pointerdown'].forEach(ev => $('#wrap').addEventListener(ev, e => { if (!e.target.closest('#bcast')) BC.userT = Date.now(); }, true));
renderBoard = (orig => function (...a) {
  const r = orig(...a); if (!IS_TV) return r;
  try { bcTick(); camFollow(bcThird()); } catch (e) { console.warn('broadcast', e); }
  return r;
})(renderBoard);

