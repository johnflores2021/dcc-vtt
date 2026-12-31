/* ---------- v.0624 (GM: "none of the trees do interesting stuff during a fight … proccing poison clouds or something"; "they should be chances and not garanteed unless its a conditional thing"): ⚡ procs ----------
   Talents that go off by themselves in a fight. Built from shared effects (poison, slow, hiding…), so one tree's effect is another's cue: that is what ties the trees together. Each is a chance, or answers something that happened.
   • A proc never sets off another proc: extra hits (h.more, Ricochet) don't come back here, and poison that spreads doesn't burst.
   • New ones go in here: gProcs (you hit a Mob), gCloud (a Mob dies), gDodged (you dodged). The talents and their numbers are in 1605. */
const gLuck = p => p > 0 && Math.random() * 100 < p, gNear = (m, ft = 5) => gFoes().filter(q => q !== m && gDist(m, q) <= ft);
function gPoison(q) { const F = gFight(); if (!F || q.dead) return; (F.fx[q.id] = F.fx[q.id] || {}).pois = 3; floatText(q, 'Poisoned', '#8fe05a'); }
function gHide(t) { const f = t.g.f; if (!f || !gFoes().length) return; f.hid = 2; floatText(t, 'Hidden', '#b9a5ff'); pushVfx(t, t, { type: 'teleport' }); } // through your next turn, like Vanish
function gProcs(t, S, f, q, h, X, shot) { // t's attack h landed on q; X: what's on that Mob; shot: with a bow or a crossbow
  const z = S.z, F = gFight(); if (!F || !f) return; const live = !q.dead;
  if (h.crit && X.pois > 0 && z('vburst')) { let n = 0; for (const o of gNear(q)) if (gLuck(z('vburst'))) { gPoison(o); n++; } if (n) gSay('☠️ Venom Burst!'); }
  if (live && h.hid && z('mark')) { X.mark = 3; X.markP = z('mark'); floatText(q, 'Marked', '#c07bff'); } // the rest of this turn and the next two
  if (shot && h.hid && z('vtips') && !f.vt) { f.vt = 1; if (live && gLuck(z('vtips'))) gPoison(q); }
  if (shot && live && gLuck(z('barb'))) { X.slow = Math.max(num(X.slow), 1); floatText(q, 'Slowed', '#a5ecff'); }
  if (shot && live && gDist(t, q) <= 5 && gLuck(z('pblank'))) { gPush(t, q, gDef(q).boss || gDef(q).mini ? 1 : 2); floatText(q, 'Pushed back', '#b4ec4a'); }
  if (shot && h.crit && gLuck(z('rico'))) { const o = gNear(q, 15).filter(o => losOK(q, o)).sort((a, b) => gDist(q, a) - gDist(q, b))[0]; if (o) { const n = Math.max(1, Math.round(h.n / 2)); pushVfx(q, o, { name: 'Bow', st: 'arrow' }); gHurt(o, n); floatText(o, `−${n} Ricochet`, '#fff3d8'); if (o.dead) { if (!o.add) gView(100); gKill(t, S, f, h, GAME_AB.strike); } } }
  if (!live && h.hid && gLuck(z('keepers'))) { if (gameGivePotion(t, 'potion', 1)) gSay('🧪 Finders Keepers: a Healing Potion.'); }
  if (!live && shot && gLuck(z('qshot'))) gHide(t);
}
function gCloud(m, F) { const X = F.fx[m.id] || {}, c = X.pois > 0 || X.sick ? Math.max(0, ...gUp().map(t => gStatsOf(t).z('cloud'))) : 0; if (!c) return; let n = 0; for (const o of gNear(m)) if (gLuck(c)) { gPoison(o); n++; } if (n) { pushVfx(m, m, { type: 'burst', color: '#8fe05a' }); gSay('☠️ Plague Cloud!'); } }
function gDodged(t, S) { if (!t.g.f.hid && gLuck(S.z('gone'))) gHide(t); }
