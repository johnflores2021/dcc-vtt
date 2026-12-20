/* ---------- v.0257 (GM request): attacks with a choice ask for it, and Magic Missile gets its own look ----------
   • Some Skills and Spells can be fired off more than one way. Clicking one (an attack button, an action-bar icon or the deck)
     now pops up a choice first: pick how, or ✕ to not attack. The choice travels with the attack: its cost, its damage and
     the size of its animation. Add more with attackChoice({ match, title, about, options }) below.
   • 🔮 Magic Missile (Core Rulebook p. 208): "From glowing eyes…": two red laser beams side by side, from the caster's eyes to
     the target. From Rank 5 (its Upgrade) you choose the Mana: 3 Mana −4 damage · 4 Mana −2 · 5 Mana as normal · 6 Mana
     +1 Rank damage die. Less Mana, thinner beams; more Mana, thicker ones. Below Rank 5, or cast from an item, it just fires. */
const ATTACK_CHOICES = [];
function attackChoice(x) { ATTACK_CHOICES.push(x); }
const choiceFor = (c, k) => c && k ? ATTACK_CHOICES.find(x => { try { return x.match(c, k); } catch (e) { return false; } }) || null : null;
attackChoice({
  id: 'magicMissile',
  match: (c, k) => /^magic missile\b/i.test(k.name || '') && num(k.rank) >= 5 && !k.viaItem,
  title: '🔮 Magic Missile: how much Mana?',
  about: 'Rank 5 Upgrade (p. 208): you can cast it at a higher or lower Mana cost.',
  options: c => [
    { key: '3', label: '3 Mana', sub: '−4 damage', mana: 3, dmg: -4, scale: .72 },
    { key: '4', label: '4 Mana', sub: '−2 damage', mana: 4, dmg: -2, scale: .86 },
    { key: '5', label: '5 Mana', sub: 'as normal', mana: 5, dmg: 0, scale: 1, std: true },
    { key: '6', label: '6 Mana', sub: '+1 Rank damage die', mana: 6, die: 1, scale: 1.32 }]
});
let ATK_PICK = null, ATK_FROM = null; // the choice for the attack being started; ATK_FROM: the choice a deck sent (or 'deck' with none)
function choiceAsk(c, k, ch, done) {
  const opts = ch.options(c, k);
  openModal(`<div class="g-k">${esc(c.name)} · ${esc(String(k.name || '').replace(/ \(Spell\)$/, ''))}</div><h2 class="g-t">${esc(ch.title)}</h2>
    ${ch.about ? `<div class="muted small" style="margin-bottom:8px">${esc(ch.about)}</div>` : ''}
    <div class="choiceOpts">${opts.map(o => { const short = o.mana != null && num(c.mp) < o.mana;
      return `<button class="choiceOpt ${o.std ? 'std' : ''}" data-atkchoice="${esc(o.key)}" ${short ? `disabled title="${esc(c.name)} has ${num(c.mp)} Mana"` : ''}><b>${esc(o.label)}</b><span>${esc(o.sub || '')}</span></button>`; }).join('')}</div>`);
  const card = $('#modal .mdl-card'); if (card) card.classList.add('choiceCard');
  choiceAsk.done = done;
}
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-atkchoice]'); if (!b || b.disabled) return;
  const f = choiceAsk.done; choiceAsk.done = null; closeModal(); if (f) f(b.dataset.atkchoice);
});
const choiceStd = (ch, c, k) => { const o = ch.options(c, k); return (o.find(x => x.std) || o[0]).key; };
// GM: an attack button / icon click asks first; a deck's request carries its choice; anything else (CPU crawlers) takes the standard one
act = (orig => function (name, id, el) {
  if (name !== 'inspAttack' || IS_PLAYER) return orig.apply(this, arguments);
  const ds = el && el.dataset ? { ...el.dataset } : {}, c = tok(id), k = c && crawlerAttacks(c)[num(ds.k)], ch = choiceFor(c, k);
  if (!ch) return orig.apply(this, arguments);
  let key = ds.choice || (ATK_FROM && ATK_FROM !== 'deck' ? ATK_FROM : null);
  if (!key) { if (typeof Element !== 'undefined' && el instanceof Element) { const self = this; choiceAsk(c, k, ch, kk => act.call(self, 'inspAttack', id, { dataset: { ...ds, choice: kk } })); return; } key = choiceStd(ch, c, k); }
  const opt = ch.options(c, k).find(o => o.key === String(key)); if (!opt) return orig.apply(this, arguments);
  if (opt.mana != null && num(c.mp) < opt.mana) { toast(`${c.name} needs ${opt.mana} Mana for that (has ${c.mp}).`); return; }
  ATK_PICK = { ch, opt, spell: String(k.name || '').replace(/ \(Spell\)$/, '') };
  // the cast spends the Spell's usual Mana: shift the pool first so what's really spent is the chosen amount
  const sd = spellDef(ATK_PICK.spell), base = sd && opt.mana != null ? parseInt(sd.mana, 10) || 0 : 0, shift = base ? base - opt.mana : 0, mp0 = num(c.mp), L0 = state.log.length;
  if (shift) c.mp = mp0 + shift;
  try { return orig.call(this, name, id, { dataset: ds }); }
  finally {
    ATK_PICK = null;
    if (shift) { const t = tok(id); if (t && num(t.mp) === mp0 + shift) t.mp = mp0; // didn't cast: put it back
      else for (let i = state.log.length - 1; i >= L0; i--) if (/spends \d+ Mana on/.test(state.log[i])) { state.log[i] = state.log[i].replace(/spends \d+ Mana on (.*)\./, `spends ${opt.mana} Mana on $1 (${opt.label}: ${opt.sub}).`); break; }
      if (t && state.roll && state.roll.ctx && state.roll.crawlerId === t.id) state.roll.ctx.mana = opt.mana; }
  }
})(act);
handleRequest = (orig => function (m) {
  if (!m || m.kind !== 'deckAtk') return orig.apply(this, arguments);
  ATK_FROM = m.choice != null ? String(m.choice) : 'deck'; try { return orig.apply(this, arguments); } finally { ATK_FROM = null; }
})(handleRequest);
// deck: ask on the player's own screen, then send the attack with the choice
if (IS_DECK) deckSend = (orig => function (kind, extra) { // attack buttons and icons on the deck
  if (kind === 'deckAtk' && extra && extra.choice == null) {
    const c = tok(deckClaim()), k = c && crawlerAttacks(c)[num(extra.k)], ch = choiceFor(c, k);
    if (ch) { const self = this; choiceAsk(c, k, ch, key => deckSend.call(self, 'deckAtk', { ...extra, choice: key })); return; }
  }
  return orig.apply(this, arguments);
})(deckSend);
if (IS_DECK) dkSend = (orig => function (kind, extra) {
  if (kind === 'deckAtk' && extra && extra.choice == null) {
    const c = tok(deckClaim()), k = c && crawlerAttacks(c)[num(extra.k)], ch = choiceFor(c, k);
    if (ch) { const self = this; choiceAsk(c, k, ch, key => dkSend.call(self, 'deckAtk', { ...extra, choice: key })); return; }
  }
  return orig.apply(this, arguments);
})(dkSend);
// the choice's cost (Mana), damage and animation size
startRoll = (orig => function (opts) {
  if (ATK_PICK && opts && opts.kind === 'attack' && opts.ctx && opts.ctx.attack) {
    const o = ATK_PICK.opt, a = { ...opts.ctx.attack };
    if (num(o.die) && a.rankDie) a.rankDice = rankDiceOf(a) + num(o.die);
    opts = { ...opts, modText: [opts.modText, `${o.label}: ${o.sub}`].filter(Boolean).join(' · '), ctx: { ...opts.ctx, attack: a, choice: { id: ATK_PICK.ch.id, key: o.key, label: o.label, sub: o.sub, scale: num(o.scale, 1), dmg: num(o.dmg) } } };
  }
  return orig.call(this, opts);
})(startRoll);
rollCrawlerDamage = (orig => function () { // the choice's damage change is its own chip on the damage card (a total under 0 deals 0)
  const r = state.roll, d = r && r.ctx && r.ctx.choice ? num(r.ctx.choice.dmg) : 0; if (!d || r.damageDone) return orig.apply(this, arguments);
  const prev = r.playDmg; r.playDmg = num(prev) + d; let res;
  try { res = orig.apply(this, arguments); } finally { r.playDmg = prev; }
  if (r.dmg) { const ch = (r.dmg.chips || []).find(x => x.label === 'Called Play'); if (ch) { if (num(prev)) { ch.v = num(prev); r.dmg.chips.push({ label: r.ctx.choice.label, v: d }); } else ch.label = r.ctx.choice.label; }
    if (num(r.dmg.total) < 0) r.dmg.total = 0; }
  for (let i = state.log.length - 1; i >= Math.max(0, state.log.length - 4); i--) if (/damage = /.test(state.log[i])) { state.log[i] = state.log[i].replace(/ \+ Called Play (-?\d+)/, (m, v) => num(prev) ? ` + Called Play ${prev} ${d < 0 ? '−' : '+'} ${r.ctx.choice.label} ${Math.abs(d)}` : ` ${d < 0 ? '−' : '+'} ${r.ctx.choice.label} ${Math.abs(d)}`); break; }
  return res;
})(rollCrawlerDamage);
pushVfx = (orig => function (src, dst, opts = {}) {
  const r = state.roll, ch = r && r.ctx && r.ctx.choice, a = r && r.ctx && r.ctx.attack;
  if (ch && !opts.scale && a && opts.name === a.name) opts = { ...opts, scale: ch.scale };
  // v.0510 fix: find the new entry itself. Counting the queue missed it whenever old entries (over 4 s) were dropped as it was
  // added, so a 3- or 6-Mana Magic Missile now and then drew normal-sized beams (and its scenario failed now and then).
  const before = new Set(state.vfxq || []), out = orig.call(this, src, dst, opts), added = (state.vfxq || []).filter(e => !before.has(e));
  if (added.length && opts.scale) added[added.length - 1].scale = opts.scale;
  return out;
})(pushVfx);
spawnVfx = (orig => function (ev) { orig.apply(this, arguments); const v = FXI[FXI.length - 1]; if (ev && v && v.id === ev.id) { v.scale = num(ev.scale, 1); if (ev.type === 'eyebeams') v.durationMs = Math.max(v.durationMs, 1300); } })(spawnVfx);
// Magic Missile: two red laser beams from the eyes
VFX_PRESETS.splice(2, 0, ['eyebeams', '👀 Eye lasers (two red beams)', '#ef4444']);
inferVfx = (orig => function (name, info) { if (/^magic missile\b/i.test(String(name || '')) && !((state.vfxCfg || {})[low(name)])) return { type: 'eyebeams', color: '#ef4444' }; return orig.apply(this, arguments); })(inferVfx);
function drawEyebeams(ctx, gs, v, p) {
  const s = num(v.scale, 1), ang = Math.atan2(v.dy - v.sy, v.dx - v.sx), ux = Math.cos(ang), uy = Math.sin(ang), nx = -uy, ny = ux;
  const ex = v.sx + ux * gs * .18, ey = v.sy + uy * gs * .18 - gs * .1, tx = v.dx, ty = v.dy; // from the eyes (a little forward and up)
  const sep = gs * .075 * (0.8 + .2 * s), head = Math.min(1, p * 3.2), tail = p < .55 ? 0 : Math.min(1, (p - .55) / .45), fade = p < .8 ? 1 : 1 - (p - .8) / .2;
  ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    const ox = nx * sep * side, oy = ny * sep * side, x0 = ex + ox + (tx - ex) * tail, y0 = ey + oy + (ty - ey) * tail, x1 = ex + ox + (tx + ox * .4 - ex) * head, y1 = ey + oy + (ty + oy * .4 - ey) * head;
    if (head <= tail) continue;
    ctx.strokeStyle = fxRgba('#ef4444', .28 * fade); ctx.lineWidth = gs * .16 * s; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    ctx.strokeStyle = fxRgba('#f87171', .7 * fade); ctx.lineWidth = gs * .07 * s; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    ctx.strokeStyle = fxRgba('#fff1f2', .95 * fade); ctx.lineWidth = Math.max(1.2, gs * .022 * s); ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    ctx.fillStyle = fxRgba('#fecaca', .9 * fade * (1 - tail)); ctx.beginPath(); ctx.arc(ex + ox, ey + oy, gs * .05 * s, 0, Math.PI * 2); ctx.fill(); // the glowing eyes
  }
  if (head >= 1 && !v.isMiss) { const k = Math.min(1, (p - 1 / 3.2) * 3); ctx.strokeStyle = fxRgba('#ef4444', .8 * (1 - k)); ctx.lineWidth = gs * .05 * s; ctx.beginPath(); ctx.arc(tx, ty, gs * (.15 + .35 * k) * s, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = fxRgba('#fca5a5', .5 * (1 - k)); ctx.beginPath(); ctx.arc(tx, ty, gs * .18 * s * (1 - k * .5), 0, Math.PI * 2); ctx.fill(); }
}
drawVfxInstances = (orig => function (ctx, gs, nowMs) {
  const mine = []; for (let i = FXI.length - 1; i >= 0; i--) if (FXI[i].vfxType === 'eyebeams') mine.push(FXI.splice(i, 1)[0]);
  const r = orig.apply(this, arguments);
  for (const v of mine.reverse()) { const el = nowMs - v.startTime; if (el >= v.durationMs) continue; ctx.save(); ctx.globalCompositeOperation = 'lighter'; try { drawEyebeams(ctx, gs, v, Math.max(0, Math.min(1, el / v.durationMs))); } catch (e) {} ctx.restore(); FXI.push(v); }
  return r;
})(drawVfxInstances);
document.head.insertAdjacentHTML('beforeend', `<style>
  .mdl-card.choiceCard { width: min(520px, 92vw) } .choiceOpts { display: grid; grid-template-columns: 1fr 1fr; gap: 8px }
  .choiceOpt { display: flex; flex-direction: column; align-items: flex-start; gap: 2px; padding: 10px 12px; border-radius: 10px; text-align: left }
  .choiceOpt b { font-size: 15px } .choiceOpt span { font-size: 12px; opacity: .8 } .choiceOpt.std { border-color: #a78bfa }
</style>`);
