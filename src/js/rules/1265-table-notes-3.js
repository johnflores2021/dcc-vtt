/* ---------- v.0118: bug notes from the table (12/3, second batch) ---------- */

/* ===== Mobs: 1 Move + 1 Action. Trading the Attack for a second Move means no Attack (p. 81) =====
   An ordinary Mob may declare a move up to its Move and still attack, or up to 2× its Move with no attack.
   (v.0164: plus its 10 ft Steps — Move + 20 ft and attack, or 2 × (Move + 10) with no attack; see mobLegs below.)
   Elites and Bosses: each declaration is one Action, so a declaration that attacks can only move up to its Move. */
const mobMoveFt = m => num(m && m.move, 20) || 20;
// v.0164 (GM ruling, book p. 68 + 271): a Mob's "Move 20+S" means its Move plus a 10 ft Step with each Action, like crawlers.
// An ordinary Mob has 1 Move Action + 1 other Action: Move + Step + the attack's Step and still attack, or two Moves
// (2 × (Move + Step)) with no attack. Fatigued halves the Move; Stiff Legs / Held / Terrified take the Steps away.
function mobLegs(m) {
  const deb = n => (m.debuffs || []).some(x => x.name === n), base = (m.move === 0 || m.move === '0') ? 0 : mobMoveFt(m);
  const mv = deb('Fatigued') ? Math.floor(base / 2) : base, stp = base && !['Stiff Legs', 'Held', 'Terrified'].some(deb) ? 10 : 0;
  return { mv, stp, atk: mv + 2 * stp, run: 2 * (mv + stp) };
}
function mobMoveWhy(m, d, ft, attacking) {
  const mv = mobMoveFt(m), two = m.tier === 'mob' && !attacking;
  if (m.tier !== 'mob') { // v.0154 (table ruling): Elites and Bosses — each Action is a Move or an attack, with a free 10 ft Step alongside either
    if (attacking) return ft <= 10 ? '' : `${m.name} can take a 10 ft Step and attack in one Action (a Move is its own Action). That path is ${ft} ft.`;
    return ft <= mv + 10 ? '' : `${m.name} can move at most ${mv + 10} ft in one Action (its Move + a 10 ft Step). That path is ${ft} ft.`;
  }
  const L = mobLegs(m);
  if (ft <= L.atk) return '';
  if (two && ft <= L.run) return '';
  if (attacking) return `${m.name} can move ${L.atk} ft and still attack (Move ${L.mv}${L.stp ? ` + a ${L.stp} ft Step with each Action` : ''}). Moving ${ft} ft uses both its Actions on Moves, so it can't attack (p. 81).`;
  return `${m.name} can move at most ${L.run} ft (two Moves${L.stp ? ', each with its Step' : ''}, no attack). That path is ${ft} ft.`;
}
mobMoveOK = (orig => function (mob, d, p) {
  if (!orig(mob, d, p)) return false;
  const why = mobMoveWhy(mob, d, num(d.moveFt), d.atkIdx >= 0); if (why) { toast(why); delete d.moveFt; return false; }
  return true;
})(mobMoveOK);
declareAttack = (orig => function (m, atkIdx, targetId) {
  const d = declsOf(m.id).filter(x => !x.resolved).find(x => x.atkIdx < 0);
  if (d && d.moveTo && num(d.moveFt) > (m.tier === 'mob' ? mobLegs(m).atk : 10)) { toast(mobMoveWhy(m, d, num(d.moveFt), true)); return null; }
  return orig.apply(this, arguments);
})(declareAttack);

/* ===== Damage lands as each Mob's attack does (p. 82: the GM applies it in Step 3) =====
   Kept back for a decision only when someone could still change it: a Near Miss Evade an ally could Intervene on,
   or a hit an ally could Catch. Those wait in the Resolve panel as before. Undo still takes it all back. */
function holdForWindow(p, tg) {
  const ev = state.evades[`${p.declId}:${tg.id}`];
  if (ev && ev.tier === 'Near Miss' && state.tokens.some(x => x.kind === 'crawler' && x.id !== tg.id && !x.dead && x.dying == null && inScene(x) && num(x.actions) > 0)) return true;
  try { if (catchersFor(p, tg).length) return true; } catch (e) {}
  return false;
}
function autoApply(declIds) {
  for (const p of state.pending) if (declIds.includes(p.declId)) for (const tg of p.targets) if (!tg.applied && !holdForWindow(p, tg)) applyPendingTarget(p, tg, 'auto');
}
resolveSlotRun = (orig => function (slot, quiet) { const r = orig.apply(this, arguments); if (!quiet && slot && slot.calls) autoApply(slot.calls.map(c => c.declId)); return r; })(resolveSlotRun);
resolveAll = (orig => function () { const r = orig.apply(this, arguments); if (!IS_PLAYER && !state.resolveQ) autoApply(state.decls.map(d => d.id)); return r; })(resolveAll); // no animation: right away

/* ===== AI Favor from wimpy attacks (p. 175, 202): "AI Favor: X" on a weapon Skill or Spell is earned when that attack
   is the majority of your attacks in a combat of 3+ rounds. Counted per crawler; awarded when the GM ends combat. ===== */
function favorOf(k) {
  if (!k || !k.name) return 0;
  const n = String(k.name).replace(/\s*\((spell|untrained|swap to [^)]*)\)\s*/ig, '').trim();
  const d = /\(spell\)/i.test(k.name) ? spellDef(n) : (skillDef(n) || spellDef(n));
  const m = /^\s*(\d+)/.exec(String((d && d.fav) || '')); return m ? +m[1] : 0;
}
startRoll = (orig => function (opts) {
  const err = orig.apply(this, arguments);
  if (!err && opts && opts.kind === 'attack' && state.combat.active && opts.ctx && opts.ctx.attack) {
    const c = tok(opts.crawlerId);
    if (c && c.kind === 'crawler') { const nm = String(opts.ctx.attack.name || '').replace(/\s*\(swap to [^)]*\)/i, ''); c.atkTally = c.atkTally || {}; c.atkTally[nm] = num(c.atkTally[nm]) + 1; c.atkFav = c.atkFav || {}; c.atkFav[nm] = favorOf(opts.ctx.attack); }
  }
  return err;
})(startRoll);
startCombat = (orig => function () { state.tokens.forEach(t => { delete t.atkTally; delete t.atkFav; }); return orig.apply(this, arguments); })(startCombat);
act = (orig => function (name) {
  if (name === 'endCombat' && state.combat.active) {
    const rounds = num(state.combat.round), wins = [];
    for (const t of state.tokens) {
      if (t.kind !== 'crawler' || !t.atkTally) continue;
      const tot = Object.values(t.atkTally).reduce((a, b) => a + b, 0), [best, n] = Object.entries(t.atkTally).sort((a, b) => b[1] - a[1])[0] || [];
      const fav = best ? num((t.atkFav || {})[best]) : 0;
      if (rounds >= 3 && fav > 0 && n * 2 > tot) wins.push([t, best, fav, n, tot]);
      delete t.atkTally; delete t.atkFav;
    }
    if (wins.length) mutate(() => { for (const [t, best, fav, n, tot] of wins) { t.favor = num(t.favor) + fav; log(`★ ${t.name} gains ${fav} AI Favor: ${best} was ${n} of their ${tot} attacks (a wimpy attack, AI Favor ${fav}, in a ${rounds}-round fight).`); } });
  }
  return orig.apply(this, arguments);
})(act);

/* ===== Not on the Hotlist = Retrieve first (p. 84, 86): casting a Spell that isn't on your Hotlist costs 2 Actions
   (Retrieve it to the Hotlist, then cast). The player is told why, and asked, before anything is spent. ===== */
function spellOffHotlist(c, k) {
  if (!c || !k || !/\(spell\)$/i.test(k.name || '')) return '';
  const n = k.name.replace(/\s*\(spell\)$/i, '');
  const on = (c.hotbar || []).some(x => x && x.type === 'spell' && low(x.ref) === low(n) && (k.viaItem ? x.item === k.itemId : !x.item || !effectiveSpells(c).some(s => !s.viaItem && low(s.name) === low(n))));
  return on ? '' : n;
}
function retrieveAsk(c, n, ask) { // true = go ahead (2 Actions)
  if (!state.combat.active) return true; // out of combat it's free
  if (num(c.actions) < 2) { alert(`${n} isn't on ${c.name}'s Hotlist.\n\nCasting it takes 2 Actions: Retrieve it to the Hotlist (1), then cast (1). ${c.name} has ${c.actions} left.`); return false; }
  if (!(c.hotbar || []).some(x => !x)) { alert(`${n} isn't on ${c.name}'s Hotlist, and the Hotlist is full. Clear a slot first.`); return false; }
  return !ask || confirm(`${n} isn't on ${c.name}'s Hotlist.\n\nRetrieve it (1 Action) and cast it (1 Action) = 2 Actions. ${c.name} has ${c.actions}.\n\nGo ahead?`);
}
let fromDeckReq = false;
handleRequest = (orig => function (m) { fromDeckReq = !!(m && m.kind === 'deckAtk'); try { return orig(m); } finally { fromDeckReq = false; } })(handleRequest);
act = (orig => function (name, id, el) {
  if (name === 'inspAttack' && !IS_PLAYER) {
    const c = tok(id), k = c && crawlerAttacks(c)[num(el && el.dataset && el.dataset.k)], n = spellOffHotlist(c, k);
    if (n) {
      if (fromDeckReq) { if (state.combat.active && num(c.actions) < 2) { deckNote(c, `${n} isn't on your Hotlist: Retrieve + cast = 2 Actions, and you have ${c.actions}.`); commit(); return; } }
      else if (!retrieveAsk(c, n, true)) return;
      let ok = true; mutate(() => { if (toHotbar(c, k.viaItem ? { type: 'spell', ref: n, item: k.itemId } : { type: 'spell', ref: n }) === false) { ok = false; return false; } });
      if (!ok) return;
    }
  }
  return orig.apply(this, arguments);
})(act);
if (IS_DECK) { // the deck asks its player first (and explains when there aren't enough Actions)
  const g = deckSend; deckSend = function (kind, extra) {
    if (kind === 'deckAtk') { const c = tok(deckClaim()), k = c && crawlerAttacks(c)[num(extra && extra.k)], n = spellOffHotlist(c, k); if (n && !retrieveAsk(c, n, true)) { renderDeck(); return; } }
    return g.apply(this, arguments);
  };
}

/* ===== Shield Block (Str, Interrupt, p. 198) =====
   Wielding a shield, in Step 2: 1 Action, one Shield Block Check per physical Attack aimed at you (not Area attacks;
   Rank 5+: Spells and magical damage too) vs the Mob's to-hit. Success: half the damage, before DR. It still counts as a hit
   (Debuffs still land). Major Fail: the shield loses 1 DR; Critical Fail: 2. */
const PHYSICAL = /bludgeon|pierc|slash/i;
const shieldOf = t => heldItems(t).find(i => i.shield);
function blockable(t) {
  const rk = rankOf(t, 'Shield Block');
  return incomingFor(t).filter(x => x.zone === 'single').filter(x => { const m = tok(x.d.mobId), a = m && m.attacks[x.d.atkIdx]; return a && (PHYSICAL.test(a.type || '') || rk >= 5); })
    .filter(x => !(state.blocks || {})[`${x.d.id}:${t.id}`]);
}
function doShieldBlock(t) {
  if (!t || !reactPhase() || t.dead || t.dying != null) return false;
  if (!shieldOf(t)) { toast(`${t.name} isn't holding a shield.`); return false; }
  const list = blockable(t); if (!list.length) { toast('Nothing to block: Shield Block works on physical single-target attacks (Rank 5: Spells too).'); return false; }
  if (num(t.actions) < 1) { toast(`${t.name} has no Actions left.`); return false; }
  t.actions--; state.blocks = state.blocks || {};
  const rk = rankOf(t, 'Shield Block'), sh = shieldOf(t), mod = rk + statMod(st(t, 'str')) + num((sh.skillMods || {})['Shield Block']);
  for (const x of list) {
    const m = tok(x.d.mobId), a = m.attacks[x.d.atkIdx], r = throwD20(rk ? 'normal' : 'dis'), total = r.kept + mod, dc = atkDC(m, a), tier = tierOf(r.kept, total, dc);
    state.blocks[`${x.d.id}:${t.id}`] = { tier, total, dc };
    log(`🛡 ${t.name} Shield Blocks ${poss(m.name)} ${a.name}: d20 ${r.kept}${r.dice.length > 1 ? ` (${r.dice.join('/')})` : ''} +${mod} = ${total} vs ${dc} → ${tier}${SUCCESS_TIERS.includes(tier) ? ' (half damage)' : ''}`);
    if (tier === 'Major Fail' || tier === 'Critical Fail') { const k = tier === 'Major Fail' ? 1 : 2; sh.mods = sh.mods || {}; sh.mods.dr = num(sh.mods.dr) - k; sh.shieldHits = num(sh.shieldHits) + k; log(`🛡 ${sh.name} takes a beating: −${k} DR (Repair fixes it).`); }
  }
  return true;
}
outcomeFor = (orig => function (p, tg) {
  const o = orig(p, tg), b = (state.blocks || {})[`${p.declId}:${tg.id}`];
  if (b && SUCCESS_TIERS.includes(b.tier) && tg.zone === 'single' && o.amount > 0) { o.amount = Math.floor(o.amount / 2); o.why = `${o.why || ''} · Shield Block (half)`; }
  return o;
})(outcomeFor);
newRoundState = (orig => function () { state.blocks = {}; return orig.apply(this, arguments); })(newRoundState);
rxHTML = (orig => function (t, deck) {
  const h = orig(t, deck); if (!t || t.kind !== 'crawler' || !reactPhase() || t.dead || t.dying != null || !shieldOf(t)) return h;
  const list = blockable(t); if (!list.length) return h;
  const rk = rankOf(t, 'Shield Block'), A = deck ? `data-deck="rx" data-a="rxShield" data-id="${t.id}"` : `data-act="rxShield" data-id="${t.id}"`;
  const box = `<div class="rxBox"><div class="rxH"><b data-tip="k:Shield Block">🛡 Shield Block</b><span class="muted small">Interrupt · 1 Action · ${rk ? `Rank ${rk}` : 'untrained (Disadvantage)'} · Str · one roll per attack: ${list.map(x => esc((tok(x.d.mobId) || {}).name || '') + ' ' + esc(x.d.attackName || '')).join(', ')} · success = half damage before DR</span></div>
    <div class="row"><span class="grow"></span><button class="sm pri" ${A} ${num(t.actions) < 1 || (state.roll && !state.roll.revealed) ? 'disabled' : ''}>Block</button></div></div>`;
  return h ? h.replace('<div class="rxWrap">', '<div class="rxWrap">' + box) : `<div class="rxWrap">${box}</div>`;
})(rxHTML);
act = (orig => function (name, id) { if (name === 'rxShield') { const t = tok(id); return mutate(() => doShieldBlock(t)); } return orig.apply(this, arguments); })(act);
handleRequest = (orig => function (m) { if (m && m.kind === 'rx' && m.a === 'rxShield') { const t = deckClaimOK(m); if (t) mutate(() => doShieldBlock(t)); return; } return orig(m); })(handleRequest);
