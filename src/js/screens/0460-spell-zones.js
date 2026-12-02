/* ----- Spell zones (persistent effects): walls, cones, ground circles and token auras that last N rounds ----- */
const ZONE_SPELLS = /\b(wall of fire|flamewall|confusing fog|web|protective shell|aura of valor|hot stuff aura|entangling brambles|call lightning|miasma|hailstorm|whirlpool|tremor snare|tempest siphon|static conduit|caustic rain|grasp of the grave|hole|obsidian spire|bulwark|wisp armor|oakhide|barkcarapace|carapace|voltaic shroud|death's vigil|shadow cloak|cyclone stride|ballad of momentum|ward of|shield of force|mistform|frostbite barrier|glacial sentinel|fog|cloud|storm|vortex|rain)\b/i;
function zoneSpec(name, caster, target) {
  const d = spellDef(name) || skillDef(name) || {}, text = [name, d.rng, d.dur, d.r1, d.type].join(' | ');
  const known = ZONE_SPELLS.test(name), timed = /\b(per round|each round|each turn|for \d+ rounds?|\d+\s*rounds?|\d+\s*min)/i.test(text);
  if (!known && !timed) return null;
  let rounds = 3; const rm = text.match(/(\d+)\s*rounds?/i), mm = text.match(/(\d+)\s*min/i);
  if (rm) rounds = Math.max(1, +rm[1]); else if (mm) rounds = Math.min(30, +mm[1] * 6);
  let shape = 'circle', ft = 15, attach = null;
  if (/\b(wall|phalanx|conduit|rampart|bulwark of the earth)\b/i.test(name)) { shape = 'wall'; const l = text.match(/(\d+)\s*ft[\s-]*(?:long|wide)/i); ft = l ? Math.min(60, +l[1]) : 25; }
  else if (/\bweb\b|cone/i.test(name + ' ' + (d.r1 || '').slice(0, 80))) { shape = 'cone'; const r = text.match(/(\d+)\s*(?:ft|foot)/i); ft = r ? Math.min(60, +r[1]) : 20; }
  else if (/\b(aura|shell|armor|oakhide|carapace|shroud|vigil|cloak|stride|ballad|bulwark of faith|ward of|shield of force|mistform|barrier)\b/i.test(name) || /^self/i.test(d.rng || '')) {
    shape = 'aura'; attach = (target || caster).id; const r = text.match(/(\d+)\s*(?:ft|foot)\s*(?:burst|blast|radius|aura)/i); ft = r ? Math.min(45, +r[1]) : 0;
  } else { const r = text.match(/(\d+)\s*(?:ft|foot)\s*(?:radius|diameter|blast|burst|cube|area|circle|cloud)/i); if (r) ft = Math.min(45, /diameter/i.test(r[0]) ? Math.round(+r[1] / 2) : +r[1]); }
  return { shape, ft, rounds, attach };
}
function spawnZone(caster, target, name, spec) {
  spec = spec || zoneSpec(name, caster, target) || { shape: 'circle', ft: 15, rounds: 3, attach: null };
  const tg = target || caster, v = inferVfx(name, { aoe: spec.shape !== 'aura' });
  state.zones = (state.zones || []).filter(z => !(spec.attach && z.attach === spec.attach && low(z.name) === low(name)));
  const z = { id: uid(), name, shape: spec.shape, ft: spec.ft, rounds: spec.rounds, attach: spec.attach, scene: state.mode,
    x: tokCenter(tg).x, y: tokCenter(tg).y, sx: tokCenter(caster).x, sy: tokCenter(caster).y, color: v.color, hide: !!(caster.hidden || tg.hidden) };
  state.zones.push(z); return `${name}: ${spec.shape === 'aura' ? 'aura on ' + tg.name : spec.shape + (spec.ft ? ' ' + spec.ft + ' ft' : '')} for ${spec.rounds < 0 ? 'until removed' : spec.rounds + ' rounds'}.`;
}
function zonesHTML() {
  const zs = (state.zones || []).filter(z => z.scene === state.mode);
  return `<div class="sec"><h3>Spell zones</h3>${zs.length ? zs.map(z => `<div class="arow"><span class="dot" style="background:${esc(z.color)}"></span><b class="grow" data-tip="p:${esc(z.name)}">${esc(z.name)}</b>
      <span class="muted small">${z.shape}${z.ft ? ' ' + z.ft + ' ft' : ''}${z.attach && tok(z.attach) ? ' on ' + esc(tok(z.attach).name) : ''}</span>
      <button class="sm" data-act="zoneRounds" data-id="${z.id}|-1">−</button><b>${z.rounds < 0 ? '∞' : z.rounds + 'r'}</b><button class="sm" data-act="zoneRounds" data-id="${z.id}|1">+</button><button class="sm warn" data-act="zoneDel" data-id="${z.id}">✕</button></div>`).join('')
    : '<div class="muted small">None. Lasting spells (walls, fogs, auras) appear here when cast from the Hotlist, or place one from a spell in the Library.</div>'}
    <label class="small"><input type="checkbox" data-fxsound ${fxSoundOn() ? 'checked' : ''}> Play roll chimes on this screen</label></div>`;
}

