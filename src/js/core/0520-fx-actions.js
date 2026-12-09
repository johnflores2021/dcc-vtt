/* ----- Actions & hooks ----- */
function fxAct(name, id) {
  switch (name) {
    case 'swarmAdj': { const [tid, dl] = id.split('|'), t = tok(tid); if (!t) return true; mutate(() => { const m = setSwarm(t, num(t.swarm, 1) + num(dl)); if (m) log(m); if (/can't/.test(m)) toast(m); }); return true; }
    case 'swarmMerge': { const t = tok(id); if (!t) return true; mutate(() => { const m = swarmMerge(t); log(m); if (/^No |can't|maximum/.test(m)) toast(m); }); return true; }
    case 'zoneRounds': { const [zid, dl] = id.split('|'); mutate(() => { const z = (state.zones || []).find(x => x.id === zid); if (z) z.rounds = z.rounds < 0 && +dl > 0 ? -1 : z.rounds < 0 ? 3 : Math.max(-1, z.rounds + num(dl)); }); return true; }
    case 'zoneDel': mutate(() => { state.zones = (state.zones || []).filter(z => z.id !== id); }); return true;
    case 'vfxPreview': case 'zonePlace': {
      const [kind, nm] = [id.slice(0, 1), id.slice(2)], src = tok(state.sel.attacker) || state.tokens.find(t => t.kind === 'crawler' && inScene(t)) || state.tokens.find(inScene);
      if (!src) { toast('Put a token on the map first.'); return true; }
      const dst = tok(state.sel.target) || state.tokens.filter(t => t !== src && inScene(t) && !t.dead).sort((a, b) => distFt(src, a) - distFt(src, b))[0] || src;
      if (name === 'zonePlace') mutate(() => log(spawnZone(src, dst, nm)));
      else mutate(() => pushVfx(src, dst, { name: nm, heal: kind === 'p' && /heal/i.test(nm) }));
      return true;
    }
  }
  return false;
}
function vfxEditor(kind, name) {
  const cfg = (state.vfxCfg || {})[low(name)] || {}, auto = inferVfx(name), autoLabel = (VFX_PRESETS.find(p => p[0] === auto.type) || ['', auto.type])[1];
  return `<div class="row vfxEd"><label>Animation</label><select data-vfx="${esc(name)}"><option value="">Auto: ${esc(autoLabel)}</option>${VFX_PRESETS.map(([k, l]) => `<option value="${k}" ${cfg.type === k ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>
    <input type="color" data-vfxc="${esc(name)}" value="${esc(cfg.color || auto.color)}" title="Colour"><button class="sm" data-act="vfxPreview" data-id="${kind}:${esc(name)}" title="Plays from the selected token to its target (or the nearest token)">▶ Preview</button>
    ${kind === 'p' ? `<button class="sm" data-act="zonePlace" data-id="p:${esc(name)}" title="Leaves a lasting zone on the target (or an aura on the caster for self spells)">🌀 Place zone</button>` : ''}</div>`;
}
document.addEventListener('change', e => {
  const el = e.target;
  if (el.dataset.vfx != null) { mutate(() => { const k = low(el.dataset.vfx); state.vfxCfg = state.vfxCfg || {}; state.vfxCfg[k] = { ...(state.vfxCfg[k] || {}), type: el.value || undefined }; if (!el.value && !state.vfxCfg[k].color) delete state.vfxCfg[k]; }); }
  else if (el.dataset.vfxc != null) { mutate(() => { const k = low(el.dataset.vfxc); state.vfxCfg = state.vfxCfg || {}; state.vfxCfg[k] = { ...(state.vfxCfg[k] || {}), color: el.value }; }); }
  else if (el.dataset.fxsound != null) { try { localStorage.setItem('dccvtt.fx.sound' + (IS_PLAYER ? '.tv' : ''), el.checked ? '1' : '0'); } catch (x) {} }
  else if (el.dataset.lightfx != null) { lightPreset.fx = el.value; }
});
// Wrap existing engine functions so animations follow the rules engine without touching its logic.
heal = (orig => function (t, slots) { const before = t && t.hb, m = orig(t, slots); if (t && slots > 0 && t.hb > before) pushVfx(t, t, { type: 'heal' }); return m; })(heal);
addBuff = (orig => function (t, name) { const m = orig(t, name); if (t && m) pushVfx(t, t, { name, buff: true, type: 'aura' }); return m; })(addBuff);
useHotbar = (orig => function (t, i) {
  const h = t && t.hotbar[i], mp = t && t.mp, acts = t && t.actions, roll0 = state.roll, r = orig(t, i);
  // v.0213: an attack Spell plays its bolt when the attack lands or misses (damage / miss animation), not here as well
  const atkRoll = state.roll && state.roll !== roll0 && state.roll.kind === 'attack' && state.roll.crawlerId === (t && t.id);
  if (h && h.type === 'spell' && (t.mp !== mp || t.actions !== acts) && !atkRoll) {
    const tg = tok(state.sel.target) && state.sel.target !== t.id ? tok(state.sel.target) : null, spec = zoneSpec(h.ref, t, tg);
    pushVfx(t, tg || t, { name: h.ref, heal: /heal/i.test(h.ref) });
    if (spec) log(spawnZone(t, spec.attach ? t : (tg || t), h.ref, spec.attach ? { ...spec, attach: t.id } : spec));
  }
  return r;
})(useHotbar);
revealRoll = (orig => function () {
  const r = state.roll, res = orig();
  if (r && r.revealed && r.kind === 'attack' && !SUCCESS_TIERS.includes(r.tier) && r.ctx) {
    const c = tok(r.crawlerId), t = tok(r.ctx.targetId), a = r.ctx.attack || (c && c.attacks[r.ctx.attackIdx]);
    if (c && t) pushVfx(c, t, { name: a ? a.name : '', miss: true, range: a && a.range });
  }
  return res;
})(revealRoll);
cleanUp = (orig => function () {
  orig();
  for (const z of [...(state.zones || [])]) if (z.rounds > 0) { z.rounds--; if (z.rounds <= 0) { state.zones = state.zones.filter(x => x !== z); log(`${z.name} fades.`); } }
  state.zones = (state.zones || []).filter(z => !z.attach || (tok(z.attach) && !tok(z.attach).dead));
})(cleanUp);
function fxMobAttack(m, a, targets, declId) { // Phase 3 mob attack: animation to each target; a successful Evade shows a whiff and a sidestep
  for (const x of targets) {
    const t = tok(x.id); if (!t) continue;
    const ev = state.evades[`${declId}:${t.id}`], dodged = ev && SUCCESS_TIERS.includes(ev.tier) && x.zone !== 'full' && x.zone !== 'splash';
    pushVfx(m, t, { name: a.name, text: `${a.type || ''} ${a.notes || ''}`, dmgType: a.type, aoe: x.zone === 'full' || x.zone === 'splash', miss: dodged, range: a.range });
    if (dodged && !state.fxOff) { t.dodgeAt = Date.now(); t.dodgeFrom = { x: m.x, y: m.y }; t.dodgeSide = Math.random() < .5 ? -1 : 1; }
  }
}
