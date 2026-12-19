/* ---------- v.0472 (GM request): while the GM edits, players can't do anything and their screens are covered ---------- */
scenario('Rounds & board', 'Players wait (and are covered) while the GM edits', 'Testy’s deck tries to move, throw and send a bug report while the GM is in ✏️ Edit mode: nothing happens, and the TV and decks get a cover card instead of the board. Once the GM goes live, the same move works.', async T => {
  T.board({ walls: [[6, 0, 6, 12]] });
  const c = T.crawler({ name: 'Testy', x: 2, y: 3 }), m = T.mob({ name: 'Goblin', x: 9, y: 3 });
  state.claims = { [c.id]: { dev: 'D1' } }; T.show();
  await T.say('The GM opens ✏️ Edit mode.');
  editStart(); await T.wait(600);
  T.check('Edit mode is on, players covered by default', editOn() && editCovered());
  const out = editCoverState(editLive.state, playerState());
  T.check('the TV and decks get the cover card', out.cover && out.cover.on === true, out.cover && out.cover.title);
  T.check('no Mobs, walls or objects go out while covered', !out.tokens.some(t => t.kind === 'mob') && !out.walls.length && !out.objects.length);
  T.check('their own crawler still goes out (their sheet)', out.tokens.some(t => t.id === c.id));
  await T.say('Testy’s deck tries to move, end the turn and send a bug report.');
  requestIn({ kind: 'deckMove', crawlerId: c.id, dev: 'D1', x: 4, y: 3 }); await T.wait(200);
  requestIn({ kind: 'deckEndTurn', crawlerId: c.id, dev: 'D1' });
  requestIn({ kind: 'deckBug', crawlerId: c.id, dev: 'D1', text: 'testing' }); await T.wait(200);
  T.check('the move waited', c.x === 2 && c.y === 3, `${c.x},${c.y}`);
  T.check('no bug report got in', !(state.bugInbox || []).some(b => /testing/.test(b.text || '')));
  T.check('the deck is told why', /setting something up/.test(((state.deckNotes || {})[c.id] || {}).text || ''));
  T.check('claiming a crawler still works', EDIT_OK_REQS.includes('claim') && EDIT_OK_REQS.includes('ping'));
  await T.say('The GM goes live.');
  editPublish(true); await T.wait(400);
  requestIn({ kind: 'deckMove', crawlerId: c.id, dev: 'D1', x: 4, y: 3 }); await T.wait(300); await T.settle();
  T.check('out of Edit mode the move goes through', c.x === 4 && c.y === 3, `${c.x},${c.y}`);
  T.check('nothing is covered any more', !(playerState().cover || {}).on);
  void m;
});
