/* ---------- v.0170 (GM request): Mobs in the fight that the crawlers can't see ----------
   • 🔴 Ping: on the TV and the player decks, every Mob that is in the fight (not 💤 unaware, not hidden by the GM) but out of the
     crawlers' sight shows as a pulsing red ping on its square. Players learn "something is there", not what it is.
   • Silhouettes: from Step 2 (React) on, what those unseen Mobs declared shows as a dark silhouette: the dashed move to where
     they'll end up, the line to the crawler they're attacking, or the outline of an area attack. No name, no attack name.
   The GM screen already sees everything, so nothing changes there. The deck's minimap gets the red pings too. */
playerState = (orig => function () {
  const s = orig.apply(this, arguments); s.ghosts = []; s.ghostDecls = [];
  const c = state.combat; if (!c.active || (s.cover && s.cover.on)) return s;
  const seen = new Set((s.tokens || []).map(t => t.id)), ids = new Map();
  for (const m of state.tokens) {
    if (m.kind !== 'mob' || m.dead || !inScene(m) || m.hidden || m.unaware || seen.has(m.id)) continue;
    const gid = 'gh' + ids.size; ids.set(m.id, gid);
    s.ghosts.push({ id: gid, x: m.x, y: m.y, size: m.size || 1, scene: m.scene });
  }
  if (c.round > 0 && c.step >= 1) for (const d of state.decls) {
    if (d.resolved || !ids.has(d.mobId)) continue;
    s.ghostDecls.push({ id: d.id, n: d.n, mobId: ids.get(d.mobId), moveTo: d.moveTo || null, atkIdx: d.atkIdx, targetId: d.targetId || null,
      areaSpec: d.areaSpec || null, aim: d.aim || null, type: d.type || '', resolved: false });
  }
  return s;
})(playerState);
const ghostTokens = () => (state.ghosts || []).map(g => ({ ...g, kind: 'mob', name: '?', color: '#0f0f12', debuffs: [], attacks: [], tier: 'mob', ghost: true }));
function ghostSVG() {
  const gs = state.ghosts || []; if (!IS_PLAYER || !gs.length || !state.combat.active) return '';
  const m = state.map, c = m.cell; let out = '';
  // silhouettes of what they declared (drawn with the normal declaration overlay, then darkened)
  if ((state.ghostDecls || []).length) {
    const T = state.tokens, D = state.decls; let s = '';
    try { state.tokens = T.concat(ghostTokens()); state.decls = state.ghostDecls.map(d => ({ ...d })); s = declsSVG(); } catch (e) { s = ''; } finally { state.tokens = T; state.decls = D; }
    if (s) out += `<g class="ghostDecl" style="filter:grayscale(1) brightness(.55)" opacity=".85">${s}</g>`;
  }
  // red pings where they stand
  for (const g of gs) {
    const x = m.offX + (g.x + g.size / 2) * c, y = m.offY + (g.y + g.size / 2) * c, r = g.size * c * .34;
    out += `<g class="ghostPing"><circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="#ef4444" stroke-width="2">
        <animate attributeName="r" values="${r};${r * 1.9}" dur="1.8s" repeatCount="indefinite"/><animate attributeName="stroke-opacity" values=".9;0" dur="1.8s" repeatCount="indefinite"/></circle>
      <circle cx="${x}" cy="${y}" r="${r}" fill="#7f1d1d" fill-opacity=".55" stroke="#f87171" stroke-width="2"/>
      <text x="${x}" y="${y + r * .38}" fill="#fecaca" font-size="${Math.max(10, r * 1.05)}" font-weight="900" text-anchor="middle" font-family="system-ui">!</text>
      <title>Something in the fight you can't see</title></g>`;
  }
  return out;
}
renderBoard = (orig => function () {
  const r = orig.apply(this, arguments);
  if (IS_PLAYER) { try { const svg = $('#overlay'), h = ghostSVG(); if (svg && h) svg.insertAdjacentHTML('beforeend', h); } catch (e) {} }
  return r;
})(renderBoard);
drawMinimap = (orig => function (cv) {
  orig.apply(this, arguments);
  const gs = IS_PLAYER && state.combat.active ? state.ghosts || [] : []; if (!cv || !gs.length || !cv._view) return;
  const v = cv._view, g = cv.getContext('2d'), sx = cv.width / v.cols, sy = cv.height / v.rows;
  g.save(); g.translate(-v.x0 * sx, -v.y0 * sy); g.fillStyle = 'rgba(239,68,68,.85)'; g.strokeStyle = '#fecaca'; g.lineWidth = 1;
  for (const p of gs) { g.beginPath(); g.arc((p.x + p.size / 2) * sx, (p.y + p.size / 2) * sy, 3.5, 0, Math.PI * 2); g.fill(); g.stroke(); }
  g.restore();
})(drawMinimap);
