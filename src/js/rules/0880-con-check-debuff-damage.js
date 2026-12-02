/* ---------- v.0049: Con Stat Check before Debuff damage drops a crawler to 0% (p. 97, 227) ---------- */
function debuffSave(t, name, dmg, type) {
  const err = startRoll({ crawlerId: t.id, label: `Con Stat Check: shake off ${name}`, kind: 'stat', dc: 10 + F(), mod: statMod(st(t, 'con')), modText: `Con Mod ${statMod(st(t, 'con'))} · ${name} would drop ${t.name} to 0%`, ctx: { debuffSave: { name, dmg, type } } });
  if (err) { log(applyDamage(t, dmg, { type, debuff: true })); return; }
  log(`⚠ ${name} would drop ${t.name} to 0%. ${t.name} gets a free Con Stat Check (DC ${10 + F()}) first: on a Success the ${name} ends and the damage is avoided.`);
  if (!IS_PLAYER) toast(`${t.name}: Con Stat Check before ${name} damage. Their deck can roll it.`);
}
function applyDebuffSave(r) {
  if (!r || !r.revealed || !r.ctx || !r.ctx.debuffSave || r.ctx.saveDone) return;
  const t = tok(r.crawlerId), s = r.ctx.debuffSave; r.ctx.saveDone = true; if (!t) return;
  if (SUCCESS_TIERS.includes(r.tier)) { t.debuffs = t.debuffs.filter(d => d.name !== s.name); log(`${t.name} shakes off ${s.name}: no damage, and the Debuff ends.`); }
  else log(`${t.name} fails the Con Stat Check. ${applyDamage(t, s.dmg, { type: s.type, debuff: true })}`);
}
revealRoll = (orig => function () { const res = orig(); applyDebuffSave(state.roll); return res; })(revealRoll);

