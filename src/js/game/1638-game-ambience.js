/* ---------- v.0654 (GM: "music or ancient noise it's very quiet"; he picked the clip): 🌫️ the sound of a place ----------
   A recording that goes round and round under everything while a run is on, the player's screen only. GAME_AIR says per area which clip, how loud, how deep (pitch) and how much of the top is taken off (Hz), so one clip can be more than one place.
   An area that isn't listed is still: the saferooms, because the quiet is what feels safe, and Cypress Halls, which is waiting for its music. It fades over when you go from one to the next, and out on the title, in death and while the tab is hidden.
   Its own volume in Options (localStorage `air`, 0 to 100). New clips: CC0 and in assets/sfx/CREDITS.txt. */
const GAME_AIR = { 7: ['ambient-dungeon', 1.5, 1, 9000], 0: ['ambient-dungeon', .55, 1.12, 1400], 2: ['ambient-dungeon', 1.1, .82, 5000], 4: ['ambient-dungeon', .6, .7, 1100] }; // The Sewers, Gaslamp District, Still Waters, Vibrant Walls
const gameAirVol = () => { const v = localStorage.getItem('air'); return v == null ? .6 : Math.max(0, Math.min(100, num(v))) / 100; };
const AIR = { buf: {}, on: null, key: '' };
const gameAirWant = () => { const g = state.game; return GAME === 'play' && gameLive() && g && g.status === 'play' && GP.view === 'play' && !document.hidden && gameAirVol() ? GAME_AIR[g.area] || null : null; };
function gameAirLoad(n) { // decoded once, at half the rate: a minute and a half would take a lot of memory otherwise
  if (AIR.buf[n]) return AIR.buf[n] === 1 ? null : AIR.buf[n]; const O = window.OfflineAudioContext || window.webkitOfflineAudioContext; if (!O) return null; AIR.buf[n] = 1;
  fetch(SND_DIR + n + '.ogg').then(r => r.ok ? r.arrayBuffer() : Promise.reject(r.status)).then(b => new O(2, 1, 24000).decodeAudioData(b)).then(b => { AIR.buf[n] = b; }).catch(e => { console.warn('game ambience', n, e); }); return null;
}
function gameAir() { // a few times a second: is the right thing playing?
  const W = gameAirWant(), buf = W && gameAirLoad(W[0]), ac = typeof sfxCtx !== 'undefined' && sfxCtx, key = W ? W.join() : ''; if (!ac || ac.state !== 'running') { if (W && navigator.userActivation && navigator.userActivation.hasBeenActive) sfxAudio(); return; } const t = ac.currentTime, to = (g, v, s) => { g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(v, t + s); };
  if (AIR.on && AIR.key !== key) { const o = AIR.on; AIR.on = null; AIR.key = ''; to(o.g.gain, 0, 1.6); o.src.stop(t + 1.8); } if (!W || !buf) return; const v = W[1] * gameAirVol();
  if (!AIR.on) { const src = ac.createBufferSource(), low = ac.createBiquadFilter(), g = ac.createGain(); src.buffer = buf; src.loop = true; src.playbackRate.value = W[2]; low.type = 'lowpass'; low.frequency.value = W[3]; g.gain.value = 0; src.connect(low); low.connect(g); g.connect(ac.destination); src.start(t, Math.random() * buf.duration); AIR.on = { src, g, v }; AIR.key = key; to(g.gain, v, 2.5); }
  else if (AIR.on.v !== v) { AIR.on.v = v; to(AIR.on.g.gain, v, .15); }
}
if (GAME === 'play') { setInterval(() => { try { gameAir(); } catch (e) { console.warn('game ambience', e); } }, 300); document.addEventListener('visibilitychange', () => { try { gameAir(); } catch (e) {} }); }
