/* ---------- v.0049: Mending: every full hour outside combat heals 1 HB slot and 5 Mana (p. 95) ---------- */
function mendTime(sec) {
  state.time.mendSec = num(state.time.mendSec) + num(sec);
  const h = Math.floor(state.time.mendSec / 3600); if (h < 1) return;
  state.time.mendSec -= h * 3600;
  const got = [];
  for (const t of state.tokens) {
    if (t.kind !== 'crawler' || t.dead || t.dying != null) continue;
    const hb0 = t.hb, mp0 = num(t.mp);
    if (t.hb < t.hbSlots && !hasDebuff(t, 'The Taint')) t.hb = Math.min(t.hbSlots, t.hb + h);
    if (mp0 < mpMax(t)) t.mp = Math.min(mpMax(t), mp0 + 5 * h);
    if (t.hb !== hb0 || t.mp !== mp0) got.push(`${t.name} ${t.hb !== hb0 ? `+${t.hb - hb0} HB` : ''}${t.hb !== hb0 && t.mp !== mp0 ? ', ' : ''}${t.mp !== mp0 ? `+${t.mp - mp0} MP` : ''}`);
  }
  if (got.length) log(`🩹 Mending (${h} h): ${got.join(' · ')}.`);
}
startCombat = (orig => function (s) { state.time.mendSec = 0; return orig(s); })(startCombat); // only calm, unbroken hours count

