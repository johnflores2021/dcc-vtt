/* ---------- v.0654 (GM: "music or ancient noise it's very quiet"; he picked the clip): 🌫️ the sound of a place ----------
   A recording that goes round and round under everything while a run is on, the player's screen only. GAME_AIR says per area which clip, how loud, how deep (pitch) and how much of the top is taken off (Hz), so one clip can be more than one place.
   An area that isn't listed is still: the guild, which has music, and Cypress Halls, which is waiting for its music. It fades over when you go from one to the next, and out on the title, in death and while the tab is hidden.
   v.0656 (GM: "i would like to add some safe room music something light and relaxing"; he picked "Safe Space"): 🎵 music works the same way, on a channel of its own: every saferoom, and softer while you talk to somebody or have a window open.
   A new piece is a row in GAME_MUSIC, by the area's number or its kind.
   Each has its own volume in Options (localStorage `air` and `music`, 0 to 100). New clips: CC0 and in assets/sfx/CREDITS.txt. */
const GAME_AIR = { 7: ['ambient-dungeon', 1.5, 1, 9000], 0: ['ambient-dungeon', .55, 1.12, 1400], 2: ['ambient-swamp', 1, 1, 12000], 4: ['ambient-forest', .95, 1, 12000], 1: ['ambient-bar', .3, 1, 2600], 3: ['ambient-bar', .26, .97, 2600], 5: ['ambient-bar', .2, .94, 1500] }; // The Sewers, Gaslamp District; v.0663 (GM's picks): Still Waters, Vibrant Walls and the saferooms' guests, low under the music
/* v.0657 (GM's pick; "mini bosses maybe dont need it cause they are so short"): 🥁 the Boss's music. By the stage door of the last saferoom only the bass comes through; it's held back while you walk into his hall, and all there once the fight starts; it stops dead with his last blow.
   One row per Boss in GAME_BOSS_MUSIC. music-boss-3 (at about 1.15) is saved for another fight (GM). */
const GAME_MUSIC = { safe: ['music-safe-space', 1.1, 1, 0] }, GAME_BOSS_MUSIC = { 'Madame Encore': ['music-hard-boss', .7], 'Hide-Hitter Crib Daddy': ['music-hard-boss', .7] };
const GAME_RUN_BOSS = 'Madame Encore'; // who waits behind the stage door
function gameBossMusic(g) { // null: not now
  const me = dkMe(); if (!me) return null; const b = g.boss && tok(g.boss), M = GAME_BOSS_MUSIC[g.kind === 'boss' && b ? b.name : GAME_RUN_BOSS]; if (!M) return null; const [n, v] = M;
  if (g.kind === 'boss') return !b || b.dead ? null : gFight() ? [n, v, 1, 0] : [n, v * .55, 1, 700];
  const door = (g.things || []).find(q => q.k === 'exit' && q.boss2); if (!door) return null; const d = Math.hypot(me.x - door.x, me.y - door.y); AIR.near = d < (AIR.near ? 6 : 4.5); return AIR.near ? [n, Math.round(v * (.75 - d / 14) * 20) / 20, 1, 230] : null; // the last saferoom, by the stage door: through the wall
}
const gameLoopVol = (k, d) => { const v = localStorage.getItem(k); return v == null ? d : Math.max(0, Math.min(100, num(v))) / 100; }, gameAirVol = () => gameLoopVol('air', .6), gameMusicVol = () => gameLoopVol('music', .5);
const AIR = { buf: {}, on: null, key: '', rate: 24000 }, MUSIC = { buf: {}, on: null, key: '', rate: 32000 }; // the rate a clip is kept at: at full rate a minute and a half would take a lot of memory
const gameHeard = () => { const g = state.game; return GAME === 'play' && gameLive() && g && g.status === 'play' && GP.view === 'play' && !document.hidden ? g : null; };
const gameAirWant = () => { const g = gameHeard(); return g && gameAirVol() ? GAME_WX_AIR[gameWeather(g)] || GAME_AIR[g.area] || null : null; }; // v.0661: the weather's sound comes before the place's (1643)
const gameMusicWant = () => { const g = gameHeard(); return g && gameMusicVol() ? gameBossMusic(g) || GAME_MUSIC[g.area] || GAME_MUSIC[g.kind] || null : null; };
function gameLoopLoad(C, n) { // decoded once
  if (C.buf[n]) return C.buf[n] === 1 ? null : C.buf[n]; const O = window.OfflineAudioContext || window.webkitOfflineAudioContext; if (!O) return null; C.buf[n] = 1;
  fetch(SND_DIR + n + '.ogg').then(r => r.ok ? r.arrayBuffer() : Promise.reject(r.status)).then(b => new O(2, 1, C.rate).decodeAudioData(b)).then(b => { C.buf[n] = b; }).catch(e => { console.warn('game loop', n, e); }); return null;
}
function gameLoop(C, W, vol, from) { // is the right thing playing, as loud as it should be? from: where it starts, 0 to 1
  const buf = W && gameLoopLoad(C, W[0]), ac = typeof sfxCtx !== 'undefined' && sfxCtx, key = W ? W[0] + ',' + W[2] : '', low = (W && W[3]) || 20000; if (!ac || ac.state !== 'running') { if (W && navigator.userActivation && navigator.userActivation.hasBeenActive) sfxAudio(); return; }
  const t = ac.currentTime, to = (g, v, s) => { g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(v, t + s); };
  if (C.on && C.key !== key) { const o = C.on; C.on = null; C.key = ''; const s = C === MUSIC && (state.game || {}).kind === 'boss' ? .12 : 1.6; /* the Boss's last blow cuts it off */ to(o.g.gain, 0, s); o.src.stop(t + s + .2); } if (!W || !buf) return; const v = W[1] * vol;
  if (!C.on) { const src = ac.createBufferSource(), g = ac.createGain(); src.buffer = buf; src.loop = true; src.playbackRate.value = W[2]; g.gain.value = 0; const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = low; src.connect(f); f.connect(g); g.connect(ac.destination); src.start(t, from * buf.duration); C.on = { src, g, f, v, low, t, from: from * buf.duration, dur: buf.duration, rate: W[2] }; C.key = key; to(g.gain, v, 2.5); }
  else { if (C.on.v !== v) { C.on.v = v; to(C.on.g.gain, v, .35); } if (C.on.low !== low) { const q = C.on.f.frequency; C.on.low = low; q.cancelScheduledValues(t); q.setValueAtTime(q.value, t); q.exponentialRampToValueAtTime(low, t + .5); } } // through the doors: it opens up
}
function gameAir() { gameLoop(AIR, gameAirWant(), gameAirVol(), Math.random()); gameLoop(MUSIC, gameMusicWant(), gameMusicVol() * (GP.talk || GP.win ? .55 : 1), 0); }
if (GAME === 'play') { setInterval(() => { try { gameAir(); } catch (e) { console.warn('game ambience', e); } }, 300); document.addEventListener('visibilitychange', () => { try { gameAir(); } catch (e) {} }); }
