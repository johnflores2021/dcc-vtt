/* ---------- v.0206 (rules fix): Evade injuries land after combat (core rulebook, Evade results / Injuries p. 96) ----------
   Major Fail → Minor Injury, Critical Fail → Major Injury, both "after combat, once the adrenaline wears off". During combat
   they wait on the crawler (t.injLater) and are added when combat ends; outside combat they apply at once. */
function injuryLater(t, name) {
  if (!t) return ''; if (t.kind !== 'crawler') return addDebuff(t, name);
  if (!state.combat.active) return addDebuff(t, name);
  (t.injLater = t.injLater || []).push(name);
  return `${t.name} will take a ${name} after combat (when the adrenaline wears off).`;
}
function injuriesLand() {
  for (const t of state.tokens) { if (!t.injLater || !t.injLater.length) continue;
    const list = t.injLater; delete t.injLater; if (t.dead) continue;
    for (const n of list) log(addDebuff(t, n) + ' (combat is over)'); }
}
