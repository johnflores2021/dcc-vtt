/* ---------- v.0653 (GM: "it's very quiet"; "I would like to lose all the old sounds we didn't pull from the sound pack"): 🔊 what the game sounds like ----------
   The game only, and only recordings: every clip is from the sound pack (assets/sfx, 1540). Nothing built from beeps is played here, not even when a clip is missing: then it stays quiet.
   Only the player's screen plays (sndHere, 1540); the hidden game master never does. How loud is in Options (localStorage `sound`, 0 to 100).
   • A blow: the swing is heard first, what it hits when it lands (gameAttack, 1615, sets the same moments for the picture). A miss is only the swing. What it sounds like goes by what does the hitting: GAME_HITS.
   • What impactStart (1636) shows, crits and last blows, gets weight underneath.
   • Doors, coins, boxes, dying. Only sounds of real things: no jingles, no interface beeps (v.0655, GM: "a few of the digital noises are still in and dont really line up with the vibe"; SND_DIGITAL, 1540, takes them out).
     A fight starts with a blade being drawn, if you carry one (GM: "lets remove the combat start sound"), and a won one ends with its coins.
   • Many things landing at once (a Cleave through five Mobs) are one sound, not five on top of each other, which came out distorted: the same clip at the same pitch isn't started twice within SND_GAP ms (sndDue), unless the second is louder (your own step over a far one).
   Each row: [clip, volume, pitch (0 = as it is, a little different each time), seconds later]. */
const gameVol = () => { const v = localStorage.getItem('sound'); return v == null ? .7 : Math.max(0, Math.min(100, num(v))) / 100; };
const GAME_HITS = { cut: [['slash', 1], ['blunt', .5, 0, .03]], stab: [['slash', .8, 1.15], ['crunch', .4, 0, .02]], blunt: [['blunt', 1], ['crunch', .5, 0, .03]], fist: [['blunt', .85, 1.05]], bite: [['crunch', 1], ['splat', .5, 0, .04]], arrow: [['thunk', 1], ['splat', .4, 0, .02]],
  frost: [['shatter', .7, 1.2], ['blunt', .5, .8]], magic: [['blunt', .9, .65], ['splat', .5, .8, .03]], muck: [['splat', 1], ['blunt', .5]] };
const GAME_HIT_OF = { arrow: 'arrow', frost: 'frost', clod: 'muck', mob: 'muck' }, GAME_FEEL = { crit: [['blunt', 1, .7], ['crunch', .8, .75, .02]], ouch: [['blunt', .8, .75]], mini: [['woodHeavy', 1, .6], ['blunt', 1, .6]], boss: [['woodHeavy', 1, .45], ['blunt', 1, .5], ['shatter', .6, .6, .08]] };
/* v.0654 (GM sent the whole RPG Audio pack): footsteps, coins, a weapon drawn when a fight starts, a boss's doors creaking, your Bag and pages.
   A foot is heard when it comes down (bodyGait, 1634, counts the stride): yours clearly, others on two legs by how near they are, never one you can't see. Sneaking and hiding are nearly silent. */
function gameFeet() {
  const me = dkMe(), o = me && V25.toks.get(me.id); if (!o || !gameVol()) return;
  for (const [id, q] of V25.toks) { const b = q.body; if (!b || (b.beast && (BEASTS[b.beast] || {}).gait !== 'walk')) continue; const n = Math.floor(num(b.step) / Math.PI - .5), was = b.foot; b.foot = n; if (was === undefined || n <= was || num(b.walk) < .3 || !q.g.visible) continue; const t = tok(id); if (!t || t.dead) continue;
    const far = id === me.id ? 0 : Math.hypot(q.g.position.x - o.g.position.x, q.g.position.z - o.g.position.z); if (far > 9) continue; gamePlay([['step', (id === me.id ? 1 : .6 * (1 - far / 9)) * (q.low ? .25 : 1), num(t.size, 1) > 1 ? .7 : 0]]); }
}
const gamePlay = (L, at = 0) => { if (GAME === 'play') for (const [k, vol, rate, wait] of L || []) try { sndPlay(k, { vol, rate: num(rate), at: at + num(wait) }); } catch (e) {} };
function gameHitKind(ev, a) { // what the blow is made of
  if (ev.st) return GAME_HIT_OF[ev.st] || 'magic'; if (!a) return 'blunt'; if (a.g && a.g.cls) { const k = (a.g.sw || {}).k, w = gStatsOf(a).weapon || ''; return /^(fist|punch|kick)$/.test(k) ? 'fist' : /Mace|Hammer|Club|Staff|Flail|Morningstar|Maul|Knuckles/i.test(w) ? 'blunt' : /Dagger|Rapier|Spear/i.test(w) ? 'stab' : 'cut'; }
  const n = ((gDef(a).atk || [])[0] || [''])[0]; return /bite|snap|chomp|gnaw|jaw|fang/i.test(n) ? 'bite' : /claw|slash|cut|slice|rake|cane|blade|tail/i.test(n) ? 'cut' : 'blunt'; // a Mob: by the name of its attack
}
if (GAME) { playSfx = playAtkSfx = sfxNote = doorFxSfx = playChime = () => {}; uiTick = GAME === 'play' ? () => { if (sfxCtx && sfxCtx.state === 'running' || navigator.userActivation && navigator.userActivation.isActive) sndPlay('thunk', { vol: .35, rate: 1.3 }); } : () => {}; } // the built sounds, and the table's own ways of picking one
const SND_GAP = 60, sndDue = new Map(); // clip and pitch: when it was last asked to sound
if (GAME === 'play') {
  sndPlay = (orig => function (kind, o = {}) { // v.0653: see above
    if (!gameVol()) return true; const k = kind + '|' + num(o.rate), now = performance.now(), t = now + num(o.at) * 1000, v = num(o.vol, 1), L = (sndDue.get(k) || []).filter(q => q[0] > now - SND_GAP); sndDue.set(k, L); if (L.some(q => Math.abs(q[0] - t) < SND_GAP && q[1] >= v)) return true;
    const r = orig.apply(this, arguments); if (r) L.push([t, v]); return r;
  })(sndPlay);
  gameAttack = (orig => function (ev) { orig.apply(this, arguments); const a = tok(ev.by), K = GAME_STREAK[ev.st], go = K ? K[2] / 1000 : .13, land = K ? (K[2] + K[3]) / 1000 : .28; gamePlay([['swish', K ? .7 : 1, K && ev.st !== 'arrow' ? .7 : 0]], go); if (!ev.miss) gamePlay(GAME_HITS[gameHitKind(ev, a)], land); })(gameAttack);
  impactStart = (orig => function (k) { gamePlay(GAME_FEEL[k]); return orig.apply(this, arguments); })(impactStart);
  { let at = 0; const to = new Map(); gameDoorSwing = (orig => function (now) { for (const q of GAME_DOOR.leaves) { const was = to.get(q.key); to.set(q.key, q.to); if (was === undefined || was === q.to || now - at < 120) continue; at = now; const open = Math.abs(q.to) > Math.abs(was); gamePlay(open ? [['doorOpen', 1], ...(q.big ? [['creak', 1, .7]] : [])] : [['doorClose', 1, .85], ['woodHeavy', .7, .7, .05]]); } return orig.apply(this, arguments); })(gameDoorSwing); }
  gameFrame = (orig => function () { orig.apply(this, arguments); gameFeet(); })(gameFrame);
  let S = null; // what was already heard; nothing plays for what was there when the page opened
  gameHud = (orig => function () { orig.apply(this, arguments); const g = state.game; if (!g || !gameLive()) return; const F = gFight(), n = { run: g.run, fight: F ? F.id : '', won: (g.won || {}).id || '', box: (g.opened || {}).id || '', dead: g.status === 'dead', gold: num((dkMe() || {}).gold), on: dkMe() ? equippedIds(dkMe()).join() : '', win: GP.win, parry: ((state.floats || []).filter(f => f.text === 'Parried').pop() || {}).id || '' }, o = S; S = n; if (!o || o.run !== n.run) return;
    if (n.fight && n.fight !== o.fight) { const w = dkMe() ? gStatsOf(dkMe()).weapon || '' : ''; if (/sword|dagger|rapier|axe|spear/i.test(w)) gamePlay([['draw', 1, 0, .15]]); } if (n.gold !== o.gold && n.box === o.box /* a box has coins of its own */) gamePlay([['coins', Math.abs(n.gold - o.gold) < 5 ? .6 : 1]], n.won !== o.won ? .5 : 0); if (n.parry && n.parry !== o.parry) gamePlay([['clang', .9, 1.3]]); if (n.on !== o.on) gamePlay([['leather', 1]]); else if (n.win !== o.win && n.win) gamePlay([[n.win === 'bag' ? 'leather' : 'page', .7]]); if (n.box && n.box !== o.box) gamePlay([['latch', 1], ['creak', .8, 0, .06], ['coins', .8, 0, .3], ...(g.opened.tier >= 3 ? [['clang', .7, .8, .45]] : [])]); if (n.dead && !o.dead) gamePlay([['woodHeavy', 1, .5, .15], ['clang', .7, .55, .3]]); })(gameHud);
  $('#gameOpt').addEventListener('input', e => { const id = e.target.id, k = { goVol: 'sound', goAir: 'air', goMusic: 'music' }[id]; if (!k) return; try { localStorage.setItem(k, e.target.value); } catch (x) {} $('#' + id + 'N').textContent = gameSay(num(e.target.value) / 100); if (k !== 'sound') gameAir(); });
  $('#gameOpt').addEventListener('change', e => { if (e.target.id === 'goVol') gamePlay(GAME_HITS.cut); }); // let go: hear how loud that is
}
const gameSay = v => v ? Math.round(v * 100) + '%' : 'Off', gameVolHTML = () => '<h3>Sound</h3>' + [['goVol', 'Effects', gameVol()], ['goAir', 'Ambience', gameAirVol()], ['goMusic', 'Music', gameMusicVol()]].map(([id, n, v]) => `<div class="goVol"><label for="${id}">${n}</label><input type="range" id="${id}" min="0" max="100" step="5" value="${Math.round(v * 100)}"><b id="${id}N">${gameSay(v)}</b></div>`).join('');
