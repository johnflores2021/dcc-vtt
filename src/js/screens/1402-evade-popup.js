/* ---------- v.0175 (GM request): Evade lives in a pop-up during Step 2 (React) ----------
   Instead of a section on each crawler's Inspect page, a floating 🛡 Evade card opens on the GM screen in React with every
   crawler that has attacks coming at them: each attack (Mob, attack, DC, free Evade / area / Splash), the Evade → roll ×N
   button, the results with the ★ AI Favor reroll, and Lock in. Drag it by its header; ▁ shrinks it to a bar; it remembers
   where you put it. It closes on its own when React ends. In Step 3 (Resolve) the results show on Inspect as before.
   Taunt, Heal, Intervene and the other reactions stay on the Inspect page. */
const EVP_KEY = 'dccvtt.evadePop';
let evp = (() => { try { return JSON.parse(localStorage.getItem(EVP_KEY)) || {}; } catch (e) { return {}; } })();
const evpSave = () => { try { localStorage.setItem(EVP_KEY, JSON.stringify({ x: evp.x, y: evp.y })); } catch (e) {} };
function evpCrew() {
  const c = state.combat; if (IS_PLAYER || !c.active || c.round < 1 || c.step !== 1 || c.setup) return [];
  return state.tokens.filter(t => t.kind === 'crawler' && !t.dead && t.dying == null && inScene(t) && (incomingFor(t).length || !autoLocked(t))); // v.0177: plus anyone with a reaction to lock in
}
function evpHTML(crew) {
  const open = crew.filter(t => !isLocked(t)).length;
  const head = `<div class="evpH" data-evpdrag="1"><b>🛡 Evade</b><span class="muted small grow">${open ? `${open} crawler${open > 1 ? 's' : ''} to react` : 'everyone locked in'}</span>
    <button class="sm" data-evp="min" title="${evp.min ? 'Open' : 'Shrink'}">${evp.min ? '▢' : '▁'}</button></div>`;
  if (evp.min) return head;
  return head + `<div class="evpB">${crew.map(t => `<div class="evpC ${isLocked(t) ? 'done' : ''}" style="--pc:${esc(t.color || '#38bdf8')}">
      <div class="row"><b class="grow" data-act="pick" data-id="${t.id}" style="cursor:pointer">${esc(t.name)}</b><span class="small">${t.actions} ${actionDots(t)}</span></div>
      ${incomingSecHTML(t).replace('<div class="sec">', '<div class="evpSec">').replace(/<h3>[^]*?<\/h3>/, '')}</div>`).join('')}</div>`;
}
function renderEvadePop() {
  if (IS_PLAYER) return; let el = document.getElementById('evadePop');
  const crew = evpCrew();
  if (!crew.length || evp.hidden === `${state.combat.round}`) { if (el) el.remove(); if (!crew.length) delete evp.hidden; return; }
  if (!el) { el = document.createElement('div'); el.id = 'evadePop'; document.body.appendChild(el); }
  const h = evpHTML(crew); if (el.__h !== h) { el.innerHTML = h; el.__h = h; }
  const W = el.offsetWidth || 360, H = el.offsetHeight || 200;
  const side = document.getElementById('side'), sl = side && side.offsetWidth ? side.getBoundingClientRect().left : innerWidth; // default: the right edge of the map, clear of the roll window
  const x = evp.x != null ? evp.x : Math.max(12, Math.round(sl - W - 16)), y = evp.y != null ? evp.y : 140;
  el.style.left = Math.min(Math.max(0, x), innerWidth - 120) + 'px'; el.style.top = Math.min(Math.max(0, y), innerHeight - 40) + 'px';
  try { el.querySelectorAll('.evpC').forEach(card => { const b = card.querySelector('[data-act="evadeAll"]'); const t = b && tok(b.dataset.id); if (t && rxMustReact(t)) rxGlow(card); }); } catch (e) {}
}
renderSide = (orig => function () { const r = orig.apply(this, arguments); try { renderEvadePop(); } catch (e) { console.warn('evade pop-up', e); } return r; })(renderSide);
if (!IS_PLAYER) {
  document.addEventListener('click', e => {
    const pop = e.target.closest && e.target.closest('#evadePop'); if (!pop) return;
    const m = e.target.closest('[data-evp]'); if (m) { if (m.dataset.evp === 'min') { evp.min = !evp.min; renderEvadePop(); } return; }
    const b = e.target.closest('[data-act]'); if (!b || b.disabled) return;
    act(b.dataset.act, b.dataset.id, b);
  });
  let dragP = null;
  document.addEventListener('pointerdown', e => { const h = e.target.closest && e.target.closest('#evadePop [data-evpdrag]'); if (!h || e.target.closest('button')) return;
    const el = document.getElementById('evadePop'); dragP = { dx: e.clientX - el.offsetLeft, dy: e.clientY - el.offsetTop }; e.preventDefault(); });
  document.addEventListener('pointermove', e => { if (!dragP) return; const el = document.getElementById('evadePop'); if (!el) return;
    evp.x = e.clientX - dragP.dx; evp.y = e.clientY - dragP.dy; el.style.left = evp.x + 'px'; el.style.top = evp.y + 'px'; });
  document.addEventListener('pointerup', () => { if (dragP) { dragP = null; evpSave(); } });
}
act = (orig => function (name) { if (name === 'evpShow') { delete evp.hidden; evp.min = false; return renderEvadePop(); } return orig.apply(this, arguments); })(act);
// the GM's glow lives in the pop-up (v.0470 cleanup: the old side-panel glow is removed from 1396)
document.head.insertAdjacentHTML('beforeend', `<style>
  #evadePop { position: fixed; z-index: 60; width: 380px; max-width: calc(100vw - 16px); max-height: 70vh; display: flex; flex-direction: column;
    background: rgba(12,16,26,.97); border: 1px solid rgba(245,158,11,.6); border-radius: 12px; box-shadow: 0 12px 40px rgba(0,0,0,.55); overflow: hidden }
  #evadePop .evpH { display: flex; align-items: center; gap: 8px; padding: 8px 10px; background: rgba(245,158,11,.12); border-bottom: 1px solid rgba(245,158,11,.35); cursor: move; user-select: none }
  #evadePop .evpH b { color: #fbbf24; letter-spacing: .04em }
  #evadePop .evpB { overflow: auto; padding: 8px; display: flex; flex-direction: column; gap: 8px }
  #evadePop .evpC { border: 1px solid var(--line2, #334155); border-left: 3px solid var(--pc); border-radius: 9px; padding: 7px 9px; background: rgba(255,255,255,.02) }
  #evadePop .evpC.done { opacity: .7 }
  #evadePop .evpSec .row { margin-top: 3px }
</style>`);
