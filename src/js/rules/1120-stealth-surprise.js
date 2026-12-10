/* ---------- v.0080: Stealth → surprise round, automated (Stealth, p. 199; Surprise, p. 80 and p. 271) ----------
   • A crawler out of sight of every Mob can Sneak: an Int-Opposed Stealth Check (d20 + Dex Mod + Rank) against the Mobs'
     Surprise (the highest on the map: 10 + Int Mod + F). Untrained = Disadvantage, unless a party member has Stealth Rank 10+.
   • Success: the crawler is unnoticed (🥷 on their token). Failure on the battle map: the Mobs spot them and combat starts,
     Mobs first. (In Explore the GM decides what a failure means.)
   • When an unnoticed crawler attacks, or the GM starts combat while anyone is unnoticed, a surprise round starts: the
     unnoticed crawlers get their 1 surprise Action (Rank 5+: an Attack with Advantage; Rank 15: ×2 base damage dice), the
     others none. The usual "Surprise round" button still gives everyone 1 free Action, as before. */
const sneakers = () => state.tokens.filter(t => t.kind === 'crawler' && t.sneak && !t.dead && t.dying == null);
function sneakSeenBy(t) { return state.tokens.filter(m => m.kind === 'mob' && !m.dead && inScene(m) && losOK(m, t)); }
function sneakDC() { const ms = state.tokens.filter(m => m.kind === 'mob' && !m.dead && inScene(m)); return ms.length ? Math.max(...ms.map(surpriseOf)) : null; }
function sneakWhy(t) {
  if (!t || t.kind !== 'crawler' || t.dead || t.dying != null) return 'They can\'t sneak right now.';
  if (state.combat.active || state.combat.paused) return 'Stealth for a surprise works before combat starts.';
  if (t.sneak) return `${t.name} is already unnoticed.`;
  if (state.roll && !state.roll.revealed) return 'Finish the open roll first.';
  if (sneakDC() == null) return 'There are no Mobs here to sneak up on.';
  const seen = sneakSeenBy(t); if (seen.length) return `${t.name} has to be out of sight of every Mob to start (${seen.slice(0, 3).map(m => m.name).join(', ')} can see them).`;
  return '';
}
function sneakStart(t, force) {
  const why = sneakWhy(t); if (why && !(force && /out of sight/.test(why))) return why;
  const rank = rankOf(t, 'Stealth'), mod = rank + statMod(st(t, 'dex')), helped = rank === 0 && state.tokens.some(o => o.kind === 'crawler' && o !== t && !o.dead && rankOf(o, 'Stealth') >= 10);
  const err = startRoll({ crawlerId: t.id, label: 'Stealth', kind: 'check', dc: sneakDC(), mod, modText: `DEX +${statMod(st(t, 'dex'))} · Rank ${rank}${rank === 0 ? (helped ? ' (untrained, a party member\'s Rank 10 helps)' : ' (untrained)') : ''} · Int-Opposed vs the Mobs' Surprise`,
    modes: rank === 0 && !helped ? ['dis'] : ['normal'], ctx: { sneak: true } });
  if (err) return err;
  log(`🥷 ${t.name} tries to sneak up on the Mobs (Stealth${rank ? ` R${rank}` : ', untrained'}).`);
  return '';
}
revealRoll = (orig => function () {
  const r = state.roll, res = orig();
  if (res === false || !r || !r.revealed || !r.ctx || !r.ctx.sneak) return res;
  const t = tok(r.crawlerId); if (!t) return res;
  if (SUCCESS_TIERS.includes(r.tier)) { t.sneak = { rank: rankOf(t, 'Stealth') }; log(`🥷 ${t.name} is unnoticed. ${rankOf(t, 'Stealth') >= 5 ? 'Their surprise Action can be an Attack with Advantage.' : 'Their surprise Action can\'t be an Attack (Stealth Rank 5+).'}`);
    celebrate('🥷 UNNOTICED', [`${t.name} slips into position`, 'Attack or start combat for a surprise round'], '#a78bfa'); }
  else { log(`👀 ${t.name} is spotted!`);
    if (state.mode === 'combat' && !state.combat.active) { sneakers().forEach(x => delete x.sneak); startCombat(false); if (state.combat.setup) nextStep(); /* v.0240: straight to Declare, Mob turns planned */ log(`👀 ${t.name} was spotted sneaking up: the Mobs act first.`); celebrate('👀 SPOTTED!', [`The Mobs notice ${t.name}`, 'Combat starts · Mobs act first'], '#ef4444'); } }
  return res;
})(revealRoll);
function sneakSurprise(why) { // the unnoticed crawlers get the surprise round
  const ss = sneakers(); if (!ss.length) return false;
  startCombat(true);
  state.tokens.forEach(t => { if (t.kind === 'crawler') t.actions = ss.includes(t) ? 1 : 0; });
  log(`🥷 Surprise! ${ss.map(t => t.name).join(', ')} catch${ss.length === 1 ? 'es' : ''} the Mobs off guard${why ? ` (${why})` : ''}: 1 surprise Action each.`);
  ss.forEach(t => { if (rankOf(t, 'Stealth') >= 15) log(`${t.name} (Stealth R15) may also take a full Move and Step.`); delete t.sneak; });
  celebrate('🥷 SURPRISE ROUND!', [ss.map(t => t.name).join(', '), 'caught them off guard'], '#a78bfa');
  return true;
}
act = (orig => function (name, id, el) {
  if (name === 'sneak') { const t = tok(id); let why = ''; mutate(() => { why = sneakStart(t, el && el.dataset && el.dataset.force === '1'); if (why) return false; }); if (why) toast(why); return; }
  if (name === 'sneakEnd') { const t = tok(id); if (t && t.sneak) mutate(() => { delete t.sneak; log(`${t.name} is no longer hiding.`); }); return; }
  if (name === 'startCombat' && sneakers().length && !state.combat.active) { mutate(() => sneakSurprise('combat starts')); return; }
  if (name === 'startSurprise') sneakers().forEach(t => delete t.sneak); // the GM's own surprise round: everyone gets 1 free Action
  if ((name === 'inspAttack' || name === 'rollAttack' || name === 'rollUntrained') && !state.combat.active && state.mode === 'combat') {
    const t = tok(id || (state.sel && state.sel.attacker)); if (t && t.sneak) { mutate(() => sneakSurprise(`${t.name} strikes from hiding`)); }
  }
  return orig(name, id, el);
})(act);
// players ask from their deck
handleRequest = (orig => function (m) {
  if (m && m.kind === 'deckSneak') { const t = deckClaimOK(m); if (!t) return; let why = ''; mutate(() => { why = sneakStart(t); if (why) return false; }); if (why) { deckNote(t, why); commit(); } return; }
  return orig(m);
})(handleRequest);
function sneakDeckHTML(t) {
  if (!t || t.kind !== 'crawler' || t.dead || state.combat.active || state.combat.paused) return '';
  if (!state.tokens.some(m => m.kind === 'mob' && !m.dead && inScene(m) && !m.hidden) && !t.sneak) return '';
  const r = rankOf(t, 'Stealth');
  return t.sneak
    ? `<div class="rxBox"><div class="rxH"><b>🥷 Unnoticed</b><span class="muted small">${r >= 5 ? 'Attack now for a surprise Attack with Advantage, or wait for the GM to start combat.' : 'When combat starts you get 1 surprise Action (not an Attack until Stealth Rank 5).'}</span></div></div>`
    : `<div class="rxBox"><div class="rxH"><b>🥷 Sneak</b><span class="muted small">Stealth${r ? ` R${r}` : ' (untrained)'} · Int-Opposed · start out of sight of every Mob. Success = a surprise Action when combat starts.</span></div><div class="row"><span class="grow"></span><button class="sm pri" data-dksneak="1">Try to sneak</button></div></div>`;
}
deckHTML = (orig => function () { const h = orig(), t = tok(deckClaim()); if (!t || deckTab !== 'combat') return h; const box = sneakDeckHTML(t); return box && h.includes('<div class="deckMapBox">') ? h.replace('<div class="deckMapBox">', box + '<div class="deckMapBox">') : h; })(deckHTML);
if (IS_DECK) document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-dksneak]'); if (!b || b.disabled) return; dkSend('deckSneak', {}); });
// GM: a Stealth box (on the Crawlers tab) while no fight is running
function sneakGMHTML() {
  if (state.combat.active || state.combat.paused) return '';
  const crew = state.tokens.filter(t => t.kind === 'crawler' && !t.dead && inScene(t)), dc = sneakDC(); if (!crew.length || dc == null) return '';
  return `<div class="sec"><h3>🥷 Stealth and surprise</h3><div class="muted small" style="margin-bottom:6px">Int-Opposed Stealth vs the Mobs' Surprise (DC ${dc}). Unnoticed crawlers get the surprise round when one of them attacks or you start combat. A failure on the battle map starts combat, Mobs first.</div>
    ${crew.map(t => { const seen = sneakSeenBy(t); return `<div class="row small"><span class="grow"><b>${esc(t.name)}</b> <span class="muted">Stealth ${rankOf(t, 'Stealth') ? 'R' + rankOf(t, 'Stealth') : 'untrained'}</span>${t.sneak ? ' <span class="ok">🥷 unnoticed</span>' : seen.length ? ` <span class="bad">seen by ${esc(seen[0].name)}${seen.length > 1 ? ` +${seen.length - 1}` : ''}</span>` : ''}</span>
      ${t.sneak ? `<button class="sm" data-act="sneakEnd" data-id="${t.id}">Reveal</button>` : `<button class="sm ${seen.length ? '' : 'pri'}" data-act="sneak" data-id="${t.id}" ${seen.length ? 'data-force="1" title="They\'re in sight of a Mob; roll anyway (GM call)"' : ''}>${seen.length ? 'Sneak anyway' : 'Sneak'}</button>`}</div>`; }).join('')}</div>`;
}
// 🥷 on unnoticed crawlers' tokens (every screen)
renderBoard = (orig => function (...a) { const r = orig(...a); try { document.querySelectorAll('#tokens .token').forEach(el => { const t = tok(el.dataset.id); el.classList.toggle('sneaking', !!(t && t.sneak)); }); } catch (e) {} return r; })(renderBoard);

