/* ---------- v.0353: Game Show token bases — the GM's Gemini-made miniature base under every token (try-out) ----------
   With the Game Show skin on (and Toggles → Game Show token bases on), each token's drawn puck (wall + top) is swapped for
   the painted base from assets/skin/show-token-base.png, cut by tools/cut_gemini_token.py. Its neon ring is a separate white
   mask (show-token-glow.png) tinted with the token's own colour, so crawlers keep their colours and Mobs stay red.
   v.0354: friend / foe clamps — the gold clamps and studs are blue on crawler bases and red on Mob bases
   (show-token-base-friend / -foe.png, hue-shifted copies of the base; other token kinds keep the gold).
   v.0357: the base's dark lower wall is solid now (the cut had let it go see-through, leaving only its lines).
   v.0355: the Mob number on the side of the base (.tnum) is gone on every screen and base style (players found it
   confusing); the Mob's name still carries it.
   The face (art + HB ring) is squashed a bit more (0.79, the base's own tilt) so it lies in the base's oval.
   Numbers from the cut: hole width 0.7515 of the image, hole centre (0.5003, 0.3852) of the image width, image h/w 0.8789.
   The hole is made 0.95 of the token so the tinted neon shows just outside the HB ring: image width 0.95 / 0.7515 = 126.4%. */
puckBase = (orig => function (t, d) {
  const col = esc(t.color || (t.kind === 'crawler' ? '#38bdf8' : '#ef4444'));
  return orig.apply(this, arguments) + `<i class="sbase"></i><i class="sglow" style="--pc:${col}"></i>`;
})(puckBase);
skinApply = (orig => function () { orig.apply(this, arguments); document.body.classList.toggle('tokShow', !state.showOff && !state.tokBaseOff); })(skinApply);
document.head.insertAdjacentHTML('beforeend', `<style>
  .token .sbase,.token .sglow{display:none}
  body.tokShow .token .pwall,body.tokShow .token .ptop{display:none}
  body.tokShow .token :is(.sbase,.sglow){display:block;position:absolute;pointer-events:none;width:126.4%;height:111.1%;left:-13.2%;
    top:calc(1.31% - var(--w,0px) * .5)}
  body.tokShow .token .sbase{background:url(assets/skin/show-token-base.png) center/100% 100% no-repeat;filter:drop-shadow(0 2px 3px rgba(0,0,0,.7))}
  body.tokShow .token.crawler .sbase{background-image:url(assets/skin/show-token-base-friend.png)}
  body.tokShow .token.mob .sbase{background-image:url(assets/skin/show-token-base-foe.png)}
  body.tokShow .token .sglow{background:var(--pc);-webkit-mask:url(assets/skin/show-token-glow.png) center/100% 100% no-repeat;mask:url(assets/skin/show-token-glow.png) center/100% 100% no-repeat;
    filter:drop-shadow(0 0 2px var(--pc)) brightness(1.25)}
  .token .tnum{display:none}
  body.tokShow .token .face{transform:translateY(calc(var(--w,0px) * -.5)) scaleY(.79)}
  body.tokShow .token .face .pet,body.tokShow .token .face .dyingN{transform:scaleY(1.266)}
  body.tokShow .token .face .badges{transform:translateX(-50%) scaleY(1.266)}
</style>`);
// v.0378 (GM request): with the Game Show bases on, a crawler's portrait loses its painted silver ring on the board: the picture
// is zoomed past the frame (its art.json crop share), so the face fills the whole centre of the base. Mobs keep their frames.
puckZoom = (orig => function (t) {
  if (!state.showOff && !state.tokBaseOff && t && t.kind === 'crawler') { const k = artKeyFor(t); if (k && artCrop[k]) return Math.round(100 / artCrop[k]) + 2; }
  return orig.apply(this, arguments);
})(puckZoom);
// v.0379 (GM request): crawler tokens on the Game Show bases drop their Health and Mana rings. The portrait takes that room, and a red
// veil drops down over it from the top by how much Health is lost (full portrait = full Health; dead = fully red and dark).
// Mana stays on the player's own deck and the GM's panels (and the GM hover card); attacker / target rings still show.
const tokPlain = t => !state.showOff && !state.tokBaseOff && t && t.kind === 'crawler';
tokenGeom = (orig => function (t, d) {
  const g = orig.apply(this, arguments); if (!tokPlain(t)) return g;
  return { ...g, rDisc: g.rSel - 1.5 };
})(tokenGeom);
tokenRing = (orig => function (t, d, isAtk, isTgt) {
  if (!tokPlain(t)) return orig.apply(this, arguments);
  const { rSel, rDisc } = tokenGeom(t, d), c = d / 2, n = Math.max(1, num(t.hbSlots)), lost = Math.min(1, Math.max(0, 1 - num(t.hb) / n));
  let g = '';
  if (isAtk) g += `<circle cx="${c}" cy="${c}" r="${rSel}" fill="none" stroke="#4ade80" stroke-width="2.5"/>`;
  if (isTgt) g += `<circle cx="${c}" cy="${c}" r="${rSel}" fill="none" stroke="#f43f5e" stroke-width="2.5" stroke-dasharray="6 4"/>`;
  const id = 'hv' + String(t.id).replace(/\W/g, ''), top = c - rDisc, h = 2 * rDisc * lost;
  const veil = lost > 0 ? `<svg class="hpveil ${t.dead ? 'dead' : t.dying != null ? 'dying' : ''}" width="${d}" height="${d}" viewBox="0 0 ${d} ${d}"><defs><clipPath id="${id}"><circle cx="${c}" cy="${c}" r="${rDisc}"/></clipPath></defs>
    <g clip-path="url(#${id})"><rect x="0" y="${top}" width="${d}" height="${h}" fill="${t.dead ? 'rgba(60,0,0,.82)' : 'rgba(220,30,40,.5)'}"/>${!t.dead && lost < 1 ? `<rect x="0" y="${top + h - 1}" width="${d}" height="2" fill="rgba(255,120,120,.9)"/>` : ''}</g></svg>` : '';
  return `<svg class="ring" width="${d}" height="${d}" viewBox="0 0 ${d} ${d}">${g}</svg>${veil}`;
})(tokenRing);
hoverCardHTML = (orig => function (t) { // the GM can still see a crawler's Mana at a glance
  const h = orig.apply(this, arguments); if (!t || t.kind !== 'crawler' || !mpMax(t)) return h;
  return h.replace('<span>Evade', `<span style="color:#67e8f9">🔷 MP ${num(t.mp)}/${mpMax(t)}</span><span>Evade`);
})(hoverCardHTML);
document.head.insertAdjacentHTML('beforeend', `<style>
  .token .face .hpveil { position: absolute; left: 0; top: 0; z-index: 2; pointer-events: none }
  .token .face .hpveil.dying { animation: vLow 1.2s ease-in-out infinite }
  @keyframes vLow { 50% { filter: brightness(1.6) } }
</style>`);
