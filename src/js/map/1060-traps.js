/* ---------- v.0077: Traps get their own tab, more traps, and spring on their own ----------
   A trap fires when a crawler steps on it, walks across it, or comes within its trigger range. Its damage is rolled once;
   every crawler in the area makes an Evade Check against the trap's Evade DC (hit + F), like a Mob's attack:
   a 5 ft trap is a single-target hit (Evade = no damage), a bigger trap is an area (Evade = half);
   Major Fail = +F and a Minor Injury, Critical Fail = double and a Major Injury; a failed Evade also takes the trap's Debuff.
   One-shot traps disarm themselves after firing; "Resets after it fires" keeps them armed. Undo takes it all back. */
const TRAP_TRIGS = [[0, 'When stepped on'], [5, 'Within 5 ft'], [10, 'Within 10 ft'], [15, 'Within 15 ft'], [20, 'Within 20 ft'], [30, 'Within 30 ft']];
const trigName = v => (TRAP_TRIGS.find(([k]) => k === num(v)) || [0, 'When stepped on'])[1];
OBJECT_TEMPLATES.forEach(t => { if (t.trap && t.trap.trig == null) t.trap.trig = 0; });
OBJECT_TEMPLATES.push(
  { name: 'Pressure Plate Arrows', icon: '🏹', color: '#ef4444', light: 0, cat: 'Trap', trap: { detect: 13, disarm: 13, hit: 13, dmg: '1d8+F', type: 'Piercing', debuff: '', aoe: 10, trig: 0 }, notes: 'A loose floor tile fires a volley from hidden wall slots.' },
  { name: 'Bear Trap', icon: '🦷', color: '#94a3b8', light: 0, cat: 'Trap', trap: { detect: 11, disarm: 12, hit: 12, dmg: '1d10+F', type: 'Piercing', debuff: 'Held', aoe: 5, trig: 0 }, notes: 'Steel jaws under the debris. Held until pried loose (Str check).' },
  { name: 'Swinging Blade', icon: '🪓', color: '#dc2626', light: 0, cat: 'Trap', trap: { detect: 14, disarm: 14, hit: 14, dmg: '2d6+F', type: 'Slashing', debuff: 'Blood Trail', aoe: 5, trig: 5, rearm: true }, notes: 'A tripwire drops a pendulum blade across the corridor. Swings again when re-tripped.' },
  { name: 'Tesla Floor Panel', icon: '⚡', color: '#38bdf8', light: 10, cat: 'Trap', trap: { detect: 13, disarm: 15, hit: 13, dmg: '1d10+F', type: 'Electric', debuff: 'Shocked', aoe: 10, trig: 0, rearm: true }, notes: 'A humming metal grate. Recharges after each zap.' },
  { name: 'Collapsing Ceiling', icon: '🪨', color: '#a8a29e', light: 0, cat: 'Trap', trap: { detect: 15, disarm: 16, hit: 15, dmg: '2d8+F', type: 'Bludgeoning', debuff: 'Take Down', aoe: 15, trig: 5 }, notes: 'Rigged supports give way and bury the area in rubble.' },
  { name: 'Snare Net', icon: '🕸️', color: '#a3a3a3', light: 0, cat: 'Trap', trap: { detect: 12, disarm: 12, hit: 13, dmg: '1d4', type: 'Bludgeoning', debuff: 'Held', aoe: 10, trig: 0 }, notes: 'A weighted net drops from the ceiling.' },
  { name: 'Acid Sprinkler', icon: '🧪', color: '#84cc16', light: 0, cat: 'Trap', trap: { detect: 14, disarm: 15, hit: 14, dmg: '1d8+F', type: 'Acid', debuff: 'Burned', aoe: 10, trig: 10 }, notes: 'A motion sensor sets off ceiling nozzles.' },
  { name: 'Knockout Gas Vent', icon: '☁️', color: '#a78bfa', light: 0, cat: 'Trap', trap: { detect: 15, disarm: 15, hit: 14, dmg: '1d4+F', type: 'Poison', debuff: 'Woozy', aoe: 15, trig: 0 }, notes: 'A floor vent hisses out a sweet-smelling cloud.' },
  { name: 'Flash-Bang Tripwire', icon: '💥', color: '#facc15', light: 0, cat: 'Trap', trap: { detect: 13, disarm: 14, hit: 14, dmg: '1d6+F', type: 'Sonic', debuff: 'Stunned', aoe: 15, trig: 5 }, notes: 'A tripwire sets off a grenade full of noise and light.' }
);
objUI.trapC = { name: '', icon: '⚠️', detect: 12, disarm: 13, hit: 12, dmg: '1d6+F', type: 'Piercing', debuff: '', aoe: 5, trig: 0, rearm: false, notes: '' };
function trapsLibHTML(placing) {
  const cu = objUI.trapC, traps = (state.objects || []).filter(x => x.trap && !x.enc);
  return `<div class="sec"><h3>Trap library</h3><div class="muted small" style="margin-bottom:6px">Click one, then click the map to place it (keeps placing until Esc or right-click). Traps are hidden from players until spotted, and spring on their own when a crawler steps on one or comes within its trigger range.</div>
    <div class="objGrid">${OBJECT_TEMPLATES.map((tp, i) => !tp.trap ? '' : `<button class="objCell ${placing && boardMode.tpl === i ? 'on' : ''}" data-act="objPlace" data-id="${i}" title="${esc(tp.notes || '')}"><span class="oi" style="--oc:${tp.color}">${tp.icon}</span><b>${esc(tp.name)}</b><i>${esc(tp.trap.dmg)} ${esc(tp.trap.type)}${tp.trap.debuff ? ' + ' + esc(tp.trap.debuff) : ''} · ${esc(trigName(tp.trap.trig))}</i></button>`).join('')}</div></div>
  <div class="sec"><h3>Make your own trap</h3>
    <div class="row"><input data-objt="icon" value="${esc(cu.icon)}" style="width:44px;text-align:center"><input class="grow" data-objt="name" placeholder="Name, e.g. Rigged Vending Machine" value="${esc(cu.name)}"></div>
    <div class="row"><label>Spot</label><input type="number" data-objt="detect" value="${cu.detect}"><label>Disarm</label><input type="number" data-objt="disarm" value="${cu.disarm}"><label>Evade</label><input type="number" data-objt="hit" value="${cu.hit}"><span class="muted small">+F</span></div>
    <div class="row"><input data-objt="dmg" value="${esc(cu.dmg)}" style="width:80px"><select data-objt="type">${typeOpts(cu.type)}</select><select data-objt="debuff"><option value="">No debuff</option>${Object.keys(DEBUFFS).map(n => `<option ${cu.debuff === n ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></div>
    <div class="row"><label>Area</label><select data-objt="aoe">${[5, 10, 15, 20].map(n => `<option value="${n}" ${num(cu.aoe) === n ? 'selected' : ''}>${n} ft</option>`).join('')}</select>
      <label>Triggers</label><select data-objt="trig">${TRAP_TRIGS.map(([v, n]) => `<option value="${v}" ${num(cu.trig) === v ? 'selected' : ''}>${n}</option>`).join('')}</select>
      <label><input type="checkbox" data-objt="rearm" ${cu.rearm ? 'checked' : ''}> Resets</label></div>
    <div class="row"><input class="grow" data-objt="notes" placeholder="Notes for you" value="${esc(cu.notes)}"><button class="sm pri" data-act="objPlace" data-id="customTrap" ${String(cu.name).trim() ? '' : 'disabled'}>Place</button></div></div>
  <div class="sec"><h3>Traps on this map</h3>${traps.length ? traps.map(x => `<div class="row small"><span class="grow">${esc(x.icon)} ${esc(x.name)} <span class="muted">· ${esc(trigName(x.trap.trig))}</span>${x.trap.armed ? (x.trap.detected ? ' <span class="flag">· armed, spotted</span>' : ' <span class="bad">· armed, hidden</span>') : ' <span class="ok">· disarmed</span>'}</span><button class="sm" data-act="objSel" data-id="${x.id}">Select</button></div>`).join('') : '<div class="muted small">No traps yet.</div>'}</div>`;
}
objField = (orig => function (el) {
  if (el.dataset.objt) { const k = el.dataset.objt; objUI.trapC[k] = el.type === 'checkbox' ? el.checked : el.value;
    if (el.type === 'checkbox' || el.tagName === 'SELECT') renderSide(); else { const b = $('#panel [data-act="objPlace"][data-id="customTrap"]'); if (b) b.disabled = !String(objUI.trapC.name).trim(); } return true; }
  if (el.dataset.trapf) { const o = objById(selObj); if (!o || !o.trap) return true; const k = el.dataset.trapf;
    mutate(() => { o.trap[k] = el.type === 'checkbox' ? el.checked : num(el.value); delete o.trap.inside; }); return true; }
  return orig(el);
})(objField);
objAct = (orig => function (name, id, el) {
  if (name === 'objPlace' && id === 'customTrap') {
    const c = objUI.trapC; if (!String(c.name).trim()) return true;
    const tpl = { name: String(c.name).trim(), icon: c.icon || '⚠️', color: '#ef4444', light: 0, cat: 'Trap', notes: c.notes || '',
      trap: { detect: num(c.detect), disarm: num(c.disarm), hit: num(c.hit), dmg: c.dmg, type: c.type, debuff: c.debuff, aoe: num(c.aoe, 5), trig: num(c.trig), rearm: !!c.rearm } };
    wallAnchor = null; boardMode = { kind: 'object', tpl: 'customTrap', def: tpl }; setBanner(); renderBoard(); renderSide(); return true;
  }
  return orig(name, id, el);
})(objAct);

// ----- Auto-trigger: checked after every change, on the GM's app only -----
let trapBusy = false; const trapLast = {}; // where each crawler stood at the last check, so walking across a trap counts too
function trapCrew() {
  const party = exploringParty() && state.party && state.party.set;
  return state.tokens.filter(t => t.kind === 'crawler' && !t.dead && (party || inScene(t)))
    .map(t => party ? { t, x: Math.round(state.party.x), y: Math.round(state.party.y), s: 1 } : { t, x: Math.round(t.x), y: Math.round(t.y), s: Math.max(1, num(t.size, 1)) });
}
const trapGap = (x, y, s, o) => Math.max(0, o.x - (x + s - 1), x - o.x, o.y - (y + s - 1), y - o.y); // squares between a footprint and the trap's square
function trapPath(a, b) { // the squares a token passed through, start excluded
  const out = [], n = Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y));
  for (let i = 1; i <= n; i++) out.push({ x: Math.round(a.x + (b.x - a.x) * i / n), y: Math.round(a.y + (b.y - a.y) * i / n) });
  return out.length ? out : [{ x: b.x, y: b.y }];
}
function trapsCheck() {
  if (IS_PLAYER || trapBusy) return;
  const crew = trapCrew(), seen = new Set(crew.map(p => p.t.id));
  for (const o of state.objects || []) {
    const tr = o.trap; if (!tr || o.enc || !tr.armed || tr.auto === false) continue;
    const reach = Math.round(num(tr.trig) / 5), inNow = crew.filter(p => trapGap(p.x, p.y, p.s, o) <= reach).map(p => p.t.id);
    if (tr.inside === undefined) { tr.inside = inNow; continue; } // placed or changed just now: whoever is already there doesn't set it off
    const was = new Set(tr.inside), hit = [];
    for (const p of crew) {
      if (was.has(p.t.id)) continue; const last = trapLast[p.t.id];
      const path = last && (last.x !== p.x || last.y !== p.y) ? trapPath(last, p) : [{ x: p.x, y: p.y }];
      if (path.some(q => trapGap(q.x, q.y, p.s, o) <= reach)) hit.push(p.t);
    }
    tr.inside = inNow;
    if (hit.length) { trapBusy = true; try { trapSpring(o, hit[0]); } catch (e) { console.warn('trap', e); } finally { trapBusy = false; } }
  }
  for (const p of crew) trapLast[p.t.id] = { x: p.x, y: p.y };
  for (const k of Object.keys(trapLast)) if (!seen.has(k)) delete trapLast[k];
}
function trapSpring(o, who) {
  const tr = o.trap, r = rollExpr(tr.dmg);
  tr.detected = true; o.hidden = false; if (!tr.rearm) tr.armed = false;
  if (!r) { log(`⚠️ ${who.name} sets off ${o.name}, but its damage dice couldn't be read.`); return; }
  const dc = trapDC(o, 'hit'), area = num(tr.aoe, 5), zone = area <= 5 ? 'single' : 'full', party = exploringParty() && state.party && state.party.set;
  const ctr = t => party ? { x: state.party.x + .5, y: state.party.y + .5 } : { x: t.x + t.size / 2, y: t.y + t.size / 2 };
  const victims = state.tokens.filter(t => t.kind === 'crawler' && !t.dead && (party || inScene(t)) && (t === who || Math.max(Math.abs(ctr(t).x - (o.x + .5)), Math.abs(ctr(t).y - (o.y + .5))) * 5 <= area + 2.5));
  lastTrap = { obj: o.id, total: r.total, detail: r.detail };
  log(`⚠️ ${who.name} sets off ${o.name}! ${tr.dmg} = ${r.total} ${tr.type} (${r.detail}). Evade DC ${dc}.`);
  const lines = [], cardFor = !(state.roll && !state.roll.revealed) && victims.includes(who) ? who : null; // v.0301: the one who sprang it gets a roll card
  let card = null;
  for (const t of victims) {
    const woozy = (t.debuffs || []).some(x => x.name === 'Woozy'), fx = debuffEffects(t);
    const mod = (woozy ? 0 : statMod(st(t, 'dex'))) + gearMod(t, 'evade') + num(fx.pen), roll = throwD20(stunMode(t, fx.dis ? 'dis' : 'normal'));
    const total = roll.kept + mod, tier = tierOf(roll.kept, total, dc), ok = SUCCESS_TIERS.includes(tier);
    let mult = zone === 'single' ? (ok ? 0 : 1) : (ok ? .5 : 1), add = 0, injury = '';
    if (tier === 'Major Fail') { add = F(); injury = 'Minor Injury'; }
    if (tier === 'Critical Fail') { mult *= 2; injury = 'Major Injury'; }
    const amount = mult ? Math.floor(r.total * mult) + add : 0;
    log(`${t.name} Evades ${o.name}: d20 ${roll.dice.join('/')} ${mod >= 0 ? '+' : '−'}${Math.abs(mod)} = ${total} vs ${dc} → ${tier}${amount ? `, ${amount} damage` : ', no damage'}.`);
    const before = { id: t.id, hb: t.hb, dead: !!t.dead, dying: t.dying, debuffs: JSON.parse(JSON.stringify(t.debuffs || [])) };
    const dealt = amount ? applyDamage(t, amount, { type: tr.type, aoe: zone === 'full' }) : ''; if (dealt) log(dealt);
    if (t === cardFor) { // v.0301 (GM request): the trap's roll card: the Evade d20, then the damage dice, same show as any hit
      const chips = [], flat = r.total - (r.dice || []).reduce((x, k) => x + (k.neg ? -k.v : k.v), 0); if (amount && flat) chips.push({ label: 'Trap', v: flat });
      if (amount && mult === .5) chips.push({ label: 'Evaded: half', v: Math.floor(r.total * .5) - r.total });
      if (amount && tier === 'Critical Fail') chips.push({ label: 'Critical Fail ×2', v: Math.floor(r.total * mult) - r.total });
      if (add) chips.push({ label: 'Major Fail +F', v: add });
      const tid = k => `trap${k}${Date.now().toString(36)}${(trapSpring.n = (trapSpring.n || 0) + 1)}`; // no Math.random: keeps scripted dice in order
      card = { id: tid('r'), crawlerId: t.id, label: `⚠️ ${o.name}: Evade`, kind: 'evade', dc, mod, mode: fx.dis ? 'dis' : 'normal', modText: `${woozy ? 'Woozy: no Dex' : 'Dex'} + gear · Evade the trap`,
        dice: roll.dice, kept: roll.kept, nat: roll.kept, total, rerolled: false, revealed: true, tier, intervene: [], hints: [], ctx: { trap: o.id },
        dmg: amount ? { id: tid('d'), name: o.name, type: tr.type || '', target: t.name, total: amount, dice: r.dice || [], chips, notes: [ok ? (zone === 'single' ? '' : 'Evaded: half damage') : '', injury].filter(Boolean), dealt: String(dealt || ''), before, from: null } : null };
      if (!amount) card.note = ok ? 'Evaded: no damage' : '';
    }
    if (!ok && tr.debuff && DEBUFFS[tr.debuff]) log(addDebuff(t, tr.debuff));
    if (injury && DEBUFFS[injury]) log(injuryLater(t, injury));
    lines.push(`${t.name}: ${tier}${amount ? ` · ${amount} ${tr.type}` : ''}`);
  }
  if (card) { state.roll = card; celebrate("⚠️ IT'S A TRAP!", [`${who.name} sets off ${o.name}`, `Evade DC ${dc} · ${tr.dmg} ${tr.type || ''}`.trim()], '#ef4444'); } // the outcome is on the card
  else celebrate("⚠️ IT'S A TRAP!", [`${who.name} sets off ${o.name}`, ...lines.slice(0, 4)], '#ef4444');
  setTimeout(() => toast(`⚠️ ${who.name} set off ${o.name}. Undo (Ctrl+Z) takes it back.`), 0);
}
tidy = (orig => function () { orig(); try { trapsCheck(); } catch (e) { console.warn('traps', e); } })(tidy);

