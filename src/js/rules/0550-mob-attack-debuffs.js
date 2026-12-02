/* ---------- Mob attack Debuffs (applied automatically) and the Tactics Skill ---------- */
// Stat blocks say e.g. "On an Evade Major Fail or worse, the crawler gains the Sepsis Debuff." Phase 3 now applies them.
const DEBUFF_ALIAS = { 'Poison': 'Poisoned', 'Burning': 'Burned', 'Drain Blood': 'Blood Drain' };
function fxNames(debuff) { return String(debuff || '').split(/\s+and\s+|\s*,\s*/).map(s => s.trim()).filter(Boolean).map(n => DEBUFF_ALIAS[n] || n); }
function triggerMet(trigger, tier) {
  const major = /major\s*fail or worse/i.test(String(trigger).replace(/‑\s*/g, ''));
  if (!tier) return !major && /fail/i.test(trigger) ? true : major ? false : null; // table ruling: no Evade roll = just hit. "On a Fail" Debuffs proc; Major/Critical Fail ones don't
  if (major) return tier === 'Major Fail' || tier === 'Critical Fail';
  if (/fail/i.test(trigger)) return !SUCCESS_TIERS.includes(tier);
  return null;
}
function addMobDebuff(t, name, mob, opts = {}) {
  if (DEBUFFS[name]) return addDebuff(t, name, opts);
  // A Mob-specific Debuff the core table doesn't define: track it, and point at the stat block for what it does
  const e = mob && mob.src && mob.src.source ? mob.src : (BESTIARY.find(b => mob && b.name === mob.name.replace(/\s+\d+$/, '')) || {}), where = e.source ? `${e.source}${e.page ? ' p. ' + e.page : ''}` : 'its stat block';
  if (t.debuffs.some(d => d.name === name)) return `${t.name} already has ${name}.`;
  t.debuffs.push({ name, stacks: 1, rounds: null, custom: true, note: `From ${mob ? mob.name : 'a Mob'}: see ${where} for what it does and how it ends.` });
  return `${t.name} gains ${name} (special Debuff: ${where}).`;
}
function attackOf(p) { const d = state.decls.find(x => x.id === p.declId), m = d && tok(d.mobId); return m && d ? { m, a: m.attacks[d.atkIdx], d } : null; }
function mobDebuffs(p, tg, mode) { // after damage lands on a crawler
  const t = tok(tg.catcher || tg.id), src = attackOf(p); if (!t || t.dead || t.kind !== 'crawler' || !src || !src.a || mode === 'none' || mode === 'half') return;
  const effs = src.a.effects || String(src.a.notes || '').split(';').map(x => x.match(/^\s*(On [^:]*fail[^:]*):\s*(.+)$/i)).filter(Boolean).map(m => ({ trigger: m[1], debuff: m[2].trim() }));
  if (!effs.length) return;
  if (tg.catcher && rankOf(t, 'Catcher') >= 15) { log(`${t.name} ignores ${poss(src.m.name)} ${src.a.name} Debuffs (Catcher Rank 15).`); return; }
  const ev = tg.catcher ? null : state.evades[`${p.declId}:${tg.id}`], tier = ev ? ev.tier : null, aoe = tg.zone === 'full' || tg.zone === 'splash';
  for (const f of effs) {
    const met = triggerMet(f.trigger, tier);
    if (met === true) fxNames(f.debuff).forEach(n => log(addMobDebuff(t, n, src.m, { aoe })));
    else if (met === null) { state.fxOffers = state.fxOffers || []; state.fxOffers.push({ id: uid(), tokenId: t.id, mobId: src.m.id, names: fxNames(f.debuff), why: f.trigger, label: `${poss(src.m.name)} ${src.a.name}`, aoe }); }
  }
}
applyPendingTarget = (orig => function (p, tg, mode) {
  const was = tg && tg.applied, res = orig(p, tg, mode);
  if (tg && !was && tg.applied && tok(tg.id) && (tg.catcher || tok(tg.id).kind === 'crawler')) mobDebuffs(p, tg, mode || 'auto');
  return res;
})(applyPendingTarget);
function offersHTML() { // Debuffs waiting on the GM: the crawler took the hit without rolling an Evade (or caught it for an ally)
  const os = (state.fxOffers || []).filter(o => tok(o.tokenId) && !tok(o.tokenId).dead); if (!os.length) return '';
  return `<div class="sec" style="border-color:#7a5f1c"><h3>Mob Debuffs to rule on</h3>${os.map(o => `<div class="row small"><span class="grow"><b>${esc(tok(o.tokenId).name)}</b> took ${esc(o.label)} with no Evade roll. <span class="muted">${esc(o.why)}:</span></span>
    ${o.names.map(n => `<button class="sm" data-act="rxMobFx" data-id="${o.id}|${esc(n)}">+ ${esc(n)}</button>`).join('')}<button class="sm" data-act="rxMobFx" data-id="${o.id}|">Skip</button></div>`).join('')}</div>`;
}
function ruleOffer(id, name) {
  const o = (state.fxOffers || []).find(x => x.id === id); if (!o) return false;
  state.fxOffers = state.fxOffers.filter(x => x !== o);
  const t = tok(o.tokenId); if (name && t) log(addMobDebuff(t, name, tok(o.mobId) || { name: o.label }, { aoe: o.aoe, gm: true })); else if (t) log(`GM: no Debuff for ${t.name} from ${o.label}.`);
}

