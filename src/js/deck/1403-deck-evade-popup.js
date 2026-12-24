/* ---------- v.0176 (GM request): the player deck gets the 🛡 Evade pop-up too ----------
   In Step 2 (React), when attacks are coming at the player's crawler, a card slides up from the bottom of their deck:
   what's coming (Mob and attack, or "Something unseen"; area / Splash), their own Evade roll to reveal or reroll with AI Favor,
   🛡 Evade (1 Action), 🦶 Step 10 ft, and Lock in. It glows gently until they lock in. ▁ shrinks it to a small button;
   "Other reactions" takes them to the Combat tab (Taunt, Heal, Intervene…). It goes away when React ends. */
/* v.0403 (GM request): the card is now a banner across the top of the map: what's coming at you, then 🛡️ Evade (1 Action) or
   Pass (take it, no Evade). Picking either sends it and the banner closes for this React step; the Evade roll lands in the
   🎲 Rolls box like any other roll (shown once React ends, as Evades are locked in). 🦶 Step 10 ft stays as a small extra
   that doesn't close it. With nothing aimed at you it's just a slim "Nothing's coming at you · Done" strip.
   v.0404 (GM request): 📢 Taunt in the banner too, whenever a Mob attack on an ally is within Taunt range: it opens the list of
   attacks to pull onto you. Untrained it's rolled at Disadvantage (p. 58), and on the Tutorial Floors trying it counts toward
   learning it (see 1562). It doesn't close the banner: you still pick Evade or Pass. Catcher stays out (a Passive Skill can't
   be tried untrained, p. 58; crawlers who have it get the 🧤 Catch prompt in Step 3 as before). */
let dkEvp = { round: null, done: false, taunt: false };
function dkEvbTaunt(t) { // the Taunt picker inside the banner
  if (typeof tauntable !== 'function') return { btn: '', box: '' }; const tl = tauntable(t); if (!tl.length) return { btn: '', box: '' };
  const tr = rankOf(t, 'Taunt'), busy = state.roll && !state.roll.revealed;
  const btn = `<button class="${dkEvp.taunt ? 'on' : ''}" data-dkevt="1" title="Pull a Mob attack off an ally and onto you">📢 Taunt${tr ? '' : ' <small>(untrained)</small>'}</button>`;
  if (!dkEvp.taunt) return { btn, box: '' };
  const box = `<div class="rxBox dkEvbTaunt"><div class="muted small">1 Action · ${tr ? `Rank ${tr}` : 'untrained: Disadvantage'} · Int-Opposed · tick in order of priority</div>
    ${tl.map(d => { const m = tok(d.mobId), v = tok(d.targetId); return `<label class="rxPick"><input type="checkbox" data-rx="taunt" value="${d.id}"> ${esc(m ? poss(m.name) : 'A Mob\'s')} <b>${esc(d.attackName || 'attack')}</b> on ${esc(v ? v.name : '?')}</label>`; }).join('')}
    <div class="row"><span class="grow"></span><button class="pri" data-deck="rx" data-a="rxTaunt" data-id="${t.id}" ${busy || t.actions < 1 ? 'disabled' : ''}>📢 Taunt them</button></div></div>`;
  return { btn, box };
}
/* v.0437 (GM report: Alyssa's banner offered only Evade, Pass or Step): 🛡 Block joins the banner for a crawler holding a shield
   when a physical single-target attack is coming (Shield Block, p. 198, 1265: 1 Action, half the damage on a success; it still
   counts as a hit). Like Evade it sends the choice and closes the banner. Untrained it's rolled at Disadvantage. */
function dkEvbBlock(t) {
  if (typeof shieldOf !== 'function' || !shieldOf(t) || !blockable(t).length) return '';
  const rk = rankOf(t, 'Shield Block');
  return `<button class="big" data-dkevb="block" ${t.actions < 1 ? 'disabled title="No Actions left"' : `title="Shield Block: half the damage on a success (still a hit)${rk ? '' : '. Untrained: Disadvantage'}"`}>🛡 Block <small>(1 Action${rk ? '' : ', untrained'})</small></button>`;
}
function dkEvpHTML(t) {
  const inc = incomingFor(t), step = deckStepBtn(t, false), ta = dkEvbTaunt(t);
  const rows = inc.map(({ d, zone }) => { const m = tok(d.mobId);
    return `<span class="dkEvbAtk"><b>${esc(m ? m.name : d.unseen ? 'Something unseen' : 'A Mob')}</b> ${esc(d.attackName || (d.unseen ? 'unknown attack' : 'attack'))}${zone && zone !== 'single' ? ` <i>${zone === 'splash' ? 'Splash' : 'area'}</i>` : ''}</span>`; }).join('');
  if (!inc.length) return `<div class="dkEvb slim"><div class="dkEvbRow"><span class="dkEvbT">🛡️ React</span><span class="grow muted">Nothing's coming at you.</span>${ta.btn}${step}<button class="pri" data-dkevb="pass">Done</button></div>${ta.box}</div>`;
  return `<div class="dkEvb"><div class="dkEvbHead"><span class="dkEvbT">⚔️ Incoming!</span><span class="dkEvbList">${rows}</span></div>
    <div class="dkEvbBtns"><button class="pri big" data-dkevb="evade" ${t.actions < 1 ? 'disabled title="No Actions left"' : ''}>🛡️ Evade <small>(1 Action)</small></button>${dkEvbBlock(t)}<button class="big" data-dkevb="pass" title="Take it: no Evade roll">Pass</button>${ta.btn}${step}</div>${ta.box}
    <div class="dkEvbFoot muted small">Actions left: ${t.actions}${t.actions < 1 ? ' · no Action to Evade with' : ''}</div></div>`;
}
function renderDeckEvadePop() {
  if (!IS_DECK) return; let el = document.getElementById('dkEvadePop');
  const t = tok(deckClaim()), c = state.combat;
  if (!c.active) dkEvp.round = null; // v.0564: two fights in a row that both start at Round 1 (the first ended in Round 1) left the second without its banner
  if (t && c.active && dkEvp.round !== c.round) dkEvp = { round: c.round, done: false, taunt: false }; // a new React step opens it again
  const show = t && t.kind === 'crawler' && !t.dead && t.dying == null && c.active && c.round > 0 && c.step === 1 && !c.setup && !dkEvp.done && !isLocked(t);
  if (!show) { if (el) el.remove(); return; }
  if (!el) { el = document.createElement('div'); el.id = 'dkEvadePop'; document.body.appendChild(el); }
  const h = dkEvpHTML(t); if (el.__h !== h) { el.innerHTML = h; el.__h = h; }
  const card = el.querySelector('.dkEvb:not(.slim)'); if (card && typeof rxGlow === 'function') rxGlow(card);
}
renderDeck = (orig => function () { const r = orig.apply(this, arguments); try { renderDeckEvadePop(); } catch (e) { console.warn('deck evade banner', e); } return r; })(renderDeck);
if (IS_DECK) document.addEventListener('click', e => {
  if (e.target.closest && e.target.closest('[data-dkevt]')) { dkEvp.taunt = !dkEvp.taunt; return renderDeckEvadePop(); }
  if (e.target.closest && e.target.closest('#dkEvadePop [data-a="rxTaunt"]')) setTimeout(() => { dkEvp.taunt = false; renderDeckEvadePop(); }, 0);
  const b = e.target.closest && e.target.closest('[data-dkevb]'); if (!b || b.disabled) return;
  const t = tok(deckClaim()); if (!t) return;
  if (b.dataset.dkevb === 'evade') deckSend('rx', { a: 'rxEvade', P: {} });
  else if (b.dataset.dkevb === 'block') deckSend('rx', { a: 'rxShield', P: {} });
  else deckSend('lock', {});
  dkEvp.done = true; dkStepMode = false; renderDeckEvadePop(); renderBoard();
});
document.head.insertAdjacentHTML('beforeend', `<style>
  #dkEvadePop { position: fixed; left: 50%; top: 64px; transform: translateX(-50%); z-index: 70; width: min(560px, calc(100vw - 16px)); pointer-events: none }
  @media (min-width: 900px) { body.deck.dkBoard #dkEvadePop { left: calc((100vw - var(--dkw)) / 2) } }
  #dkEvadePop > * { pointer-events: auto }
  #dkEvadePop .dkEvb { padding: 10px 14px 8px; border-radius: 12px; background: linear-gradient(180deg, rgba(60,14,10,.97), rgba(22,10,10,.97));
    border: 2px solid rgba(248,113,113,.8); box-shadow: 0 10px 36px rgba(0,0,0,.65), 0 0 24px rgba(239,68,68,.25); animation: dkEvbIn .28s cubic-bezier(.2,.9,.3,1.2) }
  #dkEvadePop .dkEvbRow { display: flex; align-items: center; gap: 10px }
  #dkEvadePop .dkEvbTaunt { margin-top: 8px } #dkEvadePop .dkEvbTaunt .rxPick { display: block; padding: 3px 0 }
  #dkEvadePop button.on { border-color: #fbbf24 !important; color: #fde68a }
  #dkEvadePop .dkEvb.slim { gap: 10px; padding: 8px 12px; background: rgba(12,16,26,.96); border-color: rgba(148,163,184,.45); box-shadow: 0 8px 24px rgba(0,0,0,.5) }
  @keyframes dkEvbIn { from { transform: translateY(-24px) scale(.96); opacity: 0 } }
  #dkEvadePop .dkEvbHead { display: flex; flex-wrap: wrap; align-items: baseline; gap: 6px 12px }
  #dkEvadePop .dkEvbT { font-weight: 900; letter-spacing: .08em; text-transform: uppercase; color: #fca5a5; font-size: 15px }
  #dkEvadePop .slim .dkEvbT { color: #93c5fd; font-size: 13px }
  #dkEvadePop .dkEvbList { display: flex; flex-wrap: wrap; gap: 4px 10px; color: #fde2e2 } #dkEvadePop .dkEvbAtk i { color: #fdba74; font-style: normal; font-size: 12px }
  #dkEvadePop .dkEvbBtns { display: flex; gap: 8px; margin: 10px 0 4px; flex-wrap: wrap }
  #dkEvadePop .dkEvbBtns button.big { flex: 1 1 140px; min-height: 46px; font-size: 16px; font-weight: 800 } #dkEvadePop .dkEvbBtns small { font-weight: 600; opacity: .8 }
  #dkEvadePop .dkEvbBtns button:not(.big) { min-height: 46px }
</style>`);
// v.0177 (GM request): the docked "Step 2: React" bar on the Combat tab is gone; the pop-up does its job
renderDeck = (orig => function () { const r = orig.apply(this, arguments); if (IS_DECK) document.querySelectorAll('#deckApp .deckCall').forEach(el => el.remove()); return r; })(renderDeck);
