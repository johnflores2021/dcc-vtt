/* ---------- v.0180 (GM request, UI package): every attack, Spell and Skill gets its own icon on the action bar ----------
   GM Inspect (a crawler's attack cards and Spell rows) and the player deck (Combat, Skills and Spells tabs, and the ⚡ Hotlist)
   now show square icon buttons instead of long rows, the same way as the heal / support bar:
   • each Skill and Spell in the book has its own icon (below), tinted with its own colour so similar ones still look different;
     home-brew names get one from keywords in their name
   • hover: what it does, to hit, damage (with where every bonus comes from), range, cost, area, on-hit Debuffs, cooldown
   • click: the attack's / Spell's / Skill's usual panel (targets, Attack roll, Cast, Use) opens under the bar; click again to close */
const SKILL_ICONS = {"Bite": "🦷", "Back Claw": "🐾", "Slice": "🔪", "Club": "🏏", "Improvised Weapons": "🪑", "Warhammer": "🔨", "Axe": "🪓", "Dagger": "🗡️", "Longsword": "⚔️", "Rapier": "🤺", "Foot Soldier": "🥾", "Noggin Nocker": "🤕", "Pugilism": "🥊", "Unarmed Combat": "👊", "Wrasslin’": "🤼", "Choke Out": "😵", "Dirty Fighting": "🦶", "Iron Punch": "🤜", "Powerful Strike": "💥", "Skullcracker": "💀", "Smush": "🫓", "Toss": "🤾", "Bow": "🏹", "Crossbow": "🎯", "Handgun": "🔫", "Javelin": "🔱", "Shotgun": "💨", "Shuriken": "✴️", "Slingshot": "🪃", "Herding Weapons": "🐑", "Lance": "🏇", "Polearm": "🎏", "Quarterstaff": "🦯", "Skewer": "🍢", "Thrash": "🌪️", "Charge": "🐂", "Big Boy Shot": "🎇", "Arrow to the knee": "🦵", "Hammer Smush": "⚒️", "Shield Bash": "🛡️", "Dual Blade": "🔀", "Titan Grip": "🦾", "Shield Throw": "🥏", "Wyvern Shot": "🐉", "Duelest": "🎩", "Spell-Strike": "🪄", "Shield Riposte": "↩️", "Valkyrie Charge": "🪽", "Acute Ears": "👂", "Aiming": "🔭", "Alchemy": "⚗️", "Ambush": "🌾", "Animal Handling": "🐕", "Arcane": "🔯", "Attack Of Opportunity": "⏱️", "Backfire": "🔙", "Balance": "🤸", "Basic Science": "🔬", "Bomb Surgeon": "💣", "Calligraphy": "🖋️", "Cartography": "🗺️", "Cat-Like Reflexes": "🐈", "Catcher": "🧤", "Cesta Punta": "🥎", "Character Actor": "🎭", "Chopper Pilot": "🚁", "Climbing": "🧗", "Cockroach": "🪳", "Cooking": "🍳", "Deception": "🃏", "Detect Lies": "🤥", "Detect Trap": "🔍", "Determine Value": "💰", "Diplomacy": "🤝", "Dodge": "💫", "Double Tap": "✌️", "Driving": "🚗", "Dumpster Diving": "🗑️", "Endurance": "🏃", "Engineering": "⚙️", "Escape Artist": "🔓", "Escape Plan": "🚪", "Explosives Handling": "🧨", "Fabricate": "🛠️", "Find Crawler": "📍", "Find Trap": "🪤", "First Aid": "🩹", "Gear Head": "🔧", "Goblin Explosives": "👺", "Good First Impression": "😁", "Hide In Shadows": "🌑", "Improvised Explosive Device": "📦", "Incendiary Device Handling": "🍾", "Infusion": "💉", "Intimidate": "😠", "Investigation": "🕵️", "Iron Stomach": "🍖", "Jumping": "🦘", "Leadership": "🚩", "Light On Your Feet": "🩰", "Lockpicking": "🔑", "Lore": "📜", "Negotiation": "💬", "Pathfinder": "🧭", "Perception": "👁️", "Performance": "🎤", "Persuasion": "🗣️", "Regeneration": "♻️", "Religion": "🙏", "Repair": "🪛", "Riding": "🐎", "Ropework": "🪢", "Running": "👟", "Salvage": "♻", "Scutelliphily": "🏅", "Shield Block": "🧱", "Sleight Of Hand": "🫳", "Smithing": "⚒", "Stealth": "🥷", "Streetwise": "🏙️", "Survival": "⛺", "Swimming": "🏊", "Tactics": "🧠", "Tattoo Artistry": "🖊️", "Taunt": "📢", "Throwing": "🎳", "Tracking": "👣", "Trap Engineer": "🏗️", "Zone Of Control": "⭕", "Hook Slinger": "🪝", "Hone Gear": "🪨", "beef master": "🥩", "Spell Siphon": "🌀", "Blood Casting": "🩸", "Leyline Anchor": "⚓", "Bulwark Stance": "🏰", "Aegis Intercept": "🔰", "Air Buddy": "🎈", "Astral Paw (Astral Hand, Astral Claw)": "🐱", "Bad Faith": "😈", "Bang Bro": "🎆", "Clockwork Triplicate": "🕰️", "Confusing Fog": "🌫️", "Dirt Clod": "🟫", "Drain Life": "🧛", "Earworm": "🎵", "Fear": "😱", "Fireball": "☄️", "Fire Fingers": "🔥", "Frost Scar": "🥶", "Grand Illusion": "🪞", "Heal": "💚", "Heal Critter": "🐹", "Heal Others": "💞", "Heal Self": "❤️‍🩹", "Hole": "🕳️", "Holy Aura": "😇", "Hot Stuff Aura": "🌶️", "Ice Blast": "❄️", "Icicles": "🧊", "Intimate Touches": "💋", "Lightning Bolt": "⚡", "Magic Missile": "✨", "Mind Tickle": "🪶", "Minion Army": "👥", "Nature’s Breath": "🍃", "Oakhide": "🌳", "Paladin’s Smite": "⚜️", "Panty Dropper": "🩲", "Ping": "📡", "Protective Shell": "🐚", "Puddle Jumper": "💧", "Rise, Dead Minion!": "🧟", "Rootfoot": "🌱", "Second Chance": "🔁", "Shield": "🛡", "Shock Treatment": "🔌", "Solsplash": "🌞", "Soul Collector": "👻", "Thunderlash": "🌩️", "Torch": "🔦", "Tripper": "🍄", "Turn Undead": "✝️", "Twinkle Toes": "💃", "Unnecessary Force": "🏋️", "Vine Porn": "🌿", "Wall Of Fire": "🏮", "Water Breathing": "🫧", "Web": "🕸️", "Wilbur’s Slow-Build Fireblast": "🌋", "Wisp Armor": "🌬️", "Scorching Lance": "🌡️", "Glacial Spike": "🏔️", "Tectonic Tremor": "🌍", "Voltaic Arc": "🔋", "Ballad Of Momentum": "🎶", "Satirical Roast": "🎙️", "Encore Harmony": "🎻", "Dawn's Rebuke": "🌅", "Aegis Of The Martyr": "🕯️", "Sacred Cleansing": "🚿", "Ward Of Retribution": "⚖️", "Ward Of Sanctuary": "⛪", "Ward Of Preservation": "🧴", "Aura Of Valor": "🦁", "Condemning Smite": "⚔", "Bulwark Of Faith": "📿", "Purifying Zeal": "🌟", "Compel Duel": "🫵", "Verdant Bloom": "🌸", "Entangling Brambles": "🌵", "Barkcarapace": "🪵", "Spore Burst": "🍄‍🟫", "Primal Roar": "🐻", "Call Lightning Storm": "⛈️", "Malediction Of Frailty": "🥀", "Soul Siphon": "🫥", "Bone Lance": "🦴", "Grasp Of The Grave": "⚰️", "Corrupting Miasma": "☣️", "Death's Vigil": "🪦", "Arcane Dart": "🪡", "Shield Of Force": "🔷", "Flash Step": "⏩", "Mending Touch": "🤲", "Luminescent Orb": "🔮", "Gust Of Wind": "🌬", "Flame Jet": "♨️", "Frost Shards": "💠", "Shadow Cloak": "🦇", "Mana Surge": "🌊"};
const ICON_WORDS = [[/sword|blade|saber|katana/i, '⚔️'], [/axe/i, '🪓'], [/hammer|mace/i, '🔨'], [/bow|arrow/i, '🏹'], [/gun|pistol|rifle/i, '🔫'], [/shield/i, '🛡️'], [/spear|lance|pike/i, '🔱'],
  [/fire|flame|burn|blaze|inferno/i, '🔥'], [/ice|frost|cold|glacial/i, '❄️'], [/lightning|thunder|shock|volt|storm/i, '⚡'], [/heal|mend|cure|restore/i, '💚'], [/poison|venom|toxic/i, '☠️'],
  [/shadow|dark|night/i, '🌑'], [/holy|divine|smite|sacred/i, '✨'], [/earth|stone|rock|quake/i, '🪨'], [/water|wave|tide/i, '🌊'], [/wind|air|gust/i, '🌬️'], [/mind|psychic|charm/i, '🌀'],
  [/punch|fist|kick|strike/i, '👊'], [/throw|toss/i, '🤾'], [/bite|claw|fang/i, '🦷'], [/song|ballad|music|sing/i, '🎵'], [/summon|minion|army/i, '👥'], [/ward|aura|barrier/i, '🔰'],
  [/sneak|stealth|hide/i, '🥷'], [/craft|forge|repair|build/i, '🛠️'], [/look|sense|detect|find|search/i, '🔍']];
const iconHue = n => { let h = 0; for (const ch of String(n)) h = (h * 31 + ch.codePointAt(0)) >>> 0; return h % 360; };
function iconFor(name) {
  const n = String(name || '').replace(/\s*\((Spell|untrained)\)\s*$/i, '').replace(/^\p{Extended_Pictographic}️?\s*/u, '').trim();
  const hit = SKILL_ICONS[n] || Object.entries(SKILL_ICONS).find(([k]) => low(k) === low(n))?.[1] || (ICON_WORDS.find(([rx]) => rx.test(n)) || [])[1];
  return { glyph: hit || (n[0] || '?').toUpperCase(), hue: iconHue(n), text: !hit };
}
/* v.0181 (GM request): the icon's background colour says what kind of thing it is
   red = physical attacks · blue = attack Spells · green = healing (Spells, First Aid, bandages) · tan = crowd control
   (Spells that hold, root, slow, scare, blind… a target) · purple = buffs and protection · teal = other Spells
   gold = team plays (Taunt, Tactics, Call a Play, Leadership) · slate = other Skills */
const ICON_CATS = { phys: [0, 62, 'Physical attack'], aspell: [215, 65, 'Attack Spell'], heal: [140, 55, 'Healing'], cc: [34, 38, 'Crowd control'],
  buff: [275, 50, 'Buff / protection'], uspell: [185, 50, 'Utility Spell'], team: [45, 70, 'Team play'], skill: [220, 18, 'Skill'] };
const CC_TEXT = /\b(held|stunned|paraly[sz]|fear|terrif|root|web|slow|confus|trip|blind|immobil|prone|take down|charm|sleep|entangl|stagger|woozy|stuck|muted|knock|pull|push|grapple|restrain|compel|daze)/i;
const BUFF_TEXT = /(\+\d+\s*(dr|evade|to hit|damage|str|dex|con|int|cha)|\bdr\b|armou?r|shield|protect|ward|aura|resist|immune|advantage on|buff|bonus to)/i;
const ICON_CAT_FIX = { // book Spells whose text the keyword check reads wrong
  'confusing fog': 'cc', 'fear': 'cc', 'tripper': 'cc', 'hole': 'cc', 'turn undead': 'cc', 'compel duel': 'cc', 'malediction of frailty': 'cc', 'satirical roast': 'cc', 'wall of fire': 'cc', 'gust of wind': 'cc',
  'protective shell': 'buff', 'aura of valor': 'buff', 'twinkle toes': 'buff', 'second chance': 'buff',
  'arcane dart': 'aspell', 'flame jet': 'aspell', 'frost shards': 'aspell' };
function iconCat(t, name, a) {
  const bare = String(name || '').replace(/\s*\((Spell|untrained)\)\s*$/i, '').replace(/^\p{Extended_Pictographic}️?\s*/u, '').trim(), n = low(bare);
  if (/^(taunt|tactics|leadership|call a play)$/.test(n)) return 'team';
  if (/first aid|bandage|salve|medkit/.test(n)) return 'heal';
  if (ICON_CAT_FIX[n] && !(a && ICON_CAT_FIX[n] !== 'aspell')) return ICON_CAT_FIX[n];
  const sd = spellDef(bare), kd = skillDef(bare), isSpell = !!sd && !kd || /\(spell\)$/i.test(name || '');
  if (isSpell) {
    if (typeof isHealSpell === 'function' && isHealSpell(bare)) return 'heal';
    const txt = sd ? [sd.r1, sd.eff, sd.type].join(' ') : '';
    if (a) return 'aspell';
    if (CC_TEXT.test(txt)) return 'cc';
    if (BUFF_TEXT.test(txt)) return 'buff';
    return 'uspell';
  }
  if (a || (kd && kd.kind === 'attack')) return 'phys';
  return 'skill';
}
const iconCatStyle = cat => { const c = ICON_CATS[cat] || ICON_CATS.skill; return `--ih:${c[0]};--is:${c[1]}%`; };
function iconBtnHTML(key, name, tip, off, open, cat, label, ammo, rng) { // v.0278: ammo (optional) — rounds left, shown top right; v.0286: rng { who, ft } for the range ring // v.0270: label (optional) — what shows under the icon, e.g. "Handgun · Flintlock of the Gator"
  const ic = iconFor(name); cat = cat || iconCat(null, name, null); ABTIPS[key] = tip.replace('</div>', `<span class="tp-tag icCat" style="${iconCatStyle(cat)}">${esc((ICON_CATS[cat] || ICON_CATS.skill)[2])}</span></div>`);
  return `<button class="abBtn ic${off ? ' off' : ''}${open ? ' on' : ''}" data-ab="${esc(key)}" data-tip="ab:${esc(key)}"${rng && rng.ft > 0 ? ` data-rng="${rng.ft}" data-who="${esc(rng.who)}"` : ''}${rng && rng.atk != null && rng.atk >= 0 ? ` data-atk="${rng.atk}" data-who="${esc(rng.who)}"` : rng && rng.who ? ` data-abname="${esc(name)}" data-who="${esc(rng.who)}"` : ''}" data-cat="${cat}" style="${iconCatStyle(cat)}\" aria-label="${esc(name)}"><span class="abI${ic.text ? ' txt' : ''}">${esc(ic.glyph)}</span><span class="abL">${esc(label || String(name).replace(/\s*\(Spell\)$/i, ''))}</span>${ammo != null ? `<span class="abAmmo${ammo > 0 ? '' : ' out'}" title="${ammo} left">×${ammo}</span>` : ''}</button>`;
}
function attackTip(t, a) {
  const spell = /\(spell\)$/i.test(a.name || ''), bare = String(a.name).replace(/\s*\((Spell|untrained)\)\s*$/i, ''), d = spell ? spellDef(bare) : skillDef(bare);
  const mana = spell && !a.viaItem && d ? parseInt(d.mana, 10) || 0 : 0;
  const rng = typeof rangeLabel === 'function' ? rangeLabel(a) : `${num(a.range, 5)} ft`;
  const dmgLines = (typeof dmgTipText === 'function' ? dmgTipText(t, a) : '').split('\n').slice(1).filter(Boolean);
  return `<div class="tp-h"><b>${esc(bare)}</b><span class="tp-tag ${spell ? 'spell' : 'atk'}">${spell ? 'Attack Spell' : 'Attack'}${a.rank ? ' · R' + a.rank : ''}${a.untrained ? ' · untrained' : ''}</span></div>
    ${d ? `<div class="tp-r1">${esc(tclip(d.r1 || d.eff || '', 220))}</div>` : ''}
    ${tline('To hit', `+${num(a.hit)}${a.untrained ? ' (Disadvantage)' : ''}`)}${tline('Damage', `${a.dmg}${typeof rankLabel === 'function' ? rankLabel(a) : ''} ${a.type || ''}`)}
    ${dmgLines.length ? `<div class="tp-n">${dmgLines.map(esc).join('<br>')}</div>` : ''}
    ${tline('Range', rng)}${tline('Area', a.area || '')}${tline('Cost', `${mana ? mana + ' Mana · ' : a.viaItem ? 'no Mana (item) · ' : ''}1 Action`)}
    ${(a.onHit || []).length ? tline('On a hit', a.onHit.join(', ')) : ''}${d && d.cd ? tline('Cooldown', d.cd) : ''}${a.notes ? `<div class="tp-n">${esc(tclip(a.notes, 160))}</div>` : ''}
    <div class="tp-s">Click to pick a target and attack.</div>`;
}
function plainTip(t, name, kindHint) {
  const bare = String(name).replace(/\s*\(Spell\)$/i, '').replace(/^\p{Extended_Pictographic}️?\s*/u, '').trim();
  const isSpell = kindHint === 'spell' || (!skillDef(bare) && spellDef(bare));
  const base = tipHTML(isSpell ? 'p' : 'k', bare); const sp = isSpell && effectiveSpells(t).find(x => low(x.name) === low(bare)), sk = !isSpell && effectiveSkills(t).find(x => low(x.name) === low(bare));
  return (base || `<div class="tp-h"><b>${esc(bare)}</b></div>`) + `${sp ? tline('Your Rank', String(sp.rank)) : sk ? tline('Your Rank', String(sk.rank)) : ''}<div class="tp-s">Click to open.</div>`;
}
function iconize(rows, t, where) { // rows: elements in one list → one icon bar in front of the first, each row becomes that icon's panel
  rows = rows.filter(r => r && r.parentNode); if (!rows.length) return;
  const atks = crawlerAttacks(t), btns = [], pops = [];
  for (const r of rows) {
    const b = r.querySelector('b'); if (!b) continue;
    const raw = b.textContent.trim(), name = raw.replace(/^\p{Extended_Pictographic}️?\s*/u, '').trim();
    // v.0270: two guns (or swords…) of the same Skill each get their own icon, named after the weapon, with that weapon's tooltip
    const wn = [...r.querySelectorAll('.tag')].map(x => x.textContent.trim()).find(x => atks.some(k => k.name === name && k.wname === x)) || '';
    const a = (wn && atks.find(x => x.name === name && x.wname === wn)) || atks.find(x => x.name === name) || atks.find(x => x.name === name + ' (Spell)');
    const key = `${t.id}:${where}:${name}${wn ? ':' + wn : ''}`, open = abOpen.has(key);
    const bs = [...r.querySelectorAll('button')], off = !bs.length || bs.every(x => x.disabled) || /no one in range/i.test(r.textContent)
      || (a && typeof gunEmpty === 'function' && gunEmpty(itemOf(t, a.itemId || '') || itemOf(t, a.swapId || ''))); // v.0270: an empty gun's icon is greyed out
    btns.push(iconBtnHTML(key, name, a ? attackTip(t, a) : plainTip(t, name, where === 'spl' ? 'spell' : ''), off, open, iconCat(t, a ? a.name : name, a), wn ? wn.replace(/^.*\bof (the )?/i, '') : '', a && a.ammo ? num(a.ammoLeft) : null, { who: t.id, ft: a ? num(a.range, 5) : abilityRangeFt(name), atk: a ? atks.indexOf(a) : null }));
    const pop = document.createElement('div'); pop.className = 'abPop'; pop.dataset.abpop = key; pop.hidden = !open; r.before(pop); pop.appendChild(r); pops.push(pop);
  }
  if (!btns.length) return;
  const wrap = document.createElement('div'); wrap.className = 'abWrap icWrap';
  wrap.innerHTML = `<div class="abBar">${btns.join('')}</div>`; pops[0].before(wrap); pops.forEach(p => wrap.appendChild(p));
}
renderSide = (orig => function () {
  const r = orig.apply(this, arguments); if (IS_PLAYER) return r;
  try { const t = tok(state.sel.attacker); if (t && t.kind === 'crawler') { const cards = [...document.querySelectorAll('#side .atkCard')].filter(c => !c.closest('.abPop'));
    const groups = new Map(); cards.forEach(c => { if (!groups.has(c.parentNode)) groups.set(c.parentNode, []); groups.get(c.parentNode).push(c); });
    groups.forEach(list => iconize(list, t, 'atk')); } } catch (e) { console.warn('icon bar', e); }
  return r;
})(renderSide);
renderDeck = (orig => function () {
  const r = orig.apply(this, arguments); if (!IS_DECK) return r;
  try { const t = tok(deckClaim()); if (t && t.kind === 'crawler' && ['combat', 'skills', 'spells'].includes(deckTab)) {
    const known = new Set([...crawlerAttacks(t).map(a => a.name.replace(/\s*\(Spell\)$/i, '')), ...effectiveSkills(t).map(s => s.name), ...effectiveSpells(t).map(s => s.name)].map(low));
    const rows = [...document.querySelectorAll('#deckApp .deckBody .deckRow')].filter(row => { const b = row.querySelector('b'); return b && !row.closest('.abPop') && known.has(low(b.textContent.replace(/^\p{Extended_Pictographic}️?\s*/u, '').replace(/\s*\(Spell\)$/i, '').trim())); });
    const groups = new Map(); rows.forEach(c => { if (!groups.has(c.parentNode)) groups.set(c.parentNode, []); groups.get(c.parentNode).push(c); });
    groups.forEach(list => iconize(list, t, deckTab === 'spells' ? 'spl' : deckTab === 'skills' ? 'skl' : 'atk'));
    // the ⚡ Hotlist chips become icons too (they still work in one tap)
    document.querySelectorAll('#deckApp .deckHot button[data-deck="hot"]').forEach(b => { const h = (t.hotbar || [])[num(b.dataset.k)]; if (!h || b.classList.contains('abBtn')) return;
      const it = h.type === 'item' ? itemOf(t, h.ref) : null, name = it ? it.name : h.ref, ic = iconFor(name);
      b.classList.add('abBtn', 'ic'); const cat = it ? (/heal|health|bandage/i.test(name) ? 'heal' : 'uspell') : iconCat(t, name, crawlerAttacks(t).find(x => x.name.replace(/\s*\(Spell\)$/i, '') === name)); b.setAttribute('style', iconCatStyle(cat)); b.dataset.cat = cat; b.dataset.tip = h.type === 'spell' ? 'p:' + h.ref : h.type === 'skill' ? 'k:' + h.ref : it ? `item:${t.id}|${it.id}` : 'none';
      b.innerHTML = `<span class="abI${ic.text && !it ? ' txt' : ''}">${it ? (/potion|elixir|antidote/i.test(name) ? '🧪' : '🎒') : esc(ic.glyph)}</span><span class="abL">${esc(name)}</span>`; });
  } } catch (e) { console.warn('deck icon bar', e); }
  return r;
})(renderDeck);
document.head.insertAdjacentHTML('beforeend', `<style>
  .abBtn.ic { background: linear-gradient(160deg, hsl(var(--ih) var(--is, 50%) 32%), hsl(var(--ih) var(--is, 50%) 14%)); border-color: hsl(var(--ih) var(--is, 50%) 50% / .8) }
  .tp-tag.icCat { background: hsl(var(--ih) var(--is, 50%) 28%); border-color: hsl(var(--ih) var(--is, 50%) 50%); color: #fff }
  .abBtn.ic:hover { border-color: #fbbf24 }
  .abBtn .abI.txt { font: 800 20px var(--hud, system-ui); color: hsl(var(--ih) 80% 85%) }
  .deckHot .row.chips { gap: 6px } .deckHot .abBtn { margin: 0 }
  .icWrap .abPop > .atkCard, .icWrap .abPop > .deckRow { margin: 0 }
</style>`);
document.head.insertAdjacentHTML('beforeend', `<style>.abBtn { position: relative } .abBtn .abAmmo { position: absolute; top: 2px; right: 3px; font: 800 10px/1 Inter, system-ui; padding: 2px 4px; border-radius: 6px; background: rgba(2,6,23,.85); border: 1px solid #a3a3a3; color: #fef3c7; pointer-events: none } .abBtn .abAmmo.out { border-color: #ef4444; color: #fecaca; background: rgba(127,29,29,.85) }</style>`); // v.0278: ammo left on the icon
// v.0286: how far a Spell or Skill reaches, from its book text ("100 Ft", "Touch"); 0 = no ring (Self, passive, unknown)
function abilityRangeFt(name) {
  const bare = String(name || '').replace(/\s*\((Spell|untrained)\)\s*$/i, '').replace(/^\p{Extended_Pictographic}️?\s*/u, '').trim();
  const d = (typeof spellDef === 'function' && spellDef(bare)) || (typeof skillDef === 'function' && skillDef(bare)); if (!d) return 0;
  const r = String(d.rng || ''); const mi = r.match(/(\d+)\s*mile/i); if (mi) return num(mi[1]) * 5280;
  const m = r.match(/(\d+)\s*(ft|feet|foot)/i); if (m) return num(m[1]);
  if (/sight/i.test(r)) return 1000; // Line of Sight: as far as they can see
  return /touch|melee|adjacent/i.test(r) ? 5 : 0;
}
