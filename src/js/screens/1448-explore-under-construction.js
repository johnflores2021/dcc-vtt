/* ---------- v.0250 (GM request): 🧭 Explore is parked as "under construction" until combat is locked in ----------
   The Explore / Battle switch is greyed out with a 🚧 tag, and the app stays on the battle map: ending a fight, loading a
   neighborhood or anything else that used to flip to Explore leaves you on Battle. A board that was on Explore when the app
   opens is moved to Battle. Explore's map and party token are untouched underneath, so nothing set up there is lost.
   Shift-click the switch to peek at Explore anyway (GM only); it's shown greyed out with an "under construction" banner. */
const EXPLORE_PARKED = true;
let exploreOverride = false;
const exploreParked = () => EXPLORE_PARKED && !exploreOverride;
swapScene = (orig => function (to) { if (to === 'explore' && exploreParked() && state.mode !== 'explore') return; return orig.apply(this, arguments); })(swapScene);
act = (orig => function (name, id, el) {
  if (name === 'setMode' && id === 'explore' && exploreParked()) { toast('🚧 Explore is under construction. Battle maps only for now (Shift-click the switch to peek).'); return; }
  if (name === 'setMode' && id === 'combat') exploreOverride = false;
  return orig.apply(this, arguments);
})(act);
if (!IS_PLAYER) document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('.tb-slider[data-act="setMode"]'); if (!b || !e.shiftKey || !EXPLORE_PARKED) return;
  if (b.dataset.id !== 'explore') return; e.preventDefault(); e.stopImmediatePropagation(); exploreOverride = true; act('setMode', 'explore', b);
}, true);
renderTopbar = (orig => function () {
  const r = orig.apply(this, arguments), b = document.querySelector('#topbar .tb-slider');
  if (b && EXPLORE_PARKED) { b.classList.add('exParked'); const l = b.querySelector('.l'); if (l && !/🚧/.test(l.textContent)) l.textContent = '🚧 Explore'; b.title = 'Explore is under construction: battle maps only for now. (Shift-click to peek.)'; }
  document.body.classList.toggle('exploreParked', EXPLORE_PARKED && state.mode === 'explore');
  return r;
})(renderTopbar);
renderBoard = (orig => function () {
  const r = orig.apply(this, arguments), wrapEl = $('#wrap'); if (!wrapEl) return r;
  let ban = $('#exParkBanner'); const show = EXPLORE_PARKED && state.mode === 'explore';
  if (show && !ban) { ban = document.createElement('div'); ban.id = 'exParkBanner'; ban.innerHTML = '🚧 <b>Explore is under construction</b><span>Battle maps only for now.</span>'; wrapEl.appendChild(ban); }
  if (!show && ban) ban.remove();
  document.body.classList.toggle('exploreParked', show);
  return r;
})(renderBoard);
if (!IS_PLAYER) setTimeout(() => { if (EXPLORE_PARKED && state.mode === 'explore' && !state.combat.active) { swapScene('combat'); try { sceneSwitched = true; commit(); fitView(); } catch (e) {} } }, 900);
document.head.insertAdjacentHTML('beforeend', `<style>
  .tb-slider.exParked .l { opacity: .45; filter: grayscale(1) }
  body.exploreParked #board, body.exploreParked #tokens, body.exploreParked #objects, body.exploreParked #props { filter: grayscale(1) brightness(.55) }
  #exParkBanner { position: absolute; left: 50%; top: 40%; transform: translate(-50%, -50%); z-index: 50; padding: 14px 22px; border-radius: 14px; pointer-events: none;
    background: repeating-linear-gradient(-45deg, rgba(250,204,21,.95) 0 14px, rgba(24,24,27,.95) 14px 28px); color: #fff; text-align: center; box-shadow: 0 10px 40px rgba(0,0,0,.6) }
  #exParkBanner b, #exParkBanner span { display: block; background: rgba(12,12,16,.92); padding: 4px 10px; border-radius: 8px } #exParkBanner b { font-size: 18px; color: #fde047; margin-bottom: 4px }
</style>`);
