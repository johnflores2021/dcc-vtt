/* ---------- v.0270 (GM request): handguns are reloaded, gun by gun ----------
   v.0271: the book's rule (Handgun, p. Skills): "Spend one Action to reload after a Major Fail or worse." A Handgun weapon that
   rolls a Major Fail or a Critical Fail on its Attack is empty; an empty gun can't fire until it's reloaded, which is 1 Action
   in a fight (Step 4, Act) and free outside one. (A gun with `noReload: true` on it is left out.)
   • The deck's Combat tab and the GM's Inspect show a 🔫 row per handgun in hand: Loaded / Empty, and 🔄 Reload on an empty one.
   • A weapon whose notes say it "reloads itself" (Flintlock of the Deathroll) does so at the end of any round of combat in
     which it wasn't fired.
   • When a fight ends, every gun is loaded again (there's time between fights). */
const isGun = w => !!w && low(w.skill) === 'handgun' && w.slot === 'hand' && !w.noReload;
const gunEmpty = w => isGun(w) && !!w.empty;
const isGunAttack = k => !!k && low(baseSkillName(String(k.name || '').replace(/\s*\((swap to [^)]*|untrained)\)\s*$/i, ''))) === 'handgun'; // v.0287: a shot (not a Pistol Whip)
const atkWeapon = (c, k) => c && k && (itemOf(c, k.itemId || '') || itemOf(c, k.swapId || '')) || null;
attackBlocked = (orig => function (c, k) {
  const w = atkWeapon(c, k); if (gunEmpty(w) && isGunAttack(k)) return `${w.name} is empty: reload it first (🔄 Reload${state.combat.active ? ', 1 Action' : ''}).`;
  return orig.apply(this, arguments);
})(attackBlocked);
startRoll = (orig => function (opts) {
  const k = opts && opts.kind === 'attack' && opts.ctx && opts.ctx.attack, c = k && tok(opts.crawlerId), w = atkWeapon(c, k);
  if (gunEmpty(w) && isGunAttack(k)) return `${w.name} is empty: reload it first.`;
  const err = orig.apply(this, arguments);
  if (!err && isGun(w) && isGunAttack(k)) w.firedRound = state.combat.active ? state.combat.round : null;
  return err;
})(startRoll);
const RELOAD_TIERS = ['Major Fail', 'Critical Fail']; // "after a Major Fail or worse"
revealRoll = (orig => function () {
  const r = state.roll, res = orig.apply(this, arguments);
  if (r && r.revealed && r.kind === 'attack' && RELOAD_TIERS.includes(r.tier) && isGunAttack(r.ctx && r.ctx.attack)) {
    const c = tok(r.crawlerId), w = atkWeapon(c, r.ctx && r.ctx.attack);
    if (isGun(w) && !w.empty) { w.empty = true; log(`🔫 ${w.name} needs reloading (${r.tier}): 1 Action.`); if (c) deckNote(c, `🔫 ${w.name} jams on the ${r.tier}. Reload it before it fires again (1 Action).`); }
  }
  return res;
})(revealRoll);
function reloadGun(c, id) { // returns a message when it can't, '' when done
  const w = c && itemOf(c, id), fight = state.combat.active;
  if (!c || !isGun(w)) return 'That isn’t a gun.'; if (!w.empty) return `${w.name} is already loaded.`;
  if (c.dead || c.dying != null) return `${c.name} can't do that right now.`;
  if (fight && state.combat.step !== 3) return 'In combat, reloading happens in Step 4 (Act).';
  if (fight && num(c.actions) < 1) return `${c.name} has no Actions left. Reloading takes 1 Action.`;
  pushUndo(JSON.stringify(state)); if (fight) c.actions--;
  delete w.empty; log(`🔄 ${c.name} reloads ${w.name}${fight ? ' (1 Action)' : ''}.`); return '';
}
cleanUp = (orig => function () { // "reloads itself if it isn't used during a round of combat"
  const r = orig.apply(this, arguments), round = state.combat.round;
  for (const c of state.tokens) if (c.kind === 'crawler') for (const w of c.inventory || [])
    if (gunEmpty(w) && /reloads? itself/i.test(w.notes || '') && w.firedRound !== round) { delete w.empty; log(`🔄 ${w.name} reloads itself (${c.name}).`); }
  return r;
})(cleanUp);
act = (orig => function (name, id) {
  if (name === 'endCombat') state.tokens.forEach(c => (c.inventory || []).forEach(w => { if (w.empty) delete w.empty; }));
  if (name === 'reloadGun') { const [tid, iid] = String(id).split('|'), c = tok(tid); let why = ''; mutate(() => { why = reloadGun(c, iid); if (why) return false; }); if (why) toast(why); return; }
  return orig.apply(this, arguments);
})(act);
handleRequest = (orig => function (m) {
  if (m && m.kind === 'deckReload') { const c = deckClaimOK(m); if (!c) return; let why = ''; mutate(() => { why = reloadGun(c, m.item); if (why) return false; }); if (why) deckNote(c, '🔄 ' + why); return; }
  return orig(m);
})(handleRequest);
function gunsHTML(c, deck) { // a row per handgun in hand: Loaded / Empty, and Reload
  const guns = heldItems(c).filter(isGun); if (!guns.length) return '';
  const fight = state.combat.active, can = !fight || (state.combat.step === 3 && num(c.actions) > 0);
  return `<div class="gunRow">${guns.map(w => `<span class="gunChip ${w.empty ? 'empty' : ''}" title="${esc(w.name)}${w.notes ? ' · ' + esc(w.notes) : ''}">🔫 <b>${esc(w.name)}</b> <i>${w.empty ? 'Empty' : 'Loaded'}</i>${w.empty
    ? (deck ? `<button class="sm pri" data-deckreload="${w.id}" ${can ? '' : 'disabled'}>🔄 Reload${fight ? ' · 1 Action' : ''}</button>` : `<button class="sm pri" data-act="reloadGun" data-id="${c.id}|${w.id}" ${can ? '' : 'disabled'}>🔄 Reload${fight ? ' · 1 Action' : ''}</button>`) : ''}</span>`).join('')}</div>`;
}
deckAtkHTML = (orig => function (t) { return gunsHTML(t, true) + orig.apply(this, arguments); })(deckAtkHTML);
inspectCrawler = (orig => function (t) { const h = orig.apply(this, arguments); return IS_PLAYER ? h : gunsHTML(t, false) + h; })(inspectCrawler);
if (IS_DECK) document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-deckreload]'); if (!b || b.disabled) return; e.preventDefault();
  deckSend('deckReload', { item: b.dataset.deckreload });
});
document.head.insertAdjacentHTML('beforeend', `<style>
.gunRow { display: flex; flex-wrap: wrap; gap: 6px; margin: 4px 0 8px }
.gunChip { display: inline-flex; align-items: center; gap: 6px; padding: 4px 8px; border-radius: 8px; background: #1e293b; border: 1px solid #334155; font-size: 12px }
.gunChip i { font-style: normal; color: #4ade80 } .gunChip.empty { border-color: #f59e0b88 } .gunChip.empty i { color: #fbbf24 }
</style>`);
