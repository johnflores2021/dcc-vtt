/* ---------- Player side (step 4): creation wizard, player deck ---------- */
// Character creation, book Chapter 3 (p. 103–115). The random button and the wizard share one builder.
const BG_STEPS = [['Childhood', BG_CHILD, 1], ['Adolescence', BG_TEEN, 1], ['Career', BG_CAREER, 3], ['Hobby', BG_HOBBY, 2]];
function randomChoices() {
  const stats = {}; for (const k of ['str', 'int', 'con', 'dex', 'cha']) { let r; do r = rollD(6); while (r === 1); stats[k] = r; }
  const owned = new Set(['unarmed combat']), bg = [];
  for (const [, table] of BG_STEPS) {
    let row, free;
    for (let i = 0; i < 40; i++) { row = rollD(12) - 1; free = table[row][1].filter(n => !owned.has(n.toLowerCase())); if (free.length >= 2) break; }
    const picks = shuffle(free).slice(0, 2); picks.forEach(n => owned.add(n.toLowerCase())); bg.push({ row, picks });
  }
  const opts = [...START_WEAPONS.map(n => ['weapon', n]), ...(stats.int >= 4 ? START_SPELLS.map(n => ['spell', n]) : []), ...START_H2H.map(n => ['h2h', n[0]])].filter(([k, n]) => !owned.has(String(n).toLowerCase()));
  const [kind, choice] = pickOne(opts);
  return { statMode: 'roll', stats, bg, combat: { kind, choice }, clothes: pickOne(START_CLOTHES), item: pickOne(START_ITEMS), weird: pickOne(START_WEIRD),
    trauma: pickOne(TRAUMAS), loose: pickOne(LOOSE_ENDS), regret: pickOne(REGRETS), num: (500000 + Math.floor(Math.random() * 12400001)).toLocaleString() };
}
function buildCrawler(t, ch) {
  Object.assign(t, ch.stats);
  const skills = [{ name: 'Unarmed Combat', rank: 3 }], bgLines = [];
  BG_STEPS.forEach(([label, table, rank], i) => { const b = ch.bg[i]; if (!b) return; b.picks.forEach(n => skills.push({ name: catName(n), rank }));
    bgLines.push(`${label}: ${table[b.row][0]} → ${b.picks.join(', ')} at Rank ${rank}`); });
  const inv = [], hot = [], add = o => { const it = normItem({ id: uid(), ...o }); inv.push(it); return it; };
  t.spells = [{ name: 'Heal', rank: 1 }]; hot.push({ type: 'spell', ref: 'Heal' }); t.attacks = [];
  const { kind, choice } = ch.combat; let combat;
  if (kind === 'weapon') {
    skills.push({ name: catName(choice), rank: 3 }); combat = `${choice} (Rank 3)`;
    const def = skillDef(choice) || {};
    const w = add({ name: WEAPON_ITEM[choice] || choice, slot: 'hand', hands: /two hands/i.test(def.lim) ? 2 : 1, weight: 3, skill: catName(choice) }); t._equip = w.id;
    if (AMMO[choice]) hot.push({ type: 'item', ref: add({ name: AMMO[choice], qty: 20, consumable: true, weight: 1, notes: 'Starting ammo: GM may adjust' }).id });
  } else if (kind === 'spell') {
    t.spells.push({ name: choice, rank: 3 }); hot.push({ type: 'spell', ref: choice }); combat = `${choice} Spell (Rank 3)`;
    hot.push({ type: 'item', ref: add({ name: 'Standard Mana Potion', qty: 5, consumable: true, notes: 'Fully restores Mana (1 Action)' }).id });
    const sd = spellDef(choice), m = /(\d+d\d+)\s*\+\s*(Int|Cha|Con|Str|Dex)\s+(\w+)/i.exec(sd ? sd.r1 : ''), rng = /(\d+)\s*ft/i.exec(sd ? sd.rng : '');
    if (m) { const sm = statMod(t[statKey(m[2])]); t.attacks = [{ name: choice + ' (Spell)', hit: 3 + sm, dmg: `${m[1]}+${sm}`, rankDie: rankDie(3), type: m[3][0].toUpperCase() + m[3].slice(1).toLowerCase(), range: rng ? +rng[1] : 5, notes: `${sd.mana} Mana per cast` }]; }
  } else {
    const h = START_H2H.find(x => x[0] === choice) || START_H2H[0];
    skills.push({ name: catName(h[0]), rank: 3 }, { name: catName(h[1]), rank: 3 }); combat = `${h[0]} with ${h[1]} (Rank 3)`;
    add({ name: 'Bronze Weapon Box', notes: 'New Achievement! Unarmed Combat. Holds the weapon you should have brought, with a drawback (GM picks).' });
  }
  t.skills = skills;
  add({ name: ch.item, weight: 1 }); if (ch.weird) add({ name: ch.weird });
  t.inventory = inv; t.hotbar = Array.from({ length: 10 }, (_, i) => hot[i] || null);
  t.equip = { head: null, torso: null, arms: null, legs: null, feet: null, handL: null, handR: null, gloves: null, acc: [] };
  if (t._equip) { equipItem(t, t._equip); delete t._equip; }
  Object.assign(t, { level: 1, race: 'Human', cls: '', hbSlots: 10, hb: 10, slotOverride: 0, mpExtra: 0, move: 20, sizeClass: 4, favor: 1, favorUsed: false, xp: 0, dead: false, dying: null });
  t.mp = mpMax(t);
  t.notes = [`Crawler #${ch.num}${ch.pronouns ? ` · ${ch.pronouns}` : ''}`, ...bgLines, `Combat: Unarmed Combat (Rank 3) + ${combat}`, `Clothes: ${ch.clothes}`, `Item: ${ch.item} · Weird stuff: ${ch.weird}`,
    `Past Trauma: ${ch.trauma}`, `Loose End: ${ch.loose}`, `Regret: ${ch.regret}`].join('\n');
  return t;
}
function generateCrawler(t) { return buildCrawler(t, randomChoices()); }

let wiz = null;
function newWizard() { wiz = { step: 1, name: randomCrawlerName(), pronouns: '', color: pickOne(['#2f6fd6', '#2a9d8f', '#7b4fd6', '#d6862f', '#3fa34d', '#c2410c', '#0891b2']), ...randomChoices() }; wiz.statMode = 'array'; wiz.stats = { str: 4, int: 5, con: 3, dex: 6, cha: 2 }; }
function wizProblems() {
  const p = [], seen = new Map(), add = (n, where) => { const k = low(n); if (seen.has(k)) p.push(`${n} appears twice (${seen.get(k)} and ${where}); pick another.`); else seen.set(k, where); };
  add('Unarmed Combat', 'everyone');
  BG_STEPS.forEach(([label], i) => { const b = wiz.bg[i]; if (!b || b.picks.length !== 2) p.push(`${label}: pick exactly 2 Skills.`); else b.picks.forEach(n => add(n, label)); });
  if (wiz.combat.kind === 'spell' && num(wiz.stats.int) < 4) p.push('A starting Spell needs Intelligence 4 or more.');
  add(wiz.combat.kind === 'h2h' ? wiz.combat.choice : wiz.combat.choice, 'combat Skill');
  if (wiz.statMode === 'array') { const v = Object.values(wiz.stats).map(num).sort().join(','); if (v !== '2,3,4,5,6') p.push('Standard Array: use 2, 3, 4, 5 and 6 once each.'); }
  if (!String(wiz.name || '').trim()) p.push('Give your crawler a name.');
  return p;
}
function wizHTML() {
  const W = wiz, steps = [[1, 'Identity'], [2, 'Backgrounds & Combat'], [3, 'Stats & Vitals'], [4, 'Trauma & Gear']], probs = wizProblems();
  const sel = (path, list, cur, lab = x => x) => `<select data-mf="${path}">${list.map((x, i) => `<option value="${esc(typeof x === 'string' ? x : i)}" ${(typeof x === 'string' ? x : i) == cur ? 'selected' : ''}>${esc(lab(x, i))}</option>`).join('')}</select>`;
  let body = '';
  if (W.step === 1) body = `<div class="grid2"><div><label>Crawler name</label><input data-mf="wiz.name" value="${esc(W.name)}"></div><div><label>Pronouns (optional)</label><input data-mf="wiz.pronouns" value="${esc(W.pronouns)}" placeholder="he/him, she/her…"></div>
      <div><label>Crawler #</label><div class="row"><input data-mf="wiz.num" value="${esc(W.num)}"><button class="sm" data-act="wizRoll" data-id="num">🎲</button></div></div><div><label>Token colour</label><input type="color" data-mf="wiz.color" value="${esc(W.color)}" style="width:100%"></div></div>
    <div class="g-sec"><div class="g-h">Floor 1 origin</div><div class="wizCard on"><b>🧑 Human crawler</b><div class="muted small">Size Medium (4) · AI Favor 1 · <span data-tip="k:Unarmed Combat" class="tipU">Unarmed Combat</span> Rank 3 · Level 1</div></div></div>`;
  else if (W.step === 2) body = BG_STEPS.map(([label, table, rank], i) => { const b = W.bg[i], row = table[b.row];
      return `<div class="wizBg"><div class="row"><b class="grow">${label} <span class="muted small">2 Skills at Rank ${rank}</span></b>${sel(`wiz.bgrow.${i}`, table, b.row, (x, j) => `${j + 1}. ${x[0]}`)}<button class="sm" data-act="wizRoll" data-id="bg${i}" title="Roll 1d12">🎲</button></div>
        <div class="row chips"><span class="tag" data-tip="bg:${i}|${b.row}">ⓘ ${esc(row[0])}</span>${row[1].map(n => `<button class="mk ${b.picks.includes(n) ? 'on' : ''}" data-act="wizPick" data-id="${i}|${esc(n)}" data-tip="k:${esc(n)}">${b.picks.includes(n) ? '✔' : '○'} ${esc(n)}</button>`).join('')}</div></div>`; }).join('')
    + `<div class="wizBg"><div class="row"><b class="grow">Combat Skill <span class="muted small">Rank 3, plus Unarmed Combat Rank 3</span></b><button class="sm" data-act="wizRoll" data-id="combat">🎲</button></div>
        <div class="row chips">${[['weapon', '⚔️ Weapon'], ['spell', '🔮 Spell (Int 4+)'], ['h2h', '👊 Hand-to-Hand']].map(([k, l]) => `<button class="sm ${W.combat.kind === k ? 'pri' : ''}" data-act="wizKind" data-id="${k}">${l}</button>`).join('')}</div>
        <div class="row chips">${(W.combat.kind === 'weapon' ? START_WEAPONS : W.combat.kind === 'spell' ? START_SPELLS : START_H2H.map(x => x[0])).map(x => `<button class="mk ${W.combat.choice === x ? 'on' : ''}" data-act="wizChoice" data-id="${esc(x)}" data-tip="${W.combat.kind === 'spell' ? 'p' : 'k'}:${esc(x)}">${W.combat.choice === x ? '✔' : '○'} ${esc(x)}${W.combat.kind === 'h2h' ? ` <span class="muted" data-tip="k:${esc(START_H2H.find(h => h[0] === x)[1])}">+ ${esc(START_H2H.find(h => h[0] === x)[1])}</span>` : ''}</button>`).join('')}</div>
        ${W.combat.kind === 'h2h' ? '<div class="muted small">Going in unarmed earns a "New Achievement!" and a Bronze Weapon Box with a drawback.</div>' : ''}</div>`;
  else if (W.step === 3) { const t = { ...tokenDefaults('crawler'), ...W.stats };
    body = `<div class="row chips"><button class="sm ${W.statMode === 'array' ? 'pri' : ''}" data-act="wizStatMode" data-id="array">Standard Array (2–6)</button><button class="sm ${W.statMode === 'roll' ? 'pri' : ''}" data-act="wizStatMode" data-id="roll">Leaving it to Chance (1d6, reroll 1s)</button>${W.statMode === 'roll' ? '<button class="sm" data-act="wizRoll" data-id="stats">🎲 Roll in order</button>' : ''}</div>
      <div class="tiles" style="grid-template-columns:repeat(5,1fr)">${['str', 'int', 'con', 'dex', 'cha'].map(k => `<div class="tile"><span data-tip="stat:${k}">${STAT_NAMES[k]}</span>${W.statMode === 'array' ? `<select data-mf="wiz.stat.${k}">${[2, 3, 4, 5, 6].map(n => `<option ${num(W.stats[k]) === n ? 'selected' : ''}>${n}</option>`).join('')}</select>` : `<b>${W.stats[k]}</b>`}<i>Mod +${statMod(W.stats[k])}</i></div>`).join('')}</div>
      <div class="g-sec"><div class="g-h">Vitals (Steps 4–8)</div><div class="kv small"><span>Health Bar</span><b>10 slots × ${statMod(W.stats.con)} (Con Mod)</b><span>Mana</span><b>${W.stats.int} (Intelligence)</b><span>Evade</span><b>+${statMod(W.stats.dex)} (Dex Mod)</b>
        <span>Move</span><b>20 ft, +10 ft Step per Action</b><span>AI Favor</span><b>1</b><span>Spells</span><b><span data-tip="p:Heal" class="tipU">Heal</span> (Rank 1)${W.combat.kind === 'spell' ? `, <span data-tip="p:${esc(W.combat.choice)}" class="tipU">${esc(W.combat.choice)}</span> (Rank 3)` : ''}</b></div></div>`; }
  else body = `<div class="grid2"><div><label>Clothes</label><div class="row">${sel('wiz.clothes', START_CLOTHES, W.clothes)}<button class="sm" data-act="wizRoll" data-id="clothes">🎲</button></div></div>
      <div><label>Interesting or useful item</label><div class="row">${sel('wiz.item', START_ITEMS, W.item)}<button class="sm" data-act="wizRoll" data-id="item">🎲</button></div></div>
      <div><label>Weird stuff</label><div class="row">${sel('wiz.weird', START_WEIRD, W.weird)}<button class="sm" data-act="wizRoll" data-id="weird">🎲</button></div></div></div>
    <div class="g-sec"><div class="g-h">Step 9: Past Trauma, Loose End, Regret</div>
      ${[['trauma', 'Past Trauma', TRAUMAS], ['loose', 'Loose End', LOOSE_ENDS], ['regret', 'Regret', REGRETS]].map(([k, l, list]) => `<label>${l}</label><div class="row">${sel('wiz.' + k, list, W[k])}<button class="sm" data-act="wizRoll" data-id="${k}">🎲</button></div>`).join('')}
      <div class="muted small">These tell the GM which stories you want to tell, and what you don't want at the table.</div></div>`;
  return `<div class="g-k">🧙 CRAWLER CREATION · BOOK CHAPTER 3</div><h2 class="g-t">Floor 1 Crawler Wizard</h2>
    <div class="row chips">${steps.map(([n, l]) => `<button class="sm ${W.step === n ? 'pri' : ''}" data-act="wizStep" data-id="${n}">${n}. ${l}</button>`).join('')}<span class="grow"></span><button class="sm" data-act="wizRoll" data-id="all">🎲 Randomize all</button></div>
    <div class="wizBody">${body}</div>
    ${probs.length ? `<div class="flag small" style="margin-top:8px">${probs.map(esc).join('<br>')}</div>` : ''}
    <div class="row" style="margin-top:10px"><button data-act="wizStep" data-id="${Math.max(1, W.step - 1)}" ${W.step === 1 ? 'disabled' : ''}>← Back</button><span class="grow"></span>
      ${W.step < 4 ? `<button class="pri" data-act="wizStep" data-id="${W.step + 1}">Next →</button>` : ''}<label class="small" style="width:auto">Start at Level</label><select data-mf="wiz.level" title="Above 1: Stat points, Skill advancement and a few extra Skills/Spells are added by the book's rules">${Array.from({ length: 20 }, (_, i) => i + 1).map(n => `<option ${num(W.level, 1) === n ? 'selected' : ''}>${n}</option>`).join('')}</select><button class="${W.step === 4 ? 'pri' : ''}" data-act="wizCreate" ${probs.length ? 'disabled' : ''}>✔ Create crawler</button></div>`;
}
function wizAct(name, id) {
  if (!name.startsWith('wiz')) return false;
  const W = wiz; if (!W && name !== 'wizOpen') return true;
  switch (name) {
    case 'wizOpen': newWizard(); openTool('wiz'); return true;
    case 'wizStep': W.step = clamp(num(id, 1), 1, 4); break;
    case 'wizChoice': W.combat.choice = id; break;
    case 'wizKind': W.combat.kind = id; W.combat.choice = id === 'weapon' ? START_WEAPONS[0] : id === 'spell' ? START_SPELLS[0] : START_H2H[0][0]; break;
    case 'wizStatMode': W.statMode = id; if (id === 'array') W.stats = { str: 2, int: 3, con: 4, dex: 5, cha: 6 }; else { const r = randomChoices(); W.stats = r.stats; } break;
    case 'wizPick': { const [i, n] = id.split('|'), b = W.bg[num(i)]; if (b.picks.includes(n)) b.picks = b.picks.filter(x => x !== n); else if (b.picks.length < 2) b.picks.push(n); else { b.picks.shift(); b.picks.push(n); } break; }
    case 'wizRoll': { const r = randomChoices();
      if (id === 'all') { Object.assign(W, r); W.step = W.step; }
      else if (id.startsWith('bg')) { const i = num(id.slice(2)), tb = BG_STEPS[i][1], row = rollD(12) - 1; W.bg[i] = { row, picks: shuffle(tb[row][1]).slice(0, 2) }; }
      else if (id === 'stats') W.stats = r.stats;
      else if (id === 'combat') W.combat = r.combat;
      else W[id] = r[id];
      break; }
    case 'wizCreate': { if (wizProblems().length) return true; let made;
      mutate(() => { const t = tokenDefaults('crawler'), p = viewCenterCell(); Object.assign(t, { name: W.name.trim(), color: W.color, x: p.x, y: p.y });
        buildCrawler(t, W); if (num(W.level, 1) > 1) levelUpTo(t, num(W.level, 1), W.combat.kind === 'spell' ? 'caster' : 'auto', combatSkillsOf(W.combat)); t.actions = state.combat.active ? actionsMax(t) : 0; state.tokens.push(t); openTok = t.id; state.sel.attacker = t.id; made = t;
        log(`New crawler: ${t.name} (built with the wizard, Level ${t.level} Human).`); });
      closeModal(); wiz = null; if (made) { tab = 'sheet'; renderSide(); celebrate('NEW CRAWLER', [made.name, 'Welcome to the dungeon'], '#22d3ee'); } return true; }
  }
  renderTool(); return true;
}

