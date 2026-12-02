/* ---------- Undo / commit ---------- */
function pushUndo(snap) { undoStack.push(snap || JSON.stringify(state)); if (undoStack.length > 80) undoStack.shift(); }
function mutate(fn) { const snap = JSON.stringify(state); if (fn() === false) return; pushUndo(snap); commit(); }
function undo() {
  if (!undoStack.length) return toast('Nothing to undo');
  const was = state.mode; state = normalize(JSON.parse(undoStack.pop()));
  if (state.mode !== was) { mapImages[was] = mapImage; mapImage = mapImages[state.mode] !== undefined ? mapImages[state.mode] : loadMapFor(state.mode); sceneSwitched = true; }
  if (!mapImage && clearedMap[state.mode] && num(state.map.width) > 0) { mapImage = clearedMap[state.mode]; delete clearedMap[state.mode]; sceneSwitched = true; } // v.0058: undoing "Remove map" brings the image back too
  commit(); toast('Undone');
}
function commit() {
  tidy(); saveSoon(); broadcast({ t: 'state', state }); if (!IS_PLAYER) hoodAutosave();
  const switched = sceneSwitched; // v.0047: one board render per commit (a scene switch used to render twice)
  if (switched) { sceneSwitched = false; saveMap(); broadcast({ t: 'map', img: mapImage }); }
  renderBoard(); if (switched) fitView(); renderSide();
}

