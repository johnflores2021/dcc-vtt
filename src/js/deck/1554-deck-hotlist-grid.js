/* ---------- v.0390 (GM request): the player deck's ⚡ Hotlist tab is a grid of 10 slots, like the GM's ----------
   • Two rows of five slot cards. A filled card shows the icon, name and kind, with ✕ to clear it; an empty one shows ＋ and opens the
     picker (Attack Skills, Utility Skills, Spells, consumables & special arrows, weapons, gear with powers, other items).
   • Utility Skills can go on the Hotlist again (Tactics, Taunt, First Aid, Intimidate…), on the deck and on the GM's slots.
   • Fundamental — always there, never in a slot: Sneak / Stealth, Hide In Shadows, Unarmed Combat.
   • Costs (book): Retrieving an item or readying a Spell is 1 Action in a fight; free in combat Setup and outside fights. */
const HOT_FUNDAMENTAL = ['stealth', 'sneak', 'hide in shadows', 'unarmed combat'];
const hotFundamental = name => HOT_FUNDAMENTAL.includes(low(String(name || '').replace(/\s*\((?:untrained|spell)\)\s*$/i, '')));
hotOptions = (orig => function (t) {
  const o = orig.apply(this, arguments), on = (type, ref) => t.hotbar.some(x => x && x.type === type && low(x.ref) === low(ref));
  const sk = effectiveSkills(t).filter(s => { const d = skillDef(s.name); return !(d && d.passive) && !on('skill', s.name) && !hotFundamental(s.name); });
  const isAtk = s => { const d = skillDef(s.name); return d && d.kind === 'attack'; };
  return { ...o, sk, atk: sk.filter(isAtk), util: sk.filter(s => !isAtk(s) && low(s.name) !== 'aiming') };
})(hotOptions);
function hotCellIcon(t, h) {
  const img = slug => `<img src="assets/icons/${slug}.png" alt="" draggable="false">`;
  if (h.type === 'item') { const it = itemOf(t, h.ref); if (!it) return '❔';
    if (typeof explosiveOf === 'function' && explosiveOf(it)) return img(explosiveIconSlug(it));
    if (typeof isPotion === 'function' && isPotion(it)) { const L = potionLook(it); return img(`potion-${L.kind}-${'sml'[L.size - 1] || 's'}`); }
    const sl = (it.skill && iconArtSlug(it.skill)) || iconArtSlug(it.name); return sl ? img(sl) : '🎒'; }
  const sl = iconArtSlug(h.ref); return sl ? img(sl) : (h.type === 'spell' ? '🔮' : iconFor(h.ref));
}
deckHotEditHTML = (orig => function (t) {
  const hb = Array.from({ length: Math.max(10, (t.hotbar || []).length) }, (_, i) => (t.hotbar || [])[i] || null);
  const base = orig.call(this, { ...t, hotbar: hb }), sel = {};
  // reuse the old list's pickers (same options and events), one per empty slot
  base.replace(/<select data-dkhotpick="(\d+)">[\s\S]*?<\/select>/g, (m, i) => { sel[i] = m; return m; });
  const cells = hb.map((h, i) => {
    if (!h) return `<label class="hgCell empty" title="Put something on slot ${i + 1}"><span class="k">${i + 1}</span><span class="plus">＋</span>${sel[i] || ''}</label>`;
    let name = h.ref, kind = '';
    if (h.type === 'item') { const it = itemOf(t, h.ref); name = it ? it.name : '(gone)'; kind = it && it.consumable ? `×${num(it.qty, 1)}` : 'Item'; }
    else if (h.type === 'spell') { const d = spellDef(h.ref); kind = `Spell${d && d.mana ? ' · ' + d.mana + ' MP' : ''}`; }
    else { const d = skillDef(h.ref); kind = d && d.kind === 'attack' ? 'Attack' : 'Skill'; }
    return `<div class="hgCell ${h.type}"><button class="hx" data-dkhotclr="${i}" title="Clear slot ${i + 1}">✕</button><span class="k">${i + 1}</span><span class="hgIc">${hotCellIcon(t, h)}</span><b>${esc(name)}</b><span class="kd">${esc(kind)}</span></div>`;
  }).join('');
  return `<div class="muted small" style="margin-bottom:8px">Your quick slots: tap ＋ to add, ✕ to clear. Use them from the ⚔️ Combat tab.${state.combat.active && !state.combat.setup ? ' In a fight, Retrieving an item or readying a Spell costs 1 Action.' : ''} Sneak, Hide and Unarmed are always there.</div>
    <div class="hgGrid">${cells}</div>`;
})(deckHotEditHTML);
document.head.insertAdjacentHTML('beforeend', `<style>
  .hgGrid { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 7px }
  .hgCell { position: relative; min-height: 86px; display: flex; flex-direction: column; align-items: center; justify-content: flex-start; gap: 2px; padding: 6px 4px 5px; text-align: center;
    border: 1px solid #27334d; border-radius: 8px; background: rgba(15,23,42,.6); min-width: 0 }
  body.skinShow .hgCell { border-color: transparent; border-radius: 0; background: transparent; border-image: url(assets/skin/show-btn.png) 40 fill / 9px stretch }
  body.skinShow .hgCell.empty { border-image: none; border: 1px dashed rgba(34,211,238,.35); background: rgba(8,14,24,.5) }
  .hgCell .k { position: absolute; top: 3px; left: 6px; font: 700 10px var(--hud, monospace); color: #64748b }
  .hgCell .hgIc { width: 38px; height: 38px; display: flex; align-items: center; justify-content: center; font-size: 26px; margin-top: 6px }
  .hgCell .hgIc img { width: 38px; height: 38px; object-fit: contain; filter: drop-shadow(0 2px 3px rgba(0,0,0,.6)) }
  .hgCell b { font-size: 11px; line-height: 1.1; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap }
  .hgCell .kd { font-size: 9.5px; color: #94a3b8 }
  .hgCell .hx { position: absolute; top: 2px; right: 2px; width: 18px; height: 18px; padding: 0 !important; font-size: 10px; line-height: 16px; border-radius: 50%; z-index: 2 }
  .hgCell.empty { justify-content: center; border-style: dashed; color: #64748b; cursor: pointer }
  .hgCell.empty .plus { font-size: 26px; line-height: 1; color: #67e8f9 }
  .hgCell.empty select { position: absolute; inset: 0; opacity: 0; cursor: pointer; width: 100%; height: 100% }
  .hgCell.spell b { color: #c4b5fd } .hgCell.item b { color: #fde68a }
</style>`);
