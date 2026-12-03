/* ---------- v.0129 (bug notes): "Attacks" becomes "Actions" and lists heals and other Spells too; stuck aim lines ----------
   Non-attack Spells get a row: heals have a button per ally in range (or just the caster for Self Only); the rest have Cast.
   A Spell off the Hotlist costs 2 Actions in a fight (Retrieve + cast), the same rule as attack Spells. */
const nonAtkSpells = t => effectiveSpells(t).filter(s => { try { return !spellAttackOf(t, s.name, s.rank); } catch (e) { return true; } });
const spellOnHot = (t, s) => (t.hotbar || []).some(h => h && h.type === 'spell' && low(h.ref) === low(s.name) && (s.viaItem ? h.item === s.itemId : !h.item));
atkTabsHTML = (orig => function (t, deck) {
  if (deck) return orig.apply(this, arguments);
  const all = crawlerAttacks(t), sp = nonAtkSpells(t), nHot = all.filter(k => atkOnHot(t, k)).length + sp.filter(s => spellOnHot(t, s)).length, nOther = all.length + sp.length - nHot, cur = sUI.atkTab || 'hot';
  if (!nOther) return '';
  const B = (k, lab) => `<button class="sm ${cur === k ? 'pri' : ''}" data-act="atkTab" data-id="${k}">${lab}</button>`;
  return `<div class="row chips atkTabs" style="margin:2px 0 6px">${B('hot', `⚡ Hotlist (${nHot})`)}${B('other', `📚 Everything else (${nOther})`)}</div>`;
})(atkTabsHTML);
function spellActionRowsHTML(t) {
  const c = state.combat, tab = sUI.atkTab || 'hot', busy = state.roll && !state.roll.revealed;
  const allies = state.tokens.filter(x => x.kind === 'crawler' && !x.dead && inScene(x));
  const when = c.active && c.round > 0 && !(c.step === 3 || (c.step === 1) || c.quiet);
  return nonAtkSpells(t).filter(s => (tab === 'hot') === spellOnHot(t, s)).map(s => {
    const d = spellDef(s.name) || {}, cost = s.viaItem ? 0 : parseInt(d.mana, 10) || 0, heal = isHealSpell(s.name), on = spellOnHot(t, s);
    const need = c.active && !c.quiet ? (on ? 1 : 2) : 0, okBase = !busy && !t.dead && t.dying == null && num(t.mp) >= cost && num(t.actions) >= need;
    const okStep = heal ? !(c.active && c.round > 0 && ![1, 3].includes(c.step) && !c.quiet) : !when;
    const self = /\bself\b/i.test(`${s.name} ${d.rng || ''}`), ft = parseInt(d.rng, 10) || 30;
    const tg = heal ? (self ? [t] : allies.filter(x => x.id === t.id || distFt(t, x) <= ft)) : [t];
    const why = !okStep ? (heal ? 'Heal in Step 2 (Interrupt) or Step 4' : 'Spells are cast in Step 4 (Act)') : num(t.mp) < cost ? `needs ${cost} Mana` : num(t.actions) < need ? `needs ${need} Action${need > 1 ? 's' : ''}` : '';
    return `<div class="atkCard"><div class="t"><b data-tip="p:${esc(s.name)}">${heal ? '💚' : '🔮'} ${esc(s.name)}</b><span class="tag">R${num(s.rank)}</span>${s.viaItem ? `<span class="tag">✨ ${esc(s.from || 'item')}</span>` : ''}
      <span class="muted small">${cost} MP · ${esc(d.rng || '')}${on ? '' : ' · not on the Hotlist: Retrieve + cast = 2 Actions'}</span></div>
      <div class="muted small">${esc(String(d.r1 || d.eff || '').replace(/\s+/g, ' ').slice(0, 140))}</div>
      <div class="row" style="margin-top:4px"><div class="tgtBtns grow">${tg.map(x => `<button class="sm tgtBtn ${heal ? '' : 'pri'}" data-act="castSpell" data-id="${t.id}" data-k="${esc(s.name)}" data-it="${esc(s.itemId || '')}" data-tgt="${x.id}" ${okBase && okStep ? '' : 'disabled'} title="${heal ? `Heal ${esc(x.name)}` : 'Cast it'}${why ? ' · ' + esc(why) : ''}">${heal ? `${esc(x.name)} <span class="muted">${x.hb}/${x.hbSlots}</span>` : 'Cast'}</button>`).join('')}</div>${why ? `<span class="muted small">${esc(why)}</span>` : ''}</div></div>`;
  }).join('');
}
act = (orig => function (name, id, el) {
  if (name !== 'castSpell') return orig.apply(this, arguments);
  const t = tok(id), n = el && el.dataset.k, itemId = (el && el.dataset.it) || '', tg = el && el.dataset.tgt; if (!t || !n) return;
  const s = effectiveSpells(t).find(x => low(x.name) === low(n) && (itemId ? x.itemId === itemId : !x.viaItem)) || effectiveSpells(t).find(x => low(x.name) === low(n)); if (!s) return;
  if (!spellOnHot(t, s)) { if (!retrieveAsk(t, s.name, true)) return; let ok = true; mutate(() => { if (toHotbar(t, s.viaItem ? { type: 'spell', ref: s.name, item: s.itemId } : { type: 'spell', ref: s.name }) === false) { ok = false; return false; } }); if (!ok) return; }
  const i = (t.hotbar || []).findIndex(h => h && h.type === 'spell' && low(h.ref) === low(s.name) && (s.viaItem ? h.item === s.itemId : !h.item)); if (i < 0) return;
  if (isHealSpell(s.name)) return mutate(() => doHeal(t, i, tg || t.id));
  if (tg && tok(tg) && tok(tg).kind === 'mob') state.sel.target = tg;
  return mutate(() => useHotbar(t, i));
})(act);

// ----- aim lines: never left behind -----
// The halo/line follows the hovered target button; it's cleared whenever the panel redraws without that button under the pointer,
// when the pointer leaves the window, and on any click on the map.
function aimHoverCheck() {
  if (!aimHover) return;
  const h = [...document.querySelectorAll(':hover')].pop(), b = h && h.closest && h.closest('[data-tgt]');
  if (!b || b.dataset.tgt !== aimHover.to) { aimHover = null; try { renderMoveLayers(); } catch (e) {} }
}
renderSide = (orig => function () { const r = orig.apply(this, arguments); aimHoverCheck(); return r; })(renderSide);
document.addEventListener('mouseleave', () => { if (aimHover) { aimHover = null; try { renderMoveLayers(); } catch (e) {} } });
document.addEventListener('pointerdown', e => { if (aimHover && !(e.target.closest && e.target.closest('[data-tgt]'))) { aimHover = null; try { renderMoveLayers(); } catch (x) {} } }, true);
