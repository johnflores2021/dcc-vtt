/* ---------- Look for Clues, Help, Skip animations, the Rule of Three, the minimap (Core Rulebook p. 17, 64, 85, 95) ---------- */
// Look for Clues (p. 85): a Make a Check Action in a Boss fight. Unopposed Perception, Investigation or similar.
// Success = a clue from the GM; Amazing or better = more clues. The GM may instead give each crawler Advantage on their next Attack or Evade.
const CLUE_SKILLS = ['Perception', 'Investigation', 'Lore', 'Tracking'];
const bossHere = () => state.tokens.some(t => isBoss(t) && !t.dead && inScene(t));
function doClues(t, skill, focus) {
  if (!state.combat.active || !actPhase()) { toast('Look for Clues is a combat Action: use it in Step 4 (Act).'); return false; }
  if (!bossHere()) { toast('Look for Clues only works on Bosses (not regular Mobs) or a Boss fight\'s surroundings.'); return false; }
  if (!canReact(t)) { toast(`${t.name} can't act.`); return false; }
  if (state.roll && !state.roll.revealed) { toast('Finish the open roll first.'); return false; }
  if (!spendAction(t, 'Look for Clues')) return false;
  skill = skill || 'Perception'; const d = skillDef(skill), rank = rankOf(t, skill), sk = statKey((d && d.mod) || 'Int') || 'int', sm = statMod(st(t, sk));
  const err = startRoll({ crawlerId: t.id, label: `Look for Clues (${skill})`, kind: 'check', dc: 10 + 2 * F(), mod: rank + sm, modText: `${sk.toUpperCase()} +${sm} · Rank ${rank}${rank ? '' : ' (untrained)'}${focus ? ' · focus: ' + focus : ''}`, modes: rank ? [] : ['dis'], ctx: { clues: focus || 'the Boss' } });
  if (err) { toast(err); return false; }
}
function applyClues(r) {
  if (!r || !r.revealed || !r.ctx || !r.ctx.clues || r.ctx.cluesDone) return;
  const n = tierDegrees(r.tier); if (!n) return; r.ctx.cluesDone = true;
  const t = tok(r.crawlerId); state.clueOffers = state.clueOffers || [];
  state.clueOffers.push({ id: uid(), by: r.crawlerId, focus: r.ctx.clues, extra: n >= 2, tier: r.tier });
  log(`🔎 ${t ? t.name : 'A crawler'} finds ${n >= 2 ? 'clues' : 'a clue'} about ${r.ctx.clues} (${r.tier}). GM: share it, or give the party Advantage.`);
}
function cluesHTML() {
  const os = state.clueOffers || []; if (!os.length) return '';
  return `<div class="sec" style="border-color:#7a5f1c"><h3>🔎 Clues to give</h3>${os.map(o => `<div class="clueBox"><div class="small"><b>${esc((tok(o.by) || {}).name || '?')}</b> looked at <b>${esc(o.focus)}</b>: ${o.extra ? '<b>Amazing</b>, give more than one clue' : 'one clue'}.</div>
    <div class="row"><input class="grow" data-clue="${o.id}" placeholder="e.g. Its left flank is unarmored; it's weak to Fire"><button class="sm pri" data-act="clueSay" data-id="${o.id}">Tell the party</button></div>
    <div class="row small"><span class="muted grow">Or, the book's fallback:</span><button class="sm" data-act="clueAdv" data-id="${o.id}|attack">Party: Advantage on next Attack</button><button class="sm" data-act="clueAdv" data-id="${o.id}|evade">…on next Evade</button></div></div>`).join('')}</div>`;
}
startRoll = (orig => function (opts) { // Advantage on the next Attack (from a clue)
  const c = tok(opts && opts.crawlerId);
  if (c && opts.kind === 'attack' && c.advNext === 'attack') { delete c.advNext; return orig({ ...opts, modes: [...(opts.modes || []), 'adv'], modText: [opts.modText, 'clue: Advantage'].filter(Boolean).join(' · ') }); }
  return orig(opts);
})(startRoll);
revealRoll = (orig => function () { const res = orig(); applyClues(state.roll); return res; })(revealRoll);
interveneRoll = (orig => function (h) { const res = orig(h); applyClues(state.roll); return res; })(interveneRoll);

// Help (p. 64): outside combat, before the roll, an ally adds 1d2 (no Ranks in the Skill) or 1d6 (with Ranks)
function applyHelp(c, label) {
  const r = state.roll; if (!r || state.combat.active || !(ck.helpers || []).length) return;
  const skill = String(label || '').replace(/\s*\(.*$/, ''), parts = [];
  for (const id of ck.helpers) { const h = tok(id); if (!h || h.id === c.id || h.dead || h.dying != null) continue;
    const ranked = rankOf(h, skill) > 0, v = 1 + Math.floor(Math.random() * (ranked ? 6 : 2));
    r.total += v; r.mod += v; parts.push(`${h.name} +${v} (${ranked ? '1d6' : '1d2'})`); }
  if (parts.length) { r.modText = [r.modText, 'Help: ' + parts.join(', ')].filter(Boolean).join(' · '); log(`Help: ${parts.join(', ')} → ${r.total}`); }
  ck.helpers = [];
}
function helpRowHTML() {
  if (state.combat.active) return '';
  const crew = state.tokens.filter(t => t.kind === 'crawler' && !t.dead && t.id !== ck.who); if (!crew.length) return '';
  ck.helpers = (ck.helpers || []).filter(id => crew.some(t => t.id === id));
  return `<div class="row small"><span class="muted">Help (before the roll):</span>${crew.map(t => `<button class="sm ${ck.helpers.includes(t.id) ? 'pri' : ''}" data-act="ckHelp" data-id="${t.id}" title="+1d2, or +1d6 if they have Ranks in this Skill">${esc(t.name.split(' ')[0])}</button>`).join('')}</div>`;
}

// Animations on/off (GM): off skips spell effects, trails and dodges, and moves tokens quickly
pushVfx = (orig => function (...a) { if (state.fxOff) return; return orig(...a); })(pushVfx);
function skipAnims() { FXI.length = 0; FX_TRAILS.length = 0; state.tokens.forEach(t => { delete t.dodgeAt; }); }

// The Rule of Three (p. 95): at most three External Buffs active; switch which three during a short or long rest
function extBuffsHTML(t) {
  const xs = t.extBuffs || [], on = xs.filter(x => x.active).length;
  return `<div class="sec"><h3>External Buffs <span class="muted small">${on}/3 active</span></h3>
    ${xs.map((x, i) => `<div class="row"><button class="sm ${x.active ? 'pri' : ''}" data-act="xbToggle" data-id="${t.id}|${i}" title="${x.active ? 'Active' : 'Inactive'}">${x.active ? '● on' : '○ off'}</button>
      <input class="grow" data-xb="${t.id}|${i}|name" value="${esc(x.name)}" placeholder="Buff (e.g. Damage Reflection)"><input class="grow" data-xb="${t.id}|${i}|note" value="${esc(x.note || '')}" placeholder="Trigger / effect">
      <button class="sm warn" data-act="xbDel" data-id="${t.id}|${i}">✕</button></div>`).join('') || '<div class="muted small">None. External Buffs kick in on a trigger (Damage Reflection, Safe Fall, Resistances…).</div>'}
    <div class="row"><button class="sm" data-act="xbAdd" data-id="${t.id}">+ External Buff</button><span class="muted small grow">Max three active (p. 95). Pick them at the start of the crawling day; swap during a rest.</span></div></div>`;
}
document.addEventListener('change', e => {
  const el = e.target;
  if (el.dataset.xb) { const [id, i, k] = el.dataset.xb.split('|'); mutate(() => { const t = tok(id), x = t && (t.extBuffs || [])[num(i)]; if (x) x[k] = el.value; }); }
  if (el.dataset.clue != null) clueText[el.dataset.clue] = el.value;
});
const clueText = {};

// The minimap (Table 1, p. 17): green self, blue crawlers, red hostiles, white NPCs, purple non-residents, orange pets,
// white-with-green-X minions, black X corpses, a cross for Elites, a star for important NPCs, a white square for stairs
const DOT_KINDS = [['', 'Auto'], ['hostile', '🔴 Hostile'], ['npc', '⚪ Non-hostile NPC'], ['tourist', '🟣 Non-resident (Hunter, tourist)'], ['pet', '🟠 Pet / familiar'], ['minion', '❎ Minion / mercenary'], ['important', '★ Important NPC'], ['god', '🌟 God']];
function dotOf(t, self) {
  if (t.dead) return { shape: 'x', color: '#0b0b0b', ring: '#e2e8f0' };
  if (t.pet && !t.dot) return { shape: 'dot', color: '#f97316' };
  const k = t.dot || (t.kind === 'crawler' ? 'crawler' : t.tier === 'NPC' || /npc/i.test(t.tier) ? 'npc' : 'hostile');
  if (k === 'crawler') return { shape: 'dot', color: t.id === self ? '#22c55e' : '#3b82f6' };
  const col = { hostile: '#ef4444', npc: '#f8fafc', tourist: '#a855f7', pet: '#f97316', minion: '#f8fafc', important: '#fde047', god: '#fde047' }[k] || '#ef4444';
  return { shape: k === 'important' || k === 'god' ? 'star' : t.tier === 'elite' && k === 'hostile' ? 'cross' : k === 'minion' ? 'minion' : 'dot', color: col, pulse: k === 'god' };
}
function drawMinimap(cv, self) {
  if (!cv) return; const full = gridDims(), zoom = IS_DECK && exploringParty() && state.party && state.party.set; // the deck zooms in on the party in Explore so a square can be tapped
  const cols = zoom ? Math.min(full.cols, 15) : full.cols, rows = zoom ? Math.min(full.rows, 15) : full.rows;
  const x0 = zoom ? clamp(state.party.x - Math.floor(cols / 2), 0, full.cols - cols) : 0, y0 = zoom ? clamp(state.party.y - Math.floor(rows / 2), 0, full.rows - rows) : 0;
  const BW = zoom ? 300 : 200, W = cv.width = BW, H = cv.height = Math.max(80, Math.round(BW * rows / Math.max(1, cols))), sx = W / cols, sy = H / rows, g = cv.getContext('2d');
  cv._view = { x0, y0, cols, rows };
  g.fillStyle = '#0a0f1a'; g.fillRect(0, 0, W, H);
  if (zoom) { g.strokeStyle = 'rgba(148,163,184,.12)'; g.lineWidth = 1; for (let i = 1; i < cols; i++) { g.beginPath(); g.moveTo(i * sx, 0); g.lineTo(i * sx, H); g.stroke(); } for (let j = 1; j < rows; j++) { g.beginPath(); g.moveTo(0, j * sy); g.lineTo(W, j * sy); g.stroke(); } }
  g.save(); g.translate(-x0 * sx, -y0 * sy);
  g.strokeStyle = 'rgba(148,163,184,.45)'; g.lineWidth = 1;
  const exSet = IS_PLAYER && state.fog && state.fog.on ? new Set(state.fog.explored || []) : null;
  if (exSet) { g.fillStyle = '#1a2436'; for (const k of exSet) { const [cx, cy] = String(k).split(',').map(Number); g.fillRect(cx * sx, cy * sy, sx + .5, sy + .5); } }
  for (const w of state.walls || []) { if (w[4] === 'open') continue; if (exSet && !exSet.has(CK(Math.floor((w[0] + w[2]) / 2), Math.floor((w[1] + w[3]) / 2)))) continue; g.beginPath(); g.moveTo(w[0] * sx, w[1] * sy); g.lineTo(w[2] * sx, w[3] * sy); g.stroke(); }
  if (state.mode === 'explore' && exploringParty && exploringParty() && state.party && state.party.set) { const x = (state.party.x + .5) * sx, y = (state.party.y + .5) * sy; g.fillStyle = '#22c55e'; g.beginPath(); g.arc(x, y, 4, 0, Math.PI * 2); g.fill(); }
  for (const o of state.objects || []) if (/stairs/i.test(`${o.cat} ${o.name} ${o.sub || ''}`) && !o.hidden) { g.strokeStyle = '#f8fafc'; g.lineWidth = 1.5; g.strokeRect((o.x + .5) * sx - 3.5, (o.y + .5) * sy - 3.5, 7, 7); }
  const now = Date.now();
  const folded = exploringParty() && state.party && state.party.set;
  for (const o of state.objects || []) if (o.enc && !o.enc.done && !o.hidden) { g.fillStyle = '#fbbf24'; g.font = `bold ${Math.max(8, Math.min(12, sy * 1.2))}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('?', (o.x + .5) * sx, (o.y + .5) * sy); }
  if (folded && state.moveProp) { const p = state.moveProp; g.strokeStyle = '#22d3ee'; g.setLineDash([3, 2]); g.lineWidth = 1.5; g.beginPath(); g.moveTo((state.party.x + .5) * sx, (state.party.y + .5) * sy); g.lineTo((p.x + .5) * sx, (p.y + .5) * sy); g.stroke(); g.setLineDash([]); g.beginPath(); g.arc((p.x + .5) * sx, (p.y + .5) * sy, 4.5, 0, Math.PI * 2); g.stroke(); }
  for (const t of state.tokens) {
    if (!inScene(t) || (IS_PLAYER && t.hidden) || (folded && t.kind === 'crawler')) continue;
    const x = (t.x + t.size / 2) * sx, y = (t.y + t.size / 2) * sy, d = dotOf(t, self), r = 3.2;
    g.save(); if (!IS_PLAYER && t.hidden) g.globalAlpha = .35;
    if (d.shape === 'x') { g.strokeStyle = '#e2e8f0'; g.lineWidth = 3; g.beginPath(); g.moveTo(x - r, y - r); g.lineTo(x + r, y + r); g.moveTo(x + r, y - r); g.lineTo(x - r, y + r); g.stroke(); g.strokeStyle = '#000'; g.lineWidth = 1.6; g.stroke(); }
    else if (d.shape === 'cross') { g.fillStyle = d.color; g.fillRect(x - 1.5, y - r - 1, 3, 2 * r + 2); g.fillRect(x - r - 1, y - 1.5, 2 * r + 2, 3); }
    else if (d.shape === 'star') { const R = r + 1.5 + (d.pulse ? Math.sin(now / 200) * 1.2 : 0); g.fillStyle = d.color; g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? R * .45 : R; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } g.fill(); }
    else { g.fillStyle = d.color; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); if (d.shape === 'minion') { g.strokeStyle = '#22c55e'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x - 2.4, y - 2.4); g.lineTo(x + 2.4, y + 2.4); g.moveTo(x + 2.4, y - 2.4); g.lineTo(x - 2.4, y + 2.4); g.stroke(); } }
    g.restore();
  }
  g.restore();
}
const minimapOn = () => { try { const v = localStorage.getItem('dccvtt.minimap' + (IS_PLAYER ? '.tv' : '')); return v == null ? (IS_PLAYER && !IS_DECK) : v === '1'; } catch (e) { return false; } };
function renderMinimap() {
  if (IS_DECK) return; let box = $('#minimap');
  if (!minimapOn()) { if (box) box.remove(); return; }
  if (!box) { box = document.createElement('div'); box.id = 'minimap'; box.innerHTML = '<div class="mm-h">MAP</div><canvas></canvas>'; ($('#wrap') || document.body).appendChild(box); }
  drawMinimap(box.querySelector('canvas'), null);
}

function polishAct(name, id) {
  switch (name) {
    case 'rxClues': return false;
    case 'clueSay': { const txt = String(clueText[id] || '').trim(); if (!txt) { toast('Type the clue first.'); return true; }
      mutate(() => { const o = (state.clueOffers || []).find(x => x.id === id); state.clueOffers = (state.clueOffers || []).filter(x => x !== o); log(`🔎 Clue (${o ? (tok(o.by) || {}).name : ''}): ${txt}`); celebrate('🔎 CLUE', [txt], '#22d3ee'); }); toast('Clue shared.'); return true; }
    case 'clueAdv': { const [oid, k] = id.split('|'); mutate(() => { state.clueOffers = (state.clueOffers || []).filter(x => x.id !== oid); state.tokens.filter(t => t.kind === 'crawler' && !t.dead).forEach(t => t.advNext = k); log(`🔎 Clue: every crawler gets Advantage on their next ${k === 'attack' ? 'Attack' : 'Evade'}.`); }); return true; }
    case 'ckHelp': ck.helpers = ck.helpers || []; ck.helpers = ck.helpers.includes(id) ? ck.helpers.filter(x => x !== id) : [...ck.helpers, id]; renderSide(); return true;
    case 'suspenseToggle': mutate(() => { state.suspenseOff = !state.suspenseOff; }); toast(state.suspenseOff ? 'Quick dice: rolls land at full speed.' : 'Dramatic dice: slow motion, the camera leans in, the room dims.'); renderChrome(); return true; // v.0066
    case 'diceToggle': mutate(() => { state.diceOff = !state.diceOff; }); toast(state.diceOff ? '3D dice off: rolls show their numbers right away.' : '3D dice on: every d20 is thrown across the screen.'); renderChrome(); return true; // v.0059
    case 'bcastToggle': mutate(() => { state.bcastOff = !state.bcastOff; }); toast(state.bcastOff ? 'TV broadcast overlay off.' : 'TV broadcast overlay on.'); renderChrome(); return true; // v.0065
    case 'camToggle': mutate(() => { state.camOff = !state.camOff; }); toast(state.camOff ? 'TV camera stays on the whole map.' : 'TV camera follows whoever is acting.'); renderChrome(); return true; // v.0065
    case 'tickToggle': mutate(() => { state.tickOff = !state.tickOff; }); toast(state.tickOff ? 'Button clicks off.' : 'Button clicks on (they follow Roll sounds too).'); renderChrome(); return true; // v.0064
    case 'sndPackToggle': mutate(() => { state.sndPackOff = !state.sndPackOff; }); toast(!state.sndPackOff ? 'Recorded sounds on: real hits, doors, dice and fanfares.' : 'Recorded sounds off: the built sounds are back.'); renderChrome(); return true; // v.0344
    case 'tokBaseToggle': mutate(() => { state.tokBaseOff = !state.tokBaseOff; }); toast(!state.tokBaseOff ? 'Game Show token bases on.' : 'Token bases back to the drawn pucks.'); renderChrome(); renderBoard(); return true; // v.0353
    case 'showToggle': mutate(() => { state.showOff = !state.showOff; }); toast(!state.showOff ? 'Game Show skin on.' : 'Game Show skin off.'); renderChrome(); return true; // v.0348
    case 'scrapToggle': mutate(() => { state.scrapOff = !state.scrapOff; }); toast(!state.scrapOff ? 'Scrapyard skin on: painted metal frames.' : 'Scrapyard skin off.'); renderChrome(); return true; // v.0333
    case 'skinToggle': mutate(() => { state.skinOff = !state.skinOff; }); toast(state.skinOff ? 'System AI skin off: the plain look is back.' : 'System AI skin on.'); renderChrome(); return true; // v.0063
    case 'fxToggle': mutate(() => { state.fxOff = !state.fxOff; if (state.fxOff) skipAnims(); }); toast(state.fxOff ? 'Animations off: effects skipped, tokens move quickly.' : 'Animations on.'); return true;
    case 'fxSkip': skipAnims(); renderBoard(); return true;
    case 'minimapToggle': try { localStorage.setItem('dccvtt.minimap', minimapOn() ? '0' : '1'); } catch (e) {} renderMinimap(); renderChrome && renderChrome(); return true;
    case 'xbAdd': mutate(() => { const t = tok(id); if (t) (t.extBuffs = t.extBuffs || []).push({ name: '', note: '', active: (t.extBuffs || []).filter(x => x.active).length < 3 }); }); return true;
    case 'xbDel': { const [tid, i] = id.split('|'); mutate(() => { const t = tok(tid); if (t) t.extBuffs.splice(num(i), 1); }); return true; }
    case 'xbToggle': { const [tid, i] = id.split('|'), t = tok(tid), x = t && t.extBuffs[num(i)]; if (!x) return true;
      if (!x.active && t.extBuffs.filter(q => q.active).length >= 3) { toast('The Rule of Three: only three External Buffs can be active. Turn one off first (during a rest).'); return true; }
      mutate(() => { x.active = !x.active; }); return true; }
  }
  return false;
}

renderDeck = (orig => function () { orig(); const cv = $('#deckMap'); if (cv) drawMinimap(cv, deckClaim()); })(renderDeck);

