/* ---------- v.0083: generic item mechanics, so any item can be built from the same parts ----------
   PASSIVE (while equipped): stat/DR/Evade/to-hit/damage/Mana bonuses and Skill/Spell grants (already there) + Skill bonuses
     (it.skillMods = { Deception: 2 } → +2 Ranks; a Skill the crawler doesn't have arrives at that Rank).
   ON USE — consumables (it.use = { kind: 'fx', fx: [...] }) and activated powers on gear (it.power = { fx, max, per, left }):
     effects (fx):  heal {amt}         Health Bar slots: a number, dice (1d4+F) or 'full'
                    mana {amt}         Mana: a number, dice or 'full'
                    buff {name, mods, hours, rounds}   timed bonuses (e.g. +5 Max Mana for 30 hours)
                    debuff {name}      any Debuff in the game
                    spell {spell, rank}  cast a Spell at a Rank, no Mana (Shield makes a ward; healing Spells heal; anything else the GM resolves)
                    light {ft, hours}  carried light (bright to ft) that lights the fog for the crawler on the battle map
                    random {rows: [{text, fx}]}  roll on a table, then apply that row's effect
   Powers have charges that refill per floor, per day, or never (it.power.per = 'floor' | 'day' | 'once'). Wearable gear has
   to be equipped to use its power. In combat a use is 1 Action (Shield as an Interrupt in Step 2, or in Step 4). */
const FX_KINDS = [['heal', '💚 Heal'], ['mana', '🔵 Restore Mana'], ['buff', '✨ Timed bonus'], ['debuff', '🤢 Debuff'], ['spell', '🔮 Cast a Spell'], ['light', '🔦 Light'], ['random', '🎲 Random table']];
const PER_NAMES = { floor: 'per floor', day: 'per day', once: 'total' };
function rollAmt(a, cap) { const s = String(a == null ? '' : a).trim(); if (!s) return 0; if (/^full$/i.test(s)) return cap != null ? cap : 0; if (/^\d+$/.test(s)) return +s; const r = rollExpr(s); return r ? Math.max(0, r.total) : 0; }
function fxText(f) {
  if (!f) return '';
  if (f.k === 'heal') return `heal ${f.amt || '?'} Health Bar slot${String(f.amt) === '1' ? '' : 's'}`;
  if (f.k === 'mana') return /full/i.test(f.amt) ? 'restore all Mana' : `restore ${f.amt || '?'} Mana`;
  if (f.k === 'buff') return `${modText(f.mods) || 'a bonus'}${num(f.hours) ? ` for ${f.hours} h` : num(f.rounds) ? ` for ${f.rounds} rounds` : ''}`;
  if (f.k === 'debuff') return `${f.name || '?'}`;
  if (f.k === 'spell') return `cast ${f.spell || '?'} at Rank ${num(f.rank, 1)} (no Mana)`;
  if (f.k === 'light') return `${num(f.ft, 20)} ft light for ${num(f.hours, 1)} h`;
  if (f.k === 'random') return `roll on a ${(f.rows || []).length}-row table`;
  return '';
}
const fxListText = fx => (fx || []).map(fxText).filter(Boolean).join(', ');
// a row of a random table: "text => effect", effect like "heal 1d4", "mana 5", "debuff Queasy", "buff +2 str 1h", "buff +1 dex 3r", or nothing
function parseFxLine(s) {
  s = String(s || '').trim(); let m; if (!s) return null;
  if ((m = s.match(/^heal\s+(.+)$/i))) return { k: 'heal', amt: m[1].trim() };
  if ((m = s.match(/^mana\s+(.+)$/i))) return { k: 'mana', amt: m[1].trim() };
  if ((m = s.match(/^debuff\s+(.+)$/i))) { const n = Object.keys(DEBUFFS).find(d => low(d) === low(m[1].trim())); return n ? { k: 'debuff', name: n } : null; }
  if ((m = s.match(/^buff\s+(.+)$/i))) { const mods = {}; let hours = 0, rounds = 0;
    for (const p of m[1].split(/[,\s]+(?=[+-]\d|\d+\s*[hr]\b)/)) { let q;
      if ((q = p.match(/([+-]\d+)\s*([a-z ]+)/i))) { const key = (MOD_KEYS.find(([k, n]) => low(q[2]).trim().startsWith(low(n)) || low(q[2]).trim() === k) || [])[0] || (/max mana|mana/i.test(q[2]) ? 'mp' : ''); if (key) mods[key] = num(q[1]); }
      if ((q = p.match(/(\d+)\s*h\b/i))) hours = +q[1]; if ((q = p.match(/(\d+)\s*r\b/i))) rounds = +q[1]; }
    return Object.keys(mods).length ? { k: 'buff', name: '', mods, hours, rounds } : null; }
  if ((m = s.match(/^cast\s+(.+?)\s+(\d+)$/i))) { const sp = findSpell(m[1]); return sp ? { k: 'spell', spell: sp, rank: +m[2] } : null; }
  return null;
}
// ----- applying effects -----
function applyFx(t, fx, src, target) {
  const who = target || t;
  for (const f of fx || []) {
    if (f.k === 'heal') { const n = rollAmt(f.amt, who.hbSlots); if (n) log(`${src}: ${heal(who, n)}`); }
    else if (f.k === 'mana') { const mx = mpMax(who), b = num(who.mp), n = rollAmt(f.amt, mx); who.mp = Math.min(mx, b + n); log(`${src}: ${who.name} +${who.mp - b} Mana (${who.mp}/${mx}).`); }
    else if (f.k === 'buff') { const nm = f.name || src; who.buffs = (who.buffs || []).filter(b => b.name !== nm);
      who.buffs.push({ name: nm, mods: { ...(f.mods || {}) }, rounds: num(f.rounds) ? num(f.rounds) : null, untilSec: num(f.hours) ? num(state.time.elapsed) + num(f.hours) * 3600 : null, note: fxText(f) });
      log(`✨ ${who.name}: ${nm} (${fxText(f)}).`); }
    else if (f.k === 'debuff') { if (DEBUFFS[f.name]) log(addDebuff(who, f.name)); }
    else if (f.k === 'light') { who.buffs = (who.buffs || []).filter(b => !b.light); who.buffs.push({ name: src, mods: {}, rounds: null, untilSec: num(state.time.elapsed) + num(f.hours, 1) * 3600, light: num(f.ft, 20), note: `${num(f.ft, 20)} ft light` }); log(`🔦 ${who.name} lights ${src} (${num(f.ft, 20)} ft, about ${num(f.hours, 1)} h).`); }
    else if (f.k === 'spell') castFree(t, f.spell, num(f.rank, 1), who, src);
    else if (f.k === 'random') { const rows = (f.rows || []).filter(r => r && (r.text || r.fx)); if (!rows.length) continue;
      const i = Math.floor(Math.random() * rows.length), r = rows[i];
      log(`🎲 ${src}: d${rows.length} → ${i + 1}: ${r.text || fxText(r.fx)}`); celebrate('🎲 ' + String(src).toUpperCase(), [r.text || fxText(r.fx)], '#f472b6');
      if (r.fx) applyFx(t, [r.fx], src, who); }
  }
}
function castFree(t, spell, rank, target, src) { // a Spell from an item: no Mana
  const d = spellDef(spell); if (!d) { log(`${src}: ${spell}?`); return; }
  log(`🔮 ${t.name} casts ${d.n} at Rank ${rank} from ${src} (no Mana).`);
  if (low(d.n) === 'shield') { const slots = rank >= 15 ? 15 : rank >= 10 ? 10 : rank >= 5 ? 5 : 2, per = Math.max(1, statMod(st(t, 'con')));
    t.ward = { name: 'Shield', hp: slots * per, max: slots * per, slots, per, untilSec: num(state.time.elapsed) + 300, rounds: 40 };
    log(`🛡️ ${t.name} is surrounded by a Shield: ${slots} Health Bar slots × Con Mod ${per} = ${slots * per} damage absorbed first (5 minutes, or until it breaks).`);
    celebrate('🛡️ SHIELD', [`${t.name} · ${slots * per} damage absorbed`], '#38bdf8'); return; }
  if (isHealSpell(d.n)) { const amt = healAmount(t, target || t, d.r1, rank); if (amt) log(heal(target || t, amt.n)); return; }
  if (!IS_PLAYER) toast(`${t.name} casts ${d.n} (Rank ${rank}) from ${src}: resolve its effect.`);
}
// consumables with effects
itemUse = (orig => function (i) { if (i && i.use && i.use.kind === 'fx') return i.use; return orig(i); })(itemUse);
applyItemUse = (orig => function (t, i, u, a = {}) { if (u && u.kind === 'fx') { const target = tok(a.target) && tok(a.target).kind === 'crawler' ? tok(a.target) : t; if (u.potion) potionSickness(t); applyFx(t, u.fx, i.name, target); return; } return orig(t, i, u, a); })(applyItemUse);
// powers on gear
function powerWhy(t, it) {
  const p = it && it.power; if (!p) return 'No power.';
  if (t.dead || t.dying != null) return `${t.name} can't act.`;
  if (it.slot !== 'none' && !equippedIds(t).includes(it.id)) return `Equip ${it.name} first.`;
  if (p.per !== 'unlimited' && num(p.left) < 1) return `${it.name} is used up${p.per === 'floor' ? ' for this floor' : p.per === 'day' ? ' for today' : ''}.`;
  const c = state.combat;
  if (c.active && c.round > 0) { const shield = (p.fx || []).some(f => f.k === 'spell' && low(f.spell) === 'shield');
    if (!(c.step === 3 || (shield && c.step === 1))) return shield ? 'In combat: Step 2 (Interrupt) or Step 4.' : 'In combat: Step 4 (Act).'; if (num(t.actions) < 1) return `${t.name} has no Actions left.`; }
  return '';
}
function usePower(t, it, target) {
  const why = powerWhy(t, it); if (why) { toast(why); return false; }
  const p = it.power, c = state.combat; if (c.active && c.round > 0) t.actions--;
  if (p.per !== 'unlimited') p.left = num(p.left) - 1;
  log(`⚡ ${t.name} uses ${it.name}${p.per !== 'unlimited' ? ` (${p.left}/${p.max} left ${PER_NAMES[p.per] || ''})` : ''}.`);
  applyFx(t, p.fx, it.name, target);
}
invOp = (orig => function (t, op, a = {}) {
  if (op === 'power') { const it = itemOf(t, a.itemId || a.id); if (!it) { toast('That item is gone.'); return false; } return usePower(t, it, tok(a.target)); }
  return orig(t, op, a);
})(invOp);
useHotbar = (orig => function (t, i) { const h = t && t.hotbar && t.hotbar[i], it = h && h.type === 'item' ? itemOf(t, h.ref) : null;
  if (it && it.power && !it.consumable && it.slot !== 'hand') return usePower(t, it); return orig(t, i); })(useHotbar);
act = (orig => function (name, id, el) {
  if (name === 'itPower') { const t = tok(sUI.id), it = t && itemOf(t, id); if (!it) return; let ok = true; mutate(() => { ok = usePower(t, it); return ok === false ? false : undefined; }); return; }
  return orig(name, id, el);
})(act);
// buttons: the GM Sheet and the player deck
const powerBtnText = it => { const p = it.power; return `⚡ Use${p.per !== 'unlimited' ? ` (${num(p.left)}/${num(p.max)}${p.per === 'floor' ? '/floor' : p.per === 'day' ? '/day' : ''})` : ''}`; };
sheetInv = (orig => function (t) { let h = orig(t);
  for (const it of t.inventory || []) if (it.power) h = h.replace(`<button class="sm" data-act="itOpen" data-id="${it.id}"`, `<button class="sm pri" data-act="itPower" data-id="${it.id}" title="${esc(fxListText(it.power.fx))}" ${powerWhy(t, it) && !/Step|Actions/.test(powerWhy(t, it)) ? 'disabled' : ''}>${powerBtnText(it)}</button><button class="sm" data-act="itOpen" data-id="${it.id}"`);
  return h; })(sheetInv);
deckInvHTML = (orig => function (t, safe) { let h = orig(t, safe);
  for (const it of t.inventory || []) { if (!it.power) continue; const tip = `data-tip="item:${t.id}|${it.id}"`, a = h.indexOf(tip); if (a < 0) continue;
    const mark = 'max-width:55%">', b = h.indexOf(mark, a); if (b < 0) continue; const why = powerWhy(t, it);
    h = h.slice(0, b + mark.length) + `<button class="sm pri" data-inv="power" data-id="${it.id}" ${why ? `disabled title="${esc(why)}"` : `title="${esc(fxListText(it.power.fx))}"`}>${powerBtnText(it)}</button>` + h.slice(b + mark.length); }
  return h; })(deckInvHTML);
// Skill bonuses from equipped gear (+Ranks)
mergeGrants = (orig => function (base, key, t) {
  const out = orig(base, key, t); if (key !== 'grantSkills' || !t) return out;
  for (const i of equippedItems(t)) for (const [nm, n] of Object.entries(i.skillMods || {})) { if (!num(n)) continue;
    const have = out.find(x => low(x.name) === low(nm));
    if (have) { have.rank = num(have.rank) + num(n); have.bonus = `${num(n) > 0 ? '+' : ''}${num(n)} from ${i.name}`; } else out.push({ name: findSkill(nm) || nm, rank: num(n), from: i.name }); }
  return out;
})(mergeGrants);
// Shield ward absorbs damage first
applyDamage = (orig => function (t, amount, opts = {}) {
  const w = t && t.ward; if (!w || !(num(amount) > 0) || opts.wardSkip) return orig(t, amount, opts);
  const took = Math.min(w.hp, Math.max(0, Math.round(num(amount)))); w.hp -= took; const rest = num(amount) - took;
  let msg = `🛡️ ${t.name}'s ${w.name} absorbs ${took}${w.hp > 0 ? ` (${w.hp}/${w.max} left)` : ' and breaks'}.`;
  if (w.hp <= 0) delete t.ward;
  if (rest > 0) msg += ' ' + (orig(t, rest, opts) || '');
  return msg;
})(applyDamage);
// time: hour-long bonuses and lights run out; per-floor and per-day charges refill
function itemClock() {
  const now = num(state.time && state.time.elapsed), day = Math.floor(now / 86400), fl = F();
  for (const t of state.tokens) if (t.kind === 'crawler') {
    for (const b of [...(t.buffs || [])]) if (b.untilSec != null && now >= b.untilSec) { t.buffs = t.buffs.filter(x => x !== b); log(`${t.name}: ${b.name} wears off.`); }
    if (t.ward && t.ward.untilSec != null && now >= t.ward.untilSec) { delete t.ward; log(`${t.name}'s Shield fades.`); }
    for (const it of t.inventory || []) { const p = it.power; if (!p) continue;
      if (p.per === 'floor' && p.at !== fl) { if (p.at != null && num(p.left) < num(p.max)) log(`⚡ ${it.name} recharges (new floor).`); p.left = num(p.max, 1); p.at = fl; }
      if (p.per === 'day' && p.at !== day) { if (p.at != null && num(p.left) < num(p.max)) log(`⚡ ${it.name} recharges (new day).`); p.left = num(p.max, 1); p.at = day; } }
  }
}
tidy = (orig => function () { orig(); if (!IS_PLAYER) try { itemClock(); } catch (e) {} })(tidy);
cleanUp = (orig => function () { orig(); for (const t of state.tokens) if (t.ward && t.ward.rounds != null && --t.ward.rounds <= 0) { delete t.ward; log(`${t.name}'s Shield fades.`); } })(cleanUp);
// carried lights light up the fog around the crawler (battle map)
function carriedLights() { if (state.mode !== 'combat') return []; const out = [];
  for (const t of state.tokens) if (t.kind === 'crawler' && !t.dead) { const L = (t.buffs || []).find(b => b.light); if (L) out.push({ id: 'carry_' + t.id, x: t.x + t.size / 2, y: t.y + t.size / 2, r: num(L.light, 20) / 5, color: '#ffb057', carried: true }); }
  return out; }
const withCarried = orig => function (...a) { const extra = carriedLights(); if (!extra.length) return orig.apply(this, a); const was = state.lights; state.lights = [...(was || []), ...extra]; try { return orig.apply(this, a); } finally { state.lights = was; } };
litCells = withCarried(litCells); lightLitCells = withCarried(lightLitCells);
/* v.0460 (GM report: a lit torch gave off no light): a carried light (a lit torch, the Torch orb…) only lifted the fog. It now
   counts everywhere light does: the rules' light level (lightLevelAt: Mobs see the crawler, Stealth, peeks…) and the picture
   (the per-square darkness and warm glow), on every screen. */
lightLevelAt = withCarried(lightLevelAt); lightGrid = withCarried(lightGrid); lightGlowSVG = withCarried(lightGlowSVG); renderDarkness = withCarried(renderDarkness);

