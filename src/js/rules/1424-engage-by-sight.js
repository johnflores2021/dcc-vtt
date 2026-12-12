/* ---------- v.0211 (GM request): only Mobs that can actually see a crawler join the fight ----------
   Before: at the start of combat, if no Mob could see any crawler, every Mob joined ("the GM started this on purpose"), and a
   joining Mob pulled in every unaware Mob that could see it, so whole maps woke up at once.
   Now, at the start of combat and at the start of every round, a Mob joins only if it can see a crawler itself:
   in line of sight, within 120 ft, the crawler not sneaking, and the crawler not in darkness (unless the Mob sees in the dark).
   Everyone else stays 💤 unaware until they see someone, get hit, hear a ✊ knock, notice a 👁 peek, or you declare an Attack for
   them. A Mob that gets attacked still alerts the unaware Mobs that can see it. */
const MOB_SIGHT_FT = 120;
const mobSeesCrawler = (m, c) => !!c && !c.sneak && !c.dead && inScene(c) && distFt(m, c) <= MOB_SIGHT_FT && losOK(m, c) && (lightOf(c) !== 'dark' || seesInDark(m));
engageScan = function (fresh) {
  if (!state.combat.active) return;
  const mobs = liveMobs(), crew = state.tokens.filter(t => t.kind === 'crawler' && !t.dead && inScene(t));
  if (fresh) mobs.forEach(m => { m.unaware = true; m.engSeen = 1; delete m.engFresh; });
  const joined = mobs.filter(m => m.unaware && crew.some(c => mobSeesCrawler(m, c)));
  joined.forEach(m => { delete m.unaware; });
  if (joined.length && !fresh && !IS_PLAYER) toast(`💢 ${joined[0].name}${joined.length > 1 ? ` and ${joined.length - 1} more` : ''} join${joined.length === 1 ? 's' : ''} the fight.`);
  if (joined.length) log(`💢 ${joined.map(m => m.name).join(', ')} ${joined.length === 1 ? 'sees' : 'see'} the crawlers and ${joined.length === 1 ? 'joins' : 'join'} the fight.`);
  // a sneaking crawler an engaged Mob can see is found out
  for (const c of state.tokens) if (c.kind === 'crawler' && c.sneak && mobs.some(m => !m.unaware && !((c.sneak && c.sneak.lost) || []).includes(m.id) && losOK(m, c))) { delete c.sneak; log(`👀 ${c.name} is spotted.`); }
};
