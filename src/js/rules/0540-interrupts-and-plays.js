/* ---------- Interrupts (Step 2) and Call a Play (Step 4): Taunt, Catcher, Heal, First Aid (Core Rulebook p. 81, 83, 200) ---------- */
const poss = n => /s$/i.test(n) ? `${n}'` : `${n}'s`;
const rankOf = (t, n) => num((effectiveSkills(t).find(x => low(x.name) === low(n)) || {}).rank);
const canReact = t => !!t && t.kind === 'crawler' && !t.dead && t.dying == null;
const intOppDC = m => 10 + statMod(st(m, 'int')) + F();             // Int-Opposed vs a Mob: 10 + its Int Mod + Floor
const tierDegrees = tier => ({ 'Standard Success': 1, 'Amazing Success': 2, 'Critical Hit': 3 })[tier] || 0;
const reactPhase = () => state.combat.active && state.combat.round > 0 && state.combat.step === 1;
const actPhase = () => !state.combat.active || state.combat.round === 0 || state.combat.step === 3;
const spendAction = (t, what) => { if (!state.combat.active) return true; if (t.actions < 1) { toast(`${t.name} has no Actions left for ${what}.`); return false; } t.actions--; return true; };

// ----- Taunt (Cha, Interrupt): Int-Opposed vs the Mob; each degree of Success pulls one declared attack onto you
function tauntRange(t) { return rankOf(t, 'Taunt') >= 10 ? 60 : 30; }
function tauntable(t) {
  return state.decls.filter(d => !d.resolved && d.atkIdx >= 0 && !d.areaSpec && d.targetId && d.targetId !== t.id && !swarmOn(tok(d.mobId)))
    .filter(d => { const m = mobPosForDecl(d); return m && distFt(m, t) <= tauntRange(t); });
}
function doTaunt(t, declIds) {
  if (!reactPhase()) { toast('Taunt is an Interrupt: use it in Step 2 (React).'); return false; }
  if (!canReact(t)) { toast(`${t.name} can't act.`); return false; }
  if (state.roll && !state.roll.revealed) { toast('Finish the open roll first.'); return false; }
  const pool = tauntable(t), picks = (declIds || []).map(id => pool.find(d => d.id === id)).filter(Boolean);
  if (!picks.length) { toast('Pick at least one attack to Taunt.'); return false; }
  if (!spendAction(t, 'Taunt')) return false;
  const rank = rankOf(t, 'Taunt'), dc = Math.max(...picks.map(d => intOppDC(tok(d.mobId)))), cha = statMod(st(t, 'cha'));
  const err = startRoll({ crawlerId: t.id, label: 'Taunt', kind: 'check', dc, mod: rank + cha, modText: `Cha +${cha} · Rank ${rank}${rank ? '' : ' (untrained)'} · Int-Opposed`,
    modes: rank ? [] : ['dis'], ctx: { taunt: picks.map(d => d.id) } });
  if (err) { toast(err); return false; }
  log(`${t.name} Taunts (1 Action): wants ${picks.map(d => `${poss(tok(d.mobId).name)} ${d.attackName || 'attack'}`).join(', ')}.`);
}
function applyTaunt(r) {
  if (!r || !r.revealed || !r.ctx || !r.ctx.taunt || r.ctx.tauntDone) return;
  const t = tok(r.crawlerId); if (!t) return;
  const n = tierDegrees(r.tier);
  if (!n) { if (!r.ctx.tauntFailLogged) { r.ctx.tauntFailLogged = true; log(`${t.name}'s Taunt fails (${r.tier}) — the Mobs ignore it.${r.tier === 'Near Miss' ? ' An ally may still Intervene.' : ''}`); } return; }
  r.ctx.tauntDone = true;
  const rank = rankOf(t, 'Taunt'), pulled = [];
  for (const id of r.ctx.taunt.slice(0, n)) {
    const d = state.decls.find(x => x.id === id); if (!d || d.resolved) continue;
    const was = d.targetId; delete state.evades[`${d.id}:${was}`];
    d.targetId = t.id; d.tauntedBy = t.id; d.tauntedFrom = was; pulled.push(d);
    const m = tok(d.mobId), a = m && m.attacks[d.atkIdx];
    if (rank >= 5 && a) { // Rank 5: a free Evade Check against each Taunted Attack (Rank 15: with Advantage)
      const woozy = t.debuffs.some(x => x.name === 'Woozy'), fx = debuffEffects(t), mod = (woozy ? 0 : statMod(st(t, 'dex'))) + gearMod(t, 'evade') + fx.pen + tacticsBonus(t, 'evade');
      const mode = combineModes([rank >= 15 ? 'adv' : 'normal', fx.dis ? 'dis' : 'normal']), x = throwD20(mode), dc = atkDC(m, a);
      state.evades[`${d.id}:${t.id}`] = { tier: tierOf(x.kept, x.kept + mod, dc), total: x.kept + mod, dc, nat: x.kept, dice: x.dice, mod, crawlerId: t.id, rerolled: false,
        free: true, tauntFree: true, declId: d.id, label: `${m.name}: ${a.name} (taunted)` };
    }
  }
  log(`${t.name}'s Taunt works (${r.tier}): ${pulled.map(d => `${tok(d.mobId).name} now attacks ${t.name} instead of ${(tok(d.tauntedFrom) || {}).name || '?'}`).join('; ')}.` +
    (rank >= 5 ? ` Free Evade${pulled.length > 1 ? 's' : ''} rolled and locked in.` : ' Spend an Action to Evade if you want.'));
}

// ----- Catcher (Passive, Interrupt): take a direct hit for an adjacent ally (10 ft Step allowed), no Evade; +5 DR per 5 Ranks
function catchersFor(p, tg) {
  const ally = tok(tg.id); if (!ally || ally.kind !== 'crawler' || tg.zone !== 'single' || tg.applied || tg.catcher) return [];
  if (outcomeFor(p, tg).amount <= 0) return [];
  return state.tokens.filter(c => c.kind === 'crawler' && c.id !== ally.id && canReact(c) && rankOf(c, 'Catcher') >= 1 && (!state.combat.active || c.actions > 0) && distFt(c, ally) <= 15);
}
function stepNextTo(c, ally) { // the 10 ft Step: the nearest free square next to the ally, within 2 squares of the catcher
  if (distFt(c, ally) <= 5) return true;
  let best = null;
  for (let x = ally.x - c.size; x <= ally.x + ally.size; x++) for (let y = ally.y - c.size; y <= ally.y + ally.size; y++) {
    if (x < 0 || y < 0) continue;
    const spot = { ...c, x, y };
    if (distFt(spot, ally) > 5 || Math.max(Math.abs(x - c.x), Math.abs(y - c.y)) > 2) continue;
    if (state.tokens.some(o => o.id !== c.id && inScene(o) && !o.dead && x < o.x + o.size && x + c.size > o.x && y < o.y + o.size && y + c.size > o.y)) continue;
    const dd = Math.abs(x - c.x) + Math.abs(y - c.y); if (!best || dd < best.dd) best = { x, y, dd };
  }
  if (!best) return false; c.x = best.x; c.y = best.y; return true;
}
function doCatch(pi, ti, catcherId) {
  const p = state.pending[pi], tg = p && p.targets[ti], c = tok(catcherId), ally = tg && tok(tg.id);
  if (!p || !tg || !c || !ally) return false;
  if (!catchersFor(p, tg).includes(c)) { toast(`${c.name} can't catch that hit (needs Catcher, an Action, and to be within a 10 ft Step of ${ally.name}).`); return false; }
  const moved = distFt(c, ally) > 5;
  if (!stepNextTo(c, ally)) { toast(`No free square next to ${ally.name} within ${c.name}'s 10 ft Step.`); return false; }
  if (state.combat.active) c.actions--;
  tg.catcher = c.id;
  log(`🧤 ${c.name} ${moved ? 'Steps in and ' : ''}catches ${p.label} for ${ally.name} (1 Action).`);
  pushVfx(c, c, { type: 'shield', color: '#38bdf8' });
}
function applyCaught(p, tg) { // the catcher takes the full hit: no Evade; Rank 5/10/15 = +5/+10/+15 DR
  const c = tok(tg.catcher); if (!c) return false;
  const r = rankOf(c, 'Catcher'), dr = r >= 15 ? 15 : r >= 10 ? 10 : r >= 5 ? 5 : 0;
  log(applyDamage(c, p.total, { type: p.type, ap: p.ap, drBonus: dr }) + (dr ? ` (Catcher +${dr} DR)` : '') + (r >= 15 ? ' Catcher Rank 15: ignores the attack\'s Debuffs.' : ''));
  tg.applied = true; return true;
}

// ----- Heal (Interrupt in Step 2, or a normal Action in Step 4): a healing Spell or Hotlist item
const isHealSpell = n => { const d = spellDef(n); return !!d && /\bheal\b/i.test(`${d.type} ${n}`); };
const isHealItem = it => { if (!it) return false; const s = `${it.name} ${it.notes || ''}`; return /heal|health|bandage|salve|medkit|first.?aid/i.test(s) || (/potion/i.test(s) && !/mana/i.test(s)); };
function healSources(t) {
  return (t.hotbar || []).map((h, i) => ({ h, i })).filter(({ h }) => h && (h.type === 'spell' ? isHealSpell(h.ref) : isHealItem(itemOf(t, h.ref))))
    .map(({ h, i }) => { const it = h.type === 'item' ? itemOf(t, h.ref) : null, d = h.type === 'spell' ? spellDef(h.ref) : null;
      return { i, name: it ? it.name : h.ref, spell: h.type === 'spell', mana: d && !h.item ? parseInt(d.mana, 10) || 0 : 0, self: d ? /\bself\b/i.test(`${h.ref} ${d.rng}`) : false }; });
}
function healAmount(caster, target, text, rank) { // reads "heal 2 Health Bar slots", "1d4 Health Bar slots", "back to 100%", "equal to your Cha Mod", "Rank damage die"
  const s = String(text || '');
  if (/100\s*%|fully|full health/i.test(s)) return { n: target.hbSlots, how: 'to full' };
  if (/Cha(risma)? Mod/i.test(s)) return { n: statMod(st(caster, 'cha')), how: 'Cha Mod' };
  if (/rank (damage )?die/i.test(s)) { const r = rollExpr(rankDie(rank) || '1'); return { n: r ? r.total : 1, how: `Rank die ${rankDie(rank)}` }; }
  const m = s.match(/(\d+d\d+(?:\s*[+-]\s*\d+)?|\d+)\s*(?:health bar\s*)?(?:slots?|pips?)/i);
  if (m) { if (/d/.test(m[1])) { const r = rollExpr(m[1].replace(/\s+/g, '')); return { n: r ? r.total : 0, how: `${m[1]} = ${r ? r.total : 0}` }; } return { n: +m[1], how: m[1] }; }
  return null;
}
function doHeal(t, slot, targetId) {
  const src = healSources(t).find(s => s.i === num(slot)), target = tok(targetId) || t;
  if (!src) { toast('Put a healing Spell or item on the Hotlist first.'); return false; }
  if (!canReact(t)) { toast(`${t.name} can't act.`); return false; }
  if (state.combat.active && state.combat.round > 0 && ![1, 3].includes(state.combat.step)) { toast('Heal as an Interrupt in Step 2, or as an Action in Step 4.'); return false; }
  const h = t.hotbar[src.i], d = h.type === 'spell' ? spellDef(h.ref) : null, it = h.type === 'item' ? itemOf(t, h.ref) : null;
  if (src.self && target.id !== t.id) { toast(`${src.name} only works on ${t.name} (Self Only).`); return false; }
  if (d) { // the Spell's own range and limits (p. 202+)
    const ft = parseInt(d.rng, 10), lim = String(d.lim || '');
    if (ft && target.id !== t.id && distFt(t, target) > ft) { toast(`${target.name} is out of range for ${d.n} (${d.rng}).`); return false; }
    if (/can.t cast this spell on yourself/i.test(lim) && target.id === t.id) { toast(`${d.n} can't target the caster.`); return false; }
    if (/only be cast on\s*pets/i.test(lim) && !target.petName) { toast(`${d.n} only works on pets and minions.`); return false; }
    if (/not an interrupt/i.test(lim) && reactPhase()) { toast(`${d.n} isn't an Interrupt: cast it in Step 4.`); return false; }
  }
  const sp = d ? (effectiveSpells(t).find(x => x.name === h.ref && (h.item ? x.itemId === h.item : !x.viaItem)) || (!h.item ? effectiveSpells(t).find(x => x.name === h.ref) : null)) : null, text = d ? d.r1 : `${it.name} ${it.notes || ''}`;
  const mp = t.mp, acts = t.actions;
  if (useHotbar(t, src.i) === false || (d && !(sp && sp.viaItem) && t.mp === mp && num(sp && d.mana) > 0) || (state.combat.active && t.actions === acts)) return false;
  const amt = healAmount(t, target, text, sp ? sp.rank : 1);
  if (!amt) { log(`${t.name} uses ${src.name} on ${target.name}: apply the healing by hand (couldn't read an amount).`); return; }
  log(`${src.name} → ${target.name}: heals ${amt.n} (${amt.how})${reactPhase() ? ' — Interrupt, lands before the Mobs\' damage' : ''}.`);
  log(heal(target, amt.n));
}
function doFirstAid(t, targetId) { // Make a Check: Unopposed First Aid; Success heals 1 slot, +1 per higher degree; once per patient between rests
  const target = tok(targetId) || t;
  if (!actPhase()) { toast('First Aid is a Make a Check Action: use it in Step 4 (Act).'); return false; }
  if (!canReact(t)) { toast(`${t.name} can't act.`); return false; }
  if (state.roll && !state.roll.revealed) { toast('Finish the open roll first.'); return false; }
  if (target.firstAided) { toast(`${target.name} already had First Aid. They need a Short or Long Rest first.`); return false; }
  if (distFt(t, target) > 5) { toast(`${target.name} has to be next to ${t.name}.`); return false; }
  if (!spendAction(t, 'First Aid')) return false;
  const rank = rankOf(t, 'First Aid'), im = statMod(st(t, 'int'));
  const err = startRoll({ crawlerId: t.id, label: `First Aid on ${target.name}`, kind: 'check', dc: 10 + 2 * F(), mod: rank + im, modText: `Int +${im} · Rank ${rank}${rank ? '' : ' (untrained)'}`, modes: rank ? [] : ['dis'], ctx: { firstAid: target.id } });
  if (err) { toast(err); return false; }
}
function applyFirstAid(r) {
  if (!r || !r.revealed || !r.ctx || !r.ctx.firstAid || r.ctx.aidDone) return;
  const n = tierDegrees(r.tier); if (!n) return;
  const c = tok(r.crawlerId), p = tok(r.ctx.firstAid); if (!c || !p) return;
  r.ctx.aidDone = true; p.firstAided = true;
  const slots = n + (rankOf(c, 'First Aid') >= 15 ? 1 : 0);
  log(`🩹 First Aid (${r.tier}): ${heal(p, slots)}`);
}

// ----- Call a Play (Step 4, 1 Action, no Skill Check): roll 2d6 keep the higher; it boosts the ally's matching Check, or their damage if they'd have hit anyway
function doCallPlay(t, allyId, targetId) {
  const ally = tok(allyId), mob = tok(targetId);
  if (!actPhase()) { toast('Call a Play is an Action: use it in Step 4 (Act).'); return false; }
  if (!canReact(t)) { toast(`${t.name} can't act.`); return false; }
  if (!ally || ally.id === t.id || ally.kind !== 'crawler') { toast('Pick an ally to call the play for.'); return false; }
  if (!spendAction(t, 'Call a Play')) return false;
  const sides = rankOf(t, 'Tactics') >= 10 && (state.combat.tacticsUsed || []).includes(t.id) ? 10 : 6; // Tactics Rank 10
  const a = 1 + Math.floor(Math.random() * sides), b = 1 + Math.floor(Math.random() * sides), bonus = Math.max(a, b);
  state.plays = (state.plays || []).filter(p => !(p.by === t.id && p.ally === ally.id));
  state.plays.push({ id: uid(), by: t.id, ally: ally.id, targetId: mob ? mob.id : null, bonus, round: state.combat.round });
  log(`📣 ${t.name} Calls a Play: ${ally.name} ${mob ? `attacks ${mob.name}` : 'makes a Check'} — 2d${sides} [${a}, ${b}] keep ${bonus}.`);
}
function playFor(r) {
  if (!r || !state.plays || !state.plays.length) return null;
  return state.plays.find(p => p.ally === r.crawlerId && (p.targetId ? r.kind === 'attack' && r.ctx && r.ctx.targetId === p.targetId : r.kind === 'check' || r.kind === 'attack'));
}
function applyPlay(r) {
  if (!r || !r.revealed || r.playUsed || r.kind === 'stat' || r.kind === 'evade' || r.batch) return;
  const p = playFor(r); if (!p) return;
  r.playUsed = true; state.plays = state.plays.filter(x => x !== p);
  const caller = tok(p.by), who = caller ? caller.name : 'An ally';
  if (SUCCESS_TIERS.includes(r.tier)) { r.playDmg = p.bonus; log(`📣 ${who}'s Called Play: already a hit, so +${p.bonus} goes on the damage.`); return; }
  const before = r.tier; r.total += p.bonus; r.tier = tierOf(r.nat, r.total, r.dc);
  r.intervene.push({ helperId: p.by, v: p.bonus, play: true });
  log(`📣 ${who}'s Called Play: +${p.bonus} → ${r.total}. ${before === r.tier ? r.tier : before + ' → ' + r.tier}`);
  applyTaunt(r); applyFirstAid(r);
}
// hooks: Taunt, First Aid and Called Plays settle when a roll is revealed or Intervened
revealRoll = (orig => function () { const res = orig(); const r = state.roll; applyPlay(r); applyTaunt(r); applyFirstAid(r); return res; })(revealRoll);
interveneRoll = (orig => function (h) { const res = orig(h); const r = state.roll; applyTaunt(r); applyFirstAid(r); return res; })(interveneRoll);
cleanUp = (orig => function () { orig(); state.plays = (state.plays || []).filter(p => p.round >= state.combat.round); })(cleanUp);
applyPendingTarget = (orig => function (p, tg, mode) { if (tg && tg.catcher && !tg.applied) return applyCaught(p, tg); return orig(p, tg, mode); })(applyPendingTarget);

// ----- The reaction panel: same buttons on the GM's Inspect tab and on the player's own deck
const rxOpen = new Set(); // which crawlers have the support-actions drawer open (kept across re-renders)
document.addEventListener('toggle', e => { const d = e.target; if (d && d.dataset && d.dataset.rxmore) { if (d.open) rxOpen.add(d.dataset.rxmore); else rxOpen.delete(d.dataset.rxmore); } }, true);
function rxHTML(t, deck) {
  const c = state.combat; if (t.kind !== 'crawler' || t.dead) return '';
  const A = (kind, extra = '') => deck ? `data-deck="rx" data-a="${kind}" data-id="${t.id}" ${extra}` : `data-act="${kind}" data-id="${t.id}" ${extra}`;
  const busy = state.roll && !state.roll.revealed, down = t.dying != null, out = [];
  const allies = state.tokens.filter(x => x.kind === 'crawler' && !x.dead && inScene(x));
  if (reactPhase() && !down) {
    const tl = tauntable(t), tr = rankOf(t, 'Taunt');
    if (tl.length) out.push(`<div class="rxBox"><div class="rxH"><b data-tip="k:Taunt">📢 Taunt</b><span class="muted small">Interrupt · 1 Action · ${tr ? `Rank ${tr}` : 'untrained (Disadvantage)'} · ${tauntRange(t)} ft · Int-Opposed</span></div>
      ${tl.map(d => { const m = tok(d.mobId), v = tok(d.targetId); return `<label class="rxPick"><input type="checkbox" data-rx="taunt" value="${d.id}"> ${esc(poss(m.name))} <b>${esc(d.attackName || 'attack')}</b> on ${esc(v ? v.name : '?')} ${deck ? '' : `<span class="muted">· DC ${intOppDC(m)}</span>`}</label>`; }).join('')}
      <div class="row"><span class="muted small grow">Tick in order of priority. Success pulls 1, Amazing 2, Critical 3.${tr >= 5 ? ' Rank 5: free Evade vs each.' : ''}</span><button class="sm pri" ${A('rxTaunt')} ${busy || t.actions < 1 ? 'disabled' : ''}>Taunt</button></div></div>`);
  }
  const hs = healSources(t), healOK = !down && (!c.active || c.round === 0 || c.step === 1 || c.step === 3), supAt = out.length, sup = [], supN = [];
  if (hs.length && healOK) supN.push('Heal'), sup.push(`<div class="rxBox"><div class="rxH"><b>💚 Heal</b><span class="muted small">${reactPhase() ? 'Interrupt · lands before the Mobs hit' : 'Cast a Spell / Use a Hotlist item'} · 1 Action</span></div>
    <div class="row"><select data-rx="healSrc" class="grow" onchange="const o=this.selectedOptions[0],t=this.parentNode.querySelector('[data-rx=healTgt]');if(t)t.style.display=o&&o.dataset.self==='1'?'none':''">${hs.map(s => `<option value="${s.i}" data-self="${s.self || allies.length < 2 ? 1 : 0}">${esc(s.name)}${s.spell ? ` (${s.mana} MP${s.self ? ', self only' : ''})` : ''}</option>`).join('')}</select>
      <select data-rx="healTgt" style="${hs[0] && (hs[0].self || allies.length < 2) ? 'display:none' : ''}">${allies.map(x => `<option value="${x.id}" ${x.id === t.id ? 'selected' : ''}>${esc(x.name)} ${x.hb}/${x.hbSlots}${x.dying != null ? ' · Dying' : ''}</option>`).join('')}</select>
      <button class="sm pri" ${A('rxHeal')} ${t.actions < 1 && c.active ? 'disabled' : ''}>Heal</button></div></div>`);
  if (actPhase() && !down && c.active) {
    const near = allies.filter(x => distFt(t, x) <= 5 && !x.firstAided && x.hb < x.hbSlots);
    if (near.length) supN.push('First Aid'), sup.push(`<div class="rxBox"><div class="rxH"><b data-tip="k:First Aid">🩹 First Aid</b><span class="muted small">Make a Check · 1 Action · Unopposed DC ${10 + 2 * F()} · once per patient per rest</span></div>
      <div class="row"><select data-rx="faTgt" class="grow">${near.map(x => `<option value="${x.id}">${esc(x.name)} ${x.hb}/${x.hbSlots}${x.dying != null ? ' · Dying' : ''}</option>`).join('')}</select><button class="sm pri" ${A('rxFirstAid')} ${busy || t.actions < 1 ? 'disabled' : ''}>Treat</button></div></div>`);
    const mates = allies.filter(x => x.id !== t.id && x.dying == null), foes = state.tokens.filter(x => x.kind === 'mob' && !x.dead && inScene(x) && !(deck && x.hidden));
    if (mates.length) supN.push('Call a Play'), sup.push(`<div class="rxBox"><div class="rxH"><b>📣 Call a Play</b><span class="muted small">1 Action · 2d6 keep the higher · goes to the ally's next matching roll this round</span></div>
      <div class="row"><select data-rx="playAlly">${mates.map(x => `<option value="${x.id}">${esc(x.name)}</option>`).join('')}</select>
        <select data-rx="playTgt" class="grow"><option value="">makes any Check / attack</option>${foes.map(x => `<option value="${x.id}">attacks ${esc(x.name)}</option>`).join('')}</select>
        <button class="sm pri" ${A('rxPlay')} ${t.actions < 1 ? 'disabled' : ''}>Call it</button></div></div>`);
  }
  // catches available right now (Step 3), and plays waiting for this crawler
  if (deck && c.active && c.step === 2 && !down) state.pending.forEach((p, pi) => p.targets.forEach((tg, ti) => {
    if (catchersFor(p, tg).includes(t)) out.push(`<div class="rxBox catch"><div class="rxH"><b data-tip="k:Catcher">🧤 Catch</b><span class="muted small">${esc(p.label)} is about to hit ${esc(tok(tg.id).name)} for ${outcomeFor(p, tg).amount}</span></div>
      <div class="row"><span class="muted small grow">Step in and take it: no Evade${rankOf(t, 'Catcher') >= 5 ? `, +${Math.min(15, Math.floor(rankOf(t, 'Catcher') / 5) * 5)} DR` : ''} · 1 Action</span><button class="sm pri" ${A('rxCatch', `data-k="${pi}|${ti}"`)}>Catch it</button></div></div>`);
  }));
  if (actPhase() && c.active && !down && bossHere()) out.push(`<div class="rxBox"><div class="rxH"><b>🔎 Look for Clues</b><span class="muted small">Boss fight · Make a Check · 1 Action · Unopposed</span></div>
    <div class="row"><select data-rx="clueSkill">${CLUE_SKILLS.map(n => `<option>${n}${rankOf(t, n) ? ' (R' + rankOf(t, n) + ')' : ''}</option>`).join('')}</select><input class="grow" data-rx="clueFocus" placeholder="Focus: the Boss, its weapon, the room…"><button class="sm pri" ${A('rxClues')} ${busy || t.actions < 1 ? 'disabled' : ''}>Look</button></div></div>`);
  const tac = tacticsHTML(t, deck, A, busy); if (tac) supN.push('Tactics'), sup.push(tac);
  if (sup.length) out.splice(supAt, 0, `<details class="rxMore" data-rxmore="${t.id}" ${rxOpen.has(t.id) ? 'open' : ''}><summary>🧰 ${supN.join(' · ')}</summary>${sup.join('')}</details>`);
  const mine = (state.plays || []).filter(p => p.ally === t.id);
  if (mine.length) out.push(mine.map(p => `<div class="rxBox play"><b>📣 ${esc((tok(p.by) || {}).name || 'Ally')}'s play:</b> +${p.bonus} on your next ${p.targetId ? `attack vs ${esc((tok(p.targetId) || {}).name || '?')}` : 'Check or attack'} this round.</div>`).join(''));
  return out.length ? `<div class="rxWrap">${out.join('')}</div>` : '';
}
function rxParams(el) {
  const box = el.closest('.rxBox') || document, v = k => { const x = box.querySelector(`[data-rx="${k}"]`); return x ? x.value : ''; };
  return { clueSkill: (v('clueSkill') || '').replace(/\s*\(R\d+\)$/, ''), clueFocus: v('clueFocus'), disc: v('tacDisc'), obs: !!box.querySelector('[data-rx="tacObs"]:checked'), declIds: [...box.querySelectorAll('[data-rx="taunt"]:checked')].map(x => x.value), slot: v('healSrc'), target: v('healTgt') || v('faTgt') || v('playTgt'), ally: v('playAlly'), k: el.dataset.k };
}
function rxDo(kind, t, P) {
  if (!t) return false;
  if (kind === 'rxTaunt') return doTaunt(t, P.declIds);
  if (kind === 'rxTactics') return doTactics(t, P.disc, P.obs);
  if (kind === 'rxClues') return doClues(t, P.clueSkill, P.clueFocus);
  if (kind === 'rxHeal') return doHeal(t, P.slot, P.target);
  if (kind === 'rxFirstAid') return doFirstAid(t, P.target);
  if (kind === 'rxPlay') return doCallPlay(t, P.ally, P.target);
  if (kind === 'rxCatch') { const [pi, ti] = String(P.k).split('|').map(Number); return doCatch(pi, ti, t.id); }
  if (kind === 'rxEvade') return evadeAll(t);
  if (kind === 'rxReveal') { if (!state.roll || state.roll.crawlerId !== t.id) return false; return revealRoll(); }
  if (kind === 'rxInterv') { if (!state.roll || state.roll.crawlerId === t.id || state.roll.sealed) return false; return interveneRoll(t.id); }
  if (kind === 'rxPendInterv') { const [pi, ti] = String(P.k).split('|').map(Number), pp = state.pending[pi], tg = pp && pp.targets[ti]; if (!tg || tg.id === t.id) return false; return interveneEvade(pp, tg, t.id); }
  if (kind === 'rxFavor') { if (!state.roll || state.roll.crawlerId !== t.id) return false; return favorReroll(); }
  return false;
}
function rxAct(name, id, el) {
  if (!/^rx[A-Z]/.test(name)) return false;
  if (name === 'rxMobFx') { const k = String(id).indexOf('|'); mutate(() => ruleOffer(id.slice(0, k), id.slice(k + 1))); return true; }
  const t = tok(id), P = rxParams(el);
  mutate(() => rxDo(name, t, P));
  return true;
}

