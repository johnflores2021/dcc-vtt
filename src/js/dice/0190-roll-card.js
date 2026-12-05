/* ---------- Roll card (GM sees DC + margin; players see die, total and tier only) ---------- */
function rollCardHTML(r, gm) {
  if (!r) return '';
  if (r.batch) {
    const c = tok(r.crawlerId), recs = (r.items || []).map(k => { const e = state.evades[k] || (r.view || {})[k]; return e ? { ...e, key: k } : null; }).filter(Boolean);
    return `<div class="rc-head"><b>${esc(c ? c.name : '?')}</b> · Evade ×${recs.length}${r.mode === 'dis' ? ' <span class="muted">(Disadvantage)</span>' : ''}</div>` +
      recs.map(e => `<div class="rc-dice" style="justify-content:space-between;gap:10px;margin:3px 0"><span class="small" style="text-align:left">${esc(e.label)}</span>
        <span>${e.dice.map((d, i) => favDieWrap(`<span class="die ${e.dice.length === 1 || (d === e.nat && e.dice.indexOf(e.nat) === i) ? 'kept' : ''} ${favKeep(r, (r.items || []).indexOf(e.key || '') , i, e)}" style="font-size:17px;min-width:30px">${d}</span>`, favEvadeBtn(r, e, i, gm))).join('')}
        <span class="muted">${e.mod >= 0 ? '+' : '−'}${Math.abs(e.mod)}</span> <b>= ${e.total}</b>${e.rerolled ? ' ★' : ''}</span>
        <span class="small ${!gm && r.sealed ? 'flag' : SUCCESS_TIERS.includes(e.tier) ? 'ok' : 'bad'}" style="min-width:96px;text-align:right">${!gm && r.sealed ? 'Locked in' : esc(e.tier)}${gm ? ` <span class="muted">DC ${e.dc}</span>` : ''}</span></div>`).join('') +
      (r.sealed ? `<div class="muted small">${gm ? 'Locked in — players see results in Phase 3' : 'Results revealed in Phase 3'}</div>` : '');
  }
  const c = tok(r.crawlerId), name = c ? c.name : '?';
  const dice = r.dice.map((d, i) => favDieWrap(`<span class="die ${r.dice.length === 1 || d === r.kept && r.dice.indexOf(r.kept) === i ? 'kept' : ''} ${r.rerollPick && r.rerollPick.slot !== i ? 'keepShown' : ''}">${d}</span>`, favRollBtn(r, i, gm))).join('');
  // v.0132: the numbers added to the d20, each with what it is (Dex, Rank, Gear, Intervene …)
  const kind = { attack: 'Attack', check: 'Check', evade: 'Evade', save: 'Save' }[r.kind] || 'Roll';
  let h = `<div class="rc-head"><span class="rc-kind">${kind}</span><span class="rc-who" style="--cc:${esc((c && c.color) || '#f4b940')}"><b>${esc(name)}</b></span><span class="rc-what">${esc(r.label)}</span>${r.mode !== 'normal' ? `<span class="rc-mode ${r.mode}">${r.mode === 'adv' ? '▲ Advantage' : '▼ Disadvantage'}</span>` : ''}</div>
    <div class="rc-dice">${dice}${rollPartsHTML(r)}<span class="rc-eq">=</span><span class="rc-total ${rollPlateTone(r)}"><i>Total</i><b>${r.total}</b></span></div>`;
  const notes = (r.notes || []).filter(Boolean); if (notes.length) h += `<div class="rc-notes">${notes.map(n => `<span>${esc(n)}</span>`).join('')}</div>`;
  if (r.rerolled) { const p = r.rerollPick; h += `<div class="muted small rc-rr">★ AI Favor reroll${p && p.was != null && !spinActive(r) ? `: ${p.was} → ${p.now}${p.was === p.now ? ' (same number)' : ''}` : ' used'}</div>`; }
  h += r.revealed ? `<div class="rc-tier ${SUCCESS_TIERS.includes(r.tier) ? 'ok' : r.tier === 'Near Miss' ? 'near' : 'bad'}">${r.tier}</div>`
                  : `<div class="muted" style="margin-top:4px">Result pending…</div>`;
  if (r.mishapDone && r.mishapDone !== 'none (GM)') h += `<div class="small bad" style="margin-top:4px">Mishap: ${esc(r.mishapDone)}</div>`;
  if (!gm && r.sealed) h = h.replace(/<div class="rc-tier[^]*?<\/div>/, '<div class="rc-tier near">Locked in</div><div class="muted small">Result revealed in Phase 3</div>');
  if (gm && r.sealed) h += `<div class="small flag">Locked in — players see this in Phase 3</div>`;
  if (gm) h += `<div class="rc-gm">GM · DC ${r.dc} · margin ${r.total - r.dc >= 0 ? '+' : ''}${r.total - r.dc}</div>`;
  if (gm && r.hints && r.hints.length) h += `<div class="small flag">Check Debuffs: ${r.hints.map(esc).join(', ')}</div>`;
  return h;
}
function renderCover() {
  const cv = state.cover || {}, el = $('#cover'), pill = $('#gmCoverPill');
  if (!IS_PLAYER) { pill.classList.toggle('on', !!cv.on); pill.textContent = 'TV is covered — players see "' + (cv.title || '') + '"'; return; }
  if (!cv.on) {
    if (el.classList.contains('on')) { el.classList.remove('on'); el.classList.add('leaving'); clearTimeout(renderCover.t); renderCover.t = setTimeout(() => el.classList.remove('leaving'), 950); }
    return;
  }
  el.classList.remove('leaving'); el.classList.add('on');
  const crew = state.tokens.filter(t => t.kind === 'crawler' && !t.dead);
  const hints = [];
  if (cv.hint !== 'none' && cv.dots) hints.push(`<span class="cv-hint dots"><i></i>${cv.dots} red dot${cv.dots === 1 ? '' : 's'} on the minimap</span>`);
  if (cv.hint === 'threat' && cv.threat) hints.push(`<span class="cv-hint threat">${esc(cv.threat)}</span>`);
  const clock = state.clock && num(state.clock.value) > 0 ? fmtCollapse() : '';
  const html = `<div class="cv-top"><span>Floor ${esc(state.floor)}</span>${clock ? `<span>Collapse in <b>${clock}</b></span>` : '<span></span>'}</div>
    <div class="cv-card"><div class="cv-from">New notification from the System AI</div><div class="cv-title">${esc(cv.title || 'Combat incoming')}</div>
      ${cv.sub ? `<div class="cv-sub">${esc(cv.sub)}</div>` : ''}${hints.length ? `<div class="cv-hints">${hints.join('')}</div>` : ''}</div>
    <div class="cv-crew">${crew.map(t => `<div class="cv-c ${cv.ready[t.id] ? 'ready' : ''}"><div class="n"><span class="dot" style="background:${esc(t.color)}"></span>${esc(t.name)}</div>
      ${pipBar(t.hb, t.hbSlots)}<div class="st">${cv.ready[t.id] ? 'Ready' : 'Getting ready'}</div></div>`).join('')}</div>`;
  if (el.innerHTML !== html) el.innerHTML = html;
}
function renderCelebrate() {
  const cb = state.celebrate; if (!cb || cb.id === renderCelebrate.last || Date.now() - cb.t > 8000) return;
  renderCelebrate.last = cb.id;
  const f = $('#celebFlash'), b = $('#celebBanner');
  [f, b].forEach(el => { el.style.setProperty('--cc', cb.color || '#ffd166'); el.classList.remove('on'); void el.offsetWidth; el.classList.add('on'); });
  b.innerHTML = `<div class="ct">${esc(cb.title)}</div>${(cb.lines || []).map(l => `<div class="cl">${esc(l)}</div>`).join('')}`;
}
function renderRollOverlay() {
  const el = $('#rollCard'); const r = state.roll;
  el.style.display = r ? 'block' : 'none'; el.innerHTML = r ? rollCardHTML(r, !IS_PLAYER) : '';
}

