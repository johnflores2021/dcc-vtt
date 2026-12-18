/* ---------- Derived values (rules) ---------- */
const F = () => Math.max(1, num(state.floor, 1));
const tok = id => state.tokens.find(t => t.id === id);
const isBoss = t => t.kind === 'mob' && BOSS_TIERS[t.tier];
const slotValue = t => t.slotOverride > 0 ? t.slotOverride : Math.max(1, statMod(st(t, 'con')));      // p. 93
const mpMax = t => t.kind === 'crawler' ? Math.max(0, st(t, 'int') + num(t.mpExtra) + gearMod(t, 'mp')) : 0;         // p. 56
const drOf = t => ((t.dr === '' || t.dr == null) ? (t.kind === 'mob' ? F() : 0) : num(t.dr)) + (t.kind === 'crawler' ? gearDR(t) : buffMod(t, 'dr')); // p. 93, 272
const edgeAdj = t => t.edge === 'adv' ? 5 : t.edge === 'dis' ? -5 : 0;                        // p. 60
const evadeOf = t => 10 + statMod(st(t, 'dex')) + F() + num(t.evadeAdj) + edgeAdj(t) + (t.kind === 'mob' ? buffMod(t, 'evade') - swarmEvadePen(t) : 0);                // p. 82, 271
const surpriseOf = t => 10 + statMod(st(t, 'int')) + F() + num(t.surpriseAdj) + edgeAdj(t);           // p. 271
const atkDC = (t, a) => num(a.hit) + F() + edgeAdj(t) + swarmHitBonus(t);                                         // "X+F to hit"
const crawlerCount = () => state.tokens.filter(t => t.kind === 'crawler').length;
function actionsMax(t) {                                                                        // p. 64, 81
  if (t.kind === 'crawler') return 2;
  if (t.tier === 'elite' || isBoss(t)) return Math.max(1, crawlerCount());
  return 2; // ordinary Mob: 1 Move + 1 Action
}
const listOf = s => String(s || '').split(',').map(x => x.trim().toLowerCase()).filter(Boolean);
const boardW = () => mapImage && state.map.width ? state.map.width : state.map.cols * state.map.cell + state.map.offX;
const boardH = () => mapImage && state.map.height ? state.map.height : state.map.rows * state.map.cell + state.map.offY;

function clampTok(t) {
  t.size = clamp(Math.round(num(t.size, 1)), 1, 4);
  t.sizeClass = clamp(Math.round(num(t.sizeClass, 4)), 1, 8);
  ['str', 'int', 'con', 'dex', 'cha'].forEach(k => t[k] = Math.max(1, Math.round(num(t[k], 1))));
  t.level = Math.max(1, Math.round(num(t.level, 1)));
  t.hbSlots = Math.max(1, Math.round(num(t.hbSlots, 1)));
  t.hb = clamp(Math.round(num(t.hb, 0)), 0, t.hbSlots);
  t.mp = clamp(Math.round(num(t.mp, 0)), 0, mpMax(t));
  t.actions = clamp(Math.round(num(t.actions, 0)), 0, 20);
  t.favor = Math.max(0, Math.round(num(t.favor, 0)));
  t.move = Math.max(0, num(t.move, 20));
  if (t.hb > 0 && t.kind === 'mob') t.dead = false;
  if (t.hb > 0) t.dying = null;
}
function tidy() {
  if (state.sel.attacker && !tok(state.sel.attacker)) state.sel.attacker = null;
  if (state.sel.target && !tok(state.sel.target)) state.sel.target = null;
  state.tokens.forEach(clampTok);
  if (state.log.length > 80) state.log = state.log.slice(-80);
  if (exploringParty() && !state.party.set) gatherParty();
  // v.0451 (GM report: after generating a new map the crawlers had uncovered far too much): while the GM is in ✏️ Edit mode
  // (dragging tokens anywhere, generating maps) nothing gets explored; it starts again from where the crawlers stand once live.
  if (state.fog && state.fog.on && !(typeof editOn === 'function' && editOn())) { const ex = new Set(state.fog.explored), n = ex.size; litCells().forEach(k => ex.add(k)); if (ex.size !== n) state.fog.explored = [...ex]; }
}

