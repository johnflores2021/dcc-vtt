/* ---------- v.0179 (GM request, UI package): the potion belt ----------
   Every potion a crawler carries hangs on a leather belt as an actual bottle (GM Inspect page and the player deck):
   • colour by kind: Healing red · Mana blue · Antidote green · Stat potions gold · Skill potions teal · anything else pink
   • size by strength: Standard = small round flask · Good = tall bottle · Supreme / Gold Standard = big ornate flask that glows
   • ×N for how many; a 🎒 tag when it's still in the pack, not on the Hotlist
   Hover a bottle for what it does and what it costs. Click: drink it (on the Hotlist, or outside a fight), or Retrieve it to
   the Hotlist (1 Action in a fight). Healing potions moved off the icon action bar onto the belt. */
const isPotion = i => !!i && i.consumable && !i.lootBox && /potion|elixir|antidote|draught|tonic|philter|refill/i.test(i.name || '');
function potionLook(i) {
  const n = low(i.name), u = typeof itemUse === 'function' ? itemUse(i) : null, k = u && u.kind;
  const size = /supreme|greater|gold standard|superior|grand/.test(n) ? 3 : /\bgood\b|improved|strong/.test(n) ? 2 : 1;
  const kind = /mana/.test(n) || k === 'mana' ? 'mana' : /antidote/.test(n) ? 'cure' : k === 'statPotion' ? 'stat' : k === 'skillPotion' ? 'skill' : /heal|health/.test(n) || k === 'heal' ? 'heal' : 'other';
  const pal = { heal: ['#fb7185', '#e11d48', '#9f1239'], mana: ['#60a5fa', '#4f46e5', '#7c3aed'], cure: ['#4ade80', '#16a34a', '#15803d'],
    stat: ['#fcd34d', '#f59e0b', '#d97706'], skill: ['#5eead4', '#14b8a6', '#0f766e'], other: ['#f9a8d4', '#ec4899', '#be185d'] }[kind];
  return { size, kind, color: pal[size - 1], label: { heal: 'Healing', mana: 'Mana', cure: 'Cure', stat: 'Stat', skill: 'Skill', other: 'Potion' }[kind] };
}
let bottleN = 0;
function bottleSVG(look) {
  const id = 'bt' + (++bottleN), c = look.color, glass = 'rgba(241,245,249,.8)', cork = '<rect x="15" y="2" width="10" height="7" rx="2" fill="#a16207" stroke="#713f12" stroke-width="1"/>';
  const body = look.size === 1 ? '<circle cx="20" cy="38" r="15"/>' : look.size === 2 ? '<rect x="9" y="17" width="22" height="37" rx="8"/>' : '<path d="M20 15 C 37 23, 39 41, 20 55 C 1 41, 3 23, 20 15 Z"/>';
  const neck = look.size === 3 ? '<rect x="16" y="8" width="8" height="9" rx="2"/>' : '<rect x="16" y="8" width="8" height="12" rx="2"/>';
  const lvl = look.size === 1 ? 30 : look.size === 2 ? 25 : 27, h = look.size === 1 ? 40 : look.size === 2 ? 50 : 60;
  return `<svg class="bottle s${look.size}" viewBox="0 0 40 58" width="${Math.round(h * 40 / 58)}" height="${h}" aria-hidden="true">
    <defs><clipPath id="${id}">${body}${neck}</clipPath><linearGradient id="${id}g" x1="0" x2="1"><stop offset="0" stop-color="${c}" stop-opacity=".75"/><stop offset=".5" stop-color="${c}"/><stop offset="1" stop-color="#000" stop-opacity=".35"/></linearGradient></defs>
    <g clip-path="url(#${id})"><rect x="0" y="0" width="40" height="58" fill="rgba(15,23,42,.35)"/><rect x="0" y="${lvl}" width="40" height="58" fill="url(#${id}g)"/>
      <ellipse cx="20" cy="${lvl}" rx="18" ry="2" fill="#fff" opacity=".35"/><circle cx="14" cy="${lvl + 9}" r="1.4" fill="#fff" opacity=".5"/><circle cx="24" cy="${lvl + 15}" r="1" fill="#fff" opacity=".4"/></g>
    <g fill="none" stroke="${glass}" stroke-width="1.6">${body}${neck}</g>
    <path d="M12 ${look.size === 2 ? 22 : 30} q-3 8 0 16" stroke="#fff" stroke-opacity=".45" stroke-width="2" fill="none" stroke-linecap="round"/>
    ${look.size === 3 ? '<rect x="13" y="16" width="14" height="3" rx="1.5" fill="#fbbf24" stroke="#92400e" stroke-width=".6"/>' : ''}${cork}</svg>`;
}
function beltHTML(t, deck) {
  if (!t || t.kind !== 'crawler' || t.dead) return '';
  const pots = (t.inventory || []).filter(isPotion); if (!pots.length) return '';
  const c = state.combat, onBar = id => (t.hotbar || []).some(x => x && x.type === 'item' && x.ref === id);
  return `<div class="potionBelt" aria-label="Potion belt"><span class="beltBuckle"></span>${pots.map(i => {
    const look = potionLook(i), hot = onBar(i.id), useNow = hot || !c.active, op = useNow ? 'use' : 'hot';
    const attr = deck ? `data-inv="${op}" data-id="${i.id}"` : `data-belt="${op}" data-id="${t.id}" data-k="${i.id}"`;
    return `<button class="beltSlot${look.size === 3 ? ' glow' : ''}${hot ? '' : ' packed'}" ${attr} data-tip="belt:${t.id}|${i.id}" style="--pc:${look.color}">${bottleSVG(look)}
      <span class="beltQty">×${num(i.qty, 1)}</span>${hot ? '' : '<span class="beltPack">🎒</span>'}</button>`; }).join('')}</div>`;
}
// v.0190 (GM request): the belt sits at the bottom: the end of the deck's Combat tab, and the end of a crawler's Inspect page
renderDeck = (orig => function () {
  const r = orig.apply(this, arguments); if (!IS_DECK || deckTab !== 'combat') return r;
  const t = tok(deckClaim()), body = document.querySelector('#deckApp .deckBody'); if (t && body && !body.querySelector('.potionBelt')) body.insertAdjacentHTML('beforeend', beltHTML(t, true));
  return r;
})(renderDeck);
renderSide = (orig => function () {
  const r = orig.apply(this, arguments); if (IS_PLAYER || tab !== 'inspect') return r;
  const t = tok(state.sel.attacker), panel = document.getElementById('panel'); if (t && t.kind === 'crawler' && panel && !panel.querySelector('.potionBelt')) panel.insertAdjacentHTML('beforeend', beltHTML(t, false));
  return r;
})(renderSide);
tipHTML = (orig => function (kind, key) {
  if (kind !== 'belt') return orig.apply(this, arguments);
  const [tid, iid] = String(key).split('|'), t = tok(tid), i = t && itemOf(t, iid); if (!i) return '';
  const look = potionLook(i), hot = (t.hotbar || []).some(x => x && x.type === 'item' && x.ref === i.id), c = state.combat;
  return `<div class="tp-h"><b>${esc(i.name)}</b><span class="tp-tag util">${['', 'Standard', 'Good', 'Supreme'][look.size]} · ${look.label}</span></div>
    <div class="tp-r1">${esc(tclip(i.notes || 'A potion.', 260))}</div>${tline('Carrying', String(num(i.qty, 1)))}${tline('Cost', c.active ? '1 Action (Use a Hotlist Item)' : 'Free outside a fight')}
    ${tline('Where', hot ? 'On the Hotlist: ready to drink' : 'In the pack')}<div class="tp-s">${hot || !c.active ? 'Click to drink it.' : 'Click to Retrieve it to the Hotlist (1 Action), then drink it next.'}</div>`;
})(tipHTML);
if (!IS_PLAYER) document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-belt]'); if (!b || b.disabled) return;
  const t = tok(b.dataset.id); if (!t) return;
  mutate(() => invOp(t, b.dataset.belt, { itemId: b.dataset.k }));
});
// healing potions live on the belt now, so the icon action bar keeps heal Spells and non-potion heals (bandages, salves…)
// (v.0180) on the GM's Inspect page, heal Spells already have their own icon on the attack / Spell bar, so they leave this one too
healSourcesForBar = (t, deck) => healSources(t).filter(s => { const h = (t.hotbar || [])[s.i]; return !(h && h.type === 'item' && isPotion(itemOf(t, h.ref))) && (deck || !(h && h.type === 'spell')); });
document.head.insertAdjacentHTML('beforeend', `<style>
  .potionBelt { position: relative; display: flex; align-items: flex-end; gap: 4px; flex-wrap: wrap; margin: 8px 0 4px; padding: 6px 10px 6px 34px; min-height: 70px;
    border-radius: 10px; background: linear-gradient(180deg, #7c4a1e 0%, #5b3412 48%, #4a2a0e 100%);
    box-shadow: inset 0 0 0 1px rgba(0,0,0,.45), inset 0 2px 0 rgba(255,255,255,.12), 0 3px 8px rgba(0,0,0,.4) }
  .potionBelt::before { content: ''; position: absolute; inset: 4px 6px; border: 1px dashed rgba(250,204,21,.35); border-radius: 7px; pointer-events: none }
  .beltBuckle { position: absolute; left: 7px; top: 50%; width: 18px; height: 26px; transform: translateY(-50%); border: 3px solid #d4a017; border-radius: 4px;
    background: linear-gradient(180deg, rgba(0,0,0,.25), rgba(0,0,0,.05)); box-shadow: 0 0 0 1px #6b4b00 }
  .beltSlot { position: relative; display: flex; align-items: flex-end; justify-content: center; min-width: 44px; height: 66px; padding: 0 3px 2px; border: 0; background: transparent; cursor: pointer }
  .beltSlot::after { content: ''; position: absolute; left: 4px; right: 4px; bottom: 8px; height: 8px; border-radius: 2px; background: rgba(40,22,6,.85); box-shadow: inset 0 1px 0 rgba(255,255,255,.12) } /* the leather loop */
  .beltSlot .bottle { position: relative; z-index: 0; filter: drop-shadow(0 2px 2px rgba(0,0,0,.6)); transition: transform .15s }
  .beltSlot:hover .bottle { transform: translateY(-3px) rotate(-4deg) }
  .beltSlot.glow .bottle { filter: drop-shadow(0 0 6px var(--pc)) drop-shadow(0 2px 2px rgba(0,0,0,.6)) }
  .beltSlot.packed .bottle { opacity: .75; filter: grayscale(.25) drop-shadow(0 2px 2px rgba(0,0,0,.6)) }
  .beltQty { position: absolute; right: 0; bottom: 0; z-index: 2; font: 700 10px var(--hud, monospace); padding: 0 4px; border-radius: 7px; background: rgba(10,14,22,.9); color: #fde68a; border: 1px solid rgba(253,230,138,.45) }
  .beltPack { position: absolute; left: 0; bottom: 0; z-index: 2; font-size: 11px }
  body.deck .beltSlot { min-width: 48px }
  .beltQty { right: -2px }
</style>`);
