/* ---------- v.0153 (GM request): Map tab → 🧹 Clear the board ----------
   Three ways back to a clean slate on the map you're looking at (Explore and Battle each have their own):
   • Clear walls & doors: every wall, door, window and sight/move line goes; the image and everything else stay.
   • Remove the image: the picture goes, walls and the rest stay, the grid keeps about the same size.
   • Blank canvas: the image and everything set up on the map go (same as Remove map). Tokens always stay.
   Each asks first, and Undo brings it back. */
mapTab = (orig => function () {
  const h = orig.apply(this, arguments), n = (state.walls || []).length;
  const box = `<div class="sec clearBoard"><h3>🧹 Clear the board</h3>
    <div class="row"><button class="sm" data-act="clearWalls" ${n ? '' : 'disabled'} title="Remove every wall, door, window and sight/move line on this map">🧱 Clear walls &amp; doors${n ? ` (${n})` : ''}</button>
      <button class="sm" data-act="clearImageOnly" ${mapImage ? '' : 'disabled'} title="Remove the picture; keep the walls and everything else">🖼️ Remove the image</button></div>
    <div class="row"><button class="sm warn" data-act="clearMap" title="Image, walls, doors, lights, height, water, fog, saferooms, props, objects, grid settings and the Mobs on it">🗑️ Blank canvas</button>
      <span class="muted small grow">Everything on this map, Mobs included; crawlers stay.</span></div>
    <div class="muted small">Only the ${state.mode === 'explore' ? 'Explore' : 'Battle'} map you're on. Undo brings it back.</div></div>`;
  return h.replace('<div class="sec"><h3>Map image</h3>', box + '<div class="sec"><h3>Map image</h3>');
})(mapTab);
act = (orig => function (name, id, el) {
  if (name === 'clearWalls') {
    const n = (state.walls || []).length; if (!n || !confirm(`Remove all ${n} walls, doors, windows and sight/move lines on this map? Undo can bring them back.`)) return;
    boardMode = null; mutate(() => { state.walls = []; }); toast(`🧱 ${n} line${n === 1 ? '' : 's'} cleared.`); return renderSide();
  }
  if (name === 'clearImageOnly') {
    if (!mapImage || !confirm('Remove the map picture? Walls, doors, lights and everything else stay. Undo can bring it back.')) return;
    clearedMap[state.mode] = mapImage;
    mutate(() => { const m = state.map, c = num(m.cell, 50); if (num(m.width) > 0) { m.cols = Math.max(1, Math.round((num(m.width) - num(m.offX)) / c)); m.rows = Math.max(1, Math.round((num(m.height) - num(m.offY)) / c)); } m.width = 0; m.height = 0; });
    mapImage = null; saveMap(); broadcast({ t: 'map', img: null }); renderBoard(); fitView(); return renderSide();
  }
  return orig.apply(this, arguments);
})(act);
