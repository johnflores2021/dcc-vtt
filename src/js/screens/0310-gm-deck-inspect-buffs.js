/* ---------- GM Deck (step 2): buffs, richer Inspect, objects & traps, library, neighborhood guides ---------- */
// Buffs: like debuffs but helpful. Modifiers feed the same places gear does (crawlers) and Evade/DR (mobs).
const BUFF_PRESETS = [
  { name: 'Dodge', mods: { evade: 1 }, rounds: null, note: '+1 Evade (+2 at Rank 10+).' },
  { name: 'Oakhide', mods: { dr: 2 }, rounds: null, note: 'Skin turns to solid wood: +2 DR.' },
  { name: 'Ballad of Momentum', mods: { evade: 1 }, rounds: 3, note: '+1 Evade and +10 ft Move.' },
  { name: 'Aura of Valor', mods: { evade: 1 }, rounds: 3, note: 'Allies nearby: +1 Evade, immune to Fear.' },
  { name: 'Torch (20 ft light)', mods: {}, rounds: null, note: 'Bright light 20 ft, dim light 20 ft beyond.' },
  { name: 'You Are Full!', mods: {}, rounds: null, note: 'Heal 2 Health Bar slots per hour when not resting.' },
  { name: 'Wisp Armor', mods: {}, rounds: null, note: 'Incoming magic damage drops to Rank 1 base damage; immune to Mind Control.' },
  { name: 'Blessed (+1 to hit)', mods: { hit: 1 }, rounds: 3, note: '+1 to hit.' },
  { name: 'Empowered (+2 damage)', mods: { dmg: 2 }, rounds: 3, note: '+2 damage.' }];
const buffMod = (t, k) => (t && t.buffs || []).reduce((a, b) => a + num((b.mods || {})[k]), 0);
function addBuff(t, name) {
  const p = BUFF_PRESETS.find(b => b.name === name); if (!p) return '';
  t.buffs = t.buffs || []; const ex = t.buffs.find(b => b.name === name);
  if (ex) { ex.rounds = p.rounds; return `${t.name}: ${name} refreshed.`; }
  t.buffs.push({ name: p.name, mods: { ...p.mods }, rounds: p.rounds, note: p.note }); return `${t.name} gains ${name}.`;
}
const modText = m => Object.entries(m || {}).filter(([, v]) => num(v)).map(([k, v]) => `${v > 0 ? '+' : ''}${v} ${(MOD_KEYS.find(x => x[0] === k) || [k, k])[1]}`).join(', ');
function inspBuffs(t) {
  return `<div class="row"><select data-bfsel="${t.id}"><option value="">+ Buff…</option>${BUFF_PRESETS.map(b => `<option>${esc(b.name)}</option>`).join('')}</select>
    ${(t.buffs || []).map((b, i) => `<span class="chip buff" data-tip="b:${esc(b.name)}">${esc(b.name)}${modText(b.mods) ? ` <i>${esc(modText(b.mods))}</i>` : ''}${b.rounds != null ? ` (${b.rounds}r)` : ''}<button data-act="rmBuff" data-id="${t.id}" data-k="${i}" aria-label="Remove ${esc(b.name)}">✕</button></span>`).join('')}</div>`;
}
// Line of sight between two tokens (or a planned position), using the walls on this map
function losOK(a, b) {
  const walls = sightWalls(); if (!walls.length) return true;
  const ax = a.x + (a.size || 1) / 2, ay = a.y + (a.size || 1) / 2, bx = b.x + (b.size || 1) / 2, by = b.y + (b.size || 1) / 2;
  return clearSight(ax, ay, bx, by, walls);
}
function inspTiles(t) { // the stat tiles and size picker at the top of Inspect
  const isMob = t.kind === 'mob', tile = (k, v, sub = '') => `<div class="tile"><span>${k}</span><b>${v}</b>${sub ? `<i>${sub}</i>` : ''}</div>`;
  const tiles = isMob
    ? [tile('Evade', evadeOf(t), `${evadeOf(t) - F()}+F`), tile('Surprise', surpriseOf(t), `${surpriseOf(t) - F()}+F`), tile('Move', t.moveText ? esc(t.moveText) : t.move + ' ft'), tile('DR', drOf(t))]
    : [tile('Evade', `${(e => (e < 0 ? '−' + -e : '+' + e))(statMod(st(t, 'dex')) + gearMod(t, 'evade'))}`, 'roll vs DC'), tile('Move', t.move + ' ft', '+10 ft Step'), tile('DR', drOf(t)), tile('AI Favor', '★ ' + t.favor)];
  return `<div class="tiles">${tiles.join('')}</div>
    <div class="row sizeRow"><span class="muted small">Map size</span>${[1, 2, 3, 4].map(n => `<button class="sm ${t.size === n ? 'pri' : ''}" data-act="tokSize" data-id="${t.id}" data-k="${n}">${n}×${n}</button>`).join('')}
      <span class="grow"></span>${isMob ? `<button class="sm ${t.hidden ? 'warn' : ''}" data-act="tokHide" data-id="${t.id}" title="Hidden mobs don't show on the TV">${t.hidden ? '🙈 Hidden' : '👁 Visible'}</button>` : ''}</div>
    <div class="subhead">Buffs</div>${inspBuffs(t)}`;
}

