/* ---------- v.0084: "+N to rolls" with a Skill or Spell, cooldown charges, and the new item parts on random loot ---------- */
// +N to rolls: it.rollMods = { Deception: 2 } adds +2 to that Skill's Checks and Attacks (or a Spell's attacks) while equipped
function rollBonusFor(c, label) {
  if (!c || c.kind !== 'crawler' || !label) return { n: 0, from: [] };
  const l = low(String(label).replace(/\s*\(spell\)\s*$/i, '').trim()); let n = 0; const from = [];
  for (const i of equippedItems(c)) for (const [nm, v] of Object.entries(i.rollMods || {})) if (num(v) && (l === low(nm) || l.startsWith(low(nm) + ' ') || l.startsWith(low(nm) + ' ('))) { n += num(v); from.push(`${num(v) > 0 ? '+' : ''}${v} ${i.name}`); }
  return { n, from };
}
startRoll = (orig => function (opts) {
  if (opts && (opts.kind === 'check' || opts.kind === 'attack')) { const c = tok(opts.crawlerId), lab = opts.kind === 'attack' && opts.ctx && opts.ctx.attack ? opts.ctx.attack.name : opts.label, b = rollBonusFor(c, lab);
    if (b.n) opts = { ...opts, mod: num(opts.mod) + b.n, modText: [opts.modText, b.from.join(', ')].filter(Boolean).join(' · ') }; }
  return orig(opts);
})(startRoll);
// cooldown charges: per 'cooldown' refills cdHours after each use
const _usePower = usePower;
usePower = function (t, it, target) { const r = _usePower(t, it, target); const p = it && it.power; if (r !== false && p && p.per === 'cooldown') p.readyAt = num(state.time && state.time.elapsed) + num(p.cdHours, 1) * 3600; return r; };
powerWhy = (orig => function (t, it) { const p = it && it.power; if (p && p.per === 'cooldown' && num(p.left) < 1) { const h = Math.max(0, (num(p.readyAt) - num(state.time.elapsed)) / 3600); return `${it.name} recharges in about ${h < 1 ? Math.ceil(h * 60) + ' min' : Math.ceil(h) + ' h'}.`; } return orig(t, it); })(powerWhy);
itemClock = (orig => function () { orig(); const now = num(state.time && state.time.elapsed);
  for (const t of state.tokens) if (t.kind === 'crawler') for (const it of t.inventory || []) { const p = it.power; if (p && p.per === 'cooldown' && num(p.left) < num(p.max, 1) && now >= num(p.readyAt)) { p.left = num(p.max, 1); log(`⚡ ${it.name} is ready again.`); } } })(itemClock);
PER_NAMES.cooldown = 'per cooldown';
// ----- Item Maker: Ranks or +to rolls; cooldown hours -----
imSpec = (orig => function (u) { const s = orig(u); s.rollMods = Object.fromEntries(Object.entries(u.rollMods || {}).filter(([, v]) => num(v))); if (s.power && u.powPer === 'cooldown') s.power.cdHours = Math.max(.1, num(u.cdHours, 1)); return s; })(imSpec);
const _imLoad = imLoad; imLoad = function (w) { _imLoad(w); imUI.rollMods = { ...(w.rollMods || {}) }; imUI.cdHours = w.power ? num(w.power.cdHours, 1) : 1; };
imHTML = (orig => function () {
  imUI.rollMods = imUI.rollMods || {}; let h = orig();
  h = h.replace('<input id="imSkBn" type="number" value="2" style="width:56px"><button class="sm" data-act="imSkAdd">+ Bonus</button>',
    '<input id="imSkBn" type="number" value="2" style="width:56px"><select id="imSkBk"><option value="rank">Ranks</option><option value="roll">to rolls</option></select><button class="sm" data-act="imSkAdd">+ Bonus</button>');
  const rolls = Object.entries(imUI.rollMods).map(([k, v]) => `<span class="chip">${num(v) > 0 ? '+' : ''}${v} to ${esc(k)} rolls<button data-act="imRollDel" data-id="${esc(k)}">✕</button></span>`).join('');
  if (rolls) h = h.replace('<label style="margin-top:8px">' + (imUI.consumable ? 'When used' : 'Power: when activated'), `<div class="row chips">${rolls}</div><label style="margin-top:8px">` + (imUI.consumable ? 'When used' : 'Power: when activated'));
  h = h.replace(`<option value="unlimited" ${imUI.powPer === 'unlimited' ? 'selected' : ''}>unlimited</option></select>`,
    `<option value="unlimited" ${imUI.powPer === 'unlimited' ? 'selected' : ''}>unlimited</option><option value="cooldown" ${imUI.powPer === 'cooldown' ? 'selected' : ''}>then a cooldown</option></select>${imUI.powPer === 'cooldown' ? `<input type="number" min="0.1" step="0.5" data-impow="cdHours" value="${num(imUI.cdHours, 1)}" style="width:56px"> h` : ''}`);
  return h;
})(imHTML);
act = (orig => function (name, id, el) {
  if (name === 'imSkAdd' && ($('#imSkBk') || {}).value === 'roll') { const n = ($('#imSkB') || {}).value, v = num(($('#imSkBn') || {}).value); if (!n || !v) return toast('Pick a Skill and a bonus.'); imUI.rollMods = imUI.rollMods || {}; imUI.rollMods[n] = v; imOpen(); return; }
  if (name === 'imRollDel') { delete (imUI.rollMods || {})[id]; imOpen(); return; }
  return orig(name, id, el);
})(act);
document.addEventListener('change', e => { const el = e.target; if (el && el.dataset && el.dataset.impow === 'cdHours') { imUI.cdHours = Math.max(.1, num(el.value, 1)); } }, true);

// ----- Random loot: the book's magic item results become real mechanics -----
// Table 39–41 "+N Skill" → +N Ranks on top of the crawler's own; Table 41:4 Recovery/Restore once per Floor → a power;
// Table 39/41:5 Inherent Spell (no Mana, cooldown about Rank × 2 hours) → a power with that cooldown.
magicItem = (orig => function (tierKey, crawler) {
  const o = orig(tierKey, crawler); o.skillMods = o.skillMods || {}; const fx = [];
  for (const g of [...(o.grantSkills || [])]) if ((o.lines || []).some(l => new RegExp(`→ \\+${num(g.rank)} ${g.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`).test(l))) { o.skillMods[g.name] = num(o.skillMods[g.name]) + num(g.rank); o.grantSkills = o.grantSkills.filter(x => x !== g); }
  if (/External Buff: Recovery/.test(o.notes)) o.power = { fx: [{ k: 'heal', amt: 'full' }], max: 1, per: 'floor', left: 1 };
  else if (/External Buff: Restore/.test(o.notes)) o.power = { fx: [{ k: 'mana', amt: 'full' }], max: 1, per: 'floor', left: 1 };
  const inh = /Inherent Spell (.+?) R(\d+):/.exec(o.notes || '');
  if (inh && !o.power) { const sp = findSpell(inh[1]), rk = +inh[2]; if (sp) { o.grantSpells = (o.grantSpells || []).filter(x => low(x.name) !== low(sp)); o.power = { fx: [{ k: 'spell', spell: sp, rank: rk }], max: 1, per: 'cooldown', cdHours: rk * 2, left: 1 }; } }
  return o;
})(magicItem);
// Homebrew extras (Loot Box Generator, on by default): gear can also roll the other item parts
function homebrewAffix(o, tierKey) {
  const ti = tierIdx(tierKey), power = Math.min(5, 1 + ti), pickSk = () => pick(CATALOG.skills.filter(d => !d.passive)).n, r = Math.random();
  o.mods = o.mods || {}; o.lines = o.lines || [];
  if (r < .3) { const sk = pickSk(), v = Math.max(1, Math.ceil(power / 2)); o.rollMods = { ...(o.rollMods || {}), [sk]: v }; o.lines.push(`Homebrew: +${v} to ${sk} rolls`); return `of ${sk}`; }
  if (r < .55) { const sp = pick(CATALOG.spells), rk = Math.max(1, ti * 2 + 1); o.power = o.power || { fx: [{ k: 'spell', spell: sp.n, rank: rk }], max: 1, per: 'floor', left: 1 }; o.lines.push(`Homebrew: cast ${sp.n} (Rank ${rk}) once per floor, no Mana`); return `of ${sp.n}`; }
  if (r < .7) { const s = pick(STATS5), v = 1 + Math.floor(ti / 2); o.power = o.power || { fx: [{ k: 'buff', name: `${STAT_NAMES[s]} surge`, mods: { [s]: v * 2 }, hours: 1 }], max: 1, per: 'day', left: 1 }; o.lines.push(`Homebrew: +${v * 2} ${STAT_NAMES[s]} for 1 hour, once per day`); return 'of Surging'; }
  if (r < .82) { o.power = o.power || { fx: [{ k: 'light', ft: 20 + 10 * Math.min(2, ti), hours: 1 }], max: 0, per: 'unlimited', left: 0 }; o.lines.push(`Homebrew: glows on command (${20 + 10 * Math.min(2, ti)} ft light)`); return 'of Glowing'; }
  if (r < .92) { const n = ti >= 3 ? 'full' : `${1 + ti}d4`; o.power = o.power || { fx: [{ k: 'heal', amt: n }], max: 1, per: 'day', left: 1 }; o.lines.push(`Homebrew: heal ${n} Health Bar slots once per day`); return 'of Mending'; }
  const sk = pickSk(), v = Math.max(1, Math.ceil(power / 2)); o.skillMods = { ...(o.skillMods || {}), [sk]: num((o.skillMods || {})[sk]) + v }; o.lines.push(`Homebrew: +${v} ${sk} (Ranks)`); return `of ${sk}`;
}
rollLootBox = (orig => function (tierKey, crawler, o = {}) {
  const box = orig(tierKey, crawler, o); if (state.lootHomebrew === false) return box;
  const chance = [.15, .25, .35, .45, .55, .65][Math.min(5, tierIdx(tierKey))] || .3;
  for (const it of box.items) { if (!it || it.slot === 'none' || it.lootBox || Math.random() > chance) continue;
    if (!it.baseNoun) it.baseName = it.name; const suf = homebrewAffix(it, tierKey); if (suf && !/ of /.test(it.name)) it.name = `${it.name} ${suf}`;
    it.notes = `${it.notes ? it.notes + ' ' : ''}${(it.lines || []).filter(l => /^Homebrew/.test(l)).map(l => l.replace(/^Homebrew: /, '')).join('. ')}.`.trim(); }
  return box;
})(rollLootBox);
// what the power / bonuses look like on a loot line and an item summary
itemSummary = (orig => function (i) { const b = [orig(i)];
  for (const [k, v] of Object.entries((i && i.skillMods) || {})) b.push(`${num(v) > 0 ? '+' : ''}${v} ${k}`);
  for (const [k, v] of Object.entries((i && i.rollMods) || {})) b.push(`${num(v) > 0 ? '+' : ''}${v} to ${k} rolls`);
  if (i && i.power) b.push(`⚡ ${fxListText(i.power.fx)}${i.power.per === 'unlimited' ? '' : ` (${num(i.power.max, 1)}× ${PER_NAMES[i.power.per] || ''}${i.power.per === 'cooldown' ? `, ${num(i.power.cdHours, 1)} h` : ''})`}`);
  return b.filter(Boolean).join(' · '); })(itemSummary);
// Loot Box Generator: the switch
lootHTML = (orig => function () { const h = orig(); return h.replace('<div class="g-tag">Book p. 215–220 · Tables 38–42 · open boxes only in a saferoom</div>', '<div class="g-tag">Book p. 215–220 · Tables 38–42 · open boxes only in a saferoom</div>' + lootHomebrewRow()); })(lootHTML);
function lootHomebrewRow() { return `<div class="row small" style="margin:6px 0"><label><input type="checkbox" data-loothb="1" ${state.lootHomebrew === false ? '' : 'checked'}> Homebrew item properties on gear</label><span class="muted">Gear can also roll +to-roll bonuses, once-per-floor Spells, timed boosts, glowing, mending.</span></div>`; }
document.addEventListener('change', e => { const el = e.target; if (el && el.dataset && el.dataset.loothb) { mutate(() => { state.lootHomebrew = el.checked; }); } });
// ----- campaign data updates -----
{ const fj = CAMPAIGN_ITEMS.find(x => x.name === 'Fruitfolk Juice'); if (fj) { fj.notes = 'Pure role-play: roll for how it hits. No game effect.';
  fj.use = { kind: 'fx', fx: [{ k: 'random', rows: [
    { text: 'Everything tastes purple for an hour.' }, { text: 'You become convinced the walls are judging you. Quietly.' }, { text: 'You hum a song you have never heard. Everyone else hears it too.' },
    { text: 'Your hair floats like you are underwater.' }, { text: 'You speak exclusively in compliments until your next rest.' }, { text: 'A tiny fruit person waves at you from your palm. Only you can see it.' },
    { text: 'Sudden, intense love for the nearest piece of furniture.' }, { text: 'You burp a small, harmless rainbow.' }] }] }; } }
CAMPAIGN_KITS.Cody.skills = [['Longsword', 3]];
act = (orig => function (name, id, el) {
  if (name === 'kitGive') { const kit = CAMPAIGN_KITS[id], sel = [...document.querySelectorAll('#modal [data-kitgive]')].find(x => x.dataset.kitgive === id), t = tok(sel && sel.value);
    const r = orig(name, id, el);
    if (t && kit && kit.skills) mutate(() => { for (const [nm, rk] of kit.skills) { const s = (t.skills || []).find(x => low(x.name) === low(nm)); if (s) { if (num(s.rank) < rk) s.rank = rk; } else (t.skills = t.skills || []).push({ name: findSkill(nm) || nm, rank: rk }); log(`${t.name} has ${nm} at Rank ${rk}.`); } });
    return r; }
  return orig(name, id, el);
})(act);

