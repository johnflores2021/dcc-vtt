/* ---------- v.0399 (GM request): crawlers only know what they could know about a Mob; 📚 Lore tells them more ----------
   What every crawler sees about a Mob (deck Inspect, hover cards, the TV): its name, type and size, Health %, distance and line
   of sight, and only the Debuffs the party put on it (applied by a crawler's roll or added by the GM). Its own Buffs and any
   Debuffs from elsewhere stay hidden. Mob stats and DCs stay with the GM, as before.
   📚 Lore check (Int, Unopposed DC 10 + Floor×2; untrained at Disadvantage): from the deck's Inspect on a Mob. 1 Action in a
   fight, free otherwise. Each crawler gets one try per Mob type per floor. A success teaches the whole party about that Mob type
   on this floor, and what they learn grows with the Lore Rank of whoever made the check (the best Rank so far counts):
     • any success: all its Buffs and Debuffs, its attacks (name, range, damage type) and its special abilities
     • Rank 5+:     also each attack's damage dice and the Debuffs it inflicts
     • Rank 10+:    also the Evade DC of each attack, its DR and the DC to hit it */
const loreKey = m => `F${F()}|${low((typeof mobNum === 'function' && mobNum(m) || {}).type || m.name || '')}`;
const loreOf = m => (state.lore || {})[loreKey(m)] || null;
// who put each Debuff on a Mob: a crawler's roll or the GM ('party'), anything else ('other')
addDebuff = (orig => function (t, name, opts = {}) {
  const before = new Set((t && t.debuffs || []).map(d => d)), res = orig.apply(this, arguments);
  try { if (t && t.kind === 'mob') { const by = opts.gm || (state.roll && state.roll.crawlerId) ? 'party' : 'other';
    (t.debuffs || []).forEach(d => { if (!before.has(d) && !d.by) d.by = by; }); } } catch (e) {}
  return res;
})(addDebuff);
const partySees = d => !d.by || d.by === 'party'; // older Debuffs (no tag) stay visible
playerState = (orig => function () {
  const s = orig.apply(this, arguments);
  s.tokens.forEach(p => {
    if (p.kind !== 'mob') return; const m = tok(p.id); if (!m) return; const L = loreOf(m);
    if (!L) { p.buffs = []; p.debuffs = (m.debuffs || []).filter(partySees).map(d => ({ ...d })); return; }
    const R = num(L.rank);
    p.lore = { rank: R, by: L.by, notes: m.noteNames || [], dr: R >= 10 ? drOf(m) : undefined, evade: R >= 10 ? num(m.evade) : undefined,
      attacks: (m.attacks || []).map(a => ({ name: a.name, range: a.range, type: a.type, dmg: R >= 5 ? a.dmg : undefined, hit: R >= 10 ? a.hit : undefined,
        effects: R >= 5 ? (a.effects || []).map(e => ({ trigger: e.trigger, debuff: e.debuff })) : undefined })) };
  });
  return s;
})(playerState);
function loreCheck(t, m) { // GM side: set up and throw the check
  if (!t || !m || m.kind !== 'mob') return 'Pick a Mob.';
  if (loreOf(m) && num(loreOf(m).rank) >= Math.max(1, num((effectiveSkills(t).find(s => low(s.name) === 'lore') || {}).rank))) return `The party already knows what ${t.name} could tell them about ${m.name}.`;
  state.loreTries = state.loreTries || {}; const tk = loreKey(m) + '|' + t.id;
  if (state.loreTries[tk]) return `${t.name} already tried Lore on this kind of Mob on this floor.`;
  if (state.roll) return 'Finish the open roll first.';
  const fight = state.combat.active && !state.combat.setup;
  if (fight) { if (num(t.actions) < 1) return `${t.name} has no Actions left (a Lore check costs 1 Action in a fight).`; }
  const sk = effectiveSkills(t).find(s => low(s.name) === 'lore'), rank = sk ? num(sk.rank) : 0;
  const why = startRoll({ crawlerId: t.id, label: `Lore: ${(typeof mobNum === 'function' && mobNum(m) || {}).type || m.name}${sk ? '' : ' (untrained)'}`, kind: 'check', dc: 10 + F() * 2,
    mod: statMod(st(t, 'int')) + rank, modText: `Int + Lore R${rank}`, modes: sk ? [] : ['dis'], ctx: { lore: { key: loreKey(m), mobId: m.id, rank } } });
  if (why) return why;
  if (fight) t.actions = num(t.actions) - 1;
  state.loreTries[tk] = true; return '';
}
revealRoll = (orig => function () {
  const res = orig.apply(this, arguments), r = state.roll;
  try { if (r && r.revealed && r.ctx && r.ctx.lore && !r.ctx.loreDone) { r.ctx.loreDone = true; const L = r.ctx.lore, t = tok(r.crawlerId), m = tok(L.mobId);
    if (SUCCESS_TIERS.includes(r.tier)) { state.lore = state.lore || {}; const had = state.lore[L.key];
      if (!had || num(had.rank) < Math.max(1, L.rank)) state.lore[L.key] = { rank: Math.max(1, L.rank), by: t ? t.name : '?' };
      log(`📚 ${t ? t.name : 'A crawler'} knows about ${m ? m.name : 'this Mob'}: the party learns what it can do (Lore R${Math.max(1, L.rank)}).`); }
    else log(`📚 ${t ? t.name : 'A crawler'} doesn't know anything useful about ${m ? m.name : 'this Mob'}.`); } } catch (e) { console.warn('lore', e); }
  return res;
})(revealRoll);
handleRequest = (orig => function (m) {
  if (!m || m.kind !== 'deckLore') return orig.apply(this, arguments);
  const t = deckClaimOK(m); if (!t) return; const mob = tok(m.target);
  let why = ''; mutate(() => { why = loreCheck(t, mob); if (why) return false; }); if (why) { deckNote(t, why); commit(); }
})(handleRequest);
// ---- deck: the Lore section under a Mob in Inspect ----
function dkLoreHTML(me, m) {
  const L = m.lore, sk = effectiveSkills(me).find(s => low(s.name) === 'lore'), rank = sk ? num(sk.rank) : 0;
  const tried = (state.loreTries || {})[loreKey(m) + '|' + me.id], fight = state.combat.active && !state.combat.setup;
  const can = !tried && !state.roll && (!fight || num(me.actions) >= 1) && (!L || num(L.rank) < Math.max(1, rank));
  const btn = tried || (L && num(L.rank) >= Math.max(1, rank)) ? '' : `<button class="sm ${can ? 'pri' : ''}" data-dklore="${m.id}" ${can ? '' : 'disabled'}>📚 Lore check${sk ? ` (R${rank})` : ' (untrained, Disadvantage)'}${fight ? ' · 1 Action' : ''}</button>`;
  if (!L) return `<div class="sec dkLore"><h3>📚 What you know</h3><div class="muted small">${tried ? "You tried Lore on this kind of Mob and came up empty. Someone else in the party might know." : 'Nothing beyond what you can see. A Lore check might tell you more.'}</div>${btn ? `<div class="row" style="margin-top:6px">${btn}</div>` : ''}</div>`;
  const R = num(L.rank), atk = (L.attacks || []).map(a => `<div class="atkCard"><div class="t"><b>${esc(a.name)}</b>${a.hit != null ? `<span class="tag" title="What you roll your Evade against">Evade DC ${num(a.hit)}</span>` : ''}</div>
      <div class="small muted">${a.range ? `${a.range} ft` : ''}${a.type ? ` · ${esc(a.type)}` : ''}${a.dmg ? ` · ${esc(a.dmg)}` : ''}</div>
      ${(a.effects || []).length ? `<div class="small">${a.effects.map(e => `<span class="chip" data-tip="d:${esc(e.debuff)}">${esc(e.debuff)}</span> <span class="muted">${esc(e.trigger)}</span>`).join('<br>')}</div>` : ''}</div>`).join('');
  return `<div class="sec dkLore"><h3>📚 What you know <span class="muted small">Lore R${R} · ${esc(L.by)}</span></h3>
    ${L.notes && L.notes.length ? `<div class="row chips">${L.notes.map(n => `<span class="chip">${esc(n)}</span>`).join('')}</div>` : ''}
    ${L.dr != null ? `<div class="tiles"><div class="tile"><span>DR</span><b>${L.dr}</b></div><div class="tile"><span>To hit it</span><b>DC ${L.evade}</b></div></div>` : ''}
    ${atk || '<div class="muted small">No attacks.</div>'}${R < 10 ? `<div class="muted small" style="margin-top:4px">Higher Lore Ranks learn more${R < 5 ? ' (Rank 5: damage and the Debuffs it causes)' : ' (Rank 10: Evade DCs, DR and the DC to hit it)'}.</div>` : ''}
    ${btn ? `<div class="row" style="margin-top:6px">${btn}</div>` : ''}</div>`;
}
if (IS_DECK) {
  dkInspMob = (orig => function (me, m) { const h = orig.apply(this, arguments); let x = ''; try { x = dkLoreHTML(me, m); } catch (e) { console.warn('lore', e); } return h.replace(/(<div class="muted small" style="margin:4px 2px">Mob stats and DCs stay with the GM\.<\/div>)/, x + '$1'); })(dkInspMob);
  document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-dklore]'); if (!b || b.disabled) return; deckSend('deckLore', { target: b.dataset.dklore }); });
}
