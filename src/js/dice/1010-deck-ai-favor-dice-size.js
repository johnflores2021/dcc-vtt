/* ---------- v.0072: players spend their own AI Favor from the deck; dice size setting ---------- */
const DICE_SIZES = [.2, .35, .5, .75, 1];
function diceScaleOf() { const v = num(state && state.diceScale, .2); return clamp(v, .1, 1); }
act = (orig => function (name, id, el) {
  if (name === 'diceSize') { const i = DICE_SIZES.findIndex(v => Math.abs(v - diceScaleOf()) < .01); mutate(() => { state.diceScale = DICE_SIZES[(i + 1) % DICE_SIZES.length]; }); toast(`🎲 Dice size: ${Math.round(diceScaleOf() * 100)}%`); return; }
  return orig(name, id, el);
})(act);
// What a crawler can spend AI Favor on (the same rules as the GM's buttons):
//  • reroll their own open Check before it's revealed (not a Natural 1)  • reroll an Evade in Step 2 (not a Natural 1)
//  • +1 non-Attack Action, once per round
function deckFavorHTML(t) {
  if (!t || t.dead || t.dying != null) return '';
  const c = state.combat, f = num(t.favor), out = [];
  const evs = []; // the deck only sees its Evades through the roll card (results stay sealed until Step 3)
  if (c.active && c.step === 1) for (const r of allRolls()) if (r && r.batch && r.crawlerId === t.id) for (const k of r.items || []) { const e = (r.view && r.view[k]) || (state.evades || {})[k]; if (e && !e.rerolled && e.nat !== 1 && !evs.some(x => x[0] === k)) evs.push([k, e]); }
  if (false) evs.forEach(([k, e]) => out.push(`<button class="sm" data-dkfav="evade" data-k="${esc(k)}" ${f > 0 ? '' : 'disabled'} title="Reroll this Evade before it's revealed (not on a Natural 1)">★ Reroll Evade vs ${esc(e.label || 'attack')}</button>`));
  if (c.active) out.push(`<button class="sm" data-dkfav="action" ${f > 0 && !t.favorUsed ? '' : 'disabled'} title="+1 non-Attack Action, once per round">★ +1 Action${t.favorUsed ? ' (used this round)' : ''}</button>`);
  return `<div class="rxBox"><div class="rxH"><b>★ AI Favor: ${f}</b><span class="muted small">${f ? 'To reroll a die, use ★ Reroll under it on the roll pop-up.' : 'None left.'}</span></div><div class="row chips">${out.join('') || '<span class="muted small">Nothing to spend it on right now.</span>'}</div></div>`;
}
deckHTML = (orig => function () {
  const h = orig(); const t = tok(deckClaim()); if (!t || t.kind !== 'crawler' || deckTab !== 'combat') return h;
  const box = deckFavorHTML(t); if (!box) return h;
  return h.includes('<div class="deckMapBox">') ? h.replace('<div class="deckMapBox">', box + '<div class="deckMapBox">') : h;
})(deckHTML);
if (IS_DECK) document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-dkfav]'); if (!b || b.disabled) return;
  deckSend('deckFavor', { what: b.dataset.dkfav, key: b.dataset.k || '' });
});
handleRequest = (orig => function (m) {
  if (m && m.kind === 'deckFavor') {
    const t = deckClaimOK(m); if (!t) return;
    const c = state.combat;
    if (t.dead || t.dying != null) deckNote(t, `${t.name} can't spend AI Favor right now.`);
    else if (num(t.favor) < 1) deckNote(t, `${t.name} has no AI Favor left.`);
    else if (m.what === 'action') {
      if (!c.active) deckNote(t, 'The extra Action is for combat.');
      else if (t.favorUsed) deckNote(t, 'AI Favor for an extra Action: once per round.');
      else mutate(() => { t.favor--; t.favorUsed = true; t.actions++; log(`★ ${t.name} spends AI Favor for an extra non-Attack Action (from their deck).`); });
    } else if (m.what === 'evade') {
      const e = (state.evades || {})[m.key];
      if (!e || e.crawlerId !== t.id) deckNote(t, 'That Evade is gone.');
      else if (e.rerolled || e.nat === 1 || c.step !== 1) deckNote(t, e.nat === 1 ? "AI Favor can't reroll a Natural 1." : "That Evade can't be rerolled now.");
      else { const said = withToasts(() => mutate(() => rerollEvade(m.key))); if (said.length) deckNote(t, said[said.length - 1]); }
    }
    commit(); return;
  }
  return orig(m);
})(handleRequest);

