/* ---------- v.0640 (GM: "tone it way back for testing talents"): 🧪 Max everything ----------
   A button on the talent screen while GAME_CHEAP (1605) is on: this class gets every talent it can have, all its Spells, and Level 15 with every weapon and Spell. Pressed again, what the player had comes back, with whatever was earned meanwhile.
   It goes past the limit of two trees (GAME_TREE_CAP) on purpose, so everything can be tried.
   Mastery is shared by all classes, so it's put aside once (`wmKeep`) and comes back with the last class that is maxed. What was put aside is `keep` on the class. It counts from the next run on, like anything bought. */
function gameMaxOut(cls) {
  const m = gameMeta(), c = Object.hasOwn(GAME_CLASSES, cls) && m.cls[cls]; if (!GAME_CHEAP || !c) return false;
  if (c.keep) { Object.assign(c, c.keep); delete c.keep; if (m.wmKeep && !Object.values(m.cls).some(q => q.keep)) { const now = m.wm; m.wm = m.wmKeep; delete m.wmKeep; for (const w in now) if (num(now[w].pt)) { const q = gMastRow(m, w); q.pt += num(now[w].pt); m.wm[w] = q; } } gameSave(m); return true; }
  c.keep = { tree: c.tree, un: c.un || [], sp: c.sp || [] }; const t = { ...c.tree }; let more = true; while (more) { more = false; for (const k in GAME_NODES) if (!gFull(t, k) && gOpen(t, k, cls) && !gUnfit(cls, k, t)) { t[k] = GAME_NODES[k].max; more = true; } } c.tree = t; c.un = Object.keys(GAME_SPELLS).filter(k => !gKit(cls).includes(k));
  if (!m.wmKeep) { m.wmKeep = m.wm || {}; m.wm = {}; for (const w in GAME_MAST) { const q = gMastRow({ wm: m.wmKeep }, w); m.wm[w] = { pt: 0, l: GAME_MAST_MAX, p: Object.fromEntries(GAME_MAST_AT.map(n => [n, q.p[n] || 'a'])) }; } } gameSave(m); return true; // the first of each two talents, unless one was picked already; swapping is free
}
