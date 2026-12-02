/* ---------- GM side panel ---------- */
const TABS = [['inspect', 'Inspect'], ['combat', 'Tools'], ['sheet', 'Sheet'], ['bestiary', 'Bestiary'], ['objects', 'Objects'], ['traps', 'Traps'], ['library', 'Library'], ['map', 'Map'], ['assets', 'Assets'], ['session', 'Session']];
function renderSide() {
  if (IS_PLAYER) return;
  const ae = document.activeElement, focusK = ae && ae.dataset ? ae.dataset.f : null;
  const tabsH = TABS.map(([k, n]) => `<button class="${tab === k ? 'on' : ''}" data-act="tab" data-id="${k}">${n}</button>`).join('');
  if (tabsH !== renderSide.tabsH) { $('#tabs').innerHTML = tabsH; renderSide.tabsH = tabsH; }
  const panelH = ({ inspect: inspectTab, combat: combatTab, tokens: tokensTab, sheet: sheetTab, bestiary: bestiaryTab, map: mapTab, assets: assetsTab, objects: objectsTab, traps: objectsTab, library: libraryTab, session: sessionTab })[tab]();
  // v.0086: a commit that doesn't change the panel leaves it alone (no rebuild, no forced layout). Typing or picking in the panel
  // always rebuilds once, so a rejected change still snaps back to the real value.
  if (panelH === renderSide.panelH && !renderSide.dirty && $('#panel').firstChild) { if (tab === 'assets') renderAssetResults(); return; }
  renderSide.panelH = panelH; renderSide.dirty = false;
  const scroll = $('#panel').scrollTop;
  $('#panel').innerHTML = panelH;
  $('#panel').scrollTop = scroll;
  if (focusK) { const el = $(`#panel [data-f="${CSS.escape(focusK)}"]`); if (el) el.focus(); }
  if (tab === 'library' && ae && ae.id === 'libQ') { const i = $('#libQ'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }
  if (tab === 'assets') { renderAssetResults(); if (ae && ae.id === 'assetQ') { const i = $('#assetQ'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } } }
  const lg = $('#panel .log'); if (lg) lg.scrollTop = lg.scrollHeight;
}
['input', 'change'].forEach(ev => document.addEventListener(ev, e => { if (e.target && e.target.closest && e.target.closest('#panel')) renderSide.dirty = true; }, true));
const typeOpts = sel => `<option value="">(untyped)</option>` + DAMAGE_TYPES.map(d => `<option ${sel === d ? 'selected' : ''}>${d}</option>`).join('');

function combatTab() {
  const c = state.combat;
  const opts = sel => `<option value="">—</option>` + state.tokens.map(t => `<option value="${t.id}" ${sel === t.id ? 'selected' : ''}>${esc(t.name)}${t.dead ? ' (dead)' : ''}</option>`).join('');
  const roundBlock = !c.active ? `
      <div class="row"><button class="pri" data-act="startCombat">Start combat</button><button data-act="startSurprise">Start with surprise round</button></div>
      <div class="muted small">Mobs act first unless the crawlers surprised them. A surprise round gives each crawler 1 free Action.</div>` : `
      <div class="row"><span class="big">${c.round === 0 ? 'Surprise round' : 'Round ' + c.round}</span><span class="grow"></span>
        <button class="pri" data-act="nextStep">${c.round === 0 ? 'Begin round 1 ▸' : c.step === 4 ? 'Next round ▸' : 'Next step ▸'}</button></div>
      ${c.round === 0 ? '<div class="muted small">Crawlers spend their free Action now.</div>' :
        `<div class="steps">${STEPS.map(([n], i) => `<div class="${i === c.step ? 'on' : ''}">${i + 1}. ${n}</div>`).join('')}</div>
         <div class="muted small" style="margin-bottom:6px">${STEPS[c.step][1]}</div>`}
      <div class="row"><button class="warn sm" data-act="resetRound">Reset combat round</button><button class="sm" data-act="undo">Undo (${undoStack.length})</button>
        <span class="grow"></span><button class="sm" data-act="endCombat">End combat</button></div>`;
  const actRows = state.tokens.map(t => `<div class="arow"><span class="dot" style="background:${esc(t.color)}"></span>
      <span class="grow">${esc(t.name)} ${t.dead ? '<span class="bad">dead</span>' : t.dying != null ? `<span class="bad">Dying ${t.dying}</span>` : ''}</span>
      ${t.kind === 'mob' && t.tier === 'mob' ? '<span class="muted small">Move+Act</span>' : ''}
      ${actionDots(t)}<button class="sm" data-act="actAdj" data-id="${t.id}" data-d="-1" title="Spend an Action">−</button><button class="sm" data-act="actAdj" data-id="${t.id}" data-d="1">+</button>
      ${t.kind === 'crawler' ? `<button class="sm" data-act="favorAction" data-id="${t.id}" ${t.favor < 1 || t.favorUsed ? 'disabled' : ''} title="Spend AI Favor: +1 non-Attack Action (once per round)">★${t.favor}</button>` : ''}
    </div>`).join('');
  return `
  ${rollSection()}
  <div class="sec"><h3>Floor</h3>
    <div class="row"><label>Floor (F)</label><input type="number" min="1" data-f="floor" value="${state.floor}">
      <span class="muted small">Unopposed DC ${10 + F() * 2} · Stat Check DC ${10 + F()}</span></div>
  </div>
  <div class="sec"><h3>Actions</h3>${actRows || '<div class="muted">No tokens yet.</div>'}
    <div class="muted small">Crawlers: 2 Actions (each can include a free 10 ft Step). Mobs: Move + 1 Action. Elites/Bosses: 1 Action per crawler.</div></div>
  <div class="sec" style="display:none"><h3>Targeting</h3>
    <div class="row"><label style="width:58px">Attacker</label><select class="grow" data-f="sel:attacker">${opts(state.sel.attacker)}</select></div>
    <div class="row"><label style="width:58px">Target</label><select class="grow" data-f="sel:target">${opts(state.sel.target)}</select></div>
    <div class="row"><label style="width:58px">Ring</label>
      <select data-f="sel:ring">${[['off', 'Off'], ['5', '5 ft (melee)'], ['10', '10 ft (Reach / Step)'], ['move', 'Move'], ['custom', 'Custom']].map(([v, n]) => `<option value="${v}" ${state.sel.ring === v ? 'selected' : ''}>${n}</option>`).join('')}</select>
      ${state.sel.ring === 'custom' ? `<input type="number" min="0" step="5" data-f="sel:ringFt" value="${state.sel.ringFt}"> ft` : ''}</div>
    ${targetingDetail()}
  </div>
  ${checkSection()}
  ${zonesHTML()}
  <div class="sec"><h3>Dice</h3>
    <div class="row"><input id="diceExpr" class="grow" placeholder="e.g. 3d6+4 or 1d10+F"><button data-act="rollFree">Roll</button></div>
    ${rollBox()}
  </div>
  <div class="sec"><h3>Log</h3><div class="log">${state.log.map(l => `<div>${esc(l)}</div>`).join('') || '<div class="muted">Nothing yet.</div>'}</div></div>
  <div class="sec"><h3>Dungeon floor collapse clock</h3>
    <div class="row"><input type="number" min="0" step="any" value="${Math.round(num(state.clock.value) * 100) / 100}" data-f="clock:value">
      <select data-f="clock:unit">${['rounds', 'minutes', 'hours', 'days'].map(u => `<option value="${u}" ${state.clock.unit === u ? 'selected' : ''}>${u === 'days' ? 'days (30 h)' : u}</option>`).join('')}</select>
      <button class="sm" data-act="clockAdj" data-id="-1">−1</button><button class="sm" data-act="clockAdj" data-id="1">+1</button></div>
    <div class="row"><input class="grow" placeholder="Note shown to players (optional)" value="${esc(state.clock.note)}" data-f="clock:note"></div>
    <div class="muted small">A dungeon day is 30 hours.</div>
  </div>
  <div class="muted small">Click a token = attacker · Shift-click / right-click = target · Double-click = edit · <span class="kbd">Arrows</span> move attacker · <span class="kbd">Ctrl+Z</span> undo · <span class="kbd">F</span> fit</div>`;
}

const ck = { who: '', label: 'Perception', stat: 'int', rank: 0, dcType: 'unopp', opp: 0, dc: 15, mode: 'normal', untrained: false };
function inspectTab() {
  let h = rollSection() + pendingSection() + offersHTML() + cluesHTML();
  const t = tok(state.sel.attacker);
  if (!t) return h + `<div class="muted" style="margin:8px 0">Click a token on the map to inspect it.</div>` +
    state.tokens.map(x => `<button class="sm" style="margin:2px" data-act="pick" data-id="${x.id}">${esc(x.name)}</button>`).join('');
  return h + (t.kind === 'mob' ? inspectMob(t) : inspectCrawler(t));
}
function pendingSection() {
  if (!state.pending.length || state.combat.step !== 2) return '';
  let h = `<div class="sec" style="border-color:#7a5f1c"><h3>Phase 3 — resolution</h3>`;
  state.pending.forEach((p, pi) => {
    h += `<div class="pend"><div class="row"><b>${esc(p.label)}</b><span class="grow"></span><span class="big">${p.total}</span></div><div class="muted small">${esc(p.detail)}${p.type ? ' · ' + esc(p.type) : ''}</div>`;
    if (!p.targets.length) h += `<div class="muted small">No one in the area / no target.</div>`;
    p.targets.forEach((tg, ti) => {
      const t = tok(tg.id); if (!t) return;
      const o = outcomeFor(p, tg), ev = state.evades[`${p.declId}:${tg.id}`];
      const helpers = ev && ev.tier === 'Near Miss' && !tg.applied ? state.tokens.filter(x => x.kind === 'crawler' && x.id !== t.id && !x.dead && x.dying == null && x.actions > 0) : [];
      h += `<div class="row small" style="margin-top:4px"><b>${esc(t.name)}</b><span class="muted">${tg.zone === 'single' ? '' : tg.zone === 'splash' ? 'Splash · ' : 'Full · '}${esc(o.why)}</span><span class="grow"></span>
        ${tg.applied ? '<span class="ok">applied</span>' : `<button class="sm pri" data-act="pendApply" data-id="${pi}" data-k="${ti}" data-mode="auto">${esc(o.label)}</button>
          <button class="sm" data-act="pendApply" data-id="${pi}" data-k="${ti}" data-mode="full" title="Full damage">Full</button><button class="sm" data-act="pendApply" data-id="${pi}" data-k="${ti}" data-mode="half">½</button><button class="sm" data-act="pendApply" data-id="${pi}" data-k="${ti}" data-mode="none">0</button>`}</div>
        ${tg.catcher && !tg.applied ? `<div class="row small"><span class="flag">🧤 ${esc((tok(tg.catcher) || {}).name || '?')} catches it — takes ${p.total} (no Evade)</span></div>` : ''}
        ${!tg.applied && catchersFor(p, tg).length ? `<div class="row small"><span class="muted">🧤 Catch for ${esc(t.name)}:</span>${catchersFor(p, tg).map(x => `<button class="sm" data-act="rxCatch" data-id="${x.id}" data-k="${pi}|${ti}">${esc(x.name)}</button>`).join('')}</div>` : ''}
        ${helpers.length ? `<div class="row small"><span class="flag">Near Miss — Intervene:</span>${helpers.map(x => `<button class="sm" data-act="pendInterv" data-id="${pi}" data-k="${ti}" data-mode="${x.id}">${esc(x.name)}</button>`).join('')}</div>` : ''}`;
    });
    h += `</div>`;
  });
  return h + `<div class="row"><span class="muted small grow">Next phase applies anything left automatically.</span><button class="pri" data-act="pendApplyAll" ${pendingOpen() ? '' : 'disabled'}>Apply all</button></div></div>`;
}
function inspHeader(t) {
  const isMob = t.kind === 'mob';
  return `${portraitHTML(t)}<div class="insp-head"><span class="dot" style="background:${esc(t.color)};width:16px;height:16px"></span><b class="big grow">${esc(t.name)}</b>
      ${t.dead ? '<span class="bad">dead</span>' : t.dying != null ? `<span class="bad">Dying ${t.dying}</span>` : ''}<button class="sm" data-act="${isMob ? 'editTok' : 'openSheet'}" data-id="${t.id}">${isMob ? 'Edit' : 'Sheet'}</button></div>
    <div class="muted small" style="margin:-4px 0 6px">${isMob ? `${isBoss(t) ? t.tier + ' Boss' : t.tier === 'elite' ? 'Elite' : 'Mob'}; ${SIZE_CLASSES[t.sizeClass]} (${t.sizeClass})${t.type ? ', ' + esc(t.type) : ''} · Level ${t.level}${t.src ? ` · ${esc(t.src.source)} p.${t.src.page}` : ''}`
      : `Crawler · Level ${t.level}${t.race ? ' · ' + esc(t.race) : ''}${t.cls ? ' ' + esc(t.cls) : ''}`}</div>`;
}
function inspStats(t) {
  const stTxt = ['str', 'int', 'con', 'dex', 'cha'].map(k => `<div style="text-align:center"><div class="muted small">${k[0].toUpperCase() + k.slice(1)}</div><b>${t[k]}</b> <span class="muted">(+${statMod(st(t, k))})</span></div>`).join('');
  return `<div class="grid5" style="margin:0 0 6px">${stTxt}</div>`;
}
function inspDebuffs(t) {
  return `<div class="row"><select data-dbsel="${t.id}"><option value="">+ Debuff…</option>${Object.keys(DEBUFFS).map(n => `<option>${n}</option>`).join('')}</select>
    ${t.debuffs.map((d, i) => `<span class="chip" data-tip="d:${esc(d.name)}">${esc(d.name)}${d.stacks > 1 ? ' ×' + d.stacks : ''}${d.rounds != null ? ` (${d.rounds}r)` : ''}<button data-act="rmDebuff" data-id="${t.id}" data-k="${i}">✕</button></span>`).join('')}</div>
    <div class="row"><label><input type="checkbox" data-f="tok:${t.id}:mindControlled" ${t.mindControlled ? 'checked' : ''}> Mind-controlled (may target allies)</label>
      ${t.kind === 'mob' ? `<select data-f="tok:${t.id}:edge">${[['none', 'No Adv/Dis'], ['adv', 'Advantage (+5)'], ['dis', 'Disadvantage (−5)']].map(([v, n]) => `<option value="${v}" ${t.edge === v ? 'selected' : ''}>${n}</option>`).join('')}</select>` : ''}</div>`;
}
function inspectMob(m) {
  const c = state.combat, phase1 = c.active && c.round > 0 && c.step === 0;
  let h = `<div class="sec">${inspHeader(m)}
    <div class="row"><span class="big" style="font-size:16px">HB ${m.hb}/${m.hbSlots}</span><span class="muted small">slot ${slotValue(m)} · players see ${pct(m)}%</span></div>
    <div class="kv small" style="margin:4px 0 8px"><span>Actions</span><b>${m.tier === 'mob' ? 'Move + 1 Action' : actionsMax(m) + ' (1 per crawler)'}</b></div>${inspTiles(m)}
    ${inspStats(m)}${inspDebuffs(m)}${state.mode === 'combat' ? envFlagsHTML(m) : ''}<div class="row small"><label style="width:auto">Minimap dot</label><select data-f="tok:${m.id}:dot">${DOT_KINDS.map(([k, n]) => `<option value="${k}" ${(m.dot || '') === k ? 'selected' : ''}>${n}</option>`).join('')}</select></div>${m.notes ? `<div class="muted small">${esc(m.notes)}</div>` : ''}</div>`;
  // declarations
  if (c.active && c.round > 0) {
    const ds = declsOf(m.id).filter(d => !d.resolved);
    h += `<div class="sec"><h3>Declared ${ds.length}/${maxDecls(m)} ${phase1 ? '<span class="muted">— drag the token to declare movement</span>' : ''}</h3>` +
      (ds.map(d => { const a = m.attacks[d.atkIdx], tgt = tok(d.targetId);
        let prev = { x: m.x, y: m.y }; for (const x of declsOf(m.id)) { if (x.id === d.id) break; if (x.moveTo) prev = { ...x.moveTo }; }
        const ft = d.moveTo ? Math.max(Math.abs(d.moveTo.x - prev.x), Math.abs(d.moveTo.y - prev.y)) * 5 : 0;
        return `<div class="row small"><b>#${d.n}</b><span>${d.moveTo ? `Move ${ft} ft` : 'No move'}${a ? ` · ${esc(a.name)}${d.areaSpec ? ` (${d.areaSpec.shape}) → ${affectedBy(d).map(x => esc(tok(x.id).name)).join(', ') || (d.aim || d.areaSpec.shape === 'Burst' ? 'nobody' : 'aim it')}` : tgt ? ' → ' + esc(tgt.name) : ''}` : ''}</span><span class="grow"></span>
          ${a && d.areaSpec && d.areaSpec.shape !== 'Burst' && phase1 ? `<button class="sm" data-act="declAim" data-id="${d.id}">Aim</button>` : ''}
          ${phase1 && d.moveTo ? `<button class="sm" data-act="declNoMove" data-id="${d.id}" title="Clear move">⊘ move</button>` : ''}${phase1 ? `<button class="sm warn" data-act="declDel" data-id="${d.id}">✕</button>` : ''}</div>${mobEnvHint(m, d, a)}`; }).join('') || '<div class="muted small">Nothing declared yet.</div>') + `</div>`;
  }
  // attacks with in-range targets
  const pos = plannedPos(m), tg = validTargets(m); // v.0060: the Swarm section moved to the bottom (see the end of the file)
  h += `<div class="sec"><h3>Attacks</h3>` + (m.attacks.map((a, i) => {
    const ar = atkArea(a), inR = tg.filter(t => distFt(pos, t) <= num(a.range, 5)), outN = tg.length - inR.length;
    return `<div class="atkCard"><div class="t"><b data-tip="matk:${m.id}|${i}">${esc(a.name)}</b><span class="muted small">DC ${atkDC(m, a)} (${num(a.hit) + edgeAdj(m)}+F${swarmHitBonus(m) ? ' +' + swarmHitBonus(m) + ' swarm' : ''}) · ${esc(swarmDmg(m, a))} ${esc(a.type)} · ${ar ? esc((ar.len ? ar.len + 'ft ' : '') + ar.shape + (ar.splash ? ` +${ar.splash}ft Splash` : '')) : num(a.range, 5) + ' ft'}</span></div>
      ${a.notes ? `<div class="muted small">${esc(a.notes)}</div>` : ''}
      ${swarmOn(m) ? `<div class="small flag">🌊 Swarm ×${swarmAlive(m)}: hits every crawler within ${num(a.range, 5)} ft — no target needed.</div>` : ''}
      <div class="row" style="margin-top:4px">${ar
        ? `<span class="muted small grow">${ar.shape === 'Burst' ? 'Centered on the mob' : 'Aim on the map after declaring'}</span><button class="sm pri" data-act="inspDeclare" data-id="${m.id}" data-k="${i}" ${phase1 ? '' : 'disabled'}>${ar.shape === 'Burst' ? 'Declare' : 'Declare & aim'}</button>`
        : `<select class="grow" data-insptgt="${i}" ${inR.length ? '' : 'disabled'}>${inR.length ? inR.map(t => `<option value="${t.id}">${esc(t.name)} — ${distFt(pos, t)} ft${t.dying != null ? ' (Dying)' : ''}${envTags(pos, t, a)}${losOK(pos, t) ? '' : ' · ⚠ no line of sight'}</option>`).join('') : '<option>No one in range</option>'}</select>
           <button class="sm pri" data-act="inspDeclare" data-id="${m.id}" data-k="${i}" ${phase1 && inR.length ? '' : 'disabled'}>Declare</button>`}</div>
      ${!ar && outN ? `<div class="muted small">${outN} more out of range${phase1 ? ' — drag to move closer first' : ''}</div>` : ''}</div>`;
  }).join('') || '<div class="muted small">No attacks. Use Edit to add some.</div>') + (!phase1 && c.active ? '<div class="muted small">Declarations happen in Phase 1.</div>' : !c.active ? '<div class="muted small">Start combat to declare.</div>' : '') + `</div>`;
  return h;
}
function inspectCrawler(t) {
  const c = state.combat;
  let h = `<div class="sec">${inspHeader(t)}
    <div class="row">${statCtl(t, 'hb', 'HB', 'hp', t.hb, t.hbSlots)}${mpMax(t) ? statCtl(t, 'mp', 'MP', 'mp', t.mp, mpMax(t)) : ''}</div>
    <div class="kv small" style="margin:4px 0 8px"><span>Actions</span><b>${t.actions} ${actionDots(t)}</b></div>${inspTiles(t)}
    ${t.advVs.filter(id => tok(id) && !tok(id).dead).length ? `<div class="row"><span class="chip" style="background:#163a22;border-color:#3fbf5f;padding-right:8px">Advantage ready vs ${t.advVs.filter(id => tok(id) && !tok(id).dead).map(id => esc(tok(id).name)).join(', ')}</span></div>` : ''}
    ${inspStats(t)}${inspDebuffs(t)}${state.mode === 'combat' ? envFlagsHTML(t) : ''}</div>`;
  // incoming (Reaction phase)
  if (c.active && c.round > 0 && c.step >= 1 && c.step <= 2) {
    const inc = incomingFor(t);
    const unrolled = inc.filter(x => !state.evades[`${x.d.id}:${t.id}`]);
    const usedEvade = Object.values(state.evades).some(e => e.crawlerId === t.id && !e.free);
    h += `<div class="sec"><h3>Incoming ${c.step === 1 ? '— react now' : ''}</h3>` + (inc.map(({ d, zone }) => {
      const m = tok(d.mobId), a = m && m.attacks[d.atkIdx], ev = state.evades[`${d.id}:${t.id}`];
      return `<div class="row small"><b>${esc(m.name)}</b><span>${esc(a.name)} · DC ${atkDC(m, a)}${m.edge === 'dis' ? ' · free Evade' : ''}${zone !== 'single' ? ` · ${zone === 'splash' ? 'Splash' : 'area'}` : ''}</span><span class="grow"></span>
        ${ev ? `<span class="muted">${ev.dice.join('/')}+${ev.mod}=${ev.total}${ev.rerolled ? '★' : ''}</span> <span class="${SUCCESS_TIERS.includes(ev.tier) ? 'ok' : 'bad'}">${ev.tier}</span>
          ${c.step === 1 && !ev.rerolled && ev.nat !== 1 && t.favor > 0 ? `<button class="sm" data-act="evReroll" data-id="${d.id}:${t.id}" title="AI Favor reroll">★</button>` : ''}` : `<span class="muted">${c.step === 1 ? 'not rolled' : 'no Evade'}</span>`}</div>`;
    }).join('') || '<div class="muted small">Nothing aimed at this crawler.</div>') +
      (c.step === 1 && unrolled.length ? `<div class="row" style="margin-top:4px"><span class="muted small grow">One Evade Interrupt = a separate Evade Check against each of the ${unrolled.length} attack${unrolled.length > 1 ? 's' : ''}.</span>
        <button class="sm pri" data-act="evadeAll" data-id="${t.id}" ${state.roll && !state.roll.revealed ? 'disabled' : ''}>Evade${usedEvade ? '' : ' (1 Action)'} → roll ×${unrolled.length}</button></div>` : '') +
      (c.step === 1 ? `<div class="row"><span class="grow"></span><button class="sm ${isLocked(t) ? '' : 'pri'}" data-act="lockToggle" data-id="${t.id}">${isLocked(t) ? 'Locked in ✓ (unlock)' : 'Lock in reactions'}</button></div>` : '') + `</div>`;
  }
  h += rxHTML(t);
  const ground = (state.drops || []).filter(dp => distFt(t, { x: dp.x, y: dp.y, size: 1 }) <= 5);
  if (ground.length) h += `<div class="sec"><h3>On the ground nearby</h3>${ground.map(dp => `<div class="row"><span class="grow">${dropIcon(dp.item)} ${esc(dp.item.name)}</span><button class="sm pri" data-act="pickUp" data-id="${dp.id}" data-k="${t.id}">Pick up${state.combat.active ? ' (Step)' : ''}</button></div>`).join('')}</div>`;
  // attacks
  const atks = crawlerAttacks(t), tg = validTargets(t), canAct = !c.active || c.step === 3 || c.round === 0;
  h += `<div class="sec"><h3>Attacks</h3>` + (atks.map((a, i) => {
    const inR = tg.filter(x => distFt(t, x) <= num(a.range, 5));
    return `<div class="atkCard"><div class="t"><b>${esc(a.name)}</b>${a.fromSkill ? `<span class="tag atk">R${a.rank}</span>` : ''}<span class="muted small">+${num(a.hit)} to hit · ${esc(a.dmg)}${esc(rankLabel(a))} ${esc(a.type)} · ${num(a.range, 5)} ft</span></div>
      <div class="row" style="margin-top:4px"><select class="grow" data-cattgt="${i}" ${inR.length ? '' : 'disabled'}>${inR.length ? inR.map(x => `<option value="${x.id}">${esc(x.name)} — ${distFt(t, x)} ft${losOK(t, x) ? '' : ' · ⚠ no line of sight'}${envTags(t, x, a)} · Evade ${evadeOf(x)}${t.advVs.includes(x.id) ? ' · Advantage' : ''}</option>`).join('') : '<option>No one in range</option>'}</select>
        <button class="sm pri" data-act="inspAttack" data-id="${t.id}" data-k="${i}" ${canAct && inR.length && !(state.roll && !state.roll.revealed) && t.dying == null && !t.dead ? '' : 'disabled'}>Attack roll</button></div></div>`;
  }).join('') || '<div class="muted small">No attacks. Learn Attack Skills in the Sheet.</div>') +
    (c.active && !canAct ? '<div class="muted small">Crawlers attack in Phase 4 (Act).</div>' : '') + `</div>`;
  return h;
}
function rollSection() {
  const r = state.roll; if (!r) return '';
  if (r.batch) {
    const c = tok(r.crawlerId);
    let h = `<div class="sec" style="border-color:#7a5f1c"><h3>Active roll</h3><div style="text-align:center">${rollCardHTML(r, true)}</div>`;
    const keys = (r.items || []).filter(k => state.evades[k]);
    if (state.combat.step === 1) h += keys.map(k => { const e = state.evades[k], ok = c && c.favor > 0 && !e.rerolled && e.nat !== 1;
      return `<div class="row small"><span class="grow">${esc(e.label)}</span><button class="sm" data-act="evReroll" data-id="${k}" ${ok ? '' : 'disabled'} title="AI Favor reroll (not on a Natural 1)">★ Reroll (${c ? c.favor : 0})</button></div>`; }).join('');
    return h + `<div class="row"><span class="grow"></span><button data-act="closeRoll">Done</button></div></div>`;
  }
  const c = tok(r.crawlerId);
  let h = `<div class="sec" style="border-color:#7a5f1c"><h3>Active roll</h3><div style="text-align:center">${rollCardHTML(r, true)}</div>`;
  if (!r.revealed) {
    const canFavor = c && c.favor > 0 && !r.rerolled && r.nat !== 1;
    h += `<div class="row" style="margin-top:8px"><button data-act="favorReroll" ${canFavor ? '' : 'disabled'} title="Once per Check, before the result is announced. Not on a Natural 1.">★ AI Favor reroll (${c ? c.favor : 0})</button>
      <span class="grow"></span><button class="pri" data-act="revealRoll">Reveal result</button></div>
      ${r.nat === 1 ? '<div class="small bad">Natural 1: AI Favor can\'t reroll it.</div>' : ''}`;
  } else {
    const helpers = state.tokens.filter(t => t.kind === 'crawler' && t.id !== r.crawlerId && !t.dead && t.dying == null && (!state.combat.active || t.actions > 0));
    if (r.sealed) h += `<div class="small flag" style="margin:6px 0">Locked in until Phase 3 — Intervene happens after results are revealed.</div>`;
    else if (r.kind !== 'stat' && helpers.length && !SUCCESS_TIERS.includes(r.tier) && r.tier !== 'Critical Fail')
      h += `<div class="row" style="margin-top:8px"><span class="small">Intervene (+1d6${state.combat.active ? ', costs 1 Action' : ''}):</span>
        ${helpers.map(t => `<button class="sm" data-act="intervene" data-id="${t.id}">${esc(t.name)}</button>`).join('')}</div>`;
    if (r.kind === 'stat' && !SUCCESS_TIERS.includes(r.tier)) h += `<div class="small muted">Stat Checks can't be helped.</div>`;
    if (r.kind === 'attack' && MISHAPS[r.tier] && !r.mishapDone) {
      const opts = mishapOptions(r);
      h += `<div class="pend" style="margin-top:8px"><div class="row"><b class="bad">${r.tier}: mishap</b><span class="muted small grow">pick one and confirm, or roll it</span></div>
        ${opts.map((m, i) => `<label class="row small" style="cursor:pointer;align-items:flex-start"><input type="radio" name="mishap" value="${m.id}" ${i === 0 ? 'checked' : ''}><span><b>${esc(m.name)}</b> — <span class="muted">${esc(m.fx)}</span></span></label>`).join('')}
        <div class="row"><button class="sm" data-act="mishapSkip">No mishap</button><span class="grow"></span><button class="sm" data-act="mishapRandom">🎲 Random</button><button class="sm pri" data-act="mishapConfirm">Confirm</button></div></div>`;
    }
    if (r.kind === 'attack' && r.mishapDone) h += `<div class="small bad" style="margin:6px 0">Mishap: ${esc(r.mishapDone)}</div>`;
    if (r.kind === 'attack' && !r.damageDone && c && effectOptions(c, r.ctx.attack).length) {
      const opts = effectOptions(c, r.ctx.attack), tg = tok(r.ctx.targetId);
      h += `<div class="row small" style="margin:6px 0"><span>Damage Effect:</span><select data-fxsel="1" class="grow"><option value="">None (AI Favor if unused most of the fight)</option>
        ${opts.map(o => { const ck = effectCheck(c, tg, o.name, o.rank); return `<option value="${esc(o.name)}" ${r.ctx.effect === o.name ? 'selected' : ''}>${esc(o.name)} R${o.rank}${ck.ok ? '' : ' — ' + esc(ck.why)}</option>`; }).join('')}</select></div>`;
    }
    if (r.kind === 'attack' && SUCCESS_TIERS.includes(r.tier) && !r.damageDone)
      h += `<div class="row"><button class="pri" data-act="rollDamage">Roll damage${r.tier === 'Critical Hit' ? ' (base dice ×2)' : r.tier === 'Amazing Success' ? ` (+${F()})` : ''}</button></div>`;
    if (r.kind === 'evade' && !r.sealed) h += `<div class="small" style="margin:6px 0">${evadeAdvice(r.tier)}</div>`;
    h += `<div class="row"><span class="grow"></span><button data-act="closeRoll">Done</button></div>`;
  }
  return h + '</div>';
}
function evadeAdvice(tier) {
  return ({ 'Critical Hit': 'Evaded! Natural 20: Advantage on the next Attack against this Mob.', 'Amazing Success': 'Evaded! Advantage on the next Attack against this Mob.',
    'Standard Success': 'Evaded — no damage.', 'Near Miss': 'Near Miss: an ally can Intervene to turn it into an Evade.',
    'Standard Fail': 'Hit: roll the Mob\'s damage and apply "Hit".', 'Major Fail': 'Hit hard: apply "Evade Major Fail" (+F damage, Minor Injury after combat).',
    'Critical Fail': 'Critical Fail: apply "Evade Crit Fail" (×2 damage, Major Injury after combat).' })[tier] || '';
}
function checkSection() {
  const crawlers = state.tokens.filter(t => t.kind === 'crawler');
  if (!crawlers.length) return '';
  if (!crawlers.some(t => t.id === ck.who)) ck.who = crawlers[0].id;
  const who = tok(ck.who), statOpts = ['str', 'int', 'con', 'dex', 'cha'];
  const dc = ck.dcType === 'unopp' ? 10 + F() * 2 : ck.dcType === 'opp' ? 10 + num(ck.opp) + F() : ck.dcType === 'stat' ? 10 + F() : num(ck.dc);
  return `<div class="sec"><h3>Skill / Stat Check</h3>
    <div class="row"><select data-ck="who">${crawlers.map(t => `<option value="${t.id}" ${t.id === ck.who ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}</select>
      <input class="grow" data-ck="label" value="${esc(ck.label)}" placeholder="Skill or Stat name"></div>
    <div class="row"><label>Stat</label><select data-ck="stat">${statOpts.map(k => `<option value="${k}" ${ck.stat === k ? 'selected' : ''}>${k[0].toUpperCase() + k.slice(1)} (+${who ? statMod(st(who, k)) : 0})</option>`).join('')}</select>
      <label>Rank</label><input type="number" min="0" max="20" data-ck="rank" value="${ck.rank}" ${ck.dcType === 'stat' ? 'disabled' : ''}>
      <select data-ck="mode">${[['normal', 'Normal'], ['adv', 'Advantage'], ['dis', 'Disadvantage']].map(([v, n]) => `<option value="${v}" ${ck.mode === v ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
    <div class="row"><label>DC</label><select data-ck="dcType">${[['unopp', 'Unopposed (10 + 2F)'], ['opp', 'Opposed (10 + Mod + F)'], ['stat', 'Stat Check (10 + F)'], ['custom', 'Custom']].map(([v, n]) => `<option value="${v}" ${ck.dcType === v ? 'selected' : ''}>${n}</option>`).join('')}</select>
      ${ck.dcType === 'opp' ? `<label>their Mod</label><input type="number" data-ck="opp" value="${ck.opp}">` : ''}${ck.dcType === 'custom' ? `<input type="number" data-ck="dc" value="${ck.dc}">` : ''}
      <span class="muted small">= ${dc}</span></div>
    <div class="row"><span class="muted small grow">${ck.dcType !== 'stat' && num(ck.rank) === 0 ? 'Rank 0 = untrained → Disadvantage (Spells and Passive Skills can\'t be used untrained).' : ''}</span>
      <button class="pri" data-act="rollCheck" ${state.roll && !state.roll.revealed ? 'disabled' : ''}>Roll</button></div>${helpRowHTML()}</div>`;
}
function sizeNote(a, b) {
  const d = b.sizeClass - a.sizeClass;
  if (d >= 4) return `<div class="ok small">Target is ${d} size classes larger → crawler attacks with Advantage.</div>`;
  if (d <= -4) return `<div class="bad small">Target is ${-d} size classes smaller → crawler attacks with Disadvantage.</div>`;
  return '';
}
function targetingDetail() {
  const a = tok(state.sel.attacker), b = tok(state.sel.target);
  if (!a || !b) return '<div class="muted small">Pick an attacker and a target to see to-hit numbers, ranges and damage.</div>';
  const ft = distFt(a, b);
  let h = `<div class="row"><span class="big">${ft} ft</span><span class="muted">${esc(a.name)} → ${esc(b.name)}</span><span class="grow"></span><button class="sm" data-act="clearSel">Clear</button></div>`;
  if (a.kind === 'crawler' && b.kind === 'mob') {
    h += `<div class="kv small"><span>Hit needs</span><b>${evadeOf(b)}+ (Evade = 10 + Dex ${statMod(st(b, 'dex'))} + F ${F()}${b.evadeAdj ? ' ' + (b.evadeAdj > 0 ? '+' : '') + b.evadeAdj : ''}${edgeAdj(b) ? ' ' + (edgeAdj(b) > 0 ? '+5 Adv' : '−5 Dis') : ''})</b>
      <span>Amazing</span><b>${evadeOf(b) + 10}+ → +${F()} damage</b><span>Mob DR</span><b>${drOf(b)}</b><span>Slot value</span><b>${slotValue(b)}</b></div>`;
    h += sizeNote(a, b);
    const sizeMode = b.sizeClass - a.sizeClass >= 4 ? 'adv' : b.sizeClass - a.sizeClass <= -4 ? 'dis' : 'normal';
    const cAtks = crawlerAttacks(a);
    h += cAtks.length ? cAtks.map((k, i) => {
      const inR = ft <= num(k.range, 5);
      return `<div class="row"><b>${esc(k.name)}</b>${k.fromSkill ? `<span class="tag atk">R${k.rank}</span>` : ''}<span class="muted small">+${num(k.hit)} to hit · ${esc(k.dmg)}${esc(rankLabel(k))} ${esc(k.type)} · ${num(k.range, 5)} ft</span>
        <span class="${inR ? 'ok' : 'bad'} small">${inR ? 'in range' : 'out of range'}</span><span class="grow"></span>
        <button class="sm pri" data-act="rollAttack" data-id="${a.id}" data-k="${i}" data-mode="${sizeMode}" ${state.roll && !state.roll.revealed ? 'disabled' : ''}>Attack roll</button></div>`;
    }).join('') : `<div class="muted small">${esc(a.name)} has no attacks yet. Learn Attack Skills in the Sheet tab.</div>`;
    const untrained = CATALOG.skills.filter(sd => sd.kind === 'attack' && !sd.passive && !DMG_EFFECT_NAMES.includes(sd.n) && !requiredWeapons(sd.n) && !effectiveSkills(a).some(x => low(x.name) === low(sd.n)) && skillAttack(a, { name: sd.n, rank: 0 }));
    if (untrained.length) h += `<div class="row small"><span class="muted">Untrained (Disadvantage):</span><select id="untrainedAtk">${untrained.map(sd => `<option>${esc(sd.n)}</option>`).join('')}</select>
      <button class="sm" data-act="rollUntrained" data-id="${a.id}" data-mode="${sizeMode}" ${state.roll && !state.roll.revealed ? 'disabled' : ''}>Roll</button></div>`;
    if (ft > 5) h += `<div class="muted small">Melee reach is 5 ft (Reach weapons 10 ft). Ranged attacks within an enemy's reach are at Disadvantage.</div>`;
  }
  if (a.kind === 'mob' && b.kind === 'crawler') {
    h += `<div class="muted small" style="margin:4px 0">${esc(b.name)}'s Evade Check must reach the Attack's DC. Roll damage, then apply by Evade result:</div>`;
    h += a.attacks.map((k, i) => {
      const inR = ft <= num(k.range, 5);
      return `<div class="row"><b>${esc(k.name)}</b><span class="muted small">DC ${atkDC(a, k)} · ${esc(k.dmg)} ${esc(k.type)} · ${num(k.range, 5)} ft</span>
        <span class="${inR ? 'ok' : 'bad'} small">${inR ? 'in range' : 'out of range'}</span><span class="grow"></span>
        <button class="sm" data-act="rollEvade" data-id="${a.id}" data-k="${i}" ${state.roll && !state.roll.revealed ? 'disabled' : ''} title="${esc(b.name)} rolls an Evade Check (d20 + Dex Mod)">Evade roll</button>
        <button class="sm" data-act="rollAtk" data-id="${a.id}" data-k="${i}">Damage</button></div>${k.notes ? `<div class="muted small" style="margin:-4px 0 6px">${esc(k.notes)}</div>` : ''}`;
    }).join('') || '<div class="muted small">This Mob has no attacks. Add them with the Edit button.</div>';
    h += `<div class="kv small"><span>Crawler DR</span><b>${drOf(b)}</b><span>Slot value</span><b>${slotValue(b)}</b></div>`;
  }
  if (a.kind === 'crawler' && b.kind === 'crawler') h += '<div class="muted small">Crawler vs crawler: friendly fire. Area attacks hit everyone in the area.</div>';
  // Manual damage
  h += `<div class="roll"><div class="row"><b class="small">Apply damage to ${esc(b.name)}</b></div>
    <div class="row"><input type="number" min="0" id="mDmg" placeholder="dmg"><select id="mType">${typeOpts('')}</select>
      <label><input type="checkbox" id="mAP"> Armor-Piercing</label></div>
    <div class="row"><button class="sm pri" data-act="applyManual" data-id="1">Apply</button><button class="sm" data-act="applyManual" data-id="0.5">½ (area evaded)</button>
      <button class="sm" data-act="applyManual" data-id="0.25">¼ (splash evaded)</button><button class="sm" data-act="applyManual" data-id="2">×2</button>
      ${a.kind === 'crawler' && b.kind === 'mob' ? `<button class="sm" data-act="applyManual" data-id="amazing">+F (Amazing)</button>` : ''}</div></div>`;
  return h;
}
function rollBox() {
  const r = state.lastRoll; if (!r) return '';
  const tgt = tok(r.targetId);
  if (r.targets) {
    let h = `<div class="roll"><div class="row"><b>${esc(r.label)}</b><span class="grow"></span><span class="big">${r.total}</span></div><div class="muted small">${esc(r.detail)}</div>`;
    for (const x of r.targets) {
      const t = tok(x.id); if (!t) continue; const done = (r.applied || []).includes(x.id);
      const ev = state.lastEvade && state.lastEvade.crawlerId === t.id ? ` · last Evade: ${state.lastEvade.tier}` : '';
      h += `<div class="row small" style="margin-top:4px"><b>${esc(t.name)}</b><span class="muted">${x.zone === 'splash' ? 'Splash' : 'Full'}${ev}</span><span class="grow"></span>` + (done ? '<span class="ok">applied</span>' :
        (x.zone === 'splash'
          ? `<button class="sm pri" data-act="applyArea" data-id="${t.id}" data-k="0.5">½</button><button class="sm" data-act="applyArea" data-id="${t.id}" data-k="0.25">¼ evaded</button>`
          : `<button class="sm pri" data-act="applyArea" data-id="${t.id}" data-k="1">Hit</button><button class="sm" data-act="applyArea" data-id="${t.id}" data-k="0.5">½ evaded</button>
             <button class="sm" data-act="applyArea" data-id="${t.id}" data-k="major">+F</button><button class="sm" data-act="applyArea" data-id="${t.id}" data-k="crit">×2</button>`)) + `</div>`;
    }
    return h + `<div class="muted small" style="margin-top:4px">Area damage hits allies and Mobs alike. Evading halves it; evading in the Splash quarters it.</div></div>`;
  }
  let h = `<div class="roll"><div class="row"><b>${esc(r.label)}</b><span class="grow"></span><span class="big">${r.total}</span></div><div class="muted small">${esc(r.detail)}</div>`;
  if (tgt && !tgt.dead) {
    const ev = state.lastEvade && state.lastEvade.crawlerId === tgt.id ? state.lastEvade.tier : null;
    if (ev) h += `<div class="small" style="margin-top:6px">Last Evade by ${esc(tgt.name)}: <b>${ev}</b> — ${evadeAdvice(ev)}</div>`;
    h += `<div class="row" style="margin-top:6px"><span class="small">Apply to <b>${esc(tgt.name)}</b>:</span></div>
      <div class="row"><button class="sm pri" data-act="applyRoll" data-id="hit">Hit (didn't Evade)</button>
      <button class="sm" data-act="applyRoll" data-id="major">Evade Major Fail (+F, Minor Injury)</button>
      <button class="sm" data-act="applyRoll" data-id="crit">Evade Crit Fail (×2, Major Injury)</button>
      <button class="sm" data-act="applyRoll" data-id="half">Area, evaded (½)</button><button class="sm" data-act="applyRoll" data-id="miss">Evaded</button></div>`;
  }
  return h + '</div>';
}

function statCtl(t, k, label, cls, cur, max) {
  return `<span class="stat ${cls}"><button class="sm" data-act="adj" data-id="${t.id}" data-k="${k}" data-d="-1">−</button>
    <b>${label} ${cur}/${max}</b><button class="sm" data-act="adj" data-id="${t.id}" data-k="${k}" data-d="1">+</button></span>`;
}
const artGroup = k => (DEFAULT_ART[k] || {}).grp || (/^rc_/.test(k) ? 'pool' : '');
const artLabel = k => (DEFAULT_ART[k] || {}).name || k.replace(/^rc_/, '').replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
function artOptions(sel) {
  const keys = Object.keys(tokenArt).sort(), o = k => `<option value="${esc(k)}" ${sel === k ? 'selected' : ''}>${esc(artLabel(k))}</option>`;
  const crew = keys.filter(k => artGroup(k) === 'crew'), pool = keys.filter(k => artGroup(k) === 'pool'), rest = keys.filter(k => !artGroup(k));
  return `${crew.length ? `<optgroup label="Your crawlers">${crew.map(o).join('')}</optgroup>` : ''}${pool.length ? `<optgroup label="Random crawler portraits">${pool.map(o).join('')}</optgroup>` : ''}<optgroup label="Mobs & other art">${rest.map(o).join('')}</optgroup>`;
}
// Random crawlers get a portrait from the random-crawler sheet: an unused one if possible, and the portrait's first name
function givePortrait(t) {
  const pool = Object.keys(tokenArt).filter(k => artGroup(k) === 'pool'); if (!pool.length) return;
  const used = new Set(state.tokens.filter(x => x !== t && x.kind === 'crawler').map(x => x.art)), free = pool.filter(k => !used.has(k));
  const k = pickOne(free.length ? free : pool), info = DEFAULT_ART[k] || {};
  t.art = k;
  if (info.name) { const last = String(randomCrawlerName()).split(' ').slice(1).join(' ') || pickOne(NAME_LAST); t.name = `${info.name} ${last}`; }
  if (info.g) t.notes = String(t.notes || '').replace(/^(Crawler #[\d,]+)( · [^\n]*)?/, `$1 · ${info.g === 'f' ? 'she/her' : 'he/him'}`);
}
function artPicker(t) {
  const keys = Object.keys(tokenArt).sort(), cur = artFor(t);
  return `<div class="row" style="margin:6px 0">${cur ? `<span class="artPick" style="background-image:url(${cur});background-size:${artZoom(t)}%"></span>` : ''}<label style="width:auto">Token art</label>
    <select class="grow" data-artpick="${t.id}"><option value="" ${!t.art ? 'selected' : ''}>Match by name${!t.art && cur ? '' : !t.art ? ' (no match)' : ''}</option><option value="none" ${t.art === 'none' ? 'selected' : ''}>None (initials)</option>
    ${artOptions(t.art)}</select></div>`;
}
function tokenCard(t, open) {
  const f = k => `data-f="tok:${t.id}:${k}"`;
    const mods = ['str', 'int', 'con', 'dex', 'cha'];
    const chips = t.debuffs.map((d, i) => `<span class="chip" data-tip="d:${esc(d.name)}">${esc(d.name)}${d.stacks > 1 ? ' ×' + d.stacks : ''}${d.rounds != null ? ` (${d.rounds}r)` : ''}<button data-act="rmDebuff" data-id="${t.id}" data-k="${i}">✕</button></span>`).join('');
    const tierSel = t.kind === 'mob' ? `<div><label>Tier</label><select ${f('tier')}>
        <option value="mob" ${t.tier === 'mob' ? 'selected' : ''}>Mob (Move + 1 Action)</option><option value="elite" ${t.tier === 'elite' ? 'selected' : ''}>Elite (1 Action per crawler)</option>
        ${Object.keys(BOSS_TIERS).map(k => `<option value="${k}" ${t.tier === k ? 'selected' : ''}>Boss: ${k}</option>`).join('')}</select></div>` : '';
    return `<div class="tokCard ${state.sel.attacker === t.id ? 'sel' : ''}">
      <div class="row"><span class="dot" style="background:${esc(t.color)}"></span>
        <b class="grow" style="cursor:pointer" data-act="pick" data-id="${t.id}">${esc(t.name)}${t.hidden ? ' <span class="muted">(hidden)</span>' : ''}${t.dead ? ' <span class="bad">dead</span>' : ''}${t.dying != null && !t.dead ? ` <span class="bad">Dying ${t.dying}</span>` : ''}</b>
        <span class="muted small">${t.kind === 'mob' ? (isBoss(t) ? t.tier + ' Boss' : t.tier === 'elite' ? 'Elite' : 'Mob') + ' · L' + t.level : 'Crawler · L' + t.level}</span>
        <button class="sm" data-act="edit" data-id="${t.id}">${open ? 'Done' : 'Edit'}</button></div>
      <div class="row">${statCtl(t, 'hb', 'HB', 'hp', t.hb, t.hbSlots)}${t.kind === 'crawler' ? statCtl(t, 'mp', 'MP', 'mp', t.mp, mpMax(t)) : ''}
        <span class="muted small">slot ${slotValue(t)} · DR ${drOf(t)}${t.kind === 'mob' ? ' · Evade ' + evadeOf(t) : ''}</span></div>
      <div class="row"><input type="number" min="0" placeholder="dmg" data-dmg="${t.id}"><select data-dtype="${t.id}">${typeOpts('')}</select>
        <label><input type="checkbox" data-dap="${t.id}"> AP</label><button class="sm pri" data-act="cardDmg" data-id="${t.id}">Damage</button></div>
      <div class="row"><select data-dbsel="${t.id}"><option value="">+ Debuff…</option>${Object.keys(DEBUFFS).map(n => `<option>${n}</option>`).join('')}</select>
        ${chips}</div>
      ${open ? artPicker(t) : ''}
      ${open ? `<div class="grid2">
        <div><label>Name</label><input ${f('name')} value="${esc(t.name)}"></div>
        <div><label>Type</label><select ${f('kind')}><option ${t.kind === 'crawler' ? 'selected' : ''}>crawler</option><option ${t.kind === 'mob' ? 'selected' : ''}>mob</option></select></div>
        ${tierSel}
        <div><label>Level</label><input type="number" min="1" ${f('level')} value="${t.level}"></div>
        <div><label>Size class</label><select ${f('sizeClass')}>${SIZE_CLASSES.map((n, i) => i ? `<option value="${i}" ${t.sizeClass === i ? 'selected' : ''}>${i} ${n}</option>` : '').join('')}</select></div>
        <div><label>Squares on map</label><select ${f('size')}>${[1, 2, 3, 4].map(n => `<option value="${n}" ${t.size === n ? 'selected' : ''}>${n}x${n}</option>`).join('')}</select></div>
      </div>
      <div class="grid5">${mods.map(k => `<div><label>${k[0].toUpperCase() + k.slice(1)} (+${statMod(st(t, k))})${gearMod(t, k) ? ` <span style="color:#9fe3ff">${gearMod(t, k) > 0 ? '+' : ''}${gearMod(t, k)} gear</span>` : ''}</label><input type="number" min="1" ${f(k)} value="${t[k]}"></div>`).join('')}</div>
      <div class="grid2">
        <div><label>HB slots</label><input type="number" min="1" ${f('hbSlots')} value="${t.hbSlots}"></div>
        <div><label>Slot value (0 = Con Mod ${statMod(st(t, 'con'))})</label><input type="number" min="0" ${f('slotOverride')} value="${t.slotOverride}"></div>
        <div><label>DR (blank = ${t.kind === 'mob' ? 'Floor' : '0'})</label><input ${f('dr')} value="${esc(t.dr)}" placeholder="${t.kind === 'mob' ? F() : 0}"></div>
        <div><label>Move (ft)</label><input type="number" min="0" step="5" ${f('move')} value="${t.move}"></div>
        ${t.kind === 'crawler' ? `<div><label>Extra max Mana (MP = Int + this)</label><input type="number" ${f('mpExtra')} value="${t.mpExtra}"></div>
          <div><label>AI Favor</label><input type="number" min="0" ${f('favor')} value="${t.favor}"></div>` :
          `<div><label>Evade bonus (gear/Buffs)</label><input type="number" ${f('evadeAdj')} value="${t.evadeAdj}"></div>
           <div><label>Advantage / Disadvantage</label><select ${f('edge')}>${[['none', 'None'], ['adv', 'Advantage (+5)'], ['dis', 'Disadvantage (−5)']].map(([v, n]) => `<option value="${v}" ${t.edge === v ? 'selected' : ''}>${n}</option>`).join('')}</select></div>`}
        <div><label>Resist (comma list)</label><input ${f('resist')} value="${esc(t.resist)}" placeholder="Fire, Ice"></div>
        <div><label>Vulnerable</label><input ${f('vuln')} value="${esc(t.vuln)}"></div>
        <div><label>Immune</label><input ${f('immune')} value="${esc(t.immune)}"></div>
        <div><label>Color</label><input type="color" ${f('color')} value="${esc(t.color)}"></div>
        <div><label>Pet name</label><input ${f('petName')} value="${esc(t.petName)}" placeholder="none"></div>
        <div><label>Pet icon</label><input ${f('petIcon')} value="${esc(t.petIcon)}" maxlength="4"></div>
        <div><label>Hidden from players</label><input type="checkbox" ${f('hidden')} ${t.hidden ? 'checked' : ''}></div>
      </div>
      ${t.kind === 'crawler' ? `<div class="sec" style="margin-top:8px"><h3>Attacks</h3>
        <div class="muted small" style="margin-bottom:4px">To-hit = Skill Rank + Stat Mod. Base dice are doubled on a Critical Hit; the Rank die (Table 37) is not.</div>
        <div class="atkRow muted small" style="grid-template-columns:1.3fr .55fr .9fr .7fr .9fr .55fr"><span>Attack</span><span>To-hit</span><span>Base dmg</span><span>Rank die</span><span>Type</span><span>Range</span></div>
        ${t.attacks.map((k, i) => `<div class="atkRow" style="grid-template-columns:1.3fr .55fr .9fr .7fr .9fr .55fr"><input data-f="atk:${t.id}:${i}:name" value="${esc(k.name)}"><input type="number" data-f="atk:${t.id}:${i}:hit" value="${k.hit}">
          <input data-f="atk:${t.id}:${i}:dmg" value="${esc(k.dmg)}"><input data-f="atk:${t.id}:${i}:rankDie" value="${esc(k.rankDie || '')}" placeholder="1d4"><select data-f="atk:${t.id}:${i}:type">${typeOpts(k.type)}</select><input type="number" step="5" data-f="atk:${t.id}:${i}:range" value="${k.range}"></div>
          <div class="row"><input class="grow small" placeholder="Notes (e.g. Armor-Piercing)" data-f="atk:${t.id}:${i}:notes" value="${esc(k.notes || '')}"><button class="sm warn" data-act="rmAtk" data-id="${t.id}" data-k="${i}">✕</button></div>`).join('')}
        <button class="sm" data-act="addAtk" data-id="${t.id}">+ Attack</button></div>` : ''}
      ${t.kind === 'mob' ? `<div class="sec" style="margin-top:8px"><h3>Stat block</h3>
        ${t.src ? `<div class="small muted" style="margin-bottom:4px">From ${esc(t.src.source)} p.${t.src.page} · ${esc(t.src.zone)} · printed Move ${esc(t.moveText)}</div>` : ''}
        <div class="kv small"><span>Surprise</span><b>${surpriseOf(t)} (10 + Int ${statMod(st(t, 'int'))} + F${t.surpriseAdj ? (t.surpriseAdj > 0 ? ' +' : ' ') + t.surpriseAdj + ' printed' : ''})</b><span>Evade</span><b>${evadeOf(t)}</b>
          <span>Book guide</span><b>HB ${isBoss(t) ? BOSS_TIERS[t.tier].hb + ' + F' : 'Level (max 10)'} · stats ${isBoss(t) ? '5 base + ' + BOSS_TIERS[t.tier].pts + '/Level' : '1 base + 3/Level'} · main attack ${mobDice(t.level)}d</b></div>
        <div class="row" style="margin-top:6px"><button class="sm" data-act="autoHB" data-id="${t.id}">Set HB from book</button></div>
        <div class="atkRow muted small"><span>Attack</span><span>Hit (X+F)</span><span>Damage</span><span>Type</span><span>Range</span></div>
        ${t.attacks.map((k, i) => `<div class="atkRow"><input data-f="atk:${t.id}:${i}:name" value="${esc(k.name)}"><input type="number" data-f="atk:${t.id}:${i}:hit" value="${k.hit}">
          <input data-f="atk:${t.id}:${i}:dmg" value="${esc(k.dmg)}"><select data-f="atk:${t.id}:${i}:type">${typeOpts(k.type)}</select><input type="number" step="5" data-f="atk:${t.id}:${i}:range" value="${k.range}"></div>
          <div class="row"><input class="grow small" placeholder="Notes (e.g. On Evade Major Fail: Blood Trail)" data-f="atk:${t.id}:${i}:notes" value="${esc(k.notes)}"><button class="sm warn" data-act="rmAtk" data-id="${t.id}" data-k="${i}">✕</button></div>`).join('')}
        <button class="sm" data-act="addAtk" data-id="${t.id}">+ Attack</button>
        <div style="margin-top:6px"><label>Notes</label><textarea rows="2" style="width:100%" ${f('notes')}>${esc(t.notes)}</textarea></div></div>` : ''}
      <div class="row" style="margin-top:8px"><button data-act="clone" data-id="${t.id}">Clone</button><span class="grow"></span>
        <button class="warn" data-act="del" data-id="${t.id}">Delete</button></div>` : ''}
    </div>`;
}
function tokensTab() {
  const cards = state.tokens.map(t => tokenCard(t, openTok === t.id)).join('');
  return `<div class="row" style="margin-bottom:10px"><button class="pri" data-act="wizOpen" title="Build a crawler step by step (book Chapter 3)">🧙 Wizard</button><button data-act="openTool" data-id="rand" title="Roll a random crawler at any Level (Standard Array)">🎲 Random crawler</button><button data-act="enOpen" title="Type in a crawler you already have: Level, stats, Skills, Spells, inventory">✍️ Enter crawler</button>
      <button data-act="tab" data-id="bestiary" title="Add mobs from the Bestiary">Bestiary →</button><span class="grow"></span>
      <button data-act="restAll" data-id="short" title="Short rest: 5 slots, half Mana">Short rest</button><button data-act="restAll" data-id="long" title="Long rest: full HB and Mana, removes Fatigued">Long rest</button></div>
    ${cards || '<div class="muted">No tokens yet. Add crawlers here; spawn mobs from the Bestiary tab.</div>'}
    ${artSection()}`;
}
function artSection() {
  const keys = Object.keys(tokenArt).sort();
  return `<div class="sec" style="margin-top:12px"><h3>Token art</h3>
    <div class="muted small" style="margin-bottom:8px">Pictures match tokens by name: art called "pack_rat" goes on every Pack Rat, "Pack Rat 2" and "Pack Rats"; crawler art matches a crawler's first name ("Alyssa" goes on Alyssa Reyes). Random crawlers get a portrait from the random-crawler sheet. Pick a different one on a token's card.</div>
    ${keys.length ? `<div class="artGrid">${keys.map(k => `<div class="artCell" title="${esc(k)}"><div class="pic" style="background-image:url(${artURL(tokenArt[k])});background-size:${artZoomKey(k)}%"></div>${esc(k.replace(/_/g, ' '))}<button class="warn" data-act="artDel" data-id="${esc(k)}" aria-label="Remove ${esc(k)}">✕</button></div>`).join('')}</div>` : '<div class="muted small">No token art yet.</div>'}
    <div class="row" style="margin-top:8px"><label style="width:auto">Add pictures</label><input type="file" id="artFiles" accept="image/*,.json,application/json" multiple></div>
    <div class="row"><label style="width:auto">Trim painted frame</label><select id="artTrim"><option value="1">No trim</option><option value="0.86" selected>Thin frame (86%)</option><option value="0.72">Thick frame (72%)</option></select>
      <span class="grow"></span>${keys.length ? '<button class="sm" data-act="artExport">Save art pack</button>' : ''}</div>
    <div class="muted small">Images are shrunk to 256 px when added. A saved art pack (.json) can be loaded here too. ${Object.keys(DEFAULT_ART).length} Floor 1 creatures come built in; a picture you add with the same name replaces the built-in one.</div>
    ${artRemoved.size || artOwn.size ? '<div class="row" style="margin-top:6px"><button class="sm" data-act="artRestore">Restore built-in art</button></div>' : ''}</div>`;
}
function addArtFiles(files) {
  const trim = num(($('#artTrim') || {}).value, 0.86), list = [...files]; let done = 0, added = 0;
  const finish = () => { if (++done === list.length) { saveArt(); renderSide(); renderBoard(); toast(`Added ${added} token picture${added === 1 ? '' : 's'}.`); } };
  for (const f of list) {
    const fr = new FileReader();
    if (/\.json$/i.test(f.name)) { fr.onload = () => { try { const d = JSON.parse(fr.result); Object.entries(d.art || {}).forEach(([k, v]) => { const s2 = artSlug(k); tokenArt[s2] = v; if (DEFAULT_ART[s2] && DEFAULT_ART[s2].u !== v) artOwn.add(s2); added++; }); } catch (e) { toast(`${f.name} isn't an art pack.`); } finish(); }; fr.readAsText(f); continue; }
    fr.onload = () => { const img = new Image(); img.onload = () => {
      const S = Math.min(img.naturalWidth, img.naturalHeight), s2 = S * trim, cv = document.createElement('canvas'); cv.width = cv.height = 256;
      cv.getContext('2d').drawImage(img, (img.naturalWidth - s2) / 2, (img.naturalHeight - s2) / 2, s2, s2, 0, 0, 256, 256);
      const k = artSlug(f.name.replace(/\.[^.]+$/, '')); tokenArt[k] = cv.toDataURL('image/jpeg', 0.86); if (DEFAULT_ART[k]) artOwn.add(k); added++; finish(); };
      img.onerror = () => { toast(`${f.name} couldn't be opened.`); finish(); }; img.src = fr.result; };
    fr.readAsDataURL(f);
  }
}

