/* ---------- v.0123: homebrew attack Skills the GM ruled on (12/3) ----------
   • Skewer: 1d6 + Dex, Armor-Piercing. Rank 10: also hits the next 2 creatures in a straight line behind the target
     (friends aren't safe). Rank 15: on an Amazing Success or better, a non-Boss Mob left under 30% of its Health Bar dies
     (30% of its slots, rounded up: 10 slots → 2 or fewer left).
   • Big Boy Shot: the bow's or crossbow's base damage + the Dex Mod ×2 (no Rank die). Cooldown 30 h (Rank 5: 10 h, 10: 5 h, 15: 2 h).
   • Spell-Strike: once per combat, put an attack Spell into the weapon in hand (pay its Mana; 1 Action in a fight, free when no
     Mob is in it). The next melee hit with that weapon deals the weapon's base dice + the Spell's damage + the Spell's Stat Mod,
     and no melee Stat Mod. Rank 5: +1d6 Force, Rank 10: +1d6 more, Rank 15: +1d8 more.
   • beef master (passive): +10% Con and Str (Rank 5: 20%, 10: 30%, 15: 40%), rounded up, on the Stat itself.
   • Homebrew attack cooldowns from the skill list: "Once per Round", "Once per Scene/combat", hours, "Short Rest". */
const rankIn = (t, n) => num(((t && t.skills) || []).find(s => low(s.name) === low(n))?.rank) || (t && t.kind === 'crawler' ? rankOf(t, n) : 0);

// ----- cooldowns (homebrew attack Skills only; book Skills keep their own rules) -----
function combatKey() { const c = state.combat; if (!c.active) return ''; if (!c.id) c.id = uid(); return c.id; }
function skillCdRule(name, rank) {
  const d = skillDef(name); if (!d || d.src === 'Standard') return null;
  if (low(name) === 'big boy shot') return { hours: rank >= 15 ? 2 : rank >= 10 ? 5 : rank >= 5 ? 10 : 30 };
  const cd = String(d.cd || '');
  if (/once per round/i.test(cd)) return { round: true };
  if (/scene|combat/i.test(cd)) return { combat: true };
  if (/short rest/i.test(cd)) return { rest: true };
  const h = /(\d+)\s*h(ou)?rs?/i.exec(cd); if (h) return { hours: +h[1] };
  return null;
}
function skillCdWhy(t, name) {
  const base = String(name || '').replace(/\s*\((untrained|swap to [^)]*)\)/ig, '').trim(), rule = skillCdRule(base, rankIn(t, base)), u = (t.skCd || {})[low(base)];
  if (!rule || !u) return '';
  if (rule.round && u.combat === combatKey() && u.round === state.combat.round) return `${base} is once per round.`;
  if (rule.combat && state.combat.active && u.combat === combatKey()) return `${base} is once per fight: it's used.`;
  if (rule.rest && u.rest) return `${base} needs a short rest before it can be used again.`;
  if (rule.hours && clockHours() - num(u.at) < rule.hours) return `${base} recharges in ${fmtDur((rule.hours - (clockHours() - num(u.at))) * 3600)}.`;
  return '';
}
function skillCdMark(t, name) {
  const base = String(name || '').replace(/\s*\((untrained|swap to [^)]*)\)/ig, '').trim(); if (!skillCdRule(base, rankIn(t, base))) return;
  t.skCd = t.skCd || {}; t.skCd[low(base)] = { combat: combatKey(), round: state.combat.round, at: clockHours(), rest: true };
}
rest = (orig => function () { const r = orig.apply(this, arguments); for (const t of state.tokens) if (t.skCd) for (const v of Object.values(t.skCd)) v.rest = false; return r; })(rest);
act = (orig => function (name, id, el) {
  if ((name === 'inspAttack' || name === 'rollAttack') && !IS_PLAYER) {
    const c = tok(name === 'inspAttack' ? id : (id || state.sel.attacker)), k = c && crawlerAttacks(c)[num(el && el.dataset && el.dataset.k)], why = c && k && skillCdWhy(c, k.name);
    if (why) { toast(why); if (typeof fromDeckReq !== 'undefined' && fromDeckReq) { deckNote(c, why); commit(); } return; }
  }
  return orig.apply(this, arguments);
})(act);
startRoll = (orig => function (opts) {
  const err = orig.apply(this, arguments);
  if (!err && opts && opts.kind === 'attack' && opts.ctx && opts.ctx.attack) { const c = tok(opts.crawlerId); if (c && c.kind === 'crawler') skillCdMark(c, opts.ctx.attack.name); }
  return err;
})(startRoll);

// ----- Big Boy Shot: built from the bow or crossbow in hand -----
skillAttack = (orig => function (t, sk) {
  if (!sk || low(sk.name) !== 'big boy shot') return orig.apply(this, arguments);
  const w = heldItems(t).find(i => /^(bow|crossbow)$/i.test(i.skill || '')); if (!w) return null;
  const ws = orig(t, { name: w.skill, rank: Math.max(1, rankIn(t, w.skill)) }); if (!ws) return null;
  const dm = statMod(st(t, 'dex')), rank = num(sk.rank), base = splitDmg(ws.dmg).dice;
  return { name: 'Big Boy Shot', hit: rank + dm + gearMod(t, 'hit'), dmg: `${base}+${dm * 2}`, rankDie: '', rankDice: 0, onHit: [], type: ws.type || 'Piercing', range: 60,
    notes: `Base ${w.skill} damage + Dex Mod ×2 · recharges in ${skillCdRule('Big Boy Shot', rank).hours} h`, fromSkill: true, rank, hitStat: 'dex', itemId: w.id };
})(skillAttack);

// ----- Spell-Strike -----
const ssSpells = t => effectiveSpells(t).filter(s => { try { return !!spellAttackOf(t, s.name, s.rank); } catch (e) { return false; } });
function ssWeapon(t) { return heldItems(t).find(i => i.skill && !/bow|crossbow|handgun|shotgun|javelin|shuriken|slingshot/i.test(i.skill)); }
function doSpellStrike(t, spell) {
  const c = state.combat, rk = rankIn(t, 'Spell-Strike'); if (!t || !rk) return false;
  const w = ssWeapon(t); if (!w) { toast(`${t.name} needs a melee weapon in hand.`); return false; }
  const sp = ssSpells(t).find(s => s.name === spell); if (!sp) { toast('Pick an attack Spell.'); return false; }
  const sd = spellDef(sp.name), cost = sp.viaItem ? 0 : parseInt(sd && sd.mana, 10) || 0;
  if (c.active && t.ssUsed === combatKey()) { toast('Spell-Strike is once per fight.'); return false; }
  if (cost > num(t.mp)) { toast(`${t.name} needs ${cost} Mana (has ${t.mp}).`); return false; }
  const quiet = !c.active || c.quiet || !state.tokens.some(m => m.kind === 'mob' && !m.dead && inScene(m) && !m.unaware);
  if (!quiet) { if (c.step !== 3) { toast('In a fight, Spell-Strike takes an Action in Step 4 (Act).'); return false; } if (num(t.actions) < 1) { toast(`${t.name} has no Actions left.`); return false; } t.actions--; }
  t.mp -= cost; t.imbue = { spell: sp.name, rank: sp.rank, itemId: w.id, ss: rk }; if (c.active) t.ssUsed = combatKey();
  log(`✨ ${t.name} channels ${sp.name} into ${w.name} (−${cost} Mana${quiet ? '' : ', 1 Action'}): the next melee hit carries it.`);
  return true;
}
rollCrawlerDamage = (orig => function () {
  const r = state.roll, c = r && tok(r.crawlerId), t = r && r.ctx && tok(r.ctx.targetId), a = r && r.ctx && r.ctx.attack;
  const ok = r && r.kind === 'attack' && SUCCESS_TIERS.includes(r.tier) && !r.damageDone && c && t && a;
  // Spell-Strike: swap in the imbued damage before the roll
  let imb = null;
  if (ok && c.imbue && a.itemId === c.imbue.itemId && num(a.range, 5) <= 10) {
    const sa = spellAttackOf(c, c.imbue.spell, c.imbue.rank);
    if (sa) { const sp = splitDmg(sa.dmg), ex = [c.imbue.ss >= 5 ? '1d6' : '', c.imbue.ss >= 10 ? '1d6' : '', c.imbue.ss >= 15 ? '1d8' : ''].filter(Boolean);
      imb = c.imbue; r.ctx.attack = { ...a, name: `${a.name} + ${c.imbue.spell}`, dmg: [splitDmg(a.dmg).dice, sp.dice, ...ex].filter(Boolean).join('+') + (sp.flat ? `${sp.flat > 0 ? '+' : ''}${sp.flat}` : ''), type: sa.type || a.type }; }
  }
  const hb0 = t && t.hb, res = orig.apply(this, arguments);
  if (imb && r.damageDone) { delete c.imbue; log(`✨ ${c.name}'s Spell-Strike lands: ${imb.spell}${imb.ss >= 5 ? ' + Force' : ''}.`); }
  else if (imb) r.ctx.attack = a;
  if (!ok || !r.damageDone || low(String(a.name)) !== 'skewer') return res;
  // Skewer Rank 10: the line; Rank 15: the finisher
  const rk = num(a.rank), amazing = r.tier === 'Amazing Success' || r.tier === 'Critical Hit';
  if (rk >= 10) {
    const cx = c.x + c.size / 2, cy = c.y + c.size / 2, tx = t.x + t.size / 2, ty = t.y + t.size / 2, L = Math.hypot(tx - cx, ty - cy) || 1, dx = (tx - cx) / L, dy = (ty - cy) / L, hit = [];
    for (let s = .5; s <= 4 && hit.length < 2; s += .25) {
      const px = tx + dx * s, py = ty + dy * s;
      const o = state.tokens.find(q => q !== c && q !== t && !hit.includes(q) && !q.dead && inScene(q) && px >= q.x && px < q.x + q.size && py >= q.y && py < q.y + q.size);
      if (o) { if (!losOK(t, o)) break; hit.push(o); }
    }
    for (const o of hit) { log(`🗡 Skewer runs through to ${o.name}:`); log(applyDamage(o, r.damageTotal, { type: a.type, ap: true })); }
  }
  if (rk >= 15 && amazing && t.kind === 'mob' && !t.dead && !/boss/i.test(t.tier || '') && t.hb < Math.ceil(num(t.hbSlots) * .3)) {
    log(`🗡 Skewer (Rank 15): ${t.name} is under 30% (${t.hb}/${t.hbSlots}) — fatal.`); log(applyDamage(t, 99999, { ap: true, debuff: true }));
    celebrate('SKEWERED!', [`${c.name} finishes ${t.name}`], '#f43f5e');
  }
  return res;
})(rollCrawlerDamage);
// the Spell-Strike box: the GM's Inspect tab and the player's deck
rxHTML = (orig => function (t, deck) {
  const h = orig(t, deck); if (!t || t.kind !== 'crawler' || t.dead || t.dying != null || !rankIn(t, 'Spell-Strike')) return h;
  const c = state.combat, list = ssSpells(t), w = ssWeapon(t);
  if (c.active && !(c.step === 3 || c.quiet)) return h;
  const A = deck ? `data-deck="rx" data-a="rxSpellStrike" data-id="${t.id}"` : `data-act="rxSpellStrike" data-id="${t.id}"`;
  const box = t.imbue ? `<div class="rxBox"><div class="rxH"><b>✨ Spell-Strike ready</b><span class="muted small">${esc(t.imbue.spell)} is in ${esc((itemOf(t, t.imbue.itemId) || {}).name || 'the weapon')}: the next melee hit carries it.</span></div></div>`
    : `<div class="rxBox"><div class="rxH"><b>✨ Spell-Strike</b><span class="muted small">Once per fight · put an attack Spell into ${w ? esc(w.name) : 'a melee weapon in hand'} · pays the Mana${c.active && !c.quiet ? ' · 1 Action' : ' · no Action outside a fight'}</span></div>
      <div class="row"><select data-rx="ssSpell" class="grow">${list.map(s => `<option value="${esc(s.name)}">${esc(s.name)} · ${esc((spellDef(s.name) || {}).mana || '0')} MP</option>`).join('')}</select><button class="sm pri" ${A} ${!w || !list.length || (c.active && t.ssUsed === combatKey()) ? 'disabled' : ''}>Channel</button></div></div>`;
  return h ? h.replace('<div class="rxWrap">', '<div class="rxWrap">' + box) : `<div class="rxWrap">${box}</div>`;
})(rxHTML);
rxParams = (orig => function (el) { const P = orig(el), box = el.closest('.rxBox') || document, s = box.querySelector('[data-rx="ssSpell"]'); if (s) P.ssSpell = s.value; return P; })(rxParams);
act = (orig => function (name, id, el) { if (name === 'rxSpellStrike') { const t = tok(id), P = rxParams(el); return mutate(() => doSpellStrike(t, P.ssSpell)); } return orig.apply(this, arguments); })(act);
handleRequest = (orig => function (m) { if (m && m.kind === 'rx' && m.a === 'rxSpellStrike') { const t = deckClaimOK(m); if (t) mutate(() => doSpellStrike(t, (m.P || {}).ssSpell)); return; } return orig(m); })(handleRequest);

// ----- beef master -----
st = (orig => function (t, k) {
  const v = orig(t, k); if (!t || t.kind !== 'crawler' || (k !== 'str' && k !== 'con')) return v;
  const s = (t.skills || []).find(x => low(x.name) === 'beef master'); if (!s) return v;
  const rk = num(s.rank), p = rk >= 15 ? .4 : rk >= 10 ? .3 : rk >= 5 ? .2 : rk >= 1 ? .1 : 0;
  return v + Math.ceil(v * p);
})(st);
