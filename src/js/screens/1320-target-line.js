/* ---------- v.0130 (bug report): the white dashed "X ft" line to a mob no longer sticks ----------
   Attacking a mob makes it the selected target, and the map draws a distance line from whoever is selected to it.
   Selecting a different crawler kept that old target, so the line jumped to the new crawler and stayed there
   (only picking the mob up cleared it). Now the target only lasts while the same token stays selected:
   selecting someone else drops it (Shift-click still picks a target on purpose), and no line goes to a defeated token. */
let selSeen = { attacker: null, target: null };
function selTargetTidy() {
  const s = state.sel; if (!s) return;
  if (s.target && s.attacker !== selSeen.attacker && s.target === selSeen.target) s.target = null; // a new token selected, old target left over
  const tg = tok(s.target); if (s.target && (!tg || tg.dead)) s.target = null;
  selSeen = { attacker: s.attacker, target: s.target };
}
commit = (orig => function () { if (!IS_PLAYER) selTargetTidy(); return orig.apply(this, arguments); })(commit);
renderBoard = (orig => function () { if (!IS_PLAYER) selTargetTidy(); return orig.apply(this, arguments); })(renderBoard);
