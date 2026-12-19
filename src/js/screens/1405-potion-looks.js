/* ---------- v.0179 (GM request, UI package): potion looks ----------
   Each potion gets a bottle picture: colour by kind (Healing red · Mana blue · Antidote green · Stat gold · Skill teal · other pink)
   and size by strength (Standard small round flask · Good tall bottle · Supreme / Gold Standard big ornate flask).
   v.0470 (GM request, code cleanup): the drawn potion belt itself was retired in v.0457 (the Hotlist is the one action bar);
   its leftover code is gone. What stays here is used elsewhere: isPotion, the bottle looks (Hotlist icons) and the heal bar filter. */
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
// healing potions live on the belt now, so the icon action bar keeps heal Spells and non-potion heals (bandages, salves…)
// (v.0180) on the GM's Inspect page, heal Spells already have their own icon on the attack / Spell bar, so they leave this one too
healSourcesForBar = (t, deck) => healSources(t).filter(s => { const h = (t.hotbar || [])[s.i]; return !(h && h.type === 'item' && isPotion(itemOf(t, h.ref))) && (deck || !(h && h.type === 'spell')); });
