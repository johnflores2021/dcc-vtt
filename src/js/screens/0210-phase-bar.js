/* ---------- Phase bar (top of the map) ---------- */
const STEP_SHORT = ['Declare', 'React', 'Resolve', 'Act', 'Clean Up'];
const coverBtn = () => state.cover.on ? `<button class="sm pri" data-act="coverReveal" title="Lift the cover on the TV">Reveal</button>` : `<button class="sm" data-act="coverOn" title="Hide the board on the TV while you set up">Cover TV</button>`;
function buildChip() { // walls, doors and lights — same tools on the explore and combat maps
  const bm = boardMode ? boardMode.kind : '';
  return `<div class="pchip tools gm">Build ${[['wall', 'Wall'], ['door', 'Door'], ['light', 'Light']].map(([k, n]) => `<button class="sm ${bm === k ? 'pri' : ''}" data-act="geomTool" data-id="${k}">${n}</button>`).join('')}<button class="sm ${bm === 'props' ? 'pri' : ''}" data-act="propsTool" title="Place art from your asset folder">Props</button>
    ${bm === 'light' ? `<select class="sm" data-pbsel="lightColor">${LIGHT_PRESETS.map(([c, n]) => `<option value="${c}" ${lightPreset.color === c ? 'selected' : ''}>${n}</option>`).join('')}</select>
      <select class="sm" data-pbsel="lightR">${[1, 2, 3, 4, 5, 6, 8, 10].map(n => `<option value="${n}" ${lightPreset.r === n ? 'selected' : ''}>${n} sq</option>`).join('')}</select>` : ''}
    <button class="sm ${showGeom ? 'pri' : ''}" data-act="geomShow" title="Show walls and lights on your screen (players never see them)">Show</button></div>`;
}
const floorCtl = () => IS_PLAYER ? `<div class="ex-item"><span>Floor</span><b>${F()}</b></div>`
  : `<div class="ex-item"><span>Floor</span><b class="floorStep"><button class="sm" data-act="floorAdj" data-id="-1" aria-label="Floor down">−</button>${F()}<button class="sm" data-act="floorAdj" data-id="1" aria-label="Floor up">+</button></b></div>`;
function renderExploreBar(bar, chips) {
  const crew = state.tokens.filter(t => t.kind === 'crawler' && !t.dead), safeN = crew.filter(inSaferoom).length, f = state.fog;
  bar.querySelector('.pb-explore').innerHTML = `${state.hood && state.hood.name ? `<div class="ex-item"><span>Neighborhood</span><b>${esc(state.hood.name)}</b></div>` : ''}${floorCtl()}
    <div class="ex-item"><span>Collapse in</span><b class="gold">${fmtCollapse()}</b></div>
    <div class="ex-item"><span>Time passed</span><b>${fmtDur(state.time.elapsed)}</b></div>
    ${safeN ? `<div class="ex-safe" title="Saferoom rules (p. 22): no fighting — three strikes (frozen 100 seconds, frozen 1 hour, then stripped of all gear and teleported into a Mob nest). Rest to heal, open loot boxes, spend Stat points.">⛺ <b>In a saferoom</b> · rules apply</div>`
      : `<div class="ex-item"><span>Party</span><b>${crew.length} crawler${crew.length === 1 ? '' : 's'}</b></div>`}`;
  bar.querySelector('.pb-btns').innerHTML = IS_PLAYER ? '' : `<select class="sm" data-pbsel="pass" title="Let time pass"><option value="">Pass time</option><option value="600">+10 minutes</option><option value="3600">+1 hour</option><option value="21600">+6 hours</option></select>
    <select class="sm" data-pbsel="rest" title="Crawlers in a saferoom rest (p. 93)"><option value="">Rest</option><option value="short">Short rest · 2 h</option><option value="long">Long rest · 8 h</option><option value="day">Full day · 30 h</option></select>
    ${coverBtn()}<button class="sm" data-act="openPlayer" title="Open the Player window (TV view)">📺</button>`;
  const crewChips = safeN ? `<div class="pchip rules">No fighting: three strikes</div><div class="pchip rules">Rest to heal</div><div class="pchip rules">Open loot boxes</div><div class="pchip rules">Spend Stat points</div>`
    : crew.map(t => `<div class="pchip"><span class="dot" style="background:${esc(t.color)}"></span>${esc(t.name)}</div>`).join('');
  const bm = boardMode && boardMode.kind === 'paint' ? boardMode.brush : '';
  chips.innerHTML = (IS_PLAYER ? '' : hoodChip() + `<div class="pchip tools gm">Fog <button class="sm ${f.on ? 'pri' : ''}" data-act="fogToggle">${f.on ? 'On' : 'Off'}</button>
      <select class="sm" data-pbsel="fogr" title="Light radius around each crawler">${(state.mode === 'explore' ? [4, 6, 8, 10, 12, 16] : [2, 3, 4, 5, 6, 8]).map(n => `<option value="${n}" ${num(f.radius) === n ? 'selected' : ''}>Light ${n} sq</option>`).join('')}</select></div>
    <div class="pchip tools gm">Paint ${BRUSHES.map(([k, n]) => `<button class="sm ${bm === k ? 'pri' : ''}" data-act="brush" data-id="${k}">${n}</button>`).join('')}
      <select class="sm" data-pbsel="brush" title="Brush size">${[1, 3, 5].map(n => `<option value="${n}" ${brushSize === n ? 'selected' : ''}>${n}×${n}</option>`).join('')}</select></div>${buildChip()}`) + crewChips;
}
function renderPhaseBar() {
  if (!IS_PLAYER) return renderChrome();
  const bar = $('#phaseBar'), chips = $('#pbChips'), c = state.combat;
  if (!bar.dataset.built) {
    bar.innerHTML = `<div class="pb-mode"></div><div class="pb-combat"><div class="pb-round"></div><div class="pb-track"><div class="pb-hl"></div>${STEP_SHORT.map((n, i) => `<div class="pb-step" data-i="${i}">${i + 1}. ${n}</div>`).join('')}</div></div><div class="pb-explore"></div><div class="pb-btns"></div>`;
    bar.dataset.built = '2';
  }
  const ex = state.mode === 'explore';
  bar.classList.toggle('mode-explore', ex);
  bar.querySelector('.pb-mode').innerHTML = IS_PLAYER ? `<span class="pb-modelabel">${ex ? 'Exploring' : 'Combat'}</span>`
    : `<div class="seg" role="group" aria-label="Mode"><button data-act="setMode" data-id="explore" class="${ex ? 'on' : ''}">Explore</button><button data-act="setMode" data-id="combat" class="${ex ? '' : 'on'}">Combat</button></div>`;
  if (ex) return renderExploreBar(bar, chips);
  bar.classList.toggle('idle', !c.active || c.round === 0); bar.classList.toggle('nocombat', !c.active);
  bar.querySelector('.pb-round').innerHTML = `<span>${!c.active ? 'No combat' : c.setup ? 'Setting up' : c.round === 0 ? 'Surprise!' : `Round ${rShow()}${c.quiet ? ' · 🌙 No fight' : ''}`}</span>${IS_PLAYER ? '' : `<span class="floorTag" title="Floor (F) used in DCs and damage">F <button class="sm" data-act="floorAdj" data-id="-1" aria-label="Floor down">−</button>${F()}<button class="sm" data-act="floorAdj" data-id="1" aria-label="Floor up">+</button></span>`}`;
  bar.querySelector('.pb-hl').style.transform = `translateX(${(c.active && c.round > 0 ? c.step : 0) * 100}%)`;
  bar.querySelectorAll('.pb-step').forEach((el, i) => { el.classList.toggle('on', c.active && c.round > 0 && i === c.step); el.classList.toggle('done', c.active && c.round > 0 && i < c.step); });
  const allLocked = state.tokens.filter(t => t.kind === 'crawler' && !t.dead && t.dying == null).every(isLocked);
  const nextLabel = !c.active ? '' : c.round === 0 ? 'Begin round 1 ▸' : c.step === 4 ? 'Next round ▸' : `${STEP_SHORT[c.step + 1]} ▸`;
  bar.querySelector('.pb-btns').innerHTML = IS_PLAYER ? '' : !c.active
    ? `<button class="pri" data-act="startCombat">Start combat</button><button data-act="startSurprise">Surprise round</button>${coverBtn()}<button class="sm" data-act="openPlayer" title="Open the Player window (TV view)">📺</button>`
    : `<button class="pri" data-act="nextStep" title="Advance and run the next phase" ${c.step === 1 && allLocked ? 'style="background:#16a34a;border-color:#22c55e;color:#fff"' : ''}>${nextLabel}${c.step === 1 && allLocked ? ' ✓' : ''}</button>
       <button class="sm" data-act="undo" title="Undo">↶</button><button class="sm" data-act="resetRound" title="Reset the board to its start state">⟲</button><button class="sm" data-act="endCombat">End</button>${coverBtn()}<button class="sm" data-act="openPlayer" title="Open the Player window (TV view)">📺</button>`;
  if (!c.active) { chips.innerHTML = IS_PLAYER ? '' : hoodChip() + buildChip(); return; }
  chips.innerHTML = hoodChip() + state.tokens.filter(t => t.kind === 'crawler').map(t => {
    const lk = c.step === 1 && !t.dead && t.dying == null && isLocked(t);
    return `<div class="pchip ${lk ? 'lock' : ''} ${IS_PLAYER ? '' : 'gm'}" ${IS_PLAYER || c.step !== 1 ? '' : `data-act="lockToggle" data-id="${t.id}" title="Lock in / unlock reactions"`}>
      <span class="dot" style="background:${esc(t.color)}"></span>${esc(t.name)}${t.dead ? ' ✕' : t.dying != null ? ` <span class="bad">Dying ${t.dying}</span>` : ''} ${actionDots(t)}${c.step === 1 && !t.dead && t.dying == null ? (lk ? ' <span class="ok">✓</span>' : ' <span class="muted">…</span>') : ''}</div>`;
  }).join('');
}

