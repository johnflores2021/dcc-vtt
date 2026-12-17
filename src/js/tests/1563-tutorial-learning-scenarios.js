/* ---------- v.0404: 🧪 learning Skills by trying them on the Tutorial Floors ---------- */
scenario('Crawlers', 'Tutorial Floors: try a Skill untrained, learn it at the 2-hour advancement', 'On Floor 1 Cody tries Lore untrained (and fails). At the 2-hour Skill Advancement he gets to pick it and learns it at Rank 1. On Floor 3 the same try teaches nothing (Core p. 58).', async T => {
  T.board(); mutate(() => { state.floor = 1; });
  const c = T.crawler({ name: 'Cody', x: 5, y: 5, int: 4, skills: [] });
  T.roll(2); mutate(() => { startRoll({ crawlerId: c.id, label: 'Lore (untrained)', kind: 'check', dc: 12, mod: 2, modes: ['dis'] }); revealRoll(); });
  T.check('trying it untrained counts, even on a fail', (c.tutTried || []).includes('Lore'), JSON.stringify(c.tutTried));
  if (state.roll) mutate(() => closeRoll());
  T.roll(5); mutate(() => { startRoll({ crawlerId: c.id, label: 'Catcher (untrained)', kind: 'check', dc: 12, mod: 2, modes: ['dis'] }); revealRoll(); });
  T.check("a Passive Skill (Catcher) doesn't count", !(c.tutTried || []).includes('Catcher'));
  if (state.roll) mutate(() => closeRoll());
  await T.say('Two hours of play later: Skill Advancement.');
  mutate(() => advChecks('two'));
  T.check('Cody is offered Lore', (c.learnOffer || []).includes('Lore'), JSON.stringify(c.learnOffer));
  mutate(() => tutLearn(c, 'Lore'));
  T.check('Cody knows Lore at Rank 1', rankOf(c, 'Lore') === 1, rankOf(c, 'Lore'));
  T.check('the choice is used up', !(c.learnOffer || []).length);
  await T.say('Now on Floor 3: trying a Skill untrained teaches nothing.');
  mutate(() => { state.floor = 3; });
  T.roll(15); mutate(() => { startRoll({ crawlerId: c.id, label: 'Streetwise (untrained)', kind: 'check', dc: 16, mod: 0, modes: ['dis'] }); revealRoll(); });
  T.check('nothing tracked on Floor 3', !(c.tutTried || []).includes('Streetwise'), JSON.stringify(c.tutTried));
  if (state.roll) mutate(() => closeRoll());
});
