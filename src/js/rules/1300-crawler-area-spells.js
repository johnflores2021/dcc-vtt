/* ---------- v.0126: crawler area Spells (p. 83–84) ----------
   A Spell whose text gives an area ("10ft Blast radius", "15ft Cone", "25ft Line", "5ft Burst radius", "+5ft Splash") is an Area Attack:
   one Attack roll against the target you pick; on a hit the damage is rolled once and lands in full on everyone in the area
   (friends too), half in the Splash. Blast: centred on the target. Cone / Line: aimed at the target. Burst: centred on the caster.
   Spells whose text says the attack "is made with Disadvantage" (Fireball) roll that way.
   v.0298: crawlers caught in it may spend an Action to Evade against the attack's total (a success halves it; 1484). Not yet: a miss doesn't scatter (Figure 3). */
function spellAreaOf(name, rank) {
  const sd = spellDef(name); if (!sd) return null;
  const ar = parseArea([sd.rng, sd.r1, sd.eff].filter(Boolean).join(' ').replace(/\s+/g, ' ')); if (!ar) return null;
  for (const [need, txt] of [[5, sd.r5], [10, sd.r10], [15, sd.r15]]) { const m = num(rank) >= need && /\+\s*(\d+)\s*ft\s*splash/i.exec(String(txt || '').replace(/\s+/g, ' ')); if (m) ar.splash = Math.max(ar.splash, +m[1]); } // e.g. Fireball Rank 15: +40ft Splash
  return ar;
}
spellAttackOf = (orig => function (t, name, rank) {
  const a = orig.apply(this, arguments); if (!a) return a;
  const ar = spellAreaOf(name, rank), sd = spellDef(name), dis = /attack is made with disadvantage/i.test([sd && sd.r1, sd && sd.eff].join(' ').replace(/\s+/g, ' '));
  if (ar) { a.area = `${ar.len ? ar.len + 'ft ' : ''}${ar.shape}${ar.splash ? ` +${ar.splash}ft Splash` : ''}`; a.notes = [a.notes, `Area: ${a.area}`].filter(Boolean).join(' · '); }
  if (dis) { a.aoeDis = true; a.notes = [a.notes, 'Attack made with Disadvantage'].filter(Boolean).join(' · '); }
  return a;
})(spellAttackOf);
function crawlerAreaHits(c, a, tg) {
  const ar = parseArea(a.area || ''); if (!ar) return [];
  const tc = { x: tg.x + tg.size / 2, y: tg.y + tg.size / 2 };
  const d = { mobId: c.id, areaSpec: ar, aim: ar.shape === 'Blast' || ar.shape === 'Splash' ? { x: tg.x + .5, y: tg.y + .5 } : tc };
  return affectedBy(d);
}
startRoll = (orig => function (opts) {
  const a = opts && opts.ctx && opts.ctx.attack;
  if (opts && opts.kind === 'attack' && a && a.aoeDis) opts = { ...opts, modes: [...(opts.modes || []), 'dis'], modText: [opts.modText, 'Disadvantage (slow area spell)'].filter(Boolean).join(' · ') };
  return orig.call(this, opts);
})(startRoll);
rollCrawlerDamage = (orig => function () {
  const r = state.roll, c = r && tok(r.crawlerId), tg = r && r.ctx && tok(r.ctx.targetId), a = r && r.ctx && r.ctx.attack;
  const area = r && r.kind === 'attack' && SUCCESS_TIERS.includes(r.tier) && !r.damageDone && c && tg && a && a.area;
  const hits = area ? crawlerAreaHits(c, a, tg).filter(x => x.id !== tg.id) : [];
  const res = orig.apply(this, arguments);
  if (area && r.damageDone && hits.length) {
    log(`💥 ${a.name} (${a.area}) catches ${hits.length} more:`); const held = [];
    for (const x of hits) {
      const o = tok(x.id); if (!o || o.dead) continue;
      const amt = x.zone === 'splash' ? Math.floor(r.damageTotal / 2) : r.damageTotal;
      // v.0298 (GM ruling): a crawler caught in it may spend an Action to Evade (1484); otherwise it lands
      if (areaCanDodge(o)) { held.push({ id: o.id, amt, zone: x.zone === 'splash' ? 'half' : 'full' }); continue; }
      log(applyDamage(o, amt, { type: a.type, aoe: true }) + (x.zone === 'splash' ? ' (Splash: half)' : ''));
      try { pushVfx(tg, o, { name: a.name, dmgType: a.type, aoe: true }); } catch (e) {}
    }
    if (held.length) areaHoldStart({ label: `${c.name}'s ${a.name}`, srcId: c.id, dc: num(r.total), type: a.type, hits: held });
    state.fx = { ids: [tg.id, ...hits.map(x => x.id)], color: theme(a.type).c, t: Date.now() };
  }
  return res;
})(rollCrawlerDamage);
// the attack button shows who'd be caught before you commit
const areaPreview = (c, a, x) => { if (!a || !a.area) return ''; const n = crawlerAreaHits(c, a, x).filter(h => h.id !== x.id), friends = n.filter(h => (tok(h.id) || {}).kind === 'crawler').length;
  return n.length ? ` · 💥 +${n.length}${friends ? ` (${friends} ally!)` : ''}` : ''; };
envTags = (orig => function (c, b, a) { return orig.apply(this, arguments) + (c && c.kind === 'crawler' && b ? areaPreview(c, a, b) : ''); })(envTags);
