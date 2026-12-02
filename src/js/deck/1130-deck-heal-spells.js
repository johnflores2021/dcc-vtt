/* ---------- v.0081: players cast their healing Spells straight from the deck (Spells tab) — no GM step. The GM app checks the
   phase (any time out of combat; Step 2 as an Interrupt or Step 4 as an Action in combat), range, Mana and Actions, then heals. ---------- */
function deckHealRow(t, s) {
  const d = spellDef(s.name); if (!d || !isHealSpell(s.name)) return '';
  const c = state.combat, phaseOK = !c.active || c.round === 0 || c.step === 1 || c.step === 3, mana = s.viaItem ? 0 : parseInt(d.mana, 10) || 0, key = s.name + (s.itemId ? '|' + s.itemId : ''), self = /\bself\b/i.test(`${s.name} ${d.rng}`);
  const onBar = (t.hotbar || []).some(h => h && h.type === 'spell' && h.ref === s.name && (h.item || '') === (s.itemId || ''));
  const allies = state.tokens.filter(x => x.kind === 'crawler' && !x.dead && inScene(x));
  const why = t.dead || t.dying != null ? "can't act" : !phaseOK ? 'In combat: Step 2 (as an Interrupt) or Step 4' : num(t.mp) < mana ? `needs ${mana} MP` : c.active && num(t.actions) < (onBar ? 1 : 2) ? (onBar ? 'no Actions left' : 'needs 2 Actions (ready it + cast)') : '';
  return `<div class="row small" style="margin-top:6px">${self || allies.length < 2 ? `<span class="muted grow">On ${esc(t.name)}</span>` : `<select class="grow" data-dkhealtgt="${esc(key)}">${allies.map(x => `<option value="${x.id}" ${x.id === t.id ? 'selected' : ''}>${esc(x.name)} ${x.hb}/${x.hbSlots}${x.dying != null ? ' · Dying' : ''}</option>`).join('')}</select>`}
    <button class="sm pri" data-dkheal="${esc(key)}" ${why ? 'disabled' : ''} title="${esc(why || `Cast ${s.name}${mana ? ` (${mana} MP)` : ''}${c.active ? ', 1 Action' : ''}`)}">💚 Cast${mana ? ` · ${mana} MP` : ''}</button></div>
    ${why ? `<div class="muted small">${esc(why)}</div>` : !onBar ? `<div class="muted small">Not on your Hotlist: it's readied first${c.active ? ' (1 more Action)' : ''}.</div>` : ''}`;
}
deckHTML = (orig => function () {
  const h = orig(), t = tok(deckClaim()); if (!t || t.kind !== 'crawler' || deckTab !== 'spells') return h;
  let out = h;
  for (const s of effectiveSpells(t) || []) { if (!isHealSpell(s.name)) continue;
    const mark = `data-deck="ping" data-text="I cast ${esc(s.name)}">Cast</button></div>`; // swap the "tell the GM" button for a real cast
    const i = out.indexOf(mark); if (i < 0) continue;
    out = out.slice(0, i) + `data-deck="ping" data-text="I cast ${esc(s.name)}" style="display:none">Cast</button></div>${deckHealRow(t, s)}` + out.slice(i + mark.length); }
  return out;
})(deckHTML);
if (IS_DECK) document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-dkheal]'); if (!b || b.disabled) return;
  const sel = [...document.querySelectorAll('[data-dkhealtgt]')].find(x => x.dataset.dkhealtgt === b.dataset.dkheal);
  dkSend('deckHeal', { spell: b.dataset.dkheal, target: sel ? sel.value : deckClaim() });
});
handleRequest = (orig => function (m) {
  if (m && m.kind === 'deckHeal') {
    const t = deckClaimOK(m); if (!t) return;
    const [sName, sItem = ''] = String(m.spell || '').split('|'), sp = (effectiveSpells(t) || []).find(x => x.name === sName && (x.itemId || '') === sItem);
    if (!sp || !isHealSpell(sp.name)) { deckNote(t, "That isn't one of your healing Spells."); commit(); return; }
    let ok = false;
    const said = withToasts(() => mutate(() => {
      const mine = h => h && h.type === 'spell' && h.ref === sp.name && (h.item || '') === (sp.itemId || '');
      let slot = (t.hotbar || []).findIndex(mine);
      if (slot < 0) { if (toHotbar(t, sp.itemId ? { type: 'spell', ref: sp.name, item: sp.itemId } : { type: 'spell', ref: sp.name }) === false) return false; slot = t.hotbar.findIndex(mine); if (slot < 0) return false; }
      const r = doHeal(t, slot, m.target || t.id); if (r === false) return false; ok = true;
    }));
    if (!ok) { deckNote(t, said[said.length - 1] || `${sp.name} couldn't be cast right now.`); commit(); }
    return;
  }
  return orig(m);
})(handleRequest);

