/* ---------- v.0233 (GM request): a swarm's name says it's a swarm ----------
   When Mobs become a swarm (raising the count or 🔗 Merge adjacent), "Pack Rat 7" becomes "Pack Rat Swarm 7". It keeps its
   number, picture and book entry. When it drops back to a single Mob (count set to ×1, or only one left alive) it goes back to
   "Pack Rat 7". Mobs whose book name already ends in "Swarm" are left alone. A dead swarm keeps its swarm name. */
const mobKin = o => { const b = String((o && o.name) || '').replace(/\s+\d+$/, ''); return o && o.swarmNamed ? b.replace(/\s+Swarm$/i, '') : b; }; // the name without its number or added "Swarm"
function swarmName(t) {
  if (!t || t.kind !== 'mob' || t.dead) return;
  const want = num(t.swarm, 1) > 1 && swarmAlive(t) > 1, m = /\s(\d+)$/.exec(t.name || ''), tail = m ? ' ' + m[1] : '', kin = mobKin(t);
  if (want && !t.swarmNamed) {
    if (/\bswarm$/i.test(kin)) return;
    if (!t.art) { const k = artKeyFor(t); if (k) t.art = k; } // keep the Mob's picture once the name changes
    t.name = `${kin} Swarm${tail}`; t.swarmNamed = true;
  } else if (!want && t.swarmNamed) { t.name = kin + tail; delete t.swarmNamed; }
}
setSwarm = (orig => function (t, n) { const r = orig(t, n); swarmName(t); return r && t ? r.replace(/^.*? is now a ×/, `${t.name} is now a ×`) : r; })(setSwarm);
swarmMerge = (orig => function (t) { const was = t && t.name, r = orig(t); swarmName(t); return r && t && was !== t.name ? r.replace(/ merged into a ×/, ` merged into ${t.name}, a ×`) : r; })(swarmMerge);
mutate = (orig => function (fn) { return orig(() => { const r = fn(); if (r !== false && !IS_PLAYER) { try { state.tokens.forEach(swarmName); } catch (e) { console.error(e); } } return r; }); })(mutate);
