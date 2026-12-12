/* ---------- v.0240 (GM request): when Mobs notice the crawlers outside a fight, the fight starts ----------
   A failed 👁 Peek or 🤫 Open quietly, or a crawler spotted while 🥷 sneaking up, on the battle board: combat starts at once
   (no Setup step, no Surprise round: getting noticed loses you the jump). The Mobs that noticed are in the fight, along with
   every Mob that can see a crawler (v.0295: not every Mob that can see the one that noticed), and they go after the crawler they noticed. It goes straight to Round 1, Step 1: Declare with
   the Mob AI's turns already planned; adjust anything, then move on as usual.
   On the Explore board nothing starts by itself (you get a heads-up toast): move to the battle map when you're ready. */
function noticedFight(c, noticers, why) {
  if (IS_PLAYER || state.combat.active || state.mode !== 'combat') return false;
  startCombat(false);
  const live = (noticers || []).map(m => tok(m.id)).filter(m => m && !m.dead);
  live.forEach(m => { delete m.unaware; delete m.engFresh; if (c) m.aiGrudge = c.id; }); // v.0295 (GM ruling): no chain through the noticer's sight; Mobs that can see the crawler join via the start-of-fight check
  if (state.combat.setup) nextStep(); // skip Setup: straight to Declare, and the Mob AI plans
  log(`👀 ${why || `${c ? c.name : 'The crawlers'} ${c ? 'is' : 'are'} noticed`}: the fight starts and the Mobs act first.`);
  celebrate('👀 NOTICED!', [`${live.length ? live[0].name + (live.length > 1 ? ` and ${live.length - 1} more` : '') : 'The Mobs'} spotted ${c ? c.name : 'you'}`, 'Round 1 · Mobs act first'], '#ef4444');
  return true;
}
