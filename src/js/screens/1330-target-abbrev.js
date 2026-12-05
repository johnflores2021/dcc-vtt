/* ---------- v.0131 (GM request): short target buttons ----------
   A Mob target button shows only a 2-letter abbreviation and the Mob's number, the same number as on its token base
   (Gobblin' Gators 2 → "GG 2"). Hovering the button still haloes the token on the map, and the tooltip keeps the full name
   and details. Crawler targets (heals, Mob declarations) keep their names. */
function tgtAbbr(x) {
  if (!x || x.kind !== 'mob') return esc((x && x.name) || '?');
  const base = String(x.name || '').replace(/\s+\d+$/, ''), n = tokNum(x);
  const w = base.replace(/[^\p{L}\p{N}\s'’-]/gu, ' ').split(/\s+/).filter(v => /\p{L}/u.test(v)); // emoji and symbols don't count
  const ab = w.length > 1 ? Array.from(w[0])[0] + Array.from(w[1])[0] : Array.from(w[0] || '?').slice(0, 2).join('');
  return esc(ab.toUpperCase() + (n ? ' ' + n : ''));
}
