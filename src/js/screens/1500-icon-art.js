/* v.0316: painted DCC-style icon art for Skill / Spell / attack buttons.
   Art lives in assets/icons/<slug>.png (transparent, 160 px). A name with art shows the picture in place of the emoji;
   everything else keeps its emoji. Add new slugs to ICON_ART as each batch of art lands. */
const ICON_ART = new Set(['bite', 'back-claw', 'slice', 'club', 'improvised-weapons', 'warhammer', 'axe', 'dagger', 'longsword', 'rapier',
  'quarterstaff', 'polearm', 'lance', 'herding-weapons', 'skewer', 'thrash', 'dual-blade', 'titan-grip', 'duelest', 'spell-strike',
  // batch 2: unarmed and combat moves
  'unarmed-combat', 'pugilism', 'foot-soldier', 'noggin-nocker', 'wrasslin', 'choke-out', 'dirty-fighting', 'iron-punch', 'powerful-strike', 'skullcracker',
  'smush', 'toss', 'charge', 'hammer-smush', 'shield-bash', 'shield-throw', 'shield-riposte', 'valkyrie-charge', 'aegis-intercept', 'bulwark-stance',
  // batch 3: ranged and combat utility
  'bow', 'crossbow', 'handgun', 'shotgun', 'javelin', 'shuriken', 'slingshot', 'big-boy-shot', 'arrow-to-the-knee', 'wyvern-shot',
  'aiming', 'double-tap', 'throwing', 'dodge', 'shield-block', 'taunt', 'catcher', 'ambush', 'attack-of-opportunity', 'zone-of-control',
  // batch 4: utility skills, part 1
  'stealth', 'perception', 'first-aid', 'lockpicking', 'hide-in-shadows', 'acute-ears', 'detect-trap', 'find-trap', 'investigation', 'climbing',
  'jumping', 'running', 'swimming', 'endurance', 'balance', 'escape-artist', 'sleight-of-hand', 'tracking', 'survival', 'pathfinder',
  // batch 5: utility skills, part 2 (social and crafting)
  'fabricate', 'repair', 'salvage', 'dumpster-diving', 'determine-value', 'negotiation', 'diplomacy', 'persuasion', 'good-first-impression', 'deception',
  'intimidate', 'detect-lies', 'performance', 'streetwise', 'leadership', 'tactics', 'driving', 'animal-handling', 'explosives-handling', 'goblin-explosives',
  // batch 6: utility skills, part 3 (crafting, science, odd skills)
  'alchemy', 'arcane', 'basic-science', 'engineering', 'gear-head', 'smithing', 'hone-gear', 'cooking', 'iron-stomach', 'beef-master',
  'improvised-explosive-device', 'incendiary-device-handling', 'bomb-surgeon', 'trap-engineer', 'ropework', 'cartography', 'calligraphy', 'lore', 'religion', 'tattoo-artistry',
  // batch 7: last utility skills + hotkey art
  'backfire', 'cat-like-reflexes', 'cesta-punta', 'character-actor', 'chopper-pilot', 'cockroach', 'escape-plan', 'find-crawler', 'infusion', 'light-on-your-feet',
  'regeneration', 'riding', 'scutelliphily', 'hook-slinger', 'spell-siphon', 'blood-casting', 'leyline-anchor', 'sneak',
  // batch 8: Spells, part 1
  'air-buddy', 'astral-paw', 'bad-faith', 'bang-bro', 'clockwork-triplicate', 'confusing-fog', 'dirt-clod', 'drain-life', 'earworm', 'fear',
  'fireball', 'fire-fingers', 'frost-scar', 'grand-illusion', 'heal', 'heal-critter', 'heal-others', 'heal-self', 'hole', 'holy-aura',
  // batch 9: Spells, part 2
  'hot-stuff-aura', 'ice-blast', 'icicles', 'intimate-touches', 'lightning-bolt', 'magic-missile', 'mind-tickle', 'minion-army', 'natures-breath', 'oakhide',
  'paladins-smite', 'panty-dropper', 'ping', 'protective-shell', 'puddle-jumper', 'rise-dead-minion', 'rootfoot', 'second-chance', 'shield', 'shock-treatment',
  // batch 10: Spells, part 3
  'solsplash', 'soul-collector', 'thunderlash', 'torch', 'tripper', 'turn-undead', 'twinkle-toes', 'unnecessary-force', 'vine-porn', 'wall-of-fire',
  'water-breathing', 'web', 'wilburs-slow-build-fireblast', 'wisp-armor', 'scorching-lance', 'glacial-spike', 'tectonic-tremor', 'voltaic-arc', 'ballad-of-momentum', 'satirical-roast',
  // batch 11: Spells, part 4
  'encore-harmony', 'dawns-rebuke', 'aegis-of-the-martyr', 'sacred-cleansing', 'ward-of-retribution', 'ward-of-sanctuary', 'ward-of-preservation', 'aura-of-valor', 'condemning-smite', 'bulwark-of-faith',
  'purifying-zeal', 'compel-duel', 'verdant-bloom', 'entangling-brambles', 'barkcarapace', 'spore-burst', 'primal-roar', 'call-lightning-storm', 'malediction-of-frailty', 'soul-siphon',
  // batch 12: last Spells (+ a brighter Dodge)
  'bone-lance', 'grasp-of-the-grave', 'corrupting-miasma', 'deaths-vigil', 'arcane-dart', 'shield-of-force', 'flash-step', 'mending-touch', 'luminescent-orb', 'gust-of-wind',
  'flame-jet', 'frost-shards', 'shadow-cloak', 'mana-surge',
  // v.0329: Pistol Whip (home-brew Skill), the last Skill without art
  'pistol-whip',
  // UI art (not Skills): used by the hotkeys and buttons below
  'ui-torch-orb', 'ui-evade', 'ui-rig-arrow', 'ui-explosive', 'ui-backpack']);
const ICON_ART_ALIAS = { duelist: 'duelest', 'astral-paw-astral-hand-astral-claw': 'astral-paw', 'astral-hand': 'astral-paw', 'astral-claw': 'astral-paw' };
function iconArtSlug(name) {
  const bare = String(name || '').replace(/\s*\((Spell|untrained)\)\s*$/i, '').replace(/^\p{Extended_Pictographic}️?\s*/u, '').trim();
  let s = bare.toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  s = ICON_ART_ALIAS[s] || s;
  return ICON_ART.has(s) ? s : null;
}
const iconArtImg = slug => `<span class="abI art"><img src="assets/icons/${slug}.png" alt="" draggable="false" onerror="this.parentNode.classList.add('miss')"></span>`;
iconBtnHTML = (orig => function (key, name) {
  const html = orig.apply(this, arguments), slug = iconArtSlug(name);
  if (!slug) return html;
  return html.replace(/<span class="abI[^"]*">[\s\S]*?<\/span>/, iconArtImg(slug)).replace('class="abBtn ic', 'class="abBtn hasArt ic');
})(iconBtnHTML);
// v.0323: the deck hotkeys (Sneak, Hide, Double Tap) use the art too, picked by their label
const HOTKEY_ART = { sneak: 'sneak', sneaking: 'sneak', hide: 'hide-in-shadows', hidden: 'hide-in-shadows', 'double tap': 'double-tap', orb: 'ui-torch-orb', 'orb moved': 'ui-torch-orb' };
if (typeof hotkeysHTML === 'function') hotkeysHTML = (orig => function () {
  return String(orig.apply(this, arguments) || '').replace(/(<button class="abBtn ic)([^>]*aria-label="([^"]*)"[^>]*>)<span class="abI">[\s\S]*?<\/span>/g, (m, a, b, label) => {
    const slug = HOTKEY_ART[label.toLowerCase()] || (/:exp:/.test(b) ? 'ui-explosive' : null); return slug && ICON_ART.has(slug) ? `${a.replace('abBtn ic', 'abBtn hasArt ic')}${b}${iconArtImg(slug)}` : m; });
})(hotkeysHTML);
// Hotlist chips are built straight from iconFor in the deck, so give them the art after the deck draws
renderDeck = (orig => function () {
  const r = orig.apply(this, arguments);
  try {
    document.querySelectorAll('#deckApp .deckHot .abBtn').forEach(b => {
      if (b.classList.contains('hasArt')) return;
      const slug = iconArtSlug(b.querySelector('.abL')?.textContent), ic = b.querySelector('.abI');
      if (slug && ic) { ic.outerHTML = iconArtImg(slug); b.classList.add('hasArt'); }
    });
  } catch (e) { console.warn('icon art', e); }
  return r;
})(renderDeck);
document.head.insertAdjacentHTML('beforeend', `<style>
  .abBtn.hasArt { justify-content: flex-end; padding-bottom: 2px }
  .abBtn.hasArt .abI.art { position: absolute; left: 3px; right: 3px; top: 2px; bottom: 12px; display: flex; align-items: center; justify-content: center; pointer-events: none }
  .abBtn.hasArt .abI.art img { max-width: 100%; max-height: 100%; object-fit: contain; filter: drop-shadow(0 1px 1.5px rgba(0,0,0,.85)) drop-shadow(0 0 3px rgba(0,0,0,.5)) }
  .abBtn.hasArt .abI.art.miss img { display: none }
  .abBtn.hasArt .abL { position: relative; z-index: 1; text-shadow: 0 1px 2px #000, 0 0 3px #000 }
  .abBtn.hasArt .abAmmo { z-index: 2 }
</style>`);
/* v.0328: Buff / Debuff status icons use the art too.
   A Buff shows its Spell's or Skill's art. A Debuff shows assets/icons/debuff-<slug>.png once that art is in DEBUFF_ART. */
// v.0329: Debuff art, sheet 1 of 3 (Blinded to Shocked)
const DEBUFF_ART = new Set(['blinded', 'blood-trail', 'burned', 'drowning', 'dying', 'enraged', 'fatigued', 'held', 'long-term-major-injury', 'long-term-minor-injury',
  'major-injury', 'minor-injury', 'muted', 'poisoned', 'paralyzed', 'queasy', 'sepsis', 'shit-faced', 'shocked']);
if (typeof statusGlyph === 'function') statusGlyph = (orig => function (name, buff) {
  const base = String(name || '').toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const slug = buff ? iconArtSlug(name) : DEBUFF_ART.has(base) ? 'debuff-' + base : null;
  return slug ? `<img class="stArt" src="assets/icons/${slug}.png" alt="" draggable="false">` : orig.apply(this, arguments);
})(statusGlyph);
document.head.insertAdjacentHTML('beforeend', `<style>.stIc img.stArt { width: 26px; height: 26px; object-fit: contain; filter: drop-shadow(0 1px 1px rgba(0,0,0,.8)) }</style>`);

/* v.0328: text buttons whose emoji has art: 🛡️ Evade, 🏹 Rig, and Hotlist items (🎒) get the picture in front of their words */
const BTN_ART = [['button[data-a="rxEvade"]', /^\s*🛡️?\s*/, 'ui-evade'], ['button', /^\s*🏹\s*(?=Rig\b)/, 'ui-rig-arrow']];
function artButtons(root) {
  try {
    for (const [sel, rx, slug] of BTN_ART) (root || document).querySelectorAll(sel + ':not([data-art])').forEach(b => {
      const n = b.firstChild; if (!n || n.nodeType !== 3 || !rx.test(n.nodeValue)) return;
      n.nodeValue = n.nodeValue.replace(rx, ' '); b.insertAdjacentHTML('afterbegin', `<img class="inArt" src="assets/icons/${slug}.png" alt="" draggable="false">`); b.dataset.art = slug; });
    (root || document).querySelectorAll('.deckHot .abBtn:not(.hasArt) .abI').forEach(ic => { if (ic.textContent.trim() === '🎒') { ic.closest('.abBtn').classList.add('hasArt'); ic.outerHTML = iconArtImg('ui-backpack'); } });
  } catch (e) { console.warn('button art', e); }
}
let artBtnQ = 0;
new MutationObserver(() => { if (artBtnQ) return; artBtnQ = requestAnimationFrame(() => { artBtnQ = 0; artButtons(document); }); }).observe(document.documentElement, { childList: true, subtree: true });
document.head.insertAdjacentHTML('beforeend', `<style>img.inArt { width: 1.35em; height: 1.35em; object-fit: contain; vertical-align: -.35em; margin-right: 2px; filter: drop-shadow(0 1px 1px rgba(0,0,0,.8)) }</style>`);
