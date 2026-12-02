/* ---------- Animations: spell & skill VFX, spell zones, buff auras, token motion, swarms, roll flares ---------- */
// Ported from the old app's canvas engine. One-shot VFX and zones are drawn on two canvases that sit on the board
// (#fxUnder below the tokens, #fxOver above them). Events go through state.vfxq so the TV plays the same animation.
const VFX_PRESETS = [
  ['lightning', '🌩️ Lightning arc', '#facc15'], ['beam', '⚡ Beam / ray / bolt', '#38bdf8'], ['projectile', '☄️ Orb / lance', '#f97316'],
  ['arrow', '🏹 Arrow / thrown', '#e2e8f0'], ['burst', '💥 Explosion / cloud', '#ef4444'], ['slash', '⚔️ Melee slash', '#fde047'],
  ['bite', '🦷 Bite / chomp', '#f43f5e'], ['spit', '🤢 Spit / acid spray', '#84cc16'], ['shield', '🛡️ Shield / ward', '#38bdf8'],
  ['heal', '💚 Healing motes', '#10b981'], ['aura', '✨ Buff / fog / illusion', '#fbbf24'], ['nova', '🌀 Shockwave ring', '#22d3ee'],
  ['vortex', '💀 Soul drain / curse', '#a855f7'], ['teleport', '💨 Blink / leap', '#818cf8'], ['summon', '🌿 Roots / summon', '#22c55e'],
  ['miss', '💨 Whiff / fizzle', '#94a3b8']];
function fxRgba(hex, a = 1) {
  const c = String(hex || '#38bdf8').replace('#', '').trim(), f = c.length === 3 ? c.split('').map(x => x + x).join('') : c.padEnd(6, '0'), n = parseInt(f.slice(0, 6), 16);
  return isNaN(n) ? `rgba(56,189,248,${a})` : `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${a})`;
}
function vfxColorFor(type, text) {
  const s = String(text || '');
  if (/necrotic|shadow|curse|hex|unholy|bad faith|psychic/i.test(s)) return '#a855f7';
  if (/fire|burn|flame|inferno|explos/i.test(s)) return '#f97316';
  if (/ice|frost|cold|freeze/i.test(s)) return '#38bdf8';
  if (/electric|lightning|shock|spark/i.test(s)) return '#facc15';
  if (/poison|acid|venom|toxic/i.test(s)) return '#84cc16';
  if (/force|arcane|magic/i.test(s)) return '#6366f1';
  if (/holy|radiant|heal/i.test(s)) return '#10b981';
  return (VFX_PRESETS.find(p => p[0] === type) || [, , '#fbbf24'])[2];
}
// Guess an animation from an attack's name and text (old app's rules); the GM can override any skill/spell in the Library.
function inferVfx(name, info = {}) {
  const cfg = (state.vfxCfg || {})[low(name)];
  const def = skillDef(name) || spellDef(name);
  const text = `${name} ${info.text || ''} ${def ? [def.type, def.r1, def.eff].join(' ') : ''}`;
  let type = 'slash';
  if (info.heal || /\b(heal|restore|regenerat)/i.test(name)) type = 'heal';
  else if (/\b(shield|ward|armor|barrier)\b/i.test(name)) type = 'shield';
  else if (info.aoe || /\b(burst|explosion|fireball|blast|splash|nova|cone|cloud)\b/i.test(text)) type = 'burst';
  else if (/\b(bite|chomper?|chomp|jaw|fang|fangs|gnaw|maw)\b/i.test(text)) type = 'bite';
  else if (/\b(spit|acid|venom|saliva|spittle|spray|ooze|bile|sludge)\b/i.test(text)) type = 'spit';
  else if (/\b(arrow|bow|longbow|shortbow|crossbow|quiver|dart|javelin|throw|thrown|throwing|hurl|shuriken|slingshot|gun|handgun|shotgun|manhole)\b/i.test(text)) type = 'arrow';
  else if (/\b(lightning|electric|voltaic|shock|spark|thunder|arc)\b/i.test(text) && !/melee/i.test(text)) type = 'lightning';
  else if (/\b(beam|ray|laser|bolt|lance|missile|icicle|shard|spear|firebolt|firestrike|clod)\b/i.test(text)) type = 'beam';
  else if (/\b(drain|curse|hex|soul|necrotic|taint)\b/i.test(text)) type = 'vortex';
  else if (/\b(blink|teleport|leap|portal|jump)\b/i.test(text)) type = 'teleport';
  else if (/\b(root|vine|bramble|summon|minion)\b/i.test(text)) type = 'summon';
  else if (/melee|unarmed|improvised|slash|strike|cleave|smack|claw|talon|sword|dagger|axe|hammer|club|blade|punch|knife|mattock|horn|touch|whip/i.test(text)) type = 'slash';
  else if (num(info.range) > 10) type = 'arrow';
  else if (info.buff) type = 'aura';
  if (cfg && cfg.type) type = cfg.type;
  return { type, color: (cfg && cfg.color) || vfxColorFor(type, (cfg && cfg.type ? name : text) + ' ' + (info.dmgType || '')) };
}
const tokCenter = t => ({ x: t.x + t.size / 2, y: t.y + t.size / 2 });
// Queue one animation from src to dst (tokens). The TV replays the same events from state.
function pushVfx(src, dst, opts = {}) {
  src = src || dst; dst = dst || src; if (!src || !dst) return;
  const v = opts.type ? { type: opts.type, color: opts.color || vfxColorFor(opts.type, opts.name) } : inferVfx(opts.name || '', opts);
  state.vfxq = (state.vfxq || []).filter(e => Date.now() - e.t < 4000).slice(-15);
  state.vfxq.push({ id: uid(), t: Date.now(), type: v.type, color: opts.color || v.color, miss: !!opts.miss, side: Math.random() < .5 ? -1 : 1,
    s: tokCenter(src), d: tokCenter(dst), span: Math.max(1, Math.min(4, dst.size || 1)), hide: !!(src.hidden || dst.hidden) });
}

