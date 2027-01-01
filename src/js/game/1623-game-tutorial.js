/* ---------- v.0626 (GM: "id like the tutorial area to end in a tutorial guild instead of a normal safe room where there is an npc that explain mechanics and answers some general questions") ----------
   • SEWER_TIPS: one short line for each room of the sewer, and a few for a fight, only until you've reached the guild for the first time (meta.tut). How far along you are comes from the game master (g.step)
   • the Tutorial Guild: a saferoom with Tobin, who patches you up for free and answers questions (GAME_ASK), and a small shop. The names are Claude's (GM: no characters from the books)
   What's said here has to stay true: change a rule, change its line. */
const GUILD_PEOPLE = [ { npc: 'master', name: 'Tobin', at: [0.5, 0.36], figure: { sex: 'male', head: 5, skin: 1, hair: 3, beard: 6, hc: 6, top: 5, tc: 5, bottom: 3, bc: 2, shoes: 2 } },
  { npc: 'shop', name: 'Pinch', at: [0.8, 0.3], figure: { sex: 'female', head: 3, skin: 3, hair: 4, beard: 0, hc: 0, top: 3, tc: 0, bottom: 2, bc: 0, shoes: 3 } } ];
const SEWER_TIPS = [ // by room, the first to the last
  ['Click the floor to walk. Drag to turn the view, scroll to zoom.', 'Pick a Mob, then an attack. Right-click the floor to move.'],
  ['One rat. A good one to start on.', 'Click the rat to attack it. The number over it is your chance to hit.'],
  ['Two this time. Try your other buttons, 1 to 6.', 'A turn is an attack and a move, or two moves. Guard (Space) ends it.'],
  ['Drain Lurkers bite hard, but they’re slow.', 'Hit it, then back off. The water slows you down: stay on the walkway.'],
  ['The way up is in this room.', 'The rat is quick, the Lurker hits hard. Your pick which goes first.'] ];
const GAME_ASK = { // what Tobin can tell you
  move: ['Moving', ['Out of a fight, just click where you want to go. E uses whatever is next to you.', 'In a fight, right-click the floor. Green line: one move. Red line: two moves, and no attack.', 'Deep water costs double. Tables and crates can be climbed: from up there you hit 10% more often.']],
  fight: ['Fighting', ['Your turn is an attack and a move, or two moves.', 'An ability takes the place of the move. A potion is free.', 'The number over a Mob is your chance to hit it.']],
  guard: ['Staying alive', ['You dodge and block by yourself.', 'Guard (Space) makes you harder to hurt for a turn.', 'Nothing heals between fights. You can rest once a floor, in a saferoom.', 'Crowd Favor turns your next miss into a hit.']],
  sneak: ['Sneaking', ['A Mob that hasn’t seen you isn’t in the fight yet.', 'A Rogue always sneaks. Anybody else has to learn it.', 'The bigger the group, the harder it is to slip past.']],
  gear: ['Gear and boxes', ['Loot boxes only open in a saferoom. Look in your bag (B).', 'Light armor feeds magic. Medium helps you crit and dodge. Heavy stops damage but costs Dodge.', 'Better grades: Bronze, Silver, Gold, Legendary.']],
  skills: ['Skills', ['A Skill goes up by using it.', 'They start over every run.', 'Weapons and Spells are different. Use one on a Mob that dies and it’s a point toward leveling it, and you keep that for good.']],
  boss: ['Glowing doors', ['Something tough is behind them. They ask before you go in.', 'They only open again when everything in there is dead.', 'You can skip most of them. If one has the key to the way out, it will say so.']],
  death: ['Dying', ['When everybody is down, the run is over.', 'What you earned stays: Favorites, for the class you played.', 'Spend them on that class’s talents, and go again.']] };
GAME_TALK.master = g => { const a = GAME_ASK[GP.ask], me = dkMe(), S = me && gStatsOf(me), hurt = me && (me.hb < S.hpMax || num((me.g || {}).mp) < S.manaMax); return { say: a ? a[0] + '. Right.' : 'You made it out of the pipes. Sit. I’ll patch you up, and you can ask me anything.', ask: Object.entries(GAME_ASK).map(([k, v]) => [k, v[0]]), tips: a ? a[1] : null, opts: [hurt ? ['mend', '🩹 Patch me up (free)'] : null] }; };
GAME_BOSS_ART['Gator Nest'] = 'gator-nest';
/* the guild hall: a classroom more than a tavern. Books along the back, a map table in the middle, Tobin's desk, benches facing it */
DRESS.guild = { biome: 'saferoom', name: 'Guild hall', fits: r => r.w > 6, odds: 1, extra: 0, fill: { wall: ['shelf:scholar', 'Potted Fern', 'Cabinet'] }, lay(rm, R) {
  const X = i => rm.x0 + i, Y = j => rm.y0 + j, w = rm.w, h = rm.h, N = dressTurn(0), S = dressTurn(2), shelf = (x, look) => { const o = rm.put('Bookshelf', x, Y(0), N); if (o) o.look = look; };
  rm.put('Brick Furnace', X(1), Y(0), N); shelf(X(3), 'scholar'); shelf(X(4), 'scrolls'); shelf(X(6), 'scholar'); shelf(X(7), 'alchemy'); rm.put('Cabinet', X(w - 2), Y(0), N);
  { const o = rm.put('Long Table', X(Math.floor(w / 2) - 1), Y(4), 0); if (o) { o.look = 'map'; o.look2 = 'map'; } } for (const i of [-1, 0]) rm.put('Stool', X(Math.floor(w / 2) + i), Y(5), 0);
  for (const i of [1, 2, w - 3, w - 2]) rm.put('Chair', X(i), Y(h - 2), S); rm.put('Suitcases', X(w - 1), Y(h - 1), 1); rm.put('Potted Fern', X(0), Y(h - 1), 0); rm.put('Rain Barrel', X(0), Y(3), 0);
}, after(rm, R) { for (const n of ['Sheet Music', 'Playing Cards']) { const c = rm.pick(rm.cells), o = rm.lay(n, ...c); if (o) o.turn = Math.floor(R() * 4); } } };
if (GAME === 'play') { // the tip, under the name of the area
  const d = document.createElement('div'); d.id = 'gameHint'; d.hidden = true; d.setAttribute('role', 'status'); $('#gameUI').insertBefore(d, $('#gamePage'));
  gameHud = (orig => function () { orig.apply(this, arguments); const g = state.game, on = gameLive() && g && g.learn && g.area === GAME_START && g.status === 'play' && GP.view === 'play' && !GP.win && !gameCovered() && !!dkMe(), near = on && !gFight() && (g.things || []).find(t => t.k === 'lair' && !t.open && !gInLair(t, dkMe()) && gameNear(t, 25)), t = !on ? '' : near ? 'Glowing doors: a tough fight, and a prize. You can walk past.' : (SEWER_TIPS[num(g.step)] || ['', ''])[gFight() ? 1 : 0]; if (GP.hint === t) return; GP.hint = t; d.textContent = t; d.hidden = !t; })(gameHud);
}
