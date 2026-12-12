/* ---------- v.0298 (GM rulings): caught in a crawler's blast, and picking the bounce ----------
   1. Evade outside the Evade window. Crawlers only roll Evade on their own in Step 2 (React). When a crawler's own blast
      (thrown explosive or area Spell, in Step 4 or out of a fight) catches another crawler, or the thrower, the damage
      waits on them: each one chooses 🛡️ Evade (1 Action: d20 + Dex Mod vs the attack's total, a success halves it) or Take it.
      Crawlers with no Action left, or a Debuff that stops Evading, just take it (no prompt). Out of a fight it costs nothing.
      Shown as: the caught crawler's deck gets a card at the bottom (what hit them, how much, their Evade bonus, the two
      buttons). The GM gets a small floating card listing everyone still deciding, with the same buttons to decide for them.
      Mobs caught in it take theirs straight away. Anything still undecided when the round moves on lands in full.
   2. Picking the bounce (Throwing R10, p. 200). When a throw misses, instead of the d8 the thrower gets a compass: eight
      arrows, each showing how far it lands that way (walls stop it). Tap one to preview where it lands (blast and splash on
      the map, who'd be caught), then 💣 Land it there. The GM can choose for them from the same card. */
function areaCanDodge(o) {
  if (!o || o.kind !== 'crawler' || o.dead || o.dying != null) return false;
  const c = state.combat; if (!(c.active && !c.quiet && c.round > 0)) return true;
  return num(o.actions) >= 1 && !debuffBlock(o, 'evade');
}
const areaInFight = () => { const c = state.combat; return !!(c.active && !c.quiet && c.round > 0); };
function areaHoldStart(h) {
  state.areaHolds = (state.areaHolds || []).concat([{ id: uid(), free: !areaInFight(), round: state.combat.round, ...h, hits: h.hits.map(x => ({ ...x, done: null })) }]);
  log(`⏳ ${h.hits.map(x => (tok(x.id) || {}).name).join(', ')} can Evade ${h.label} (${areaInFight() ? '1 Action' : 'free out of a fight'}) or take it.`);
}
function areaChoose(holdId, cid, choice) {
  const h = (state.areaHolds || []).find(x => x.id === holdId), x = h && h.hits.find(y => y.id === cid && !y.done), o = tok(cid);
  if (!x || !o) return 'That was already settled.';
  let amt = x.amt, ev = '';
  if (choice === 'evade') {
    if (!h.free) { if (!areaCanDodge(o)) return `${o.name} has no Action left to Evade.`; o.actions = num(o.actions) - 1; }
    const v = crawlerEvadeVs(o, num(h.dc)); ev = ` · 🛡️ Evade ${v.total} vs ${h.dc}: ${v.ok ? 'half' : 'no luck'}`; if (v.ok) amt = Math.floor(amt / 2);
    try { floatText(o, v.ok ? '🛡️ half!' : '🛡️ missed', v.ok ? '#6ee7b7' : '#fca5a5'); } catch (e) {}
    deckNote(o, v.ok ? `🛡️ You dove clear: ${amt} instead of ${x.amt}.` : `🛡️ Not fast enough (${v.total} vs ${h.dc}).`);
  }
  log((amt ? applyDamage(o, amt, { type: h.type, aoe: true }) : `${o.name} takes no damage.`) + (x.zone === 'half' ? ' (Splash: half)' : '') + ev + ` · from ${h.label}`);
  x.done = choice;
  if (h.hits.every(y => y.done)) state.areaHolds = state.areaHolds.filter(y => y !== h);
  return '';
}
function areaSettleAll() { for (const h of (state.areaHolds || []).slice()) for (const x of h.hits) if (!x.done) areaChoose(h.id, x.id, 'take'); }
newRoundState = (orig => function () { try { areaSettleAll(); } catch (e) {} return orig.apply(this, arguments); })(newRoundState);
const areaMine = cid => (state.areaHolds || []).filter(h => !(h.at > Date.now())).flatMap(h => h.hits.filter(x => !x.done && (!cid || x.id === cid)).map(x => ({ h, x })));
const areaEvBonus = o => { const w = (o.debuffs || []).some(d => d.name === 'Woozy'); const n = (w ? 0 : statMod(st(o, 'dex'))) + gearMod(o, 'evade'); return (n >= 0 ? '+' : '') + n; };
function areaRowHTML({ h, x }, o, gm) {
  const can = h.free || areaCanDodge(o);
  return `<div class="adRow"><div class="grow"><b>${gm ? esc(o.name) + ': ' : ''}${x.amt} ${esc(h.type)}</b> <span class="muted small">from ${esc(h.label)}${x.zone === 'half' ? ' (splash)' : ''} · Evade ${areaEvBonus(o)} vs ${h.dc}</span></div>
    <button class="sm pri" data-adc="evade" data-h="${h.id}" data-c="${o.id}" ${can ? '' : 'disabled'}>🛡️ Evade${h.free ? '' : ' (1 Action)'}</button><button class="sm" data-adc="take" data-h="${h.id}" data-c="${o.id}">Take it</button></div>`;
}

// ===== 2. the bounce compass =====
const BOUNCE_GRID = [7, 0, 1, 6, -1, 2, 5, 4, 3], BOUNCE_ARROWS = ['↑', '↗', '→', '↘', '↓', '↙', '←', '↖'];
let bounceSel = null; // { id, di } on this screen only
function bounceLand(sc, di) {
  const [dx, dy] = EXP_DIRS[di], { cols, rows } = gridDims(); let at = { x: sc.x, y: sc.y };
  for (let i = 0; i < sc.n; i++) { const nx = at.x + dx, ny = at.y + dy; if (nx < 0 || ny < 0 || nx >= cols || ny >= rows || anyCross(moveWalls(), at.x + .5, at.y + .5, nx + .5, ny + .5)) break; at = { x: nx, y: ny }; }
  return at;
}
function bouncePick(id, di) {
  const sc = state.expScatter; if (!sc || sc.id !== id) return 'That throw already landed.';
  const t = tok(sc.cid); delete state.expScatter; if (!t) return '';
  const at = bounceLand(sc, di), ft = Math.max(Math.abs(at.x - sc.x), Math.abs(at.y - sc.y)) * 5;
  log(`🧨 ${t.name} steers the bounce ${EXP_DIR_NAMES[di]} (Throwing R10): ${t.name}'s ${sc.name} lands ${ft} ft off.`);
  expBoom(t, at, sc.e, sc.dc, sc.name, { x: sc.x, y: sc.y }); return '';
}
function bounceHTML(sc, gm) {
  const t = tok(sc.cid), sel = bounceSel && bounceSel.id === sc.id ? bounceSel.di : null;
  const cells = BOUNCE_GRID.map(di => { if (di < 0) return `<div class="bcC">🎯<small>${sc.miss} ft</small></div>`;
    const at = bounceLand(sc, di), ft = Math.max(Math.abs(at.x - sc.x), Math.abs(at.y - sc.y)) * 5;
    return `<button class="bcB ${sel === di ? 'on' : ''}" data-bcsel="${di}" title="${EXP_DIR_NAMES[di]}: lands ${ft} ft off">${BOUNCE_ARROWS[di]}<small>${ft} ft</small></button>`; }).join('');
  let who = '';
  if (sel != null) { const c = expCaught(bounceLand(sc, sel), sc.e), m = c.filter(z => z.o.kind === 'mob').length, cr = c.filter(z => z.o.kind === 'crawler');
    who = c.length ? `catches ${[m ? `${m} Mob${m > 1 ? 's' : ''}` : '', cr.map(z => z.o.id === sc.cid ? (gm ? t.name : 'you') : z.o.name).join(', ')].filter(Boolean).join(' and ')}` : 'nobody in the blast'; }
  return `<div class="bcH"><b>🎯 ${gm ? esc(t ? t.name : '') + ' missed' : 'Missed'} by ${sc.miss} ft</b><span class="muted small">Throwing R10: ${gm ? 'they pick' : 'you pick'} which way the ${esc(sc.name)} bounces</span></div>
    <div class="bcRow"><div class="bcGrid">${cells}</div><div class="bcSide"><span class="small ${sel != null && expCaught(bounceLand(sc, sel), sc.e).some(z => z.o.kind === 'crawler') ? 'warn' : ''}">${sel == null ? 'Tap an arrow to see where it lands.' : esc(who)}</span>
    <button class="pri" data-bcgo="1" ${sel == null ? 'disabled' : ''}>💣 Land it there</button></div></div>`;
}

// ===== the cards: the deck (bottom) and the GM (floating) =====
function adSync(el, id, h) {
  if (!h) { if (el) el.remove(); return null; }
  if (!el) { el = document.createElement('div'); el.id = id; document.body.appendChild(el); }
  if (el.__h !== h) { el.innerHTML = h; el.__h = h; } return el;
}
function renderAreaCards() {
  const wait = (state.areaHolds || []).map(h => num(h.at) - Date.now()).filter(n => n > 0); if (wait.length) { clearTimeout(renderAreaCards._w); renderAreaCards._w = setTimeout(() => renderAreaCards(), Math.min(...wait) + 20); }
  if (IS_DECK) {
    const t = tok(deckClaim()), sc = state.expScatter, mine = t ? areaMine(t.id) : [];
    const h = (sc && t && sc.cid === t.id ? `<div class="adCard bounce">${bounceHTML(sc, false)}</div>` : '') + (mine.length ? `<div class="adCard"><div class="bcH"><b>💥 You're caught in the blast</b><span class="muted small">${mine[0].h.free ? 'Evading is free out of a fight' : 'Spend an Action to Evade: a success halves it'}</span></div>${mine.map(z => areaRowHTML(z, t, false)).join('')}<div class="muted small">Actions left: ${t.actions}</div></div>` : '');
    const el = adSync(document.getElementById('dkAreaPop'), 'dkAreaPop', h); if (el) el.querySelectorAll('.adCard').forEach(rxGlow);
  } else if (!IS_PLAYER) {
    const sc = state.expScatter, all = areaMine();
    const h = (sc ? `<div class="adCard bounce">${bounceHTML(sc, true)}</div>` : '') + (all.length ? `<div class="adCard"><div class="bcH"><b>💥 Caught in a crawler's blast</b><span class="muted small">waiting on ${all.length} · they choose on their deck, or decide here</span></div>${all.map(z => areaRowHTML(z, tok(z.x.id), true)).join('')}</div>` : '');
    adSync(document.getElementById('gmAreaPop'), 'gmAreaPop', h);
  }
}
renderDeck = (orig => function () { const r = orig.apply(this, arguments); try { renderAreaCards(); } catch (e) { console.warn('area cards', e); } return r; })(renderDeck);
renderSide = (orig => function () { const r = orig.apply(this, arguments); try { renderAreaCards(); } catch (e) { console.warn('area cards', e); } return r; })(renderSide);
document.addEventListener('click', ev => {
  const b = ev.target.closest && ev.target.closest('[data-adc], [data-bcsel], [data-bcgo]'); if (!b || b.disabled) return;
  ev.stopImmediatePropagation(); ev.preventDefault();
  if (b.dataset.bcsel != null) { const sc = state.expScatter; if (sc) bounceSel = { id: sc.id, di: +b.dataset.bcsel }; renderAreaCards(); try { renderBoard(); } catch (e) {} return; }
  if (b.dataset.bcgo) { const sc = state.expScatter; if (!sc || !bounceSel || bounceSel.id !== sc.id) return; const di = bounceSel.di; bounceSel = null;
    if (IS_DECK) return dkSend('deckBounce', { id: sc.id, di }); let why = ''; mutate(() => { why = bouncePick(sc.id, di); if (why) return false; }); if (why) toast(why); return; }
  const { adc, h, c } = b.dataset;
  if (IS_DECK) return dkSend('deckAreaChoice', { holdId: h, choice: adc });
  let why = ''; mutate(() => { why = areaChoose(h, c, adc); if (why) return false; }); if (why) toast(why);
}, true);
handleRequest = (orig => function (m) {
  if (m && (m.kind === 'deckAreaChoice' || m.kind === 'deckBounce')) {
    const t = deckClaimOK(m); if (!t) return; let why = '';
    mutate(() => { why = m.kind === 'deckBounce' ? (state.expScatter && state.expScatter.cid === t.id ? bouncePick(m.id, Math.max(0, Math.min(7, num(m.di)))) : 'Not your throw.') : areaChoose(m.holdId, t.id, m.choice === 'evade' ? 'evade' : 'take'); if (why) return false; });
    if (why) { deckNote(t, why); commit(); } return;
  }
  return orig(m);
})(handleRequest);
renderBoard = (orig => function () {
  const r = orig.apply(this, arguments);
  try { const sc = state.expScatter, svg = document.getElementById('overlay');
    if (sc && svg) { const m = state.map, c = m.cell;
      svg.insertAdjacentHTML('beforeend', `<rect x="${m.offX + sc.x * c}" y="${m.offY + sc.y * c}" width="${c}" height="${c}" fill="none" stroke="#e2e8f0" stroke-width="2" stroke-dasharray="3 4"/>`);
      if (bounceSel && bounceSel.id === sc.id) svg.insertAdjacentHTML('beforeend', expAreaSVG(bounceLand(sc, bounceSel.di), sc.e, true, false)); } } catch (e) {}
  return r;
})(renderBoard);
document.head.insertAdjacentHTML('beforeend', `<style>
  #dkAreaPop { position: fixed; left: 8px; right: 8px; bottom: 8px; z-index: 75; display: flex; flex-direction: column; gap: 8px; align-items: center }
  #gmAreaPop { position: fixed; right: 16px; top: 150px; z-index: 61; width: 400px; max-width: calc(100vw - 24px); display: flex; flex-direction: column; gap: 8px }
  #dkAreaPop .adCard, #gmAreaPop .adCard { width: 100%; max-width: 520px; padding: 10px 12px; border-radius: 14px; background: rgba(12,16,26,.97); border: 1px solid rgba(249,115,22,.7); box-shadow: 0 8px 30px rgba(0,0,0,.6) }
  .adCard .bcH { display: flex; flex-direction: column; gap: 2px; margin-bottom: 6px } .adCard .bcH b { color: #fdba74 }
  .adCard .adRow { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; padding: 5px 0; border-top: 1px dashed rgba(148,163,184,.2) }
  #dkAreaPop .adRow button { min-height: 40px }
  .adCard .bcRow { display: flex; gap: 12px; align-items: center } .adCard .bcSide { display: flex; flex-direction: column; gap: 8px; flex: 1 }
  .adCard .bcGrid { display: grid; grid-template-columns: repeat(3, 52px); gap: 4px }
  .adCard .bcB, .adCard .bcC { height: 52px; display: flex; flex-direction: column; align-items: center; justify-content: center; font-size: 20px; line-height: 1; border-radius: 10px }
  .adCard .bcB small, .adCard .bcC small { font-size: 10px; color: #94a3b8; margin-top: 2px } .adCard .bcC { color: #e2e8f0 }
  .adCard .bcB.on { background: rgba(249,115,22,.3); border-color: #f97316 } .adCard .warn { color: #fcd34d }
</style>`);
