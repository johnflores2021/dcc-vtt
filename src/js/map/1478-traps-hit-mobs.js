/* ---------- v.0292 (GM ruling): Mobs don't set off traps, but they get caught in them ----------
   A Mob walking over a trap never triggers it. When a crawler sets one off, every Mob inside its area takes the hit too
   (a single-square trap only catches whoever stepped on it, so Mobs only get caught by traps with an area). Mobs don't
   roll Evade in this system, so the trap rolls against them instead: d20 + (the trap's hit DC − 10) vs the Mob's Evade.
   A hit: full damage and the trap's Debuff. A miss: half damage (it's an area). Shown in the log with the rolls. */
trapSpring = (orig => function (o, who) {
  const r = orig.apply(this, arguments);
  try {
    const tr = o.trap, area = num(tr.aoe, 5); if (area <= 5) return r;
    const lt = (typeof lastTrap !== 'undefined' && lastTrap && lastTrap.obj === o.id) ? lastTrap : null; if (!lt) return r;
    const ctr = t => ({ x: t.x + (t.size || 1) / 2, y: t.y + (t.size || 1) / 2 });
    const mobs = state.tokens.filter(m => m.kind === 'mob' && !m.dead && inScene(m) && m.x != null
      && Math.max(Math.abs(ctr(m).x - (o.x + .5)), Math.abs(ctr(m).y - (o.y + .5))) * 5 <= area + 2.5);
    if (!mobs.length) return r;
    const bonus = trapDC(o, 'hit') - 10, lines = [];
    for (const m of mobs) {
      const d = throwD20('normal'), total = d.kept + bonus, ev = evadeOf(m), hit = d.kept !== 1 && (d.kept === 20 || total >= ev);
      const amount = hit ? lt.total : Math.floor(lt.total / 2);
      log(`⚠️ ${o.name} catches ${m.name}: d20 ${d.kept} ${bonus >= 0 ? '+' : '−'}${Math.abs(bonus)} = ${total} vs Evade ${ev} → ${hit ? 'hit' : 'miss (half)'}${amount ? `, ${amount} ${tr.type}` : ''}.`);
      if (amount) log(applyDamage(m, amount, { type: tr.type, aoe: true }));
      if (hit && tr.debuff && DEBUFFS[tr.debuff]) log(addDebuff(m, tr.debuff));
      lines.push(`${m.name}: ${hit ? 'hit' : 'half'}${amount ? ` · ${amount}` : ''}`);
    }
    if (state.celebrate && Array.isArray(state.celebrate.lines)) state.celebrate.lines = [...state.celebrate.lines, ...lines].slice(0, 6);
  } catch (e) { console.warn('trap hits mobs', e); }
  return r;
})(trapSpring);
