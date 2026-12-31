/* ---------- v.0344: recorded sound pack — real hits, doors, dice, clicks and fanfares ----------
   Clips live in assets/sfx/ (Kenney packs, CC0 public domain; CREDITS.txt there lists each source file). Every sound the
   app used to build from beeps now plays a recording when there is one, with a small random pitch change so repeats don't
   sound copied. Anything with no recording (spells, lightning, explosions, gunshots) keeps its built sound, and a few get a
   recording layered on top (a bite's crunch, an arrow's thunk, a miss's swish). Toggles → Recorded sounds turns the pack
   off and brings back every old sound. Where sounds play (this screen / the TV / off) still follows Roll sounds.
   Crawlers' hits and misses get a sound now too (only Mobs' had one). */
const SND_DIR = 'assets/sfx/';
const SND = {
  slash: ['slash-1', 'slash-2', 'slash-3'], blunt: ['blunt-1', 'blunt-2', 'blunt-3'], crunch: ['crunch-1', 'crunch-2', 'crunch-3'],
  thunk: ['thunk-1', 'thunk-2', 'thunk-3'], splat: ['splat-1', 'splat-2', 'splat-3'], swish: ['swish-1', 'swish-2', 'swish-3'],
  knock: ['knock-1', 'knock-2', 'knock-3'], doorOpen: ['door-open-1', 'door-open-2'], doorClose: ['door-close-1', 'door-close-2', 'door-close-3'],
  plank: ['plank-1', 'plank-2', 'plank-3'], latch: ['latch-1'], woodHeavy: ['wood-heavy-1', 'wood-heavy-2', 'wood-heavy-3'],
  shatter: ['shatter-1', 'shatter-2', 'shatter-3'], dice: ['dice-1', 'dice-2', 'dice-3', 'dice-4'], click: ['click-1', 'click-2', 'click-3'],
  notify: ['notify-1'], fanCrit: ['fan-crit'], fanGreat: ['fan-great'], fanMajor: ['fan-major'], fanFail: ['fan-fail'],
  sting: ['sting-fight'], fanReward: ['fan-reward'],
  // v.0654: the rest of Kenney's RPG Audio, only fetched by the game (1637)
  ...(GAME === 'play' ? { step: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => 'step-' + n), coins: ['coins-1', 'coins-2'], draw: ['draw-1', 'draw-2', 'draw-3'], creak: ['creak-1', 'creak-2', 'creak-3'], leather: ['leather-1', 'leather-2', 'leather-3'], page: ['page-1', 'page-2', 'page-3'], clang: ['clang-1', 'clang-2', 'clang-3'], burn: ['burn-1', 'burn-2', 'burn-3', 'burn-4'], missile: ['burn-5'], smite: ['smite-1'], drain: ['drain-1'], grave: ['grave-1'], rumble: ['rumble-1'], mud: ['mud-1'], clod: ['clod-1', 'clod-2', 'clod-3', 'clod-4'], thump: ['thump-1'], wind: ['wind-1', 'wind-2'], hush: ['hush-1'], gust: ['gust-1'], earth: ['earth-1', 'earth-2', 'earth-3'], plant: ['plant-1', 'plant-2'], heal: ['heal-1', 'heal-2'], drip: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => 'drip-' + n), ...Object.fromEntries(['zap', 'ice', 'water'].map(k => [k, [1, 2, 3, 4, 5].map(n => k + '-' + n)])) } : {})
};
// v.0655 (GM: "a few of the digital noises are still in and dont really line up with the vibe"): the jingles and interface beeps are the table app's only. The game doesn't have them at all, so asking for one is silence
const SND_DIGITAL = ['fanCrit', 'fanGreat', 'fanMajor', 'fanFail', 'fanReward', 'sting', 'notify', 'click']; if (GAME) for (const k of SND_DIGITAL) delete SND[k];
// loudness per sound after every clip is levelled to the same peak
const SND_GAIN = { slash: .7, blunt: .75, crunch: .6, thunk: .6, splat: .55, swish: .45, knock: .7, doorOpen: .6, doorClose: .7, plank: .6, latch: .6,
  woodHeavy: .8, shatter: .5, dice: .8, click: .22, notify: .35, fanCrit: .55, fanGreat: .5, fanMajor: .5, fanFail: .5, sting: .55, fanReward: .5, step: .3, coins: .6, draw: .5, creak: .4, leather: .5, page: .5, clang: .4, zap: .75, burn: .7, ice: .7, missile: .65, smite: .7, drain: .7, grave: .75, rumble: .8, mud: .8, clod: .7, thump: .75, wind: .6, hush: .55, gust: .6, earth: .75, plant: .6, heal: .6, water: .55, drip: .6 };
const sndBuf = {}, sndLevel = {}, sndHits = {}; let sndLoading = null, sndSeed = 987654321;
const sndRand = () => (sndSeed = (sndSeed * 16807) % 2147483647) / 2147483647; // its own dice: a scenario's fixed rolls stay untouched
// scenarios keep the built sounds: some built sounds draw random numbers, and a scenario's scripted rolls were tuned with them
const sndOn = () => !(state && state.sndPackOff) && !(typeof SCN !== 'undefined' && SCN.running);
const sndHere = () => GAME ? GAME === 'play' /* v.0653 (1637) */ : IS_PLAYER ? !IS_DECK && sfxMode() === 'tv' : sfxMode() === 'gm';
function sndLoad() { // decoded off to the side, so loading doesn't need the page's sound to be switched on yet
  if (sndLoading) return sndLoading;
  const O = window.OfflineAudioContext || window.webkitOfflineAudioContext; if (!O) return (sndLoading = Promise.resolve());
  const dec = new O(1, 1, 44100), names = [...new Set(Object.values(SND).flat())];
  sndLoading = Promise.all(names.map(n => fetch(SND_DIR + n + '.ogg').then(r => r.ok ? r.arrayBuffer() : Promise.reject(r.status))
    .then(b => dec.decodeAudioData(b)).then(buf => {
      const d = buf.getChannelData(0); let pk = 0; for (let i = 0; i < d.length; i++) { const v = Math.abs(d[i]); if (v > pk) pk = v; }
      sndBuf[n] = buf; sndLevel[n] = pk > .01 ? .8 / pk : 1;
      if (/^dice-/.test(n)) { // where each knock starts inside a throw, so one collision can play one knock
        const hits = [], gap = Math.floor(buf.sampleRate * .05); let last = -gap;
        for (let i = 0; i < d.length; i++) if (Math.abs(d[i]) > pk * .1 && i - last > gap) { hits.push(Math.max(0, i - 40) / buf.sampleRate); last = i; }
        sndHits[n] = hits;
      }
    }).catch(() => {})));
  return sndLoading;
}
setTimeout(sndLoad, 1500);
function sndPlay(kind, { at = 0, vol = 1, rate = 0, offset = 0, dur = 0, name = '' } = {}) {
  if (!sndOn()) return false; if (GAME && (GAME !== 'play' || !gameVol())) return true; // v.0653: the game has its own volume, and its hidden game master is silent
  const list = SND[kind]; if (!list) return false;
  const ready = name ? [name].filter(n => sndBuf[n]) : list.filter(n => sndBuf[n]); if (!ready.length) { sndLoad(); return false; }
  const ac = sfxAudio(); if (!ac) return false;
  const n = ready[Math.floor(sndRand() * ready.length)], src = ac.createBufferSource(), g = ac.createGain();
  src.buffer = sndBuf[n]; src.playbackRate.value = rate || (.94 + sndRand() * .12);
  g.gain.value = (SND_GAIN[kind] == null ? .6 : SND_GAIN[kind]) * sndLevel[n] * vol * (GAME ? gameVol() : .6);
  src.connect(g); g.connect(ac.destination);
  const t = ac.currentTime + .02 + at;
  if (dur) { g.gain.setValueAtTime(g.gain.value, t + dur * .7); g.gain.linearRampToValueAtTime(0, t + dur); src.start(t, offset, dur); } else src.start(t, offset);
  return true;
}
// ===== Roll results: crit, amazing, major fail, critical fail =====
playSfx = (orig => function (kind) {
  const k = { crit: 'fanCrit', great: 'fanGreat', major: 'fanMajor', critfail: 'fanFail' }[kind];
  if (k && sndPlay(k)) return; return orig.apply(this, arguments);
})(playSfx);
// ===== Attacks =====
playAtkSfx = (orig => function (kind) {
  if (!sndOn()) return orig.apply(this, arguments.length && /^pc:/.test(kind) ? ['mob:' + kind.slice(3)] : arguments);
  const typ = String(kind).replace(/^(mob|pc):/, ''), synth = () => orig.call(this, kind === 'spell' || kind === 'whiff' ? kind : 'mob:' + typ);
  if (kind === 'whiff') { synth(); sndPlay('swish', { vol: .9 }); return; }
  if (kind === 'spell') return synth();
  if (typ === 'slash') { if (!sndPlay('slash')) return synth(); sndPlay('blunt', { at: .06, vol: .55 }); return; }
  if (typ === 'bite') { synth(); sndPlay('crunch', { at: .12 }); return; }
  if (typ === 'arrow') { synth(); sndPlay('thunk', { at: .3 }); return; }
  if (typ === 'spit') { synth(); sndPlay('splat', { at: .25 }); return; }
  return synth(); // burst, lightning, beam and the rest keep their built sound
})(playAtkSfx);
// a crawler's own attack animation gets a sound too (before, only Mobs' and Spells' did)
pushVfx = (orig => function (src, dst, opts = {}) {
  const before = ((state.vfxq || []).slice(-1)[0] || {}).id, res = orig.apply(this, arguments);
  const ev = (state.vfxq || []).slice(-1)[0];
  if (ev && ev.id !== before && !ev.snd && src && dst && src !== dst && src.kind === 'crawler' && !opts.heal && !opts.buff) {
    const type = ev.type || opts.type || inferVfx(opts.name || '', opts).type; if (['slash', 'bite', 'arrow', 'spit'].includes(type)) ev.snd = opts.miss ? 'whiff' : 'pc:' + type;
  }
  return res;
})(pushVfx);
// ===== Doors =====
doorFxSfx = (orig => function (kind) {
  if (!sndOn() || !sndHere()) return orig.apply(this, arguments);
  const ok = kind === 'knock' ? [0, .28, .56].map(at => sndPlay('knock', { at })).every(Boolean)
    : kind === 'open' ? sndPlay('doorOpen') : kind === 'close' ? sndPlay('doorClose')
    : kind === 'barricade' ? [0, .22, .5, .72].map(at => sndPlay('plank', { at, vol: .8 })).every(Boolean)
    : kind === 'unbar' ? sndPlay('latch') : kind === 'hold' ? sndPlay('woodHeavy', { vol: .7 }) : false;
  if (!ok) return orig.apply(this, arguments);
})(doorFxSfx);
doorBashSfx = (orig => function (kind) {
  if (!sndOn() || !sndHere()) return orig.apply(this, arguments);
  const ok = kind === 'thud' ? sndPlay('woodHeavy') : kind === 'crack' ? sndPlay('plank') && sndPlay('woodHeavy', { at: .05, vol: .8 }) : sndPlay('knock', { vol: .5 });
  if (!ok) return orig.apply(this, arguments);
})(doorBashSfx);
// ===== Dice: each collision plays one real knock cut from a recorded throw =====
diceClack = (orig => function (v) {
  if (!sndOn()) return orig.apply(this, arguments);
  const names = SND.dice.filter(n => sndHits[n] && sndHits[n].length); if (!names.length) { sndLoad(); return orig.apply(this, arguments); }
  const n = names[Math.floor(sndRand() * names.length)], hits = sndHits[n], off = hits[Math.floor(sndRand() * hits.length)];
  if (!sndPlay('dice', { name: n, offset: off, dur: .11, vol: Math.min(1, .25 + num(v) / 30) })) return orig.apply(this, arguments);
})(diceClack);
// ===== A Mob or crawler dying: the token bursts into shards =====
juiceDie = (orig => function (t) { const r = orig.apply(this, arguments); if (sndHere()) { if (GAME) { sndPlay('splat'); sndPlay('crunch', { at: .05 }); } /* v.0631: wet, not glass */ else sndPlay('shatter'); } return r; })(juiceDie);
// ===== FIGHT!, rewards and other System notifications =====
let sndCeleb = null;
renderCelebrate = (orig => function () {
  orig.apply(this, arguments); if (GAME) return; // v.0655 (GM): no jingles in the game
  const cb = state.celebrate; if (!cb || cb.id === sndCeleb || Date.now() - cb.t > 8000) return;
  const first = sndCeleb === null; sndCeleb = cb.id; if (first && Date.now() - cb.t > 1500) return; // an old banner when the page opens stays quiet
  if (!sndHere()) return;
  const title = cb.title || '';
  sndPlay(/FIGHT|SURPRISE ROUND/i.test(title) ? 'sting' : JUICE_REWARD.test(title) ? 'fanReward' : 'notify');
})(renderCelebrate);
// ===== Button clicks =====
uiTick = (orig => function () {
  if (!sndOn()) return orig.apply(this, arguments);
  if (state.tickOff || sfxMode() === 'off' || (IS_PLAYER && !IS_DECK)) return;
  const ac = sfxAudio(); if (!ac || ac.state !== 'running') return;
  if (!sndPlay('click', { rate: .97 + sndRand() * .06 })) return orig.apply(this, arguments);
})(uiTick);
