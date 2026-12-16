/* ---------- GM screen chrome (layout and look from the first DCCVTT build) ---------- */
// Header across the top, a floating map toolbar, Hostiles and Party rows under the map, hover cards and phase announcements.
// Everything here only calls the existing actions; the rules live elsewhere.
const STEP_INFO = [
  ['Declare', 'Mobs telegraph their targets and intent.'],
  ['React', 'Crawlers react: Evade, Intervene, lock in.'],
  ['Resolve', 'Mob actions resolve. Apply damage and debuffs.'],
  ['Act', 'Crawlers take their actions.'],
  ['Clean Up', 'Debuffs tick down and effects end.']];
let deckHidden = false;
const QUICK = { // exploration quick actions → a ready-made check in the Skill / Stat Check panel
  search: { label: 'Search', stat: 'int', skills: ['perception', 'search', 'observation', 'awareness'] },
  interact: { label: 'Interact', stat: 'dex', skills: ['tinkering', 'lockpicking', 'mechanics', 'sleight'] },
  sneak: { label: 'Sneak', stat: 'dex', skills: ['stealth', 'sneak', 'hide'] },
  parley: { label: 'Parley', stat: 'cha', skills: ['persuasion', 'negotiation', 'charm', 'diplomacy', 'intimidation'] },
  lore: { label: 'Lore', stat: 'int', skills: ['lore', 'knowledge', 'history', 'arcana'] } };
function quickCheck(id) {
  const q = QUICK[id]; if (!q) return;
  const crawlers = state.tokens.filter(t => t.kind === 'crawler' && !t.dead);
  if (!crawlers.length) return toast('Add a crawler first.');
  const who = (tok(state.sel.attacker) && tok(state.sel.attacker).kind === 'crawler') ? tok(state.sel.attacker) : crawlers[0];
  const sk = (effectiveSkills(who) || []).find(s => q.skills.some(k => low(s.name).includes(k)));
  Object.assign(ck, { who: who.id, label: sk ? sk.name : q.label, stat: q.stat, rank: sk ? num(sk.rank) : 0, dcType: 'unopp', mode: 'normal' });
  tab = 'combat'; if (deckHidden) toggleDeck(); renderSide();
  toast(`${q.label}: check set up for ${who.name}${sk ? ` with ${sk.name} (Rank ${sk.rank})` : ' (no matching skill: untrained)'}. Pick the DC and roll.`);
}
function toggleDeck() { deckHidden = !deckHidden; document.body.classList.toggle('deckHidden', deckHidden); setTimeout(fitView, 30); renderChrome(); }

function tbMenu(id, label, items) { // a drop-down made of <details>
  return `<details class="tb-menu" data-menu="${id}"><summary class="tb-btn">${label} ▾</summary><div class="tb-drop">${items.filter(Boolean).join('')}</div></details>`;
}
const tbItem = (act, label, id = '', on = null) => `<button class="tb-item${on === true ? ' on' : ''}" data-act="${act}"${id !== '' ? ` data-id="${esc(id)}"` : ''}>${label}${on === null ? '' : `<span class="tb-state">${on ? 'ON' : 'OFF'}</span>`}</button>`;
function renderTopbar() {
  const el = $('#topbar'); if (!el) return;
  const c = state.combat, ex = state.mode === 'explore', h = state.hood || {};
  const openMenu = (el.querySelector('details[open]') || {}).dataset; const keepOpen = openMenu ? openMenu.menu : null;
  const pills = `<span class="tb-pill ${c.active && c.setup ? 'on' : c.active ? 'done' : ''}" title="Set up the board. The Mobs plan when you move on to Declare.">0: Setup</span>` // v.0159
    + STEP_SHORT.map((n, i) => `<span class="tb-pill ${c.active && c.round > 0 && !c.setup ? (i === c.step ? 'on' : i < c.step ? 'done' : '') : ''}" title="${esc(STEP_INFO[i][1])}">${i + 1}: ${n}</span>`).join('');
  const allLocked = state.tokens.filter(t => t.kind === 'crawler' && !t.dead && t.dying == null).every(isLocked);
  const nextLabel = !c.active ? '' : c.setup ? (c.round === 0 ? 'Surprise round ▸' : 'Declare ▸') : c.round === 0 ? 'Begin round 1 ▸' : c.step === 4 ? 'Next round ▸' : `${STEP_SHORT[c.step + 1]} ▸`;
  const combatBtns = ex ? '' : c.paused && !c.active
    ? `<button class="tb-btn amber" data-act="combatResume" title="Back to Round ${c.paused.round}, ${esc(STEP_SHORT[c.paused.step] || '')}">▶ Resume combat</button><span class="tb-btn" style="pointer-events:none;opacity:.85">⏸ Paused: free movement</span><button class="tb-btn rose" data-act="endCombat">End</button>`
    : !c.active
    ? `<button class="tb-btn" data-act="startSurprise">Surprise round</button>`
    : `<button class="tb-btn" data-act="undo" title="Undo (Ctrl+Z)">↶</button>${c.setup ? '' : `<button class="tb-btn" data-act="combatSetup" title="Back to Step 0: Setup. This round's declarations are cleared and Actions given back; the Mobs plan again when you move on to Declare.">⏮ Setup</button>`}<button class="tb-btn" data-act="resetRound" title="Reset the board to its start state: Mobs, doors, traps, fog and crawler places go back to how they were saved, and combat ends (only the combat track restarts if no start state is saved)">⟲</button><button class="tb-btn" data-act="combatPause" title="Pause: crawlers move freely (no Steps, no Actions) until you resume or someone attacks">⏸ Pause</button><button class="tb-btn rose" data-act="endCombat">End</button>`;
  // v.0125 (bug note): the main phase button sits right next to the phase pills
  const phaseBtn = ex || (c.paused && !c.active) ? '' : !c.active ? `<button class="tb-btn amber tb-next" data-act="startCombat">⚔️ Start combat</button>`
    : `<button class="tb-btn amber tb-next ${c.step === 1 && allLocked ? 'allSet' : ''}" data-act="nextStep" title="Advance and run the next step">${nextLabel}${c.step === 1 && allLocked ? ' ✓' : ''}</button>`;
  const logs = state.log.slice(-40).reverse();
  const html = `<div class="tb-row">
      <div class="tb-brand"><span class="tb-logo">DCC</span><div><div class="tb-title">SYSTEM AI // VTT <span class="tb-badge">GM VIEW</span></div>
        <div class="tb-sub">${h.name ? esc(h.name) + ' · ' : ''}Dungeon Crawler Carl RPG · Floor ${F()}</div></div></div>
      <div class="tb-group tb-hood">${hoodChip().replace(/^<div class="pchip tools gm( hoodChip)?">/, '').replace(/<\/div>$/, '') || ''}</div>
      <div class="tb-group tb-mid">
        <span class="tb-k">FLOOR</span><button class="tb-mini" data-act="floorAdj" data-id="-1" aria-label="Floor down">−</button><b class="tb-num">${F()}</b><button class="tb-mini" data-act="floorAdj" data-id="1" aria-label="Floor up">+</button>
        <span class="tb-k" style="margin-left:6px">RND</span><b class="tb-num">${c.active ? (c.round === 0 ? 'S' : rShow()) : '—'}</b>
        <span class="tb-sep"></span>${pills}${phaseBtn}
        <button class="tb-slider ${ex ? '' : 'battle'}" data-act="setMode" data-id="${ex ? 'combat' : 'explore'}" title="Switch between exploring and battle">
          <span class="l">🧭 Explore</span><i class="track"><i class="knob"></i></i><span class="r">⚔️ Battle</span></button></div>
      <div class="tb-group tb-clock"><span title="Collapse clock">⏳ <b>${fmtCollapse()}</b></span><button class="tb-mini wide" data-act="passHour" title="Let an hour pass">+1h</button>
        <select class="tb-sel" data-pbsel="rest" title="Crawlers in a saferoom rest (p. 93)"><option value="">💤 Rest</option><option value="short">Short rest · 2 h</option><option value="long">Long rest · 8 h</option><option value="day">Full day · 30 h</option></select></div>
    </div>
    <div class="tb-row tb-row2">
      <details class="tb-menu" data-menu="rolls"><summary class="tb-btn">📜 Log</summary><div class="tb-drop tb-log">${logs.length ? logs.map(l => `<div>${esc(l)}</div>`).join('') : '<div class="muted">Nothing yet.</div>'}</div></details>
      ${tbMenu('tools', '🧰 GM Tools', [
        tbItem('wizOpen', '🧙 Crawler Creation Wizard'), tbItem('enOpen', '✍️ Enter an existing crawler'), tbItem('rcOpenSel', '🧬 Race, Class & Deity'), tbItem('mbOpen', '🛠️ Mob Builder'), tbItem('openTool', '🎁 Loot Box Generator', 'loot'), tbItem('imOpen', '🧰 Item Maker'), tbItem('openTool', '📈 Advancement & Grinding', 'adv'), tbItem('openTool', '🛠️ Crafting & Enchanting', 'craft'), tbItem('openTool', '🛒 Shops', 'shop'), tbItem('openTool', '🗺️ Campaign Deck', 'camp'), '<div class="tb-div"></div>',
        tbItem('sfMenu', '💾 Campaign save file…'), tbItem('export', '💾 Save encounter (.json)'), tbItem('saveSetup', '🗺️ Save this map\'s setup'),
        state.cover.on ? tbItem('coverReveal', '👁️ Reveal the TV') : tbItem('coverOn', '🙈 Cover the TV'), tbItem('openPlayer', '📺 Open the TV window'), tbItem('openDeck', '🎭 Open a player deck'),
        PG.on ? tbItem('pgLeave', '🚪 Leave the Playground') : tbItem('pgEnter', '🧪 Open the Playground (test map, nothing saved)'),
        tbItem('undo', '↶ Undo last change')])}
      ${tbMenu('toggles', '⚙️ Toggles', [
        tbItem('diceSize', `🎲 Dice size: ${Math.round(diceScaleOf() * 100)}%`), tbItem('geomShow', '🧱 Show walls & lights', '', showGeom), tbItem('gridToggle', '# Grid', '', !!state.map.showGrid),
        tbItem('snapToggle', '🧲 Snap tokens to grid', '', !!state.map.snap), tbItem('fogToggle', '🌫️ Fog of war', '', !!state.fog.on),
        tbItem('fxToggle', '✨ Animations', '', !state.fxOff), tbItem('diceToggle', '🎲 Dice (TV and decks)', '', !state.diceOff), tbItem('diceGMToggle', '🎲 Dice on my GM screen', '', !state.gmDiceOff), tbItem('mobAiToggle', '🤖 Mob AI plans Mob turns', '', !state.mobAiOff), tbItem('mobAiChaos', '🎲 Mob AI: sometimes 2nd-best choice', '', !state.mobAiNoChaos), tbItem('noiseToggle', '🔊 Noise wakes Mobs (house rule)', '', !state.noiseOff), tbItem('suspenseToggle', '🎬 Dramatic dice (slow-motion finish)', '', !state.suspenseOff), tbItem('skinToggle', '◈ System AI skin', '', !state.skinOff), tbItem('showToggle', '📺 Game Show skin (textured System AI)', '', !state.showOff), tbItem('tokBaseToggle', '🪙 Game Show token bases', '', !state.tokBaseOff), tbItem('scrapToggle', '🛠 Scrapyard skin (when Game Show is off)', '', !state.scrapOff), tbItem('tickToggle', '🔈 Button clicks', '', !state.tickOff), tbItem('sndPackToggle', '🔊 Recorded sounds (sound pack)', '', !state.sndPackOff),tbItem('bcastToggle', '📺 TV broadcast (LIVE, kill feed, Now acting)', '', !state.bcastOff), tbItem('camToggle', '🎥 TV camera follows the action', '', !state.camOff),tbItem('oneAtkToggle', '🗡 One Attack per round (house rule)', '', !!state.house1Atk), tbItem('metricToggle', '⬚ Manhattan movement (house rule)', '', moveMetric() === 'manhattan'), tbItem('rangeToggle', '📏 True-distance ranges (house rule)', '', rangeMetric() === 'true'), tbItem('blockToggle', '🚧 Tokens block movement (house rule)', '', tokensBlock()), tbItem('sfxCycle', `🔊 Roll sounds: ${SFX_LABEL[sfxMode()]}`, '', sfxMode() !== 'off'), tbItem('minimapToggle', '🗺️ Minimap on this screen', '', minimapOn())])}
      <button class="tb-btn ${deckHidden ? '' : 'amber-o'}" data-act="toggleDeck" title="Show or hide the GM Deck">🛠️ GM Deck</button>
      <span class="grow"></span>${combatBtns}
      ${state.cover.on ? '<button class="tb-btn amber" data-act="coverReveal" title="Lift the cover on the TV">Reveal TV</button>' : '<button class="tb-btn" data-act="coverOn" title="Hide the board on the TV while you set up">Cover TV</button>'}
      <button class="tb-btn" data-act="openPlayer" title="Open the TV window">📺</button><button class="tb-btn" data-tour="help" title="Guided tours">❓ Help</button>
    </div>`;
  setHTML(el, html);
  if (keepOpen) { const d = el.querySelector(`details[data-menu="${keepOpen}"]`); if (d) d.open = true; }
}
function renderMapTools() {
  const el = $('#maptools'); if (!el) return;
  const bm = boardMode ? boardMode.kind : '', br = bm === 'paint' ? boardMode.brush : '', f = state.fog;
  const t = (k, label, act, id = k, title = '') => `<button class="mt-btn ${(act !== 'brush' && bm === k) || (k === 'select' && !bm) || (act === 'brush' && br === id) ? 'on' : ''}" data-act="${act}" data-id="${id}" title="${esc(title)}">${label}</button>`;
  let sub = '';
  if (bm === 'light') sub = `<select class="mt-sel" data-pbsel="lightColor">${LIGHT_PRESETS.map(([c, n]) => `<option value="${c}" ${lightPreset.color === c ? 'selected' : ''}>${n}</option>`).join('')}</select>
      <select class="mt-sel" data-pbsel="lightR">${[1, 2, 3, 4, 5, 6, 8, 10].map(n => `<option value="${n}" ${lightPreset.r === n ? 'selected' : ''}>${n} sq</option>`).join('')}</select>
      <span class="mt-amb" title="The map's own light. Lit = no light penalties. Dim/Dark: placed lights are bright to their radius and dim to twice it.">Map:${AMBIENT.map(([k, n]) => `<button class="mt-b ${ambientLight() === k ? 'on' : ''}" data-act="ambient" data-id="${k}">${n}</button>`).join('')}</span>
      <select class="mt-sel" data-lightfx="1" title="How the light moves"><option value="">Auto effect</option>${LIGHT_FX.map(([k, n]) => `<option value="${k}" ${lightPreset.fx === k ? 'selected' : ''}>${n}</option>`).join('')}</select>`;
  if (bm === 'paint') sub = `${boardMode && boardMode.brush === 'elev' ? '' : `<select class="mt-sel" data-pbsel="brush" title="Brush size">${[1, 3, 5].map(n => `<option value="${n}" ${brushSize === n ? 'selected' : ''}>${n}×${n} brush</option>`).join('')}</select>`}${boardMode && boardMode.brush === 'elev' ? elevSubHTML() : ''}${boardMode && boardMode.brush === 'water' ? waterSubHTML() : ''}`;
  if (bm === 'ruler') sub = `<span class="mt-note">Drag across the map. 5 ft a square${moveMetric() === 'book' ? ', diagonals too' : '; a diagonal square counts as 2 (Manhattan, house rule)'}.</span>`;
  setHTML(el, `<div class="mt-bar">
      ${t('select', '✋ Select', 'toolSelect', '', 'Select and move tokens (Esc)')}
      ${t('wall', '🧱 Wall', 'geomTool')}${t('window', '🪟 Window', 'geomTool', 'window', 'Window: blocks movement, not sight or light')}${t('sight', '👁 Sight line', 'geomTool', 'sight', 'Blocks sight and light only: tokens can walk through it')}${t('move', '🚧 Move line', 'geomTool', 'move', 'Blocks movement only: everyone can see past it')}${t('door', '🚪 Door', 'geomTool')}${t('light', '🔥 Light', 'geomTool')}
      <button class="mt-btn ${bm === 'props' ? 'on' : ''}" data-act="propsTool" title="Place art from your asset folder">🪨 Props</button>
      ${t('ruler', '📏 Ruler', 'toolRuler', '', 'Measure distance')}
      <span class="mt-sep"></span>
      <button class="mt-btn" data-act="fit" title="Fit the map to the window (F)">⌖ Fit</button>
      <button class="mt-btn ${state.map.showGrid ? 'on-soft' : ''}" data-act="gridToggle"># Grid</button>
      <button class="mt-btn ${f.on ? 'on-soft' : ''}" data-act="fogToggle" title="Fog of war">🌫️ Fog ${f.on ? 'on' : 'off'}</button>
      <select class="mt-sel" data-pbsel="fogr" title="Light radius around each crawler">${(state.mode === 'explore' ? [4, 6, 8, 10, 12, 16] : [2, 3, 4, 5, 6, 8]).map(n => `<option value="${n}" ${num(f.radius) === n ? 'selected' : ''}>Sight ${n} sq</option>`).join('')}</select>
      <span class="mt-sep"></span>
      ${t('paint', '🖌️ Reveal', 'brush', 'reveal', 'Paint fog away')}${t('paint', 'Hide', 'brush', 'hide', 'Paint fog back')}${t('paint', '⛺ Saferoom', 'brush', 'safe', 'Left-drag paints a saferoom, right-drag removes it')}${t('paint', '🪨 Rough', 'brush', 'rough', 'Difficult Terrain: left-drag paints it, right-drag removes it. Moving through costs double.')}${t('paint', '⛰️ Height', 'brush', 'elev', 'Raise or lower squares: left-drag raises 5 ft, right-drag lowers. High ground, climbing, falling and sight all follow.')}${t('paint', '💧 Liquid', 'brush', 'water', 'Paint water, deep water, sewer sludge, acid or lava. Right-drag dries it.')}
      <button class="mt-btn" data-act="fogReset" title="Reset fog: cover the whole map in fog again">↺ Fog</button>
    </div>${sub ? `<div class="mt-bar mt-sub">${sub}</div>` : ''}`);
}
function hpPct(t) { return Math.max(0, Math.min(100, Math.round(100 * t.hb / Math.max(1, t.hbSlots)))); }
function renderDock() {
  const el = $('#dock'); if (!el) return;
  const c = state.combat, ex = state.mode === 'explore' && !c.active;
  const mobs = state.tokens.filter(t => t.kind === 'mob' && inScene(t)), crew = state.tokens.filter(t => t.kind === 'crawler');
  const safeN = crew.filter(t => !t.dead && inSaferoom(t)).length;
  const pic = (t, z) => { const a = artFor(t); return a ? `<span class="dk-pic" style="width:${z}px;height:${z}px;background-image:url(${a});background-size:${artZoom(t)}%"></span>` : `<span class="dk-pic ini" style="width:${z}px;height:${z}px;background:${esc(t.color)}">${esc(initials(t.name))}</span>`; };
  const info = ex
    ? `<span class="dk-mode explore">🧭 EXPLORATION MODE</span><span class="dk-text">${safeN ? '⛺ <b>In a saferoom</b>: no fighting (three strikes), rest to heal, open loot boxes, spend Stat points.' : `Free movement and role-play. Collapse in <b>${fmtCollapse()}</b> · ${fmtDur(state.time.elapsed)} passed. Flip the slider to ⚔️ Battle when a fight starts.`}</span>
       <span class="grow"></span>${Object.entries(QUICK).map(([k, q]) => `<button class="dk-q q-${k}" data-act="quick" data-id="${k}" title="Set up a ${q.label} check for the selected crawler">${{ search: '🔍', interact: '🤲', sneak: '🥷', parley: '💬', lore: '📜' }[k]} ${q.label}</button>`).join('')}`
    : `<span class="dk-mode battle">⚔️ BATTLE</span><span class="dk-text">${!c.active ? 'No fight running. Start combat on the top bar.' : c.round === 0 ? '<b>Surprise round.</b>' : (c.quiet ? `<b>🌙 Round ${c.round} · Quiet round</b> — no Mobs are in the fight, so Steps 1–3 are skipped. Crawlers act; Clean Up still ticks.` : `<b>Round ${c.round} · Step ${c.step + 1}: ${STEP_SHORT[c.step]}</b> — ${esc(STEP_INFO[c.step][1])}`)}</span>`;
  const hostile = mobs.length ? mobs.map(t => `<button class="dk-card mob ${state.sel.attacker === t.id ? 'sel' : ''} ${state.sel.target === t.id ? 'tgt' : ''} ${t.dead ? 'dead' : ''} ${t.hidden ? 'hid' : ''}" data-tok="${t.id}" title="${esc(t.name)}${t.hidden ? ' (hidden from players)' : ''} — click to select, Shift+click to target">
      ${pic(t, 26)}<span class="dk-body"><b>${esc(t.name)}</b><i class="dk-bar"><i style="width:${hpPct(t)}%;background:${HB_COLORS[hbBand(t.hb, t.hbSlots)]}"></i></i>${t.debuffs.length ? `<span class="dk-tags">${t.debuffs.slice(0, 3).map(d => `<em>${esc(d.name)}</em>`).join('')}</span>` : ''}</span></button>`).join('')
    : '<span class="dk-empty">No hostiles on this map</span>';
  const party = crew.length ? crew.map(t => {
    const n = Math.max(1, t.hbSlots), am = actionsMax(t), lockable = c.active && c.step === 1 && !t.dead && t.dying == null;
    const pips = n <= 30 ? `<span class="dk-pips">${Array.from({ length: n }, (_, i) => `<i class="${i < t.hb ? 'on' : ''}" style="${i < t.hb ? `background:${HB_COLORS[hbBand(t.hb, n)]}` : ''}"></i>`).join('')}</span>` : `<i class="dk-bar"><i style="width:${hpPct(t)}%;background:${HB_COLORS[hbBand(t.hb, n)]}"></i></i>`;
    return `<div class="dk-pcard ${state.sel.attacker === t.id ? 'sel' : ''} ${t.dead ? 'dead' : ''} ${t.dying != null && !t.dead ? 'dying' : ''}" data-tok="${t.id}" style="--pc:${esc(t.color)}">
      <div class="dk-ptop">${pic(t, 20)}<b>${esc(t.name)}</b><span class="grow"></span><span class="dk-ap" title="Action points">AP ${c.active ? t.actions : am}/${am}</span></div>
      ${pips}
      <div class="dk-pbot"><span>HB ${t.hb}/${n}</span>${mpMax(t) ? `<span class="mp">MP ${t.mp}/${mpMax(t)}</span>` : ''}${t.dead ? '<span class="bad">Dead</span>' : t.dying != null ? `<span class="bad">Dying ${t.dying}</span>` : ''}${!t.dead && inSaferoom(t) ? '<span class="safe">⛺ Saferoom</span>' : ''}${lootBoxesOf(t).length ? `<span class="gold" title="Unopened loot boxes">🎁 ${lootBoxesOf(t).length}</span>` : ''}${num(t.statPts) ? `<span class="gold" title="Stat points to spend in a saferoom">⬆ ${t.statPts}</span>` : ''}
        ${lockable ? `<button class="dk-lock ${isLocked(t) ? 'on' : ''}" data-act="lockToggle" data-id="${t.id}">${isLocked(t) ? '✓ Locked in' : 'Lock in'}</button>` : ''}</div></div>`;
  }).join('') : '<span class="dk-empty">Add crawlers with the Crawler Creation Wizard</span>';
  setHTML(el, `<div class="dk-info">${info}</div>
    <div class="dk-row"><span class="dk-label hostile">👹 HOSTILES (${mobs.filter(t => !t.dead).length})</span><div class="dk-scroll">${hostile}</div></div>
    <div class="dk-row"><span class="dk-label party">🛡️ PARTY</span><div class="dk-scroll">${party}</div></div>`);
}
/* Phase announcements on both screens */
let annKey = null, annT = 0;
function checkAnnounce() {
  const c = state.combat, key = `${state.mode}|${c.active ? 1 : 0}|${c.round}|${c.step}|${c.setup ? 1 : 0}`;
  if (annKey === null) { annKey = key; return; }
  if (key === annKey) return;
  const was = annKey.split('|'); annKey = key;
  let title, sub, tag;
  if (c.active && was[1] === '0') { title = c.round === 0 ? '⚡ SURPRISE ROUND' : '⚔️ BATTLE BEGINS'; sub = c.setup ? 'Step 0: Setup. Arrange the board, then move on.' : c.round === 0 ? 'Act before the enemy can react.' : `Round ${c.round} · Step 1: ${STEP_SHORT[0]} — ${STEP_INFO[0][1]}`; tag = 'ROUND ' + (c.round || 'S'); }
  else if (!c.active && was[1] === '1') { title = '🏁 COMBAT OVER'; sub = 'Clean up, loot and catch your breath.'; tag = 'BATTLE END'; }
  else if (c.active && c.setup) { title = 'STEP 0: SETUP'; sub = 'Arrange the board, then move on.'; tag = `ROUND ${rShow()} · SETUP`; }
  else if (c.active) { title = `ROUND ${rShow()} — STEP ${c.step + 1}: ${STEP_SHORT[c.step].toUpperCase()}`; sub = STEP_INFO[c.step][1]; tag = `ROUND ${rShow()} · ${STEP_SHORT[c.step].toUpperCase()}`; }
  else if (state.mode !== was[0]) { title = state.mode === 'explore' ? '🧭 EXPLORATION MODE' : '⚔️ BATTLE MAP'; sub = state.mode === 'explore' ? 'Free movement and role-play. Time passes as you travel.' : 'The battle map is up. Start combat when the fight begins.'; tag = state.mode === 'explore' ? 'EXPLORE' : 'BATTLE'; }
  else return;
  const a = $('#announce'); if (!a) return;
  a.innerHTML = `<div class="an-k">⚡ SYSTEM AI // ${c.active ? 'COMBAT' : 'NOTICE'}</div><div class="an-t">${esc(title)}</div><div class="an-s">${esc(sub)}</div><div class="an-tag">${esc(tag)}</div>`;
  a.classList.remove('on'); void a.offsetWidth; a.classList.add('on'); clearTimeout(annT); annT = setTimeout(() => a.classList.remove('on'), 3200);
}
/* Hover card on tokens (GM) */
function hoverCardHTML(t) {
  const a = artFor(t), isMob = t.kind === 'mob';
  return `<div class="hc-top">${a ? `<span class="dk-pic" style="width:34px;height:34px;background-image:url(${a});background-size:${artZoom(t)}%"></span>` : `<span class="dk-pic ini" style="width:34px;height:34px;background:${esc(t.color)}">${esc(initials(t.name))}</span>`}
    <b>${esc(t.name)}</b>${isMob && t.level ? `<span class="hc-lvl">Lvl ${t.level}</span>` : ''}</div>
    <div class="hc-row"><span>❤️ HB ${t.hb}/${t.hbSlots}</span><span>Evade ${evadeOf(t)}</span></div>
    ${t.debuffs.length || (t.buffs || []).length ? `<div class="hc-tags">${(t.buffs || []).map(b => `<em class="bf">${esc(b.name)}</em>`).join('')}${t.debuffs.map(d => `<em>${esc(d.name)}${d.stacks > 1 ? ' ×' + d.stacks : ''}</em>`).join('')}</div>` : ''}
    ${t.hidden ? '<div class="hc-note">Hidden from players</div>' : ''}`;
}
/* Ruler */
function rulerSVG() {
  if (!boardMode || boardMode.kind !== 'ruler' || !boardMode.a || !boardMode.b) return '';
  const m = state.map, c = m.cell, A = boardMode.a, B = boardMode.b, sq = gridFt(B.x - A.x, B.y - A.y) / 5;
  const ax = m.offX + A.x * c, ay = m.offY + A.y * c, bx = m.offX + B.x * c, by = m.offY + B.y * c;
  return `<line x1="${ax}" y1="${ay}" x2="${bx}" y2="${by}" stroke="#fbbf24" stroke-width="3" stroke-dasharray="10 6"/>
    <circle cx="${ax}" cy="${ay}" r="5" fill="#fbbf24"/><circle cx="${bx}" cy="${by}" r="5" fill="#fbbf24"/>
    <rect x="${bx + 10}" y="${by - 26}" width="${sq >= 20 ? 74 : 62}" height="24" rx="6" fill="#0d111a" stroke="#f59e0b"/>
    <text x="${bx + 16}" y="${by - 9}" fill="#fbbf24" font-size="14" font-weight="800" font-family="JetBrains Mono, ui-monospace, monospace">${sq * 5} ft</text>`;
}
function rulerDown(e) {
  if (IS_PLAYER || !boardMode || boardMode.kind !== 'ruler') return false;
  if (e.button === 2) { boardMode.a = boardMode.b = null; renderBoard(); return true; }
  if (e.button !== 0) return false;
  const b = toBoard(e), m = state.map, p = { x: Math.floor((b.x - m.offX) / m.cell) + .5, y: Math.floor((b.y - m.offY) / m.cell) + .5 };
  boardMode.a = p; boardMode.b = { ...p }; boardMode.rdrag = true; wrap.setPointerCapture(e.pointerId); renderBoard(); return true;
}
function rulerMove(e) {
  if (!boardMode || boardMode.kind !== 'ruler') return false;
  if (boardMode.rdrag) { const b = toBoard(e), m = state.map; boardMode.b = { x: Math.floor((b.x - m.offX) / m.cell) + .5, y: Math.floor((b.y - m.offY) / m.cell) + .5 }; renderBoard(); }
  return true;
}
function rulerUp() { if (!boardMode || boardMode.kind !== 'ruler' || !boardMode.rdrag) return false; boardMode.rdrag = false; return true; }
function chromeAct(name, id) {
  switch (name) {
    case 'toolSelect': boardMode = null; wallAnchor = null; setBanner(); renderBoard(); return true;
    case 'toolRuler': wallAnchor = null; boardMode = boardMode && boardMode.kind === 'ruler' ? null : { kind: 'ruler' }; setBanner(); renderBoard(); return true;
    case 'toggleDeck': toggleDeck(); return true;
    case 'gridToggle': mutate(() => { state.map.showGrid = !state.map.showGrid; }); return true;
    case 'snapToggle': mutate(() => { state.map.snap = !state.map.snap; }); return true;
    case 'passHour': mutate(() => passTime(3600, 'Time passes')); return true;
    case 'fogReset': if (confirm('Cover the whole map in fog again? Explored squares are forgotten.')) mutate(() => { state.fog.on = true; state.fog.explored = []; log('Fog of war reset.'); }); return true;
    case 'quick': quickCheck(id); return true;
  }
  return false;
}
const setHTML = (el, h) => { if (el && el._h !== h) { el._h = h; el.innerHTML = h; } };
function renderChrome() { if (IS_PLAYER) return; renderTopbar(); renderMapTools(); renderDock(); }

/* GM chrome events: menus close on outside click, dock cards select tokens, hover cards on tokens */
document.addEventListener('click', e => { document.querySelectorAll('#topbar details[open]').forEach(d => { if (!d.contains(e.target)) d.open = false; }); });
document.addEventListener('click', e => {
  if (IS_PLAYER) return; const c = e.target.closest('#dock [data-tok]'); if (!c || e.target.closest('[data-act]')) return;
  const id = c.dataset.tok; mutate(() => { if (e.shiftKey) state.sel.target = id; else { state.sel.attacker = id; if (state.sel.target === id) state.sel.target = null; } });
  if (!e.shiftKey && tab !== 'sheet') { tab = 'inspect'; renderSide(); }
});
(() => { if (IS_PLAYER) return; const hc = $('#hovercard'); let cur = null;
  const place = e => { const w = hc.offsetWidth, h = hc.offsetHeight; hc.style.left = Math.min(innerWidth - w - 8, e.clientX + 16) + 'px'; hc.style.top = Math.min(innerHeight - h - 8, e.clientY + 14) + 'px'; };
  $('#wrap').addEventListener('mousemove', e => {
    const el = e.target.closest('.token[data-id]'); const t = el && !drag && !painting ? tok(el.dataset.id) : null;
    if (!t) { if (cur) { hc.style.display = 'none'; cur = null; } return; }
    if (cur !== t.id) { cur = t.id; hc.innerHTML = hoverCardHTML(t); hc.style.display = 'block'; } place(e);
  });
  $('#wrap').addEventListener('mouseleave', () => { hc.style.display = 'none'; cur = null; });
})();
