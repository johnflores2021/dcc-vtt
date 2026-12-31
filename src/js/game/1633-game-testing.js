/* ---------- v.0640 (GM: "tone it way back for testing talents"): 🧪 Max everything ----------
   A button on the talent screen while GAME_CHEAP (1605) is on: this class gets every talent it can have, all its Spells, and Level 15 with every weapon and Spell. Pressed again, what the player had comes back, with whatever was earned meanwhile.
   It goes past the limit of two trees (GAME_TREE_CAP) on purpose, so everything can be tried.
What was put aside is `keep` on the class, its own mastery (v.0647) included. It counts from the next run on, like anything bought. */
function gameMaxOut(cls) {
  const m = gameMeta(), c = Object.hasOwn(GAME_CLASSES, cls) && m.cls[cls]; if (!GAME_CHEAP || !c) return false;
  if (c.keep) { const now = c.wm; Object.assign(c, c.keep); delete c.keep; c.wm = c.wm || {}; for (const w in now) if (num(now[w].pt)) { const q = gMastRow(c, w); q.pt += num(now[w].pt); c.wm[w] = q; } gameSave(m); return true; }
  c.keep = { tree: c.tree, un: c.un || [], sp: c.sp || [], wm: c.wm }; const t = { ...c.tree }; let more = true; while (more) { more = false; for (const k in GAME_NODES) if (!gFull(t, k) && gOpen(t, k, cls) && !gUnfit(cls, k, t)) { t[k] = GAME_NODES[k].max; more = true; } } c.tree = t; c.un = Object.keys(GAME_SPELLS).filter(k => !gKit(cls).includes(k));
  { c.wm = {}; for (const w in GAME_MAST) { const q = gMastRow(c.keep, w); c.wm[w] = { pt: 0, l: GAME_MAST_MAX, p: Object.fromEntries(GAME_MAST_AT.map(n => [n, q.p[n] || 'a'])) }; } } gameSave(m); return true; // the first of each two talents, unless one was picked already; swapping is free
}
