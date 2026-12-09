/* ---------- v.0176 (GM request): the player deck gets the 🛡 Evade pop-up too ----------
   In Step 2 (React), when attacks are coming at the player's crawler, a card slides up from the bottom of their deck:
   what's coming (Mob and attack, or "Something unseen"; area / Splash), their own Evade roll to reveal or reroll with AI Favor,
   🛡 Evade (1 Action), 🦶 Step 10 ft, and Lock in. It glows gently until they lock in. ▁ shrinks it to a small button;
   "Other reactions" takes them to the Combat tab (Taunt, Heal, Intervene…). It goes away when React ends. */
let dkEvp = { min: false, round: null };
function dkEvpHTML(t) {
  const c = state.combat, inc = incomingFor(t), locked = isLocked(t);
  if (dkEvp.min) return `<button class="dkEvpPill ${locked ? 'ok' : ''}" data-dkevp="open">🛡 ${locked ? 'Locked in' : inc.length ? `Incoming (${inc.length})` : 'React'}</button>`;
  const rows = inc.map(({ d, zone }) => { const m = tok(d.mobId);
    return `<div class="dkEvpRow"><b>${esc(m ? m.name : d.unseen ? 'Something unseen' : 'A mob')}</b><span class="muted small">${esc(d.attackName || (d.unseen ? 'unknown attack' : 'attack'))}${zone && zone !== 'single' ? ` · ${zone === 'splash' ? 'Splash' : 'area'}` : ''}</span></div>`; }).join('');
  return `<div class="dkEvpCard ${locked ? 'ok' : ''}"><div class="dkEvpH"><b>${locked ? '✓ Locked in' : inc.length ? '🛡 Attacks coming at you' : 'Step 2: React'}</b><span class="grow"></span><button class="sm" data-dkevp="min" title="Shrink">▁</button></div>
    <div class="dkEvpList">${rows || '<div class="muted small">Nothing is aimed at you. React to help someone, or lock in.</div>'}</div>${deckRollHTML(t)}
    <div class="row dkEvpBtns">${!locked && inc.length ? `<button class="pri" data-deck="rx" data-a="rxEvade" data-id="${t.id}" ${t.actions < 1 ? 'disabled' : ''}>🛡️ Evade (1 Action)</button>` : ''}${deckStepBtn(t, locked)}
      <button class="${locked ? '' : 'pri'}" data-deck="lock">${locked ? 'Unlock' : 'Lock in'}</button></div>
    <div class="row"><span class="muted small grow">Actions left: ${t.actions}</span><button class="sm" data-dkevp="more">Other reactions</button></div></div>`;
}
function renderDeckEvadePop() {
  if (!IS_DECK) return; let el = document.getElementById('dkEvadePop');
  const t = tok(deckClaim()), c = state.combat;
  const show = t && t.kind === 'crawler' && !t.dead && t.dying == null && c.active && c.round > 0 && c.step === 1 && !c.setup && (incomingFor(t).length || !isLocked(t)); // v.0177: also when there's a reaction to lock in
  if (!show) { if (el) el.remove(); return; }
  if (dkEvp.round !== c.round) dkEvp = { min: false, round: c.round }; // a new React step opens it again
  if (!el) { el = document.createElement('div'); el.id = 'dkEvadePop'; document.body.appendChild(el); }
  const h = dkEvpHTML(t); if (el.__h !== h) { el.innerHTML = h; el.__h = h; }
  const card = el.querySelector('.dkEvpCard:not(.ok)'); if (card) rxGlow(card);
}
renderDeck = (orig => function () { const r = orig.apply(this, arguments); try { renderDeckEvadePop(); } catch (e) { console.warn('deck evade pop-up', e); } return r; })(renderDeck);
if (IS_DECK) document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-dkevp]'); if (!b) return;
  if (b.dataset.dkevp === 'min') dkEvp.min = true;
  else if (b.dataset.dkevp === 'open') dkEvp.min = false;
  else if (b.dataset.dkevp === 'more') { dkEvp.min = true; deckTab = 'combat'; return renderDeck(); }
  renderDeckEvadePop();
});
document.head.insertAdjacentHTML('beforeend', `<style>
  #dkEvadePop { position: fixed; left: 8px; right: 8px; bottom: 8px; z-index: 70; display: flex; justify-content: flex-end; pointer-events: none }
  #dkEvadePop > * { pointer-events: auto }
  #dkEvadePop .dkEvpCard { width: 100%; max-width: 520px; margin: 0 auto; max-height: 60vh; overflow: auto; padding: 10px 12px; border-radius: 14px;
    background: rgba(12,16,26,.97); border: 1px solid rgba(245,158,11,.65); box-shadow: 0 -6px 30px rgba(0,0,0,.6) }
  #dkEvadePop .dkEvpCard.ok { border-color: rgba(52,211,153,.6) }
  #dkEvadePop .dkEvpH { display: flex; align-items: center; gap: 8px; margin-bottom: 6px } #dkEvadePop .dkEvpH b { color: #fbbf24 } #dkEvadePop .ok .dkEvpH b { color: #6ee7b7 }
  #dkEvadePop .dkEvpRow { display: flex; gap: 8px; align-items: baseline; padding: 4px 0; border-bottom: 1px dashed rgba(148,163,184,.2) }
  #dkEvadePop .dkEvpBtns { margin: 8px 0 4px; gap: 6px; flex-wrap: wrap } #dkEvadePop .dkEvpBtns button { flex: 1 1 auto; min-height: 40px }
  #dkEvadePop .dkEvpPill { padding: 10px 14px; border-radius: 999px; background: rgba(12,16,26,.97); border: 1px solid rgba(245,158,11,.7); color: #fbbf24; font-weight: 700 }
  #dkEvadePop .dkEvpPill.ok { border-color: rgba(52,211,153,.6); color: #6ee7b7 }
</style>`);
// v.0177 (GM request): the docked "Step 2: React" bar on the Combat tab is gone; the pop-up does its job
renderDeck = (orig => function () { const r = orig.apply(this, arguments); if (IS_DECK) document.querySelectorAll('#deckApp .deckCall').forEach(el => el.remove()); return r; })(renderDeck);
