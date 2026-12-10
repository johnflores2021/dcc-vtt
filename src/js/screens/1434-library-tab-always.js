/* ---------- v.0224 (GM request): the 📚 Library (Skills, Spells, Buffs, Debuffs…) is a normal tab again, not only in ✏️ Edit ---------- */
// v.0237: the style rule that still hid the tab outside Edit is gone too (src/js/screens/1210-edit-mode.js)
{ const i = EDIT_TABS.indexOf('library'); if (i >= 0) EDIT_TABS.splice(i, 1); }
