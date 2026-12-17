/* ---------- v.0045: movement area everywhere, melee bump, attack & spell sounds, floating damage, auto lock-in, longer pop-ups, starter kit ---------- */

// ===== Movement area on the TV and on each player's deck =====
function deckFieldDraw(cv, t) { // the deck's little map: the player's own crawler
  const c0 = state.combat; if (!cv || !cv._view || !t || t.dead || t.dying != null || !c0.active || c0.round === 0 || !movesThisStep(t)) return; // v.0166: React shows the planned Step; Declare shows nothing (crawlers don't move then)
  const bands = moveBands(t); if (!bands.length) return;
  const field = findPath(t, { x: Math.round(t.x), y: Math.round(t.y) }, null, bands[bands.length - 1][0]); if (!field) return;
  const v = cv._view, g = cv.getContext('2d'), sx = cv.width / v.cols, sy = cv.height / v.rows;
  g.save(); g.translate(-v.x0 * sx, -v.y0 * sy);
  for (const [k, cost] of field) { const [x, y] = k.split(',').map(Number), b = bands.findIndex(r => cost <= r[0]); if (b < 0) continue;
    g.fillStyle = hexToRgba(bands[b][2], .32); g.fillRect(x * sx, y * sy, sx * (t.size || 1) + .5, sy * (t.size || 1) + .5); }
  g.restore();
}
renderDeck = (orig => function () { orig(); try { const cv = $('#deckMap'), me = tok(deckClaim()); if (cv && me) { drawMinimap(cv, deckClaim()); deckFieldDraw(cv, me); } } catch (e) {} })(renderDeck);

// ===== Melee attacks: the attacker lunges into the target; bites and swings linger; sounds for mob attacks and spells =====
const isSpellName = n => /\bspell\b/i.test(n || '') || !!spellDef(String(n || '').replace(/\s*\((spell|untrained)\)$/i, ''));
pushVfx = (orig => function (src, dst, opts = {}) {
  const before = (state.vfxq || []).length ? state.vfxq[state.vfxq.length - 1].id : null; orig(src, dst, opts);
  src = src || dst; dst = dst || src; if (!src || !dst) return;
  const type = opts.type || inferVfx(opts.name || '', opts).type, spell = isSpellName(opts.name), melee = src !== dst && !spell && !opts.aoe && !opts.heal && !opts.buff && ['slash', 'bite'].includes(type) && num(opts.range, 5) <= 10;
  if (melee && !state.fxOff) { src.bumpAt = Date.now(); src.bumpTo = tokCenter(dst); }
  const ev = (state.vfxq || []).slice(-1)[0];
  if (ev && ev.id !== before) ev.snd = spell ? 'spell' : src.kind === 'mob' && src !== dst ? (opts.miss ? 'whiff' : 'mob:' + type) : '';
  if (opts.miss && dst !== src) floatText(dst, 'MISSED', '#9ca3af');
})(pushVfx);
spawnVfx = (orig => function (ev) {
  orig(ev); const v = FXI[FXI.length - 1];
  if (v && v.id === ev.id && (ev.type === 'slash' || ev.type === 'bite')) v.durationMs = 1900; // let the bite / swing hang on screen
  const here = IS_PLAYER ? !IS_DECK && sfxMode() === 'tv' : sfxMode() === 'gm';
  if (ev.snd && here && !(IS_PLAYER && ev.hide)) playAtkSfx(ev.snd);
})(spawnVfx);
rollCrawlerDamage = (orig => function () { // a crawler's hit gets its swing / bite / bolt animation too
  const r = state.roll, c = r && tok(r.crawlerId), t = r && r.ctx && tok(r.ctx.targetId), a = r && r.ctx && (r.ctx.attack || (c && c.attacks[r.ctx.attackIdx]));
  const res = orig.apply(this, arguments);
  if (r && r.damageDone && c && t && a && !r.vfxDone) { if (r.dmg) r.dmgVfx = { c: c.id, t: t.id, o: { name: a.name, range: a.range, dmgType: a.type } }; else { r.vfxDone = true; pushVfx(c, t, { name: a.name, range: a.range, dmgType: a.type }); } } // v.0163: with a damage card, the swing plays when the count finishes
  return res;
})(rollCrawlerDamage);
dodgeStyle = (orig => function (t) {
  const s = orig(t); if (!t.bumpAt || Date.now() - t.bumpAt > 600 || !t.bumpTo) return s;
  const c = state.map.cell, dx = t.bumpTo.x - (t.x + t.size / 2), dy = t.bumpTo.y - (t.y + t.size / 2), L = Math.hypot(dx, dy) || 1, d = c * .42;
  return s + `;--bx:${(dx / L * d).toFixed(1)}px;--by:${(dy / L * d).toFixed(1)}px;animation:bumpHit .55s cubic-bezier(.3,.7,.4,1)`;
})(dodgeStyle);
fxSync = (orig => function () {
  orig(); renderFloats();
  const due = state.tokens.filter(t => t.bumpAt && Date.now() - t.bumpAt < 600).map(t => t.bumpAt + 620 - Date.now());
  if (due.length) { clearTimeout(fxSync.bT); fxSync.bT = setTimeout(() => renderBoard(), Math.max(...due)); }
})(fxSync);
function sfxNoise(ac, out, t0, dur, f0, f1, vol, type = 'bandpass', q = 1.2) {
  const n = Math.ceil(ac.sampleRate * dur), buf = ac.createBuffer(1, n, ac.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = buf; f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(f0, t0); f.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
  g.gain.setValueAtTime(.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + dur * .15); g.gain.exponentialRampToValueAtTime(.0001, t0 + dur);
  s.connect(f); f.connect(g); g.connect(out); s.start(t0); s.stop(t0 + dur + .02);
}
function playAtkSfx(kind) {
  const ac = sfxAudio(); if (!ac) return;
  const t = ac.currentTime + .02, out = ac.createGain(); out.gain.value = .5; out.connect(ac.destination);
  const typ = kind.replace(/^mob:/, '');
  if (kind === 'spell') { // a rising shimmer
    sfxNoise(ac, out, t, .5, 600, 5000, .25, 'bandpass', 4);
    [659.25, 880, 1174.7, 1568].forEach((f, i) => sfxNote(ac, out, t + i * .06, f, f * 1.01, .45, 'sine', .12, 6));
  } else if (kind === 'whiff') { sfxNoise(ac, out, t, .28, 2500, 500, .22, 'bandpass', 1.5);
  } else if (typ === 'bite') { // snarl and crunch
    sfxNote(ac, out, t, 110, 70, .35, 'sawtooth', .16, 14); [0, .07, .13].forEach(d => sfxNoise(ac, out, t + .12 + d, .07, 1800, 900, .5, 'bandpass', 2));
  } else if (typ === 'arrow' || typ === 'spit') { sfxNote(ac, out, t, 330, 180, .18, 'triangle', .3); sfxNoise(ac, out, t + .02, .3, 3000, 900, .2, 'bandpass', 2); sfxNoise(ac, out, t + .3, .08, 600, 200, .5, 'lowpass', 1);
  } else if (typ === 'burst') { sfxNote(ac, out, t, 70, 30, .7, 'sine', .55); sfxNoise(ac, out, t, .8, 1200, 120, .45, 'lowpass', .7);
  } else if (typ === 'lightning' || typ === 'beam') { sfxNote(ac, out, t, 1400, 180, .35, 'square', .1); sfxNoise(ac, out, t, .35, 4000, 1500, .2, 'highpass', 1);
  } else { // swing and thump
    sfxNoise(ac, out, t, .22, 900, 3500, .3, 'bandpass', 1.5); sfxNote(ac, out, t + .18, 120, 55, .22, 'sine', .55); sfxNoise(ac, out, t + .18, .1, 700, 200, .35, 'lowpass', 1);
  }
}

// ===== Floating numbers: damage drifts up from whoever took it; a miss floats up in grey =====
function floatText(t, text, color) {
  if (!t || IS_PLAYER) return;
  state.floats = (state.floats || []).filter(f => Date.now() - f.t < 4000).slice(-14);
  state.floats.push({ id: uid(), t: Date.now(), tokenId: t.id, x: t.x + (t.size || 1) / 2, y: t.y, text, color, hide: !!t.hidden });
}
applyDamage = (orig => function (t, amount, opts) {
  const dying = t && t.dying, out = orig(t, amount, opts);
  if (t && typeof out === 'string' && !/already dead/.test(out)) {
    if (dying != null && t.kind === 'crawler') floatText(t, t.dead ? 'DEAD' : 'DYING −1', '#f87171');
    else { const m = out.match(/takes (.+?) → \d+ slots?/), nums = m ? m[1].match(/\d+/g) : null, d = nums ? +nums[nums.length - 1] : null;
      if (d != null) floatText(t, d > 0 ? `−${d}` : /Immune/.test(out) ? 'IMMUNE' : 'NO DAMAGE', d > 0 ? '#ff6b6b' : '#9ca3af'); }
  }
  return out;
})(applyDamage);
heal = (orig => function (t, slots) { const b = t && t.hb, r = orig(t, slots); if (t && t.hb > b) floatText(t, `+${t.hb - b}`, '#4ade80'); return r; })(heal);
const floatSeen = new Set();
function renderFloats() {
  const box = $('#tokens'); if (!box) return;
  let layer = $('#floatLayer'); if (!layer) { layer = document.createElement('div'); layer.id = 'floatLayer'; box.after(layer); }
  const m = state.map, c = m.cell;
  for (const f of state.floats || []) {
    if (floatSeen.has(f.id)) continue; floatSeen.add(f.id);
    if (Date.now() - f.t > 2500 || (IS_PLAYER && f.hide)) continue;
    const t = tok(f.tokenId), x = t ? t.x + t.size / 2 : f.x, y = t ? t.y : f.y, lift = t && hasElev() ? liftPx(elevOf(t), c) : 0;
    const el = document.createElement('div'); el.className = 'floatTxt' + (/^[A-Z]/.test(f.text) ? ' word' : ''); el.textContent = f.text;
    el.style.cssText = `left:${m.offX + x * c}px;top:${m.offY + y * c - lift}px;color:${f.color};font-size:${Math.max(16, c * .42)}px`;
    layer.appendChild(el); setTimeout(() => el.remove(), 3000);
  }
}
playerState = (orig => function () {
  const s = orig();
  s.tokens.forEach(x => { const t = tok(x.id); if (t && x.kind === 'mob') { x.move = t.move; x.bumpAt = t.bumpAt; x.bumpTo = t.bumpTo; } });
  s.floats = (s.floats || []).filter(f => !f.hide && s.tokens.some(x => x.id === f.tokenId));
  return s;
})(playerState);

// ===== Step 2 (React): crawlers with nothing to react to are locked in automatically (they can unlock to plan a Step) =====
nextStep = (orig => function () { // leaving Act: a Step used early whose Action was never taken counts as a Move Action
  if (state.combat.active && state.combat.step === 3) for (const t of state.tokens) {
    if (t.kind !== 'crawler' || !t.mv || t.mv.round !== state.combat.round) continue;
    const spent = Math.max(0, actionsMax(t) - num(t.actions)), owed = Math.max(0, num(t.mv.early) - spent);
    if (owed > 0) { t.actions = Math.max(0, num(t.actions) - owed); log(`${t.name} stepped before acting but took no Action: that counts as ${owed > 1 ? owed + ' Move Actions' : 'a Move Action'} (−${owed} AP).`); }
  }
  return orig.apply(this, arguments);
})(nextStep);
function hasReaction(c) {
  if (incomingFor(c).length) return true; // something is aimed at them: Evade
  if (rankOf(c, 'Taunt') > 0 && tauntable(c).length) return true; // a trained Taunt (untrained is still possible: unlock)
  if (F() <= 2 && tauntable(c).length) return true; // v.0404: on the Tutorial Floors an untrained Taunt is worth offering (trying it can teach it)
  return healSources(c).some(h => h.spell && !h.self) && state.tokens.some(a => a.kind === 'crawler' && a.id !== c.id && !a.dead && inScene(a) && incomingFor(a).length); // a healing spell for an ally under attack
}
function autoLocked(c) {
  const cb = state.combat; return !!(c && cb.active && cb.round > 0 && cb.step === 1 && c.kind === 'crawler' && !c.dead && c.dying == null && !(state.lockOptOut || {})[c.id] && !hasReaction(c));
}
nextStep = (orig => function () { const was = state.combat.step, r = orig.apply(this, arguments); if (state.combat.step === 1 && was !== 1) state.lockOptOut = {}; return r; })(nextStep);

// ===== Pop-ups stay 10 seconds and can be closed with ✕ =====
const POP_MS = 10000;
function popX(el, close) {
  if (!el || el.querySelector(':scope > .popX')) return;
  const b = document.createElement('button'); b.className = 'popX'; b.type = 'button'; b.textContent = '✕'; b.setAttribute('aria-label', 'Close');
  b.addEventListener('pointerdown', e => e.stopPropagation()); b.addEventListener('click', e => { e.stopPropagation(); close(); }); el.appendChild(b);
}
checkAnnounce = (orig => function () {
  orig(); const a = $('#announce');
  if (a && a.classList.contains('on') && !a.querySelector(':scope > .popX')) { clearTimeout(annT); annT = setTimeout(() => a.classList.remove('on'), POP_MS); popX(a, () => { clearTimeout(annT); a.classList.remove('on'); }); }
})(checkAnnounce);
renderCelebrate = (orig => function () {
  const last = renderCelebrate.lastId; orig(); const cb = state.celebrate, b = $('#celebBanner');
  if (cb && b && cb.id !== last && b.classList.contains('on')) { renderCelebrate.lastId = cb.id; popX(b, () => b.classList.remove('on')); }
})(renderCelebrate);
toast = (orig => function (msg) {
  const t = $('#toast'); if (!t) return; t.textContent = msg; t.style.display = 'block'; popX(t, () => { t.style.display = 'none'; });
  clearTimeout(toast.h); toast.h = setTimeout(() => t.style.display = 'none', POP_MS);
})(toast);

// ===== Random crawlers start with a few usable items: torches, healing potions, or both =====
makeRandom = (orig => function (level, focus) { return giveStarterKit(orig(level, focus)); })(makeRandom);

function vis4Act(name, id) {
  if (name === 'lockToggle') { const t = tok(id); if (t && autoLocked(t) && !state.locked[id]) { mutate(() => { state.lockOptOut = state.lockOptOut || {}; state.lockOptOut[id] = true; }); return true; } }
  return false;
}

