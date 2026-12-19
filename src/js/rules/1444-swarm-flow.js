/* ---------- v.0241 (GM request): swarms flow ----------
   • Squeezing: a swarm bigger than one square fits through any gap its creatures could fit through on their own (a door, a
     narrow hall), at no extra cost. It still has to fit in full wherever it stops. Swarms of bigger creatures can't swarm
     (Large and up never could), so nothing squeezes smaller than the creatures it's made of.
   • Crawlers don't block swarms: a swarm moves through their squares (it can't stop on top of them). Other Mobs and solid
     tokens block as usual.
   • The Mob AI puts a swarm where it reaches the most crawlers (its attacks hit everyone in reach); ties go to its usual pick.
   • Looks: when a swarm squeezes, it pours through as a conga line of its little creatures, stretched out like liquid along
     the way it went, then pools back into its round base on the other side. Every screen shows it.
   Also (v.0241, the #5 check): big solid tokens (2×2 and up) can no longer slip through a 5 ft door or straddle a wall. */
const swarmUnit = t => Math.max(1, num(t.baseSize, 1));
const swarmSqueezes = t => !!t && typeof swarmOn === 'function' && swarmOn(t);
function swarmFitsAt(t, x, y) { try { return !!findPath({ ...t, __proxy: true, __fitsAt: true, passCrawlers: false }, { x, y }, null); } catch (e) { return false; } }
// v.0242: a swarm can bunch up and stop in a narrow space: it shrinks to the biggest square that fits there (never smaller
// than its creatures) and spreads back out to its full size once there's room. Bunched up, it's narrower, so its width
// bonus to damage dice shrinks too.
const swarmNatural = t => { const cap = swarmCap(t); return cap ? Math.min(4, Math.max(1, Math.ceil(Math.sqrt(Math.ceil(Math.max(1, swarmAlive(t)) / cap))))) : Math.max(1, num(t.size, 1)); };
function swarmFitSize(t, x, y) { const u = swarmUnit(t); for (let k = Math.max(u, swarmNatural(t)); k >= u; k--) if (swarmFitsAt({ ...t, size: k }, x, y)) return k; return 0; }
function swarmFindPath(t, from, to, limit) {
  const s = Math.max(1, swarmNatural(t)), u = swarmUnit(t), proxy = { ...t, size: u, __proxy: true, passCrawlers: true };
  const sx = Math.round(from.x), sy = Math.round(from.y);
  const lim = limit != null ? limit : 5 * (Math.max(Math.abs(Math.round(to.x) - sx), Math.abs(Math.round(to.y) - sy)) + 40);
  const flow = findPath(proxy, { x: sx, y: sy }, null, lim) || new Map(); // where its lead creatures can get to, and the cost
  const out = new Map();
  for (const [k, cost] of flow) { const [x, y] = k.split(',').map(Number); if ((x === sx && y === sy) || swarmFitSize(t, x, y)) out.set(k, cost); }
  if (limit != null) return out;
  const tx = Math.round(to.x), ty = Math.round(to.y), cost = out.get(CK(tx, ty)); if (cost == null) return null;
  const p = findPath(proxy, { x: sx, y: sy }, { x: tx, y: ty });
  return { cost, path: (p && p.path) || [{ x: sx, y: sy }, { x: tx, y: ty }], rough: cost > gridFt(tx - sx, ty - sy), squeeze: s > u };
}
// ===== Mob AI: stand where the swarm reaches the most crawlers =====
aiBestSpot = (orig => function (m, c, a, spots, reserved, prefFar) {
  if (!swarmOn(m) || !spots || !spots.length) return orig.apply(this, arguments);
  const crew = state.tokens.filter(o => o.kind === 'crawler' && !o.dead && inScene(o) && !o.sneak), reach = aiReach(a);
  let best = -1; const scored = [];
  for (const sp of spots) {
    if (sp.cost > 0 && aiTaken(m, sp.x, sp.y, reserved)) continue;
    const pos = { ...m, x: sp.x, y: sp.y }; if (distFt(pos, c) > reach || !losOK(pos, c)) continue;
    const n = crew.filter(o => distFt(pos, o) <= reach && losOK(pos, o)).length; scored.push([sp, n]); if (n > best) best = n;
  }
  return best < 0 ? orig.apply(this, arguments) : orig.call(this, m, c, a, scored.filter(([, n]) => n === best).map(([sp]) => sp), reserved, prefFar);
})(aiBestSpot);
// ===== The squeeze: the GM's app records the route when a swarm couldn't have moved as one solid block =====
function swarmFitHere(t) { // bunch up or spread out to fit where it stands
  if (!swarmOn(t) || t.x == null || !inScene(t)) return;
  const k = swarmFitSize(t, Math.round(t.x), Math.round(t.y)); if (!k) return;
  if (k !== t.size) t.size = k; if (k < swarmNatural(t)) t.bunched = true; else delete t.bunched;
}
swarmSync = (orig => function (t) { const r = orig.apply(this, arguments); try { if (!IS_PLAYER) swarmFitHere(t); } catch (e) {} return r; })(swarmSync);
function swarmMoveCheck() {
  if (IS_PLAYER) return;
  for (const t of state.tokens) {
    if (t.kind !== 'mob' || t.x == null) continue;
    const at = { x: Math.round(t.x), y: Math.round(t.y), sc: t.scene || '' }, was = t._flowAt; t._flowAt = at;
    const s0 = num(t.size, 1); if (swarmOn(t) && t.x != null) swarmFitHere(t);
    if (!was || was.sc !== at.sc || (was.x === at.x && was.y === at.y) || !swarmOn(t) || Math.max(s0, swarmNatural(t)) <= swarmUnit(t)) continue;
    let solid = null; try { solid = findPath({ ...t, size: Math.max(s0, swarmNatural(t)), __proxy: true, passCrawlers: true }, was, at); } catch (e) {}
    if (solid && !t.bunched) continue; // it could move as one block: a normal glide
    let p = null; try { p = findPath({ ...t, size: swarmUnit(t), __proxy: true, passCrawlers: true }, was, at); } catch (e) {}
    if (!p || !p.path || p.path.length < 2) continue;
    t.squeeze = { id: uid(), at: Date.now(), from: { x: was.x, y: was.y }, path: p.path.slice(0, 80), s: s0, s1: num(t.size, 1), u: swarmUnit(t) };
  }
}
mutate = (orig => function (fn) { return orig(() => { const r = fn(); if (r !== false) { try { swarmMoveCheck(); } catch (e) { console.error(e); } } return r; }); })(mutate);
playerState = (orig => function () { const s = orig.apply(this, arguments); for (const t of s.tokens || []) { const o = tok(t.id); if (o && o.squeeze) t.squeeze = o.squeeze; } return s; })(playerState);
// ===== Every screen: a swarm that just squeezed through snaps to its new spot (no slide); the pack look is drawn by 1446 =====
// v.0470 cleanup: the conga-line animation itself was retired in v.0247 (1446 stubbed it out); its code is removed here.
const congaSeen = new Set();
patchTokens = (orig => function (box, html) {
  const r = orig.apply(this, arguments);
  for (const t of state.tokens) {
    const q = t.squeeze; if (!q || congaSeen.has(q.id)) continue; congaSeen.add(q.id);
    if (Date.now() - q.at > 4000) continue; // old news (a screen that just opened)
    const el = box.querySelector(`[data-id="${t.id}"]`); if (el) el.style.transition = 'none';
  }
  return r;
})(patchTokens);
swarmHTML = (orig => function (m) { const h = orig.apply(this, arguments); return m && m.bunched && h ? h.replace(' squares</span>', ' squares · bunched up to fit</span>') : h; })(swarmHTML);
