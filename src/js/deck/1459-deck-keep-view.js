/* ---------- v.0270 (GM note): a crawler's deck keeps its zoom ----------
   The deck re-fit the whole map every time its map area changed size (a round starting, a pop-up, the Deck/Map switch, a
   phone's address bar), so a player's zoom and position snapped back to "whole map" every round. Now, once the player has
   zoomed or panned, a size change keeps their zoom and keeps the same spot in the middle. The whole map is fitted again only
   for a new map (or another board), or when they press ⤢. */
let dkAuto = null, dkBox = null; // the view the deck last fitted by itself, and the map area's size then
const dkMoved = () => !!dkAuto && (Math.abs(view.s - dkAuto.s) > 1e-3 || Math.abs(view.tx - dkAuto.tx) > 1 || Math.abs(view.ty - dkAuto.ty) > 1);
fitView = (orig => function (force) {
  if (!IS_DECK) return orig.apply(this, arguments);
  const r = $('#wrap').getBoundingClientRect();
  if (!force && dkMoved() && dkBox && r.width && r.height) { // keep their zoom; keep the same point in the middle
    view.tx += (r.width - dkBox.w) / 2; view.ty += (r.height - dkBox.h) / 2; applyView();
    dkBox = { w: r.width, h: r.height }; dkAuto = dkAuto && { ...dkAuto, moved: true }; return;
  }
  const out = orig.apply(this, arguments); dkAuto = { s: view.s, tx: view.tx, ty: view.ty }; dkBox = { w: r.width, h: r.height }; return out;
})(fitView);
if (IS_DECK) handleMsg = (orig => function (m) { if (m && m.t === 'map') { dkAuto = null; } return orig(m); })(handleMsg); // a new map: fit it
