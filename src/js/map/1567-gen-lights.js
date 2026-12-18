/* ---------- v.0427 (GM request): torches and braziers drawn on 🎲 generated maps ----------
   v.0444 (GM request): the wall torches are back to the GM's original images, flame and all (no separate upright flame);
   older boards that still name a split-off flame just skip it.
   Lights the generator places carry a `sprite` (1564-dungeon-generator, genFurnish): the art from the biome's light sheet
   (tools/cut_lights.py), the square it sits in and which way it faces (k quarter-turns; a wall torch's bracket is on the
   wall side of its square). The torch body turns to face its wall; the flame is a separate sprite that is always drawn
   upright, because fire rises whichever way the torch faces (the GM saw Gemini's trailing flames as upside down). Flames
   flicker gently. v.0428: drawn above the tokens (GM: a torch on a wall stays visible over whoever stands under it); every screen draws it from the same
   light list, and players only see lights in squares their crawlers have explored or can see. */
function genLightsHTML() {
  const m = state.map; if (!m || !m.gen) return '';
  const c = m.cell; let vis = null;
  let now = null; // v.0432: squares crawlers see right now; a torch in a room they've only explored shows as a dim, unlit body
  if (IS_PLAYER && state.fog && state.fog.on) { vis = new Set(state.fog.explored || []); try { now = litCells(); now.forEach(k => vis.add(k)); } catch (e) {} }
  return (state.lights || []).map((l, i) => {
    const sp = l.sprite; if (!sp || !sp.f) return '';
    if (vis && !vis.has(CK(Math.floor(l.x), Math.floor(l.y)))) return '';
    const live = !now || now.has(CK(Math.floor(l.x), Math.floor(l.y)));
    const url = f => `assets/tiles/${sp.dir}/${f}`, x = m.offX + sp.x * c, y = m.offY + sp.y * c, S = sp.s || 1, [ax, ay] = sp.a || [.5, .5], fs = c * .85 * S;
    // v.0428: the square turns to face the wall; inside it the sprite is drawn at size S, held at its anchor (wall edge, corner or middle)
    const body = `<div class="genLightSq" style="left:${x}px;top:${y}px;width:${c}px;height:${c}px;transform:rotate(${(sp.k || 0) * 90}deg)${live ? '' : ';filter:brightness(.35)'}"><img src="${url(sp.f)}" alt="" draggable="false" style="left:${ax * c * (1 - S)}px;top:${ay * c * (1 - S)}px;width:${c * S}px;height:${c * S}px"></div>`;
    const flame = sp.fl && live ? `<img class="genFlame" src="${url(sp.fl)}" alt="" draggable="false" onerror="this.remove()" style="left:${m.offX + (sp.h ? sp.h[0] : l.x) * c - fs / 2}px;top:${m.offY + (sp.h ? sp.h[1] : l.y) * c - fs * (sp.h ? .64 : .62)}px;width:${fs}px;height:${fs}px;animation-delay:${-(i * 0.37) % 2}s">` : ''; // v.0440: with sp.h, the flame's base sits on the torch head
    return body + flame;
  }).join('');
}
document.head.insertAdjacentHTML('beforeend', `<style>
  #genLights{position:absolute;inset:0;pointer-events:none}
  #genLights img,#genLights .genLightSq{position:absolute;pointer-events:none;user-select:none}
  #genLights .genFlame{filter:drop-shadow(0 0 4px rgba(255,170,60,.85))} /* v.0443 (GM request): the painted flame stays still; the flicker comes from the light it casts */
  @keyframes genFlick{0%,100%{transform:scale(1,1) rotate(-2deg)}23%{transform:scale(.94,1.07) rotate(2deg)}48%{transform:scale(1.05,.95) rotate(-1deg)}71%{transform:scale(.97,1.05) rotate(3deg)}}
</style>`);
renderBoard = (orig => function (...a) {
  const r = orig(...a);
  try { let el = $('#genLights'); if (!el) { el = document.createElement('div'); el.id = 'genLights'; const tk = $('#tokens'); tk.parentNode.insertBefore(el, tk.nextSibling); } // v.0428 (GM): above the tokens, like a torch on the wall over someone's head
    const h = genLightsHTML(); if (el.dataset.h !== h) { el.innerHTML = h; el.dataset.h = h; } } catch (e) {}
  return r;
})(renderBoard);
