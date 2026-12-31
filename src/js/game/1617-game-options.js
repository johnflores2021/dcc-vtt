/* ---------- v.0619 (GM: "an options menu … like an sd hd mode toggle for laptops or low power vid cards"; Auto, SD and HD; Ultra since v.0620): ⚙️ Options ----------
   Opens from the title, the gear beside your gold, or Esc when there's nothing else to close. A choice is kept on this device, for the game only (its saves are apart from the table's).
     Auto  as before: starts with the full picture and steps down until it runs smoothly (1583)
     SD    💡 Light 3D (1584) at the screen's plain resolution
     HD    everything on: live torchlight, shadows, glow, stone relief, sharp picture
     Ultra HD plus moving shadows and richer lighting (1618)
   SD, HD and Ultra are what you asked for, so auto quality leaves them alone, and Auto never goes up to Ultra. */
const GAME_QUALITY = { auto: { name: 'Auto', say: 'Adjusts itself to run smoothly.' }, sd: { name: 'SD', say: 'For laptops and weaker graphics.', light: 1 }, hd: { name: 'HD', say: 'Full lighting and shadows.', sharp: 1 }, ultra: { name: 'Ultra', say: 'Moving shadows. For strong graphics cards.', sharp: 1 } };
const gameQ = () => { const q = localStorage.getItem('quality'); return Object.hasOwn(GAME_QUALITY, q || '') ? q : 'auto'; };
function gameQuality(q) {
  if (!Object.hasOwn(GAME_QUALITY, q)) return; const Q = GAME_QUALITY[q], auto = q === 'auto', set = (k, on) => localStorage.setItem(k, on ? 'on' : 'off');
  try { localStorage.setItem('quality', q); set(V25A_KEY, auto); set(V25L_KEY, Q.light); set(V25_OPT.sharp[0], auto || Q.sharp); } catch (e) { gameNote('This browser won’t save your choice.'); }
  gameUltraSet(q === 'ultra'); Object.assign(V25A, { on: auto, hold: false, hist: [] }); v25AutoSet(0, performance.now()); V25.dirty = V25.shadowsDirty = true; // Auto judges the machine afresh; the board changes over by itself (v25LightSync)
}
/* ---------- v.0642 (GM: "I want to test something can we remove the light from the player"): 🔦 Your light ----------
   A switch, so both can be compared in the same spot. Off, no crawler gives off light on this screen: only the lamps and torches of the place do. Looks only: how far you see, and who sees you, still counts the torch (gameTorch, 1600). */
const gameNoGlow = () => localStorage.getItem('torch') !== 'on'; // v.0645 (GM: "can we remove the torch from characters by default"): off unless switched on; a new name, so nobody's old choice keeps it lit
function gameGlow(on) { try { localStorage.setItem('torch', on ? 'on' : 'off'); } catch (e) { gameNote('This browser won’t save your choice.'); } V25.dirty = true; } // v25Lights (1578) sees the difference by itself
/* ---------- v.0649 (GM: "can we add the escape menu give the option to abandon the run"): 🏳️ Abandon run ----------
   Under everything else in this menu, only while a run is on. It asks once more, saying what you keep. It ends like a death (gameOver, 1600): Favorites and mastery are yours, what you carry is gone, and it can't be continued. */
const gameCanQuit = () => gameLive() && GP.view === 'play' && state.game.status === 'play' && !!dkMe() && !dkMe().dead;
function gameQuitHTML() {
  if (!gameCanQuit()) { GP.quitAsk = 0; return ''; } const g = state.game, n = gameFavs(g); if (!GP.quitAsk) return '<div class="goEnd"><button data-game="quit" data-v="ask">Abandon run</button></div>';
  return `<div class="goEnd ask" role="group" aria-label="Abandon run"><b>Abandon this run?</b><p>${g.test ? 'It’s only a test street.' : `You keep ${n ? `your ${n.toLocaleString()} Favorites` : 'your Favorites'} and mastery points. Your gear and gold are gone.`}${gameCrew().length > 1 ? ' It ends for the whole party.' : ''}</p><div><button data-game="quit" data-v="no">Keep playing</button><button class="quit" data-game="quit" data-v="yes">Abandon run</button></div></div>`;
}
function gameQuitAct(v) { if (v === 'yes') { if (gameCanQuit()) dkSend('gameQuit', {}); GP.quitAsk = 0; gameOptions(false); return; } GP.quitAsk = v === 'ask' ? 1 : 0; gameOptDraw(); const b = $(`#gameOpt [data-game=quit]`); if (b) { b.focus(); b.scrollIntoView({ block: 'nearest' }); } } // the safe button has the focus
function gameOptions(open) {
  const was = !!GP.opt; GP.opt = !!open; if (was === GP.opt) return; GP.quitAsk = 0; if (GP.opt) { GP.optFrom = document.activeElement; GP.keys.clear(); } gameOptDraw();
  if (GP.opt) { const b = $('#gameOpt [aria-checked=true]'); if (b) b.focus(); } else if (GP.optFrom && GP.optFrom.isConnected) GP.optFrom.focus();
}
function gameOptDraw() {
  const box = $('#gameOpt'), q = gameQ(), gpu = v25Gpu(); box.hidden = !GP.opt; if (!GP.opt) return;
  patchHTML(box, `<div class="goBox" role="dialog" aria-modal="true" aria-label="Options"><button class="goX" data-game="options" data-v="" aria-label="Close">✕</button><h2>Options</h2><h3 id="goQ">Graphics</h3><div class="goQ" role="radiogroup" aria-labelledby="goQ">${Object.entries(GAME_QUALITY).map(([k, Q]) =>
    `<button class="${k === q ? 'pri' : ''}" data-game="quality" data-v="${k}" role="radio" aria-checked="${k === q}"><b>${Q.name}</b><span>${Q.say}</span><i aria-hidden="true">${k === q ? '✓' : ''}</i></button>`).join('')}</div><h3>Light</h3><div class="goQ"><button data-game="glow" data-v="${gameNoGlow() ? 'on' : ''}" role="switch" aria-checked="${!gameNoGlow()}"><b>${gameNoGlow() ? 'Off' : 'On'}</b><span>The glow around your crawler.</span><i aria-hidden="true">${gameNoGlow() ? '' : '✓'}</i></button></div>${gameWxHTML()}${gameVolHTML()}${V25A.soft ? '<p class="warn">This browser isn’t using your graphics card. Turn on graphics acceleration in its settings.</p>' : gpu ? `<p>Graphics: ${esc(gpu)}</p>` : ''}${gameQuitHTML()}</div>`);
}
if (GAME === 'play') {
  { const d = document.createElement('div'); d.id = 'gameOpt'; d.hidden = true; $('#gameUI').appendChild(d); d.addEventListener('click', e => { if (e.target === d) gameOptions(false); }); }
  window.addEventListener('keydown', e => { // while it's open, keys are for the menu, not the game
    if (!GP.opt || e.ctrlKey || e.metaKey || e.altKey || /^F\d+$/.test(e.key)) return; e.stopImmediatePropagation(); if (e.key === 'Escape') { e.preventDefault(); gameOptions(false); return; } if ((e.target.type === 'range' || e.target.tagName === 'SELECT') && e.key !== 'Tab') return; // v.0653: the slider has its own arrows
    const L = [...document.querySelectorAll('#gameOpt button, #gameOpt input, #gameOpt select')], R = L.filter(b => b.getAttribute('role') === 'radio'), at = document.activeElement, d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
    if (d) { e.preventDefault(); const b = R[(Math.max(0, R.indexOf(at)) + d + R.length) % R.length]; b.focus(); b.click(); } else if (e.key === 'Tab') { e.preventDefault(); L[(L.indexOf(at) + (e.shiftKey ? -1 : 1) + L.length) % L.length].focus(); }
  }, true);
}
