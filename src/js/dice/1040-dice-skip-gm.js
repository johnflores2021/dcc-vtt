/* ---------- v.0075: 3D dice can be skipped on the GM screen only (off by default); the TV and decks keep them ---------- */
act = (orig => function (name, id, el) {
  if (name === 'diceGMToggle') { mutate(() => { state.diceGM = !state.diceGM; }); toast(state.diceGM ? '🎲 Dice on your GM screen too.' : '🎲 No dice on your GM screen: rolls show their numbers right away. The TV and decks still roll them.'); return; }
  return orig(name, id, el);
})(act);

