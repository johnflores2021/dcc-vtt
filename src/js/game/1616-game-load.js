/* ---------- v.0618 (GM: "start hiding the maps loading behind a load screen"; "keep the area card up until the map is fully drawn"): the load screen ----------
   The card with the area's name used to go as soon as the map was laid out, while its pictures were still arriving, so walls and props popped in. It now stays until the 3D board has every
   picture, has built everything and has drawn it a few times behind the card; then it fades away.
   Every picture counts by itself, whoever asked for it (three.js, or a plain Image), so a new area needs nothing extra here. A picture that never comes can't lock anybody out: after 12 seconds
   without anything new the card goes anyway. Until then nothing you press reaches the game, and Mobs can't notice anybody before their first step (t.g.at0, 1602), so nothing starts out of sight. */
const GAME_LOAD = { quiet: 400, stuck: 12000, busy: 5000, fade: 350 }; // ms: still for this long = done; nothing new for this long = give up waiting; all pictures in but still building
const GAME_TIPS = ['Mobs that have not seen you are not in the fight yet.', 'A turn is an attack and a move, or two moves.', 'Right-click to move, in a fight and out of it.', 'Guard makes you harder to hurt.', 'Loot boxes only open in a saferoom.',
  'You can rest once on each floor. Pick your moment.', 'The number over a Mob is your chance to hit it.', 'Dying still earns Favorites. Spend them on upgrades.'];
const gameLoadKey = () => { const g = state.game; return [g.run, g.lap, g.area, g.at].join('|'); };
const gameLaying = () => GP.view === 'wait' || (GP.view === 'play' && !!state.game && state.game.status === 'loading'); // the hidden game master is still at it
function gameCovered() { return GAME === 'play' && GP.view === 'play' && !!state.game && state.game.status === 'play' && GP.drawnArea !== gameLoadKey(); } // laid out, not all drawn yet
function gameLoadHTML(g) {
  if (!GP.load) GP.load = { from: performance.now(), tip: GAME_TIPS[Math.floor(Math.random() * GAME_TIPS.length)], p: 0, sig: '', at: 0, open: 0, seen: 0, drawn: 0 };
  return `<div class="gmTitle gmWait"><h1>${esc(g && g.name || 'Going down…')}</h1><p>${esc(g && g.sub || '')}</p><div class="gmLoad" role="progressbar" aria-label="Loading"><i></i></div><p class="gmTip">${esc(GP.load.tip)}</p></div>`;
}
if (GAME === 'play') {
  const pics = new Set(), count = { all: 0, done: 0 }, Pic = window.Image; let files = 0;
  window.Image = function (w, h) { const i = new Pic(...[w, h].filter(x => x !== undefined)), end = () => { if (pics.delete(i)) count.done++; }; pics.add(i); count.all++; i.addEventListener('load', end); i.addEventListener('error', end); return i; };
  window.Image.prototype = Pic.prototype;
  const get = window.fetch; window.fetch = function (u) { const p = get.apply(this, arguments); if (/assets\/(bodies|figures)\//.test(String(u && u.url || u))) { files++; const end = () => { files--; }; p.then(end, end); } return p; }; // the crawlers' 3D shapes
  let three = null; const hook = () => { if (three) return; three = { all: 0, done: 0 }; const M = V25.T.DefaultLoadingManager, a = M.itemStart, b = M.itemEnd; M.itemStart = function () { three.all++; return a.apply(this, arguments); }; M.itemEnd = function () { three.done++; return b.apply(this, arguments); }; };
  v25Load = (orig => function () { return orig.apply(this, arguments).then(r => { hook(); return r; }); })(v25Load); // before the board asks for its first picture, or the count never comes out even
  const waiting = () => { let n = files + (three ? three.all - three.done : 0); for (const i of pics) if (i.src && !i.complete) n++; return n; };
  const lift = () => {
    GP.drawnArea = gameLoadKey(); GP.load = null; V25A.wait = Math.max(V25A.wait, performance.now() + 2000); GP.lift = setTimeout(() => { GP.lift = 0; gameUI(); }, GAME_LOAD.fade); $('#gamePage').classList.add('lift'); gameUI();
  };
  setInterval(() => {
    const now = performance.now(), page = $('#gamePage'), laying = gameLaying(), on = laying || gameCovered(); if (GP.view === 'wait') GP.drawnArea = '';
    if (!on) { GP.load = null; return; } if (GP.lift) { clearTimeout(GP.lift); GP.lift = 0; page.classList.remove('lift'); }
    if (!GP.load) { gameUI(); if (!GP.load) return; } const L = GP.load, all = count.all + (three ? three.all : 0), done = count.done + (three ? three.done : 0), left = waiting();
    V25A.wait = Math.max(V25A.wait, now + 1000); // auto quality doesn't judge the machine by its loading (1583)
    if (L.all0 === undefined) { L.all0 = all; L.done0 = done; }
    if (!laying) {
      if (V25.failed || !v25Wanted()) return lift(); // no 3D board to wait for
      const I = V25.r && V25.r.info, sig = [left, all, I ? I.programs.length + '/' + I.memory.geometries + '/' + I.memory.textures : ''].join('|');
      if (L.sig !== sig || V25.shadowsDirty || gameReadying()) { L.sig = sig; L.at = now; L.drawn = 0; } if (V25.drawAt !== L.seen) { L.seen = V25.drawAt; L.drawn++; }
      if (left || !L.open || gameReadying()) L.open = now; // when the last picture came
      if ((!left && L.drawn > 1 && now - L.at >= GAME_LOAD.quiet) || now - L.at >= GAME_LOAD.stuck || now - L.open >= GAME_LOAD.busy) return lift();
    }
    // the bar never goes back: the first half is the map being laid out (nobody knows how long, so it slows down as it goes), the second its pictures
    const p = laying ? .5 * (1 - Math.exp(-(now - L.from) / 2500)) : .5 + .5 * Math.min(1, (done - L.done0) / Math.max(1, all - L.all0)); L.p = Math.max(L.p, p); const bar = page.querySelector('.gmLoad i'); if (bar) bar.style.transform = `scaleX(${L.p.toFixed(3)})`;
  }, 100);
  window.addEventListener('keydown', e => { if (e.ctrlKey || e.metaKey || e.altKey || /^F\d+$/.test(e.key) || !(gameLaying() || gameCovered())) return; e.stopImmediatePropagation(); if (e.key !== 'Tab') e.preventDefault(); }, true);
}
