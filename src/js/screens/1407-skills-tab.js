/* ---------- v.0182 (GM request): a 🛠 Skills button next to ⚡ Hotlist / 📚 Everything else ----------
   Skills don't need the Hotlist (p. 64: Make a Check), so utility Skills can no longer be put on it. Instead the attack list
   gets a third button, 🛠 Skills, with the crawler's utility Skills as icons (same hover / click rules as the rest):
   • in a fight it only lists Skills that make sense in combat (Taunt, Tactics, First Aid, Stealth, Intimidate, Escape Artist,
     Detect Trap, Perception, Jumping, Throwing, Shield Block…; plus Look for Clues Skills in a Boss fight)
   • outside a fight it lists every utility Skill that isn't Passive
   Click an icon: its panel says what it does and has Use, which sets the check up on the GM's side panel (Stat and Rank). */
const COMBAT_SKILLS = ['Taunt', 'Tactics', 'First Aid', 'Stealth', 'Hide In Shadows', 'Intimidate', 'Escape Artist', 'Detect Trap', 'Perception', 'Leadership',
  'Jumping', 'Light On Your Feet', 'Climbing', 'Balance', 'Running', 'Swimming', 'Throwing', 'Cesta Punta', 'Explosives Handling', 'Goblin Explosives',
  'Incendiary Device Handling', 'Animal Handling', 'Shield Block', 'Cat-Like Reflexes', 'Riding', 'Driving', 'Chopper Pilot', 'Hook Slinger', 'Hone Gear',
  'Spell Siphon', 'Leyline Anchor', 'Bulwark Stance', 'Aegis Intercept', 'Deception', 'Ropework', 'Sleight Of Hand'].map(low);
function utilSkillsNow(t) {
  const c = state.combat, boss = (() => { try { return bossHere(); } catch (e) { return false; } })();
  return effectiveSkills(t).filter(s => { const d = skillDef(s.name); if (!d || d.passive || d.kind === 'attack' || low(d.n) === 'aiming') return false; // Aiming only adds to ranged Attacks
    if (!c.active) return true;
    return COMBAT_SKILLS.includes(low(d.n)) || (boss && CLUE_SKILLS.includes(d.n)); });
}
// utility Skills can't go on the Hotlist any more
hotOptions = (orig => function (t) { const o = orig.apply(this, arguments); o.sk = o.atk; o.util = []; return o; })(hotOptions);
atkInTab = (orig => function (t, k, tab) { if ((tab || 'hot') === 'skills') return false; return orig.apply(this, arguments); })(atkInTab);
spellActionRowsHTML = (orig => function (t) { if ((sUI.atkTab || 'hot') === 'skills') return ''; return orig.apply(this, arguments); })(spellActionRowsHTML);
function skillsBarHTML(t, deck) {
  const list = utilSkillsNow(t), c = state.combat;
  if (!list.length) return `<div class="muted small">${c.active ? 'No Skills that work in a fight right now.' : 'No utility Skills.'}</div>`;
  const btns = [], pops = [];
  for (const s of list) {
    const d = skillDef(s.name), key = `${t.id}:skl:${s.name}`, open = abOpen.has(key);
    btns.push(iconBtnHTML(key, s.name, plainTip(t, s.name, ''), !!(t.dead || t.dying != null), open, iconCat(t, s.name, null)));
    const go = deck ? `<button class="sm pri" data-deckskill="${esc(s.name)}">Use</button>` : `<button class="sm pri" data-act="skillUse" data-id="${t.id}" data-k="${esc(s.name)}">Use</button>`;
    pops.push(`<div class="abPop" data-abpop="${esc(key)}" ${open ? '' : 'hidden'}><div class="rxBox"><div class="rxH"><b>${esc(s.name)}</b><span class="muted small">R${num(s.rank)} · ${esc((d && d.mod) || 'Int')}${c.active ? ' · Make a Check: 1 Action' : ''}</span></div>
      <div class="muted small">${esc(tclip(String((d && (d.r1 || d.eff)) || '').replace(/\s+/g, ' '), 200))}</div><div class="row"><span class="grow"></span>${go}</div></div></div>`);
  }
  return `<div class="abWrap icWrap"><div class="abBar">${btns.join('')}</div>${pops.join('')}</div>`;
}
atkTabsHTML = function (t, deck) {
  const cur = (deck ? deckAtkTab : sUI.atkTab) || 'hot', all = crawlerAttacks(t), sp = deck ? [] : nonAtkSpells(t);
  const nHot = all.filter(k => atkOnHot(t, k)).length + sp.filter(s => spellOnHot(t, s)).length, nOther = all.length + sp.length - nHot, nSk = utilSkillsNow(t).length;
  if (!nOther && !nSk) return '';
  const B = (k, lab) => deck ? `<button class="sm ${cur === k ? 'pri' : ''}" data-dkatktab="${k}">${lab}</button>` : `<button class="sm ${cur === k ? 'pri' : ''}" data-act="atkTab" data-id="${k}">${lab}</button>`;
  return `<div class="row chips atkTabs" style="margin:2px 0 6px">${B('hot', `⚡ Hotlist (${nHot})`)}${nOther ? B('other', `📚 Everything else (${nOther})`) : ''}${nSk ? B('skills', `🛠 Skills (${nSk})`) : ''}</div>${cur === 'skills' ? skillsBarHTML(t, deck) : ''}`;
};
act = (orig => function (name, id, el) {
  if (name === 'skillUse') { const t = tok(id), k = el && el.dataset.k; if (t && k && low(k) === 'shield block') { mutate(() => doShieldBlock(t)); return; } if (t && k) useSkillSlot(t, k); return; } // v.0454: Shield Block is the real Interrupt
  return orig.apply(this, arguments);
})(act);
// the "No attacks." line under an empty list isn't true on the Skills tab
const dropNoAttacks = root => root && root.querySelectorAll('.muted').forEach(m => { if (/^No attacks\b/.test(m.textContent.trim())) m.remove(); });
renderSide = (orig => function () { const r = orig.apply(this, arguments); if (!IS_PLAYER && sUI.atkTab === 'skills') dropNoAttacks(document.getElementById('side')); return r; })(renderSide);
renderDeck = (orig => function () { const r = orig.apply(this, arguments); if (IS_DECK && deckAtkTab === 'skills') dropNoAttacks(document.getElementById('deckApp')); return r; })(renderDeck);
