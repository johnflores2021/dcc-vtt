/* ---------- v.0286 (GM request): a faint range ring when you point at an ability ----------
   Hover an attack, Spell or Skill icon (deck or GM Inspect) and a faint ring is drawn on the map around that crawler showing
   how far it reaches, with the distance on it; Mobs it can actually hit right now (in reach and in line of sight) get a soft
   glow. On a touch screen (no hover) the ring shows while that icon's panel is open. The shape follows the range rule in use:
   a square with the book's diagonals (every square around counts 5 ft), a circle with 📏 True-distance ranges. */
const RR = { hover: null };
function rrTarget() {
  if (RR.hover) return RR.hover;
  const b = document.querySelector('.abBtn.on[data-rng]'); return b ? { who: b.dataset.who, ft: num(b.dataset.rng) } : null;
}
function rrPaint() {
  const box = $('#tokens'); if (!box) return;
  let el = $('#rangeRing'); if (!el) { el = document.createElement('div'); el.id = 'rangeRing'; box.before(el); }
  document.querySelectorAll('#tokens .token.inRng').forEach(e => e.classList.remove('inRng'));
  const r = rrTarget(), t = r && tok(r.who);
  if (!t || !r.ft || t.x == null || !inScene(t) || (IS_PLAYER && t.hidden)) { el.style.display = 'none'; return; }
  const m = state.map, c = m.cell, s = num(t.size, 1), half = (r.ft / 5 + s / 2) * c, cx = m.offX + (t.x + s / 2) * c, cy = m.offY + (t.y + s / 2) * c;
  const round = typeof rangeMetric === 'function' && rangeMetric() === 'true';
  el.style.cssText = `display:block;left:${cx - half}px;top:${cy - half}px;width:${half * 2}px;height:${half * 2}px;border-radius:${round ? '50%' : `${c * .35}px`}`;
  el.innerHTML = `<span>${r.ft} ft</span>`;
  for (const o of state.tokens) {
    if (o.kind !== 'mob' || o.dead || !inScene(o) || (IS_PLAYER && o.hidden)) continue;
    let ok = false; try { ok = distFt(t, o) <= r.ft && losOK(t, o); } catch (e) {}
    if (ok) { const te = document.querySelector(`#tokens .token[data-id="${CSS.escape(o.id)}"]`); if (te) te.classList.add('inRng'); }
  }
}
document.addEventListener('mouseover', e => {
  const b = e.target.closest && e.target.closest('.abBtn[data-rng]'); if (!b) return;
  const n = { who: b.dataset.who, ft: num(b.dataset.rng) }; if (RR.hover && RR.hover.who === n.who && RR.hover.ft === n.ft) return;
  RR.hover = n; rrPaint();
});
document.addEventListener('mouseout', e => {
  const b = e.target.closest && e.target.closest('.abBtn[data-rng]'); if (!b || (e.relatedTarget && b.contains(e.relatedTarget))) return;
  RR.hover = null; rrPaint();
});
renderBoard = (orig => function () { const r = orig.apply(this, arguments); try { rrPaint(); } catch (e) {} return r; })(renderBoard);
if (typeof renderDeck === 'function') renderDeck = (orig => function () { const r = orig.apply(this, arguments); try { rrPaint(); } catch (e) {} return r; })(renderDeck);
renderSide = (orig => function () { const r = orig.apply(this, arguments); try { rrPaint(); } catch (e) {} return r; })(renderSide);
document.addEventListener('click', e => { if (e.target.closest && e.target.closest('.abBtn')) setTimeout(rrPaint, 0); }); // a panel opened or closed
document.head.insertAdjacentHTML('beforeend', `<style>
#rangeRing { position: absolute; pointer-events: none; z-index: 1; border: 2px dashed rgba(56,189,248,.55); background: radial-gradient(closest-side, rgba(56,189,248,.04), rgba(56,189,248,.10)); box-shadow: 0 0 18px rgba(56,189,248,.18) inset; animation: rrIn .18s ease-out }
#rangeRing span { position: absolute; top: -11px; left: 50%; transform: translateX(-50%); padding: 1px 7px; border-radius: 8px; background: rgba(8,47,73,.9); border: 1px solid rgba(56,189,248,.6); color: #bae6fd; font: 800 11px var(--hud, monospace); white-space: nowrap }
@keyframes rrIn { from { opacity: 0; transform: scale(.96) } }
.token.inRng .disc { box-shadow: 0 0 0 3px rgba(56,189,248,.75), 0 0 16px rgba(56,189,248,.6) !important }
</style>`);
