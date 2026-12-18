/* ---------- Phase 1: Mob Action Declarations (p. 80–81) ----------
   Declared moves/attacks don't resolve: real tokens stay put; ghosts, attack lines and area templates preview them.
   Players see declarations from Phase 2 on. They resolve in Phase 3. */
// Area text from stat blocks, e.g. "30ft Burst radius", "20ft Cone +10ft Splash", "10ft Blast radius", "60ft Line"
function parseArea(text) {
  const tx = String(text || ''); const m = /(\d+)\s*ft\s*(Blast|Burst|Line|Cone)/i.exec(tx);
  if (!m) { const sp = /(\d+)\s*ft\s*Splash/i.exec(tx); return sp ? { shape: 'Splash', len: 0, splash: +sp[1] } : null; }
  const sp = /\+?\s*(\d+)\s*ft\s*Splash/i.exec(tx);
  return { shape: m[2][0].toUpperCase() + m[2].slice(1).toLowerCase(), len: +m[1], splash: sp ? +sp[1] : 0 };
}
const atkArea = a => a ? parseArea([a.area, a.notes].filter(Boolean).join(' ')) : null;
const DMG_THEME = {
  Fire: { c: '#ff6a00', s: '#ffb347', anim: 'flicker' }, Ice: { c: '#5fd3ff', s: '#c9f2ff', anim: 'pulse' }, Electric: { c: '#ffe23d', s: '#fff6a8', anim: 'crackle' },
  Acid: { c: '#7cff3d', s: '#c6ff9e', anim: 'pulse' }, Poison: { c: '#9b5de5', s: '#7cff3d', anim: 'pulse' }, Necrotic: { c: '#5b2a86', s: '#b18cff', anim: 'pulse' },
  Holy: { c: '#ffd77a', s: '#fff2c4', anim: 'pulse' }, Psychic: { c: '#ff4fd8', s: '#ffb3f0', anim: 'pulse' }, Sonic: { c: '#7fb8ff', s: '#d4e6ff', anim: 'ripple' },
  Force: { c: '#c7d2ff', s: '#ffffff', anim: 'pulse' }
};
const theme = type => DMG_THEME[type] || { c: '#c0392b', s: '#ff8a8d', anim: 'pulse' };
const declsOf = mobId => state.decls.filter(d => d.mobId === mobId);
function mobPosForDecl(d) { // a mob's position for this declaration = its latest move at or before this declaration
  const t = tok(d.mobId); if (!t) return null;
  let p = { x: t.x, y: t.y };
  for (const x of declsOf(d.mobId)) { if (x.moveTo) p = { ...x.moveTo }; if (x.id === d.id) break; }
  return { ...t, x: p.x, y: p.y };
}
// Which tokens an area declaration hits: [{ id, zone: 'full' | 'splash' }]
function affectedBy(d) {
  const ar = d.areaSpec, m = mobPosForDecl(d); if (!ar || !m) return [];
  const r = ar.len / 5, sp = ar.splash / 5, out = [];
  const mc = { x: m.x + m.size / 2, y: m.y + m.size / 2 };
  for (const t of state.tokens) {
    if (t.dead || (t.id === m.id && ar.shape !== 'Blast')) continue;
    const tc = { x: t.x + t.size / 2, y: t.y + t.size / 2 };
    let zone = null;
    if (ar.shape === 'Blast' || ar.shape === 'Splash') {
      if (!d.aim) continue;
      const ox = Math.floor(d.aim.x), oy = Math.floor(d.aim.y);
      const gx = Math.max(0, t.x - ox, ox - (t.x + t.size - 1)), gy = Math.max(0, t.y - oy, oy - (t.y + t.size - 1)), ch = Math.max(gx, gy);
      if (ar.shape === 'Splash') zone = ch === 0 ? 'full' : ch <= sp ? 'splash' : null;
      else zone = ch <= r ? 'full' : ch <= r + sp ? 'splash' : null;
    } else if (ar.shape === 'Burst') {
      const gx = Math.max(0, t.x - (m.x + m.size), m.x - (t.x + t.size)), gy = Math.max(0, t.y - (m.y + m.size), m.y - (t.y + t.size)), ch = Math.max(gx, gy);
      zone = ch < r ? 'full' : ch < r + sp ? 'splash' : null;
    } else if (ar.shape === 'Cone' || ar.shape === 'Line') {
      if (!d.aim) continue;
      const dx = d.aim.x - mc.x, dy = d.aim.y - mc.y, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L;
      const vx = tc.x - mc.x, vy = tc.y - mc.y, along = vx * ux + vy * uy, perp = Math.abs(vx * uy - vy * ux), reach = along - t.size / 2;
      if (ar.shape === 'Line') { if (along > 0 && perp <= 0.5 + t.size / 2) zone = reach <= r ? 'full' : reach <= r + sp ? 'splash' : null; }
      else { const ang = Math.atan2(perp, along) * 180 / Math.PI; if (along > 0 && ang <= 30 + (t.size * 12)) zone = reach <= r ? 'full' : reach <= r + sp ? 'splash' : null; }
    }
    if (zone) out.push({ id: t.id, zone });
  }
  return out;
}
function newDecl(mobId) {
  const t = tok(mobId); if (!t) return;
  const n = declsOf(mobId).length + 1;
  state.decls.push({ id: uid(), mobId, n, moveTo: null, atkIdx: -1, attackName: '', type: '', areaSpec: null, targetId: null, aim: null, resolved: false });
}
function setDeclAttack(d, idx) {
  const m = tok(d.mobId), a = m && m.attacks[idx];
  d.atkIdx = a ? idx : -1; d.attackName = a ? a.name : ''; d.type = a ? a.type : ''; d.areaSpec = atkArea(a); d.targetId = null; d.aim = null;
}
// Phase 3: everything declared plays out — mobs move, attacks roll, outcomes computed from each Evade
function resolveAll() {
  const ids = [];
  for (const d of state.decls) {
    if (d.resolved) continue;
    const m = tok(d.mobId); if (!m || m.dead) { d.resolved = true; continue; }
    if (d.moveTo) { m.x = d.moveTo.x; m.y = d.moveTo.y; }
    const a = m.attacks[d.atkIdx];
    if (a) {
      const r = rollExpr(swarmDmg(m, a));
      const targets = d.areaSpec ? affectedBy(d) : swarmOn(m) ? swarmTargets(d) : (d.targetId && tok(d.targetId) && !tok(d.targetId).dead ? [{ id: d.targetId, zone: 'single' }] : []);
      if (r) {
        state.pending.push({ declId: d.id, mobId: m.id, label: `${m.name}: ${a.name}`, total: r.total, detail: r.detail, dice: r.dice || [], type: a.type, ap: /armor-piercing/i.test(a.notes || ''),
          targets: targets.map(x => ({ ...x, applied: false })) });
        log(`${m.name}${d.moveTo ? ' moves and' : ''} uses ${a.name}: ${swarmDmg(m, a)} = ${r.total}${targets.length ? ' → ' + targets.map(x => tok(x.id).name + (x.zone === 'splash' ? ' (splash)' : '')).join(', ') : ''}`);
        ids.push(...targets.map(x => x.id)); fxMobAttack(m, a, targets, d.id);
      }
    } else if (d.moveTo) log(`${m.name} moves.`);
    d.resolved = true;
  }
  for (const [k, e] of Object.entries(state.evades)) {
    const c = tok(e.crawlerId); if (!c) continue; log(`${c.name}'s Evade vs ${e.label || 'attack'}: ${e.tier}`);
    const d = state.decls.find(x => x.id === k.split(':')[0]); if (d) grantEvadeAdvantage(c.id, d.mobId, e.tier);
  }
  state.fx = { ids, color: '#ff8a5b', t: Date.now() };
}
// What a target takes, from its zone and its Evade result (p. 79–84)
function outcomeFor(p, tg) {
  const ev = state.evades[`${p.declId}:${tg.id}`], tier = ev ? ev.tier : null, ok = tier && SUCCESS_TIERS.includes(tier);
  let mult = 1, add = 0, injury = '', why = tier ? tier : 'no Evade';
  if (tg.zone === 'splash') mult = ok ? 0.25 : 0.5;
  else if (tg.zone === 'full') mult = ok ? 0.5 : 1;
  else mult = ok ? 0 : 1;
  if (tier === 'Major Fail') { add = F(); injury = 'Minor Injury'; }
  if (tier === 'Critical Fail') { mult *= 2; injury = 'Major Injury'; }
  const amount = Math.floor(p.total * mult) + (mult ? add : 0);
  const label = mult === 0 ? 'Evaded — no damage' : `${amount}${mult !== 1 ? ` (×${mult})` : ''}${add && mult ? ` +${add}` : ''}${injury ? ', ' + injury : ''}`;
  return { amount, injury, label, tier, why };
}
function applyPendingTarget(p, tg, mode) {
  const t = tok(tg.id); if (!t || tg.applied) return;
  if (mode === 'auto') {
    const o = outcomeFor(p, tg);
    if (o.amount > 0) log(applyDamage(t, o.amount, { type: p.type, ap: p.ap, aoe: tg.zone === 'full' || tg.zone === 'splash' })); else log(`${t.name} evades ${p.label}.`);
    if (o.injury && t.kind === 'crawler') log(injuryLater(t, o.injury));
  } else {
    const amt = mode === 'none' ? 0 : Math.floor(p.total * (mode === 'half' ? 0.5 : 1));
    if (amt > 0) log(applyDamage(t, amt, { type: p.type, ap: p.ap, aoe: tg.zone === 'full' || tg.zone === 'splash' })); else log(`${t.name}: no damage from ${p.label}.`);
  }
  tg.applied = true;
}
function applyAllPending() { for (const p of state.pending) for (const tg of p.targets) applyPendingTarget(p, tg, 'auto'); }
function interveneEvade(p, tg, helperId) { // Phase 3: Intervene on a revealed Evade (+1d6, costs the helper an Action)
  const ev = state.evades[`${p.declId}:${tg.id}`], h = tok(helperId); if (!ev || !h) return false;
  if (h.actions < 1) { toast(`${h.name} has no Actions left.`); return false; }
  h.actions--; const v = 1 + Math.floor(Math.random() * 6); const before = ev.tier;
  ev.total += v; ev.tier = tierOf(ev.nat, ev.total, ev.dc);
  log(`${h.name} Intervenes for ${tok(tg.id).name}: +${v} → ${before} → ${ev.tier}`);
  const d = state.decls.find(x => x.id === p.declId); if (d) grantEvadeAdvantage(tg.id, d.mobId, ev.tier);
}
// Who an attacker may target: never the dead; allies only when Mind-controlled; crawlers can't target unseen (hidden) Mobs
function validTargets(att) {
  return state.tokens.filter(t => t.id !== att.id && !t.dead && inScene(t) && (att.mindControlled || t.kind !== att.kind) && !(att.kind === 'crawler' && t.hidden)
    && !(att.kind === 'crawler' && !losOK(att, t))); // v.0113: a crawler can only pick targets it has line of sight to (no attacking through walls)
}
function plannedPos(m) { // a mob's position after all of its declared (unresolved) moves
  let p = { x: m.x, y: m.y }; for (const d of declsOf(m.id)) if (!d.resolved && d.moveTo) p = { ...d.moveTo };
  return { ...m, x: p.x, y: p.y };
}
const maxDecls = m => m.tier === 'mob' ? 1 : actionsMax(m);
function declForMove(m) { // where a drag in Phase 1 goes: the mob's open declaration, or a new one
  const ds = declsOf(m.id).filter(d => !d.resolved);
  const open = ds.find(d => !d.moveTo) || (ds.length >= maxDecls(m) ? ds[ds.length - 1] : null);
  if (open) return open;
  newDecl(m.id); return state.decls[state.decls.length - 1];
}
function declareAttack(m, atkIdx, targetId) {
  const ds = declsOf(m.id).filter(d => !d.resolved);
  let d = ds.find(x => x.atkIdx < 0);
  if (!d) { if (ds.length >= maxDecls(m)) { toast(`${m.name} has no Actions left to declare (${maxDecls(m)}).`); return null; } newDecl(m.id); d = state.decls[state.decls.length - 1]; }
  setDeclAttack(d, atkIdx); d.targetId = targetId || null;
  return d;
}
function incomingFor(c) { // declarations aimed at crawler c (single target or caught in an area)
  return state.decls.filter(d => !d.resolved && d.atkIdx >= 0).map(d => {
    if (d.areaSpec) { const hit = affectedBy(d).find(x => x.id === c.id); return hit ? { d, zone: hit.zone } : null; }
    if (swarmOn(tok(d.mobId))) return swarmTargets(d).some(x => x.id === c.id) ? { d, zone: 'swarm' } : null;
    return d.targetId === c.id ? { d, zone: 'single' } : null;
  }).filter(Boolean);
}
let isLocked = c => !!state.locked[c.id] || autoLocked(c) || (incomingFor(c).length > 0 && incomingFor(c).every(x => state.evades[`${x.d.id}:${c.id}`]));
function resolveDecl(d) { // Phase 3: move the real token, roll the attack's damage, queue per-target application
  const m = tok(d.mobId); if (!m || d.resolved) return false;
  if (d.moveTo) { m.x = d.moveTo.x; m.y = d.moveTo.y; log(`${m.name} moves.`); }
  const a = m.attacks[d.atkIdx];
  if (a) {
    const r = rollExpr(swarmDmg(m, a));
    if (r) {
      const targets = d.areaSpec ? affectedBy(d) : swarmOn(m) ? swarmTargets(d) : (d.targetId ? [{ id: d.targetId, zone: 'single' }] : []);
      state.lastRoll = { label: `${m.name}: ${a.name}`, total: r.total, detail: r.detail, type: a.type, ap: /armor-piercing/i.test(a.notes || ''),
        targetId: targets.length === 1 && targets[0].zone === 'single' ? targets[0].id : null, targets: d.areaSpec ? targets : null, applied: [] };
      log(`${m.name} ${a.name}: ${swarmDmg(m, a)} = ${r.total} (${r.detail})${d.areaSpec ? ` · area hits ${targets.map(x => (tok(x.id) || {}).name + (x.zone === 'splash' ? ' (splash)' : '')).join(', ') || 'nobody'}` : ''}`);
      state.fx = { ids: targets.map(x => x.id), color: theme(a.type).c, t: Date.now() }; fxMobAttack(m, a, targets, d.id);
    }
  }
  d.resolved = true;
}

