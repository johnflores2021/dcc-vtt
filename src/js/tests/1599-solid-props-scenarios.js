/* v.0570: props are solid in the game, and low ones are high ground */
scenario('Crawlers', 'In the game, props block the way and tables are high ground', 'Testy walks around a pillar instead of through it, then climbs a table (5 ft extra) and attacks a Mob on the floor with Advantage.', async T => {
  T.board({ cols: 14, rows: 8 }); const c = T.crawler({ name: 'Testy', x: 2, y: 4 }), m = T.mob({ name: 'Dummy', x: 9, y: 4 }), put = (n, x, y) => placeObject(OBJECT_TEMPLATES.find(o => o.name === n), x, y);
  mutate(() => { state.mode = 'combat'; state.fog.ambient = 'bright'; state.objects = []; put('Stone Pillar', 4, 4); put('Table', 8, 4); }); T.show();
  const flat = findPath(c, c, { x: 8, y: 4 }).cost; T.check('at the table props stay as they were', !!findPath(c, c, { x: 4, y: 4 }));
  const was = state.game; state.game = { things: [] };
  try {
    T.check('nobody can stand in a pillar', !findPath(c, c, { x: 4, y: 4 })); const p = findPath(c, c, { x: 6, y: 4 }); T.check('the way goes round it', p && !p.path.some(q => q.x === 4 && q.y === 4), p && JSON.stringify(p.path));
    T.check('climbing the table costs 5 ft more', findPath(c, c, { x: 8, y: 4 }).cost === flat + 5, flat + ' → ' + findPath(c, c, { x: 8, y: 4 }).cost);
    const a = { name: 'Club', range: 5 }; mutate(() => { c.x = 8; c.y = 3; }); T.check('no high ground on the floor', !envMods(c, m, a).notes.some(n => /high ground/.test(n))); mutate(() => { c.x = 8; c.y = 4; }); T.show();
    const e = envMods(c, m, a); T.check('Advantage from the table', e.modes.includes('adv') && e.notes.some(n => /on the table/.test(n)), e.notes.join());
  } finally { state.game = was; if (!was) delete state.game; }
});
