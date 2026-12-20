/* ---------- v.0356: Mob nicknames — every ordinary Mob gets a plain first name ("Tim", "Skat") ----------
   Players kept asking what the numbers meant, so the number on the base is gone (v.0355) and numbered Mobs get a name instead.
   Where a Mob is described (GM inspect header, the hover card, the Hostiles cards, the deck's Inspect), its type goes on top and
   its name underneath:   Gobblin' Gators
                          Tim
   • Only ordinary Mobs: a Boss / named Mob (tier with "Boss" in it, or no copies and no number) keeps just its own name.
   • The name comes from the Mob's id, so the GM screen, the TV and every deck agree without saving anything, and it never
     changes. Two Mobs on the same map never share a name. A GM-set t.nick wins if there is one.
   • t.name is untouched (log lines, saves and rules still use it). */
const MOB_NICKS = ['Tim', 'Skat', 'Gary', 'Doug', 'Brenda', 'Kevin', 'Steve', 'Linda', 'Dave', 'Carol', 'Phil', 'Barb', 'Todd', 'Denise', 'Greg',
  'Sheila', 'Larry', 'Pam', 'Rick', 'Donna', 'Chad', 'Karen', 'Dale', 'Tammy', 'Wayne', 'Judy', 'Ron', 'Deb', 'Earl', 'Gloria', 'Stu', 'Marge',
  'Bob', 'Trish', 'Hank', 'Lorraine', 'Gus', 'Tina', 'Rex', 'Vic', 'Norm', 'Dot', 'Lyle', 'Peggy', 'Merv', 'Bev', 'Clint', 'Rhonda', 'Mitch',
  'Joan', 'Burt', 'Nancy', 'Russ', 'Glenda', 'Kurt', 'Patty', 'Lou', 'Wanda', 'Floyd', 'Connie', 'Ned', 'Shirley', 'Vern', 'Fran', 'Clyde',
  'Darlene', 'Herb', 'Sal', 'Ida', 'Boyd', 'Mabel', 'Otis', 'Myrtle', 'Chet', 'Agnes', 'Skip', 'Dottie', 'Lloyd', 'Nadine', 'Rusty', 'Bonnie',
  'Melvin', 'Irene', 'Dwayne', 'Velma', 'Arnie', 'Gail', 'Kip', 'Maxine', 'Biff', 'Jolene', 'Sid', 'Loretta', 'Terry', 'Opal', 'Duke', 'Hazel',
  'Butch', 'Edna', 'Cliff', 'Rita', 'Gord', 'Fern', 'Moe', 'Sherry', 'Jeb', 'Trudy', 'Elmer', 'Cindy', 'Ike', 'Vonda', 'Mort', 'Kathy'];
const mobNum = t => { const m = /^(.*\S)\s+(\d+)$/.exec(String(t.name || '')); return m ? { type: m[1], n: +m[2] } : null; };
function mobGetsNick(t) {
  if (!t || t.kind !== 'mob' || t.swarmOf) return false;
  if (t.nick) return true;
  if (/boss/i.test(t.tier || '')) return false;
  return !!t.rnum || !!mobNum(t) || state.tokens.some(o => o !== t && o.kind === 'mob' && (mobNum(o) || {}).type === t.name); // v.0466: ordinary Mobs (rnum) have no number now
}
const mobTypeOf = t => (mobNum(t) || {}).type || t.name;
function nickHash(s) { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
let nickCache = { sig: '', map: {} };
function mobNick(t) {
  if (!mobGetsNick(t)) return '';
  if (t.nick) return t.nick;
  const mobs = state.tokens.filter(o => o.kind === 'mob' && !o.nick).sort((a, b) => String(a.id).localeCompare(String(b.id)));
  const sig = mobs.map(o => o.id).join(',');
  if (sig !== nickCache.sig) {
    const used = new Set(state.tokens.filter(o => o.kind === 'mob' && o.nick).map(o => o.nick)), map = {};
    for (const o of mobs) { let i = nickHash(o.id) % MOB_NICKS.length, k = 0; while (used.has(MOB_NICKS[i]) && k++ < MOB_NICKS.length) i = (i + 1) % MOB_NICKS.length; used.add(MOB_NICKS[i]); map[o.id] = MOB_NICKS[i]; }
    nickCache = { sig, map };
  }
  return nickCache.map[t.id] || '';
}
// type on top, name under it (falls back to the plain name)
function mobNameStack(t, cls = '') {
  const nick = mobNick(t); if (!nick) return esc(t.name);
  return `<span class="mobNm ${cls}"><span class="mt">${esc(mobTypeOf(t))}</span><span class="mn">${esc(nick)}</span></span>`;
}
const swapName = (html, t) => mobGetsNick(t) ? html.replace(`>${esc(t.name)}</b>`, `>${mobNameStack(t)}</b>`) : html;
inspHeader = (orig => function (t) { return swapName(orig.apply(this, arguments), t); })(inspHeader);
dkHead = (orig => function (t) { return swapName(orig.apply(this, arguments), t); })(dkHead);
hoverCardHTML = (orig => function (t) { return swapName(orig.apply(this, arguments), t); })(hoverCardHTML);
renderDock = (orig => function () {
  const r = orig.apply(this, arguments);
  document.querySelectorAll('#dock .dk-card[data-tok]').forEach(el => {
    const t = state.tokens.find(o => o.id === el.dataset.tok), b = el.querySelector('.dk-body > b');
    // v.0503: the card stays on screen between redraws (patchHTML), so the title is rebuilt from its fixed tail; slicing off the
    // name length stacked " · Ike" onto it at every redraw
    if (t && b && mobGetsNick(t)) { b.innerHTML = mobNameStack(t, 'dk'); const i = el.title.search(/ \(hidden| — /); el.title = `${mobTypeOf(t)} · ${mobNick(t)}` + (i < 0 ? '' : el.title.slice(i)); }
  });
  return r;
})(renderDock);
document.head.insertAdjacentHTML('beforeend', `<style>
  .mobNm{display:inline-flex;flex-direction:column;line-height:1.05;min-width:0;vertical-align:middle}
  .mobNm .mt{font-size:.72em;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:#fda4af;opacity:.9;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .mobNm .mn{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .mobNm.dk .mt{font-size:10px} .mobNm.dk .mn{font-size:14px}
</style>`);
