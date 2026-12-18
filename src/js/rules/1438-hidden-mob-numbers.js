/* ---------- v.0232 (GM request): Mob numbers don't give away how many there are ----------
   Before: copies of a Mob were numbered in order (Barflie, Barflie 2, Barflie 3…), so crawlers who met "Barflie 2" knew a
   Barflie 1 was somewhere, and a Mob with no number told them it was the only one.
   Now every ordinary Mob (not Bosses) gets a random number that no other Mob of the same name is using, even when it's the
   only one: three Barflies might be Barflie 7, Barflie 14 and Barflie 3. The number is still on the token base, the short
   target buttons and the log, so the table can still call them out. Mobs already on a board are renumbered once. */
/* v.0466 (GM request): no numbers in Mob names at all any more ("Goblin Bomb Bard", not "Goblin Bomb Bard 14"): the number
   showed in the log, roll cards and lists and didn't match the first name on the Hostile cards. The plain type name is the
   Mob's name; ordinary Mobs still get a first name (1548) where they're described. Old saves lose their numbers once. */
function mobNumName(base, skip) {
  base = String(base || 'Mob').replace(/\s+\d+$/, ''); if (base) return base;
  const used = new Set(state.tokens.filter(o => o !== skip && o.kind === 'mob' && mobKin(o) === base)
    .map(o => (/\s(\d+)$/.exec(o.name || '') || [])[1]).filter(Boolean).map(Number));
  const top = Math.max(20, used.size * 2 + 6), free = [];
  for (let i = 1; i <= top; i++) if (!used.has(i)) free.push(i);
  return `${base} ${free[Math.floor(Math.random() * free.length)]}`;
}
function renumberMobs() {
  if (IS_PLAYER) return;
  for (const t of state.tokens) if (t.kind === 'mob' && t.rnum && !t.numless && !isBoss(t)) { t.name = String(t.name || '').replace(/\s+\d+$/, ''); t.numless = true; } // v.0466: old numbered names lose the number once
  for (const t of state.tokens) {
    if (t.kind !== 'mob' || t.rnum || t.ghost || t.pet || isBoss(t)) continue;
    t.rnum = true; // v.0466: no number added (an ordinary Mob is just its type name)
  }
}
mutate = (orig => function (fn) { return orig(() => { const r = fn(); if (r !== false) { try { renumberMobs(); } catch (e) { console.error(e); } } return r; }); })(mutate);
