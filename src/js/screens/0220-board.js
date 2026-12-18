/* ---------- v.0422 (GM request): tokens a smidge smaller so they sit inside their squares instead of hanging over the edges
   (the miniature base adds a rim and shadow below the disc). Centre stays on the square, so movement, reach and animations
   that work from the centre are unchanged. ---------- */
// The Game Show base art is painted 126% as wide as the token (1545-token-bases), so with it on the token shrinks more:
// .78 x 1.264 = 0.99 of a square. The plain drawn puck is only a little wider than the token.
const tokenFit = () => document.body.classList.contains('tokShow') ? .78 : .9;
/* ---------- Board ---------- */
function applyView() { $('#board').style.transform = `translate(${view.tx}px,${view.ty}px) scale(${view.s})`; }
const tokLayer = t => t.dead ? 0 : IS_DECK && typeof deckClaim === 'function' && t.id === deckClaim() ? 2 : 1;
function fitView() {
  const r = $('#wrap').getBoundingClientRect(), W = boardW(), H = boardH();
  if (!W || !H || !r.width) return;
  const top = IS_PLAYER ? 96 : 58; // room for the phase bar (TV) or the map toolbar (GM)
  view.s = Math.min(r.width / W, (r.height - top) / H) * 0.96;
  view.tx = (r.width - W * view.s) / 2; view.ty = top + (r.height - top - H * view.s) / 2; applyView();
}
function partyTokenHTML(c, m) {
  if (!exploringParty() || !state.party.set) return '';
  const cr = livingCrawlers(), z = c * 2, px = m.offX + state.party.x * c + c / 2 - z / 2, py = m.offY + state.party.y * c + c / 2 - z / 2, g = tokenGeom({ kind: 'mob' }, z), safe = partyInSaferoom();
  return `<div class="token party crawler ${safe ? 'safe' : ''}" data-party="1" style="left:${px}px;top:${py}px;width:${z}px;height:${z}px" title="The party — drag to travel (15 s per square)">
    <div class="disc" style="position:absolute;left:${z / 2 - g.rDisc}px;top:${z / 2 - g.rDisc}px;width:${2 * g.rDisc}px;height:${2 * g.rDisc}px;font-size:${Math.max(8, g.rDisc * 0.7)}px;background:conic-gradient(${cr.length ? cr.map((t, i) => `${esc(t.color)} ${i * 100 / cr.length}% ${(i + 1) * 100 / cr.length}%`).join(',') : '#44c7e8 0 100%'})"><b>${cr.length}</b></div>
    <div class="under"><div class="nm">Party (${cr.length})${safe ? ' · ⛺' : ''}</div></div></div>`;
}
function renderBoard() {
  const m = state.map, c = m.cell, W = boardW(), H = boardH();
  const board = $('#board');
  board.style.width = W + 'px'; board.style.height = H + 'px';
  board.style.background = mapImage ? 'transparent' : '#1b1e25';
  const img = $('#mapImg');
  if (mapImage) { if (img.src !== mapImage) img.src = mapImage; img.style.display = 'block'; img.style.width = m.width + 'px'; img.style.height = m.height + 'px'; }
  else { img.removeAttribute('src'); img.style.display = 'none'; }
  const g = $('#grid'), lc = hexToRgba(m.gridColor, 1);
  g.style.display = m.showGrid ? 'block' : 'none';
  g.style.width = W + 'px'; g.style.height = H + 'px'; g.style.opacity = m.gridOpacity;
  g.style.backgroundImage = `linear-gradient(to right, ${lc} 1px, transparent 1px), linear-gradient(to bottom, ${lc} 1px, transparent 1px)`;
  g.style.backgroundSize = `${c}px ${c}px`; g.style.backgroundPosition = `${m.offX}px ${m.offY}px`;
  renderProps();
  $('#objects').innerHTML = objectsHTML();

  const asParty = exploringParty() && state.party.set;
  patchTokens($('#tokens'), partyTokenHTML(c, m) + state.tokens.filter(t => !(IS_PLAYER && t.hidden) && inScene(t) && !(asParty && t.kind === 'crawler')).sort((a, b) => tokLayer(a) - tokLayer(b)) /* v.0274: the dead lie underneath; anyone standing on a body is drawn on top; on a deck, your own crawler is always on top (so you can grab it) */.map(t => {
    const D = t.size * c, d = D * tokenFit(), px = m.offX + t.x * c + (D - d) / 2, py = m.offY + t.y * c + (D - d) / 2 - d * .03; // v.0422: a bit smaller than the square, centred (nudged up for the base's rim)
    const cls = ['token', t.kind, isBoss(t) ? 'boss' : '', state.sel.attacker === t.id ? 'attacker' : '', state.sel.target === t.id ? 'target' : '',
                 t.hidden ? 'hiddenTok' : '', t.dead ? 'dead' : '', t.dying != null && !t.dead ? 'dying' : '',
                 state.fx && Date.now() - state.fx.t < 1200 && state.fx.ids.includes(t.id) ? 'hitfx' : '', state.dragId === t.id ? 'lifted' : '', t.walking ? 'walking' : '', t.dodgeAt && Date.now() - t.dodgeAt < 600 ? 'dodge' : ''].join(' ');
    const pet = t.petName ? `<span class="pet" title="${esc(t.petName)}">${esc(t.petIcon || '🐾')}</span>` : '';
    const dy = t.dying != null && !t.dead ? `<span class="dyingN" title="Dying: rounds left">${t.dying}</span>` : '';
    const db = t.debuffs.length ? `<span class="badges">${t.debuffs.slice(0, 3).map(x => `<i data-tip="d:${esc(x.name)}">${esc(abbr(x.name))}${x.stacks > 1 ? x.stacks : ''}</i>`).join('')}${t.debuffs.length > 3 ? `<i>+${t.debuffs.length - 3}</i>` : ''}</span>` : '';
    const tip = `${t.name}${t.debuffs.length ? ' · ' + t.debuffs.map(x => x.name + (x.stacks > 1 ? ' ×' + x.stacks : '')).join(', ') : ''}${t.petName ? ' · pet: ' + t.petName : ''}`;
    return `<div class="${cls}" data-id="${t.id}" style="left:${px}px;top:${py}px;width:${d}px;height:${d}px;--w:${puckWall(d)}px;--fx:${state.fx ? esc(state.fx.color) : '#fff'}${dodgeStyle(t)}${elevStyle(t)}" title="${esc(tip)}">
      ${puckBase(t, d)}<div class="face">${t.dead ? '' : tokenRing(t, d, state.sel.attacker === t.id, state.sel.target === t.id)}
      <div class="disc" style="position:absolute;left:${d / 2 - tokenGeom(t, d).rDisc}px;top:${d / 2 - tokenGeom(t, d).rDisc}px;width:${2 * tokenGeom(t, d).rDisc}px;height:${2 * tokenGeom(t, d).rDisc}px;${artFor(t) && !crowdOn(t) ? `background:${esc(t.color)} url(${artFor(t)}) center/${puckZoom(t)}% no-repeat;border-color:${esc(t.color)}` : `background:${esc(t.color)}`};font-size:${Math.max(8, tokenGeom(t, d).rDisc * 0.62)}px">${crowdOn(t) ? crowdHTML(t, tokenGeom(t, d).rDisc) : artFor(t) ? '' : esc(initials(t.name))}${pet}${dy}${db}${crowdOn(t) ? `<span class="swarmN">×${swarmAlive(t)}</span>` : ''}</div>${statusBadge(t)}</div>
      <div class="under"><div class="nm">${esc(t.name)}</div></div>${tokNumHTML(t, d)}${elevBadge(t)}
    </div>`;
  }).join('') + (state.drops || []).map(dp => {
    const z = Math.max(16, c * 0.5), px = m.offX + dp.x * c + c - z * 0.9, py = m.offY + dp.y * c + c - z * 0.9;
    return `<div class="drop${Date.now() - dp.t < 3500 ? ' fresh' : ''}" data-drop="${dp.id}" style="left:${px}px;top:${py}px;width:${z}px;height:${z}px;font-size:${z * 0.62}px" title="${esc(dp.item.name)} — on the ground">${dropIcon(dp.item)}</div>`;
  }).join(''));

  renderFog();
  const svg = $('#overlay'); svg.setAttribute('width', W); svg.setAttribute('height', H);
  { let gl = $('#glowLayer'); if (!gl) { gl = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); gl.id = 'glowLayer'; $('#fog').before(gl); } // v.0432: light glow under the fog
    gl.setAttribute('width', W); gl.setAttribute('height', H); const gh = lightGlowSVG() + safeSVG(); if (gl.dataset.h !== gh) { gl.innerHTML = gh; gl.dataset.h = gh; } }
  checkAnnounce();
  let s = geomSVG() + rulerSVG() + ((!IS_PLAYER || (state.combat.active && state.combat.step >= 1)) ? declsSVG() : '');
  s += moveRingsSVG();
  const a = tok(state.sel.attacker), b = tok(state.sel.target);
  const ctr = t => ({ x: m.offX + (t.x + t.size / 2) * c, y: m.offY + (t.y + t.size / 2) * c });
  const visible = t => t && !(IS_PLAYER && t.hidden) && !t.dead && inScene(t); // v.0438 (GM report: a dotted line ran from Alyssa to a dead Mob in another room): no line to the dead or to another scene
  const ringFt = !a ? 0 : state.sel.ring === 'move' ? a.move : state.sel.ring === 'custom' ? num(state.sel.ringFt) : num(state.sel.ring);
  if (visible(a) && ringFt > 0) {
    const p = ctr(a), r = (ringFt / 5) * c + (a.size * c) / 2;
    s += `<circle cx="${p.x}" cy="${p.y}" r="${r}" fill="rgba(74,222,128,.08)" stroke="#4ade80" stroke-width="2" stroke-dasharray="6 5"/>`;
  }
  if (visible(a) && visible(b)) {
    const p = ctr(a), q = ctr(b), mx = (p.x + q.x) / 2, my = (p.y + q.y) / 2, ft = distFt(a, b);
    s += `<line x1="${p.x}" y1="${p.y}" x2="${q.x}" y2="${q.y}" stroke="#fff" stroke-width="2.5" stroke-dasharray="8 6" opacity=".9"/>`;
    s += `<rect x="${mx - 30}" y="${my - 12}" width="60" height="22" rx="6" fill="#111" stroke="#f43f5e"/>`;
    s += `<text x="${mx}" y="${my + 4}" fill="#fff" font-size="13" font-weight="700" text-anchor="middle" font-family="system-ui">${ft} ft</text>`;
  }
  svg.innerHTML = s;
  renderRollOverlay(); rollFlare(); setBanner(); renderPhaseBar(); renderCelebrate(); renderCover(); renderDarkness(); renderMoveLayers(); renderMinimap(); fxSync();
  if (state.fx && Date.now() - state.fx.t < 1200) { clearTimeout(renderBoard.fxT); renderBoard.fxT = setTimeout(renderBoard, 1250); }
  $('#hint').textContent = state.tokens.length || !IS_PLAYER ? '' : 'Waiting for the GM…'; // v.0109: no setup message floating over the GM's board (the TV still says it's waiting)
  applyView();
}

// v.0111 (bug note from the table): left-dragging on the map picture started the browser's own image drag (a ghost copy of the
// map that snapped back) instead of panning. Pictures on the board can't be dragged out by the browser any more.
document.addEventListener('dragstart', e => { if (e.target && e.target.closest && e.target.closest('#wrap')) e.preventDefault(); });
document.head.insertAdjacentHTML('beforeend', '<style>#wrap img{-webkit-user-drag:none;user-select:none;-webkit-user-select:none}</style>');
