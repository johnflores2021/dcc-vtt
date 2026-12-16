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
