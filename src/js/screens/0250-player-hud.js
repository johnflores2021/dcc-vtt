/* ---------- Player HUD ---------- */
function renderHud() {
  if (!IS_PLAYER) return;
  const c = state.combat;
  const chips = t => t.debuffs.length ? `<div>${t.debuffs.map(d => `<span class="chip" data-tip="d:${esc(d.name)}" style="padding-right:8px">${esc(d.name)}${d.stacks > 1 ? ' ×' + d.stacks : ''}</span>`).join('')}</div>` : '';
  const row = t => `<div class="hudRow"><div class="top">${artFor(t) ? `<span class="hudArt" style="background-image:url(${artFor(t)});background-size:${artZoom(t)}%"></span>` : `<span class="dot" style="background:${esc(t.color)}"></span>`}
      <span class="grow">${esc(t.name)}${t.dead ? ' <span class="bad">✕</span>' : t.dying != null ? ` <span class="bad">Dying ${t.dying}</span>` : ''}</span>
      ${t.petName ? `<span title="${esc(t.petName)}">${esc(t.petIcon || '🐾')}</span>` : ''}
      ${t.kind === 'crawler' && c.active ? actionDots(t) : ''}<span class="muted small">${pct(t)}%</span></div>
      ${t.kind === 'mob' ? solidBar(t.hb, t.hbSlots) : pipBar(t.hb, t.hbSlots)}${t.kind === 'crawler' && mpMax(t) ? '<div style="height:3px"></div>' + mpBar(t.mp, mpMax(t)) : ''}${chips(t)}</div>`;
  const vis = state.tokens.filter(t => !t.hidden && (t.kind === 'crawler' || inScene(t)));
  $('#hud').innerHTML = `
    <div class="sec"><h3>Floor ${F()} · collapse in</h3><div class="clockVal">${fmtCollapse()}</div>
      ${state.clock.note ? `<div class="muted">${esc(state.clock.note)}</div>` : ''}</div>
    ${c.active ? `<div class="sec"><h3>${c.round === 0 ? 'Surprise round' : 'Round ' + rShow()}</h3>
      <div style="font-weight:700;color:var(--accent)">${c.setup ? '0. Setup' : c.round === 0 ? 'Crawlers: 1 free Action' : (c.step + 1) + '. ' + STEPS[c.step][0]}</div></div>` : ''}
    <div class="sec"><h3>Mobs</h3>${mobRowsHUD(vis.filter(t => t.kind === 'mob'), row) || '<div class="muted">None</div>'}</div>
    <div class="sec"><h3>Crawlers</h3>${vis.filter(t => t.kind === 'crawler').map(row).join('') || '<div class="muted">None</div>'}</div>
    <button data-act="fit" style="width:100%">Fit map</button>`;
}


// v.0160 (GM request): on the player screen, defeated Mobs of the same type fold into one row (×N) to cut the clutter
function mobRowsHUD(mobs, row) {
  const live = mobs.filter(t => !t.dead), groups = new Map();
  for (const t of mobs.filter(t => t.dead)) { const k = String(t.name || '?').replace(/\s+\d+$/, ''); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(t); }
  const dead = [...groups].map(([name, ts]) => { const a = artFor(ts[0]);
    return `<div class="hudRow hudDead"><div class="top">${a ? `<span class="hudArt" style="background-image:url(${a});background-size:${artZoom(ts[0])}%"></span>` : `<span class="dot" style="background:${esc(ts[0].color)}"></span>`}
      <span class="grow">${esc(name)}${ts.length > 1 ? ` <b class="hudN">×${ts.length}</b>` : ''}</span><span class="bad small">✕ defeated</span></div></div>`; }).join('');
  return live.map(row).join('') + (dead ? `<div class="hudDeadH muted small">Defeated</div>${dead}` : '');
}
