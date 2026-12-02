/* ----- Swarms (house rules from the old app — not in the Core Rulebook) ----- */
// A pack of identical Medium-or-smaller Mobs fights as one token: ×N units sharing one Health Bar.
const swarmCap = t => { const s = num(t.sizeClass, 4); return s >= 5 ? 0 : s <= 1 ? 8 : s === 2 ? 6 : s === 3 ? 4 : 2; }; // units per square
const unitSlots = t => Math.max(1, num(t.unitSlots) || num(t.hbSlots, 1));
const swarmAlive = t => t.kind !== 'mob' || num(t.swarm, 1) <= 1 ? 1 : (t.dead || t.hb <= 0 ? 0 : Math.ceil(t.hb / unitSlots(t)));
const swarmOn = t => !!t && t.kind === 'mob' && num(t.swarm, 1) > 1 && !t.dead && t.hb > 0;
const swarmHitBonus = t => swarmOn(t) ? swarmAlive(t) : 0;                                  // +1 to hit per living unit
const swarmEvadePen = t => swarmOn(t) && swarmAlive(t) >= 2 ? Math.floor(swarmAlive(t) / 2) : 0; // big crowds are easy to hit
function swarmDmg(t, a) { // a bigger footprint adds dice: +1 combat die per square of width past the first
  const extra = swarmOn(t) ? Math.max(0, num(t.size, 1) - 1) : 0;
  return extra ? String(a.dmg).replace(/(\d+)d(\d+)/i, (m, n, s) => `${+n + extra}d${s}`) : a.dmg;
}
const CC_RE = /\b(held|prone|take\s*down|stunned|paralyzed|staggered|blinded|rooted|grappled|restrained|fear|terrified|mind\s*control|asleep|charmed|pinned|slowed)\b/i;
const swarmCCImmune = (t, name) => swarmOn(t) && swarmAlive(t) > 1 && CC_RE.test(name);
function swarmSync(t) {
  if (t.kind !== 'mob' || num(t.swarm, 1) <= 1) return;
  const cap = swarmCap(t); if (!cap) return;
  t.size = Math.min(4, Math.max(1, Math.ceil(Math.sqrt(Math.ceil(Math.max(1, swarmAlive(t)) / cap)))));
}
function setSwarm(t, n) {
  if (!t || t.kind !== 'mob') return '';
  if (n > 1 && !swarmCap(t)) return `${t.name} is Large or bigger and can't form a swarm.`;
  const old = num(t.swarm, 1); n = clamp(Math.round(n), 1, 36); if (n === old) return '';
  if (old <= 1) { t.unitSlots = t.hbSlots; t.baseSize = t.size; }
  const u = unitSlots(t); t.swarm = n; t.hbSlots = u * n; t.hb = clamp(t.hb + (n - old) * u, 0, t.hbSlots);
  if (t.hb > 0) t.dead = false;
  if (n === 1) { t.size = num(t.baseSize, t.size) || 1; delete t.unitSlots; } else swarmSync(t);
  return `${t.name} is now a ×${n} swarm (${t.size}×${t.size} squares).`;
}
function swarmMerge(t) {
  if (!t || t.kind !== 'mob' || t.dead) return '';
  if (!swarmCap(t)) return `${t.name} is Large or bigger and can't merge into a swarm.`;
  const same = state.tokens.filter(o => o !== t && o.kind === 'mob' && !o.dead && o.name.replace(/\s*\d+$/, '') === t.name.replace(/\s*\d+$/, '') && inScene(o) && distFt(t, o) <= 5);
  if (!same.length) return `No other ${t.name} within 5 ft to merge.`;
  if (num(t.swarm, 1) <= 1) { t.unitSlots = t.hbSlots; t.baseSize = t.size; t.swarm = 1; }
  let n = num(t.swarm, 1), hb = t.hb; const gone = [];
  for (const o of same) { const on = num(o.swarm, 1); if (n + on > 36) continue; n += on; hb += o.hb; gone.push(o.id); }
  if (!gone.length) return 'The swarm is already at its maximum size (×36).';
  t.swarm = n; t.hbSlots = unitSlots(t) * n; t.hb = Math.min(t.hbSlots, hb); swarmSync(t);
  state.tokens = state.tokens.filter(o => !gone.includes(o.id));
  return `${gone.length} ${t.name} merged into a ×${n} swarm (${t.size}×${t.size} squares).`;
}
function swarmTargets(d) { // a swarm attack strikes every crawler in reach; each Evades on their own
  const m = mobPosForDecl(d), a = m && (tok(d.mobId) || {}).attacks?.[d.atkIdx]; if (!m || !a) return [];
  return state.tokens.filter(t => t.kind === 'crawler' && !t.dead && inScene(t) && distFt(m, t) <= num(a.range, 5)).map(t => ({ id: t.id, zone: 'swarm' }));
}
function swarmHTML(m) {
  if (m.kind !== 'mob') return '';
  const n = num(m.swarm, 1), cap = swarmCap(m), alive = swarmAlive(m);
  if (!cap) return '';
  return `<div class="sec"><h3>Swarm <span class="tag" data-tip="none">house rule</span></h3>
    <div class="row"><button class="sm" data-act="swarmAdj" data-id="${m.id}|-1" ${n <= 1 ? 'disabled' : ''}>−</button><span class="big">×${n}</span><button class="sm" data-act="swarmAdj" data-id="${m.id}|1" ${n >= 36 ? 'disabled' : ''}>+</button>
      ${n > 1 ? `<span class="muted small">${alive} alive · ${m.size}×${m.size} squares</span>` : '<span class="muted small">single Mob</span>'}<span class="grow"></span><button class="sm" data-act="swarmMerge" data-id="${m.id}">🔗 Merge adjacent</button></div>
    ${n > 1 ? `<div class="muted small">+${swarmHitBonus(m)} to hit · Evade −${swarmEvadePen(m)} · ${num(m.size, 1) > 1 ? `+${m.size - 1} damage di${m.size > 2 ? 'ce' : 'e'} · ` : ''}attacks hit every crawler in reach · single-target hits kill one unit at most · area hits ×1.2 · immune to single-target crowd control</div>`
      : `<div class="muted small">Up to ${cap} per square. Merge identical Mobs standing next to this one, or raise the count.</div>`}</div>`;
}
function crowdHTML(t, r) { // the old app's crowd art: up to 24 bobbing mini-tokens inside the base
  const shown = Math.max(2, Math.min(t.size === 1 ? 16 : t.size === 2 ? 20 : 24, swarmAlive(t))), art = artFor(t);
  const [sf, spf] = shown <= 3 ? [.54, .46] : shown <= 6 ? [.45, .54] : shown <= 10 ? [.36, .64] : shown <= 16 ? [.3, .72] : [.26, .78];
  const subR = Math.max(5, r * sf), orb = Math.max(5, r * spf), offs = [];
  if (shown === 2) offs.push([-orb * .85, -orb * .35, .9], [orb * .72, orb * .38, 1]);
  else if (shown === 3) offs.push([0, -orb * .85, .86], [-orb * .82, orb * .42, .96], [orb * .82, orb * .42, 1]);
  else if (shown <= 6) { const bc = Math.ceil(shown / 2); for (let i = 0; i < shown; i++) { const back = i < bc, ix = back ? i : i - bc, len = back ? bc : shown - bc, f = len === 1 ? 0 : ix / (len - 1) * 2 - 1; offs.push([f * orb * .95, (back ? -.58 : .54) * orb, back ? .86 : 1]); } }
  else { const rows = shown <= 12 ? 3 : 4, per = Math.floor(shown / rows), rem = shown % rows;
    for (let row = 0; row < rows; row++) { const len = per + (row < rem ? 1 : 0), rn = row / (rows - 1) * 2 - 1, taper = 1 - Math.abs(rn) * .22, sc = .82 + (row + 1) / rows * .2;
      for (let c = 0; c < len; c++) { const cn = len === 1 ? 0 : c / (len - 1) * 2 - 1; offs.push([(cn * taper + (row % 2 && len > 1 ? .12 / len : 0)) * orb, rn * orb * .84, sc]); } } }
  return `<span class="crowd">${offs.map(([dx, dy, s], i) => { const rr = subR * s;
    return `<i class="${i === offs.length - 1 ? 'lead' : ''}" style="left:${(r + dx - rr).toFixed(1)}px;top:${(r + dy - rr).toFixed(1)}px;width:${(2 * rr).toFixed(1)}px;height:${(2 * rr).toFixed(1)}px;animation-delay:${(-i * .3).toFixed(2)}s;--sc:${esc(t.color)};${art ? `background-image:url(${art})` : ''}">${art ? '' : esc(initials(t.name).slice(0, 1))}</i>`; }).join('')}</span>`;
}
const crowdOn = t => t.kind === 'mob' && num(t.swarm, 1) > 1 && swarmAlive(t) > 1;

