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
// ===== Every screen: play the conga line, then pool back into the round base =====
const congaSeen = new Set();
function congaPlay(t, el) {
  const q = t.squeeze, c = state.map.cell, layer = el.parentNode && el.parentNode.parentNode; if (!q || !layer || state.fxOff) return;
  const px = (x, y, sz) => ({ x: state.map.offX + (x + sz / 2) * c, y: state.map.offY + (y + sz / 2) * c });
  const pts = [px(q.from.x, q.from.y, q.s), ...q.path.slice(1, -1).map(p => px(p.x, p.y, q.u)), px(t.x, t.y, q.s1 || q.s)];
  const seg = []; let L = 0; for (let i = 1; i < pts.length; i++) { const d = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y); seg.push(d); L += d; }
  if (L < 1) return;
  const at = d => { let i = 0; while (i < seg.length - 1 && d > seg[i]) { d -= seg[i]; i++; } const f = seg[i] ? Math.min(1, d / seg[i]) : 0, a = pts[i], b = pts[i + 1] || a; return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, ang: Math.atan2(b.y - a.y, b.x - a.x) }; };
  const n = Math.max(4, Math.min(14, swarmAlive(t))), r = Math.max(6, c * .26), gap = r * 1.25, art = artFor(t);
  const box = document.createElement('div'); box.className = 'congaFx';
  const minis = Array.from({ length: n }, (_, i) => { const e = document.createElement('i'); e.style.cssText = `width:${2 * r}px;height:${2 * r}px;--sc:${t.color || '#b3262c'};${art ? `background-image:url(${art})` : ''}`; box.appendChild(e); return e; });
  const blob = document.createElement('b'); blob.className = 'congaBlob'; box.appendChild(blob);
  el.parentNode.parentNode.appendChild(box); el.classList.add('congaHide');
  const speed = Math.max(.22, Math.min(.5, L / 1400)), dur = (L + n * gap) / speed, t0 = performance.now();
  const step = now => {
    const k = now - t0, head = Math.min(L + n * gap, k * speed);
    minis.forEach((e, i) => { const d = Math.max(0, Math.min(L, head - i * gap)), p = at(d), done = head - i * gap >= L;
      e.style.transform = `translate(${p.x - r}px,${p.y - r}px) scale(${done ? .4 : 1})`; e.style.opacity = done ? '0' : '1'; });
    // the stretched "liquid" body: a soft capsule from the tail to the head
    const hp = at(Math.min(L, head)), tp = at(Math.max(0, Math.min(L, head - n * gap))), len = Math.hypot(hp.x - tp.x, hp.y - tp.y) + 2 * r * 1.3;
    blob.style.cssText = `width:${len}px;height:${2 * r * 1.3}px;transform:translate(${(hp.x + tp.x) / 2 - len / 2}px,${(hp.y + tp.y) / 2 - r * 1.3}px) rotate(${Math.atan2(hp.y - tp.y, hp.x - tp.x)}rad);--sc:${t.color || '#b3262c'}`;
    if (k < dur) requestAnimationFrame(step);
    else { box.remove(); el.classList.remove('congaHide'); el.classList.add('congaPool'); setTimeout(() => el.classList.remove('congaPool'), 700); }
  };
  requestAnimationFrame(step);
}
patchTokens = (orig => function (box, html) {
  const r = orig.apply(this, arguments);
  for (const t of state.tokens) {
    const q = t.squeeze; if (!q || congaSeen.has(q.id)) continue; congaSeen.add(q.id);
    if (Date.now() - q.at > 4000) continue; // old news (a screen that just opened)
    const el = box.querySelector(`[data-id="${t.id}"]`); if (!el) continue;
    el.style.transition = 'none'; try { congaPlay(t, el); } catch (e) { console.error(e); }
  }
  return r;
})(patchTokens);
document.head.insertAdjacentHTML('beforeend', `<style>
  .congaFx { position: absolute; left: 0; top: 0; width: 0; height: 0; pointer-events: none; z-index: 40 }
  .congaFx i { position: absolute; left: 0; top: 0; border-radius: 50%; background: var(--sc) center/cover; border: 2px solid rgba(0,0,0,.55);
    box-shadow: 0 2px 4px rgba(0,0,0,.5); transition: opacity .25s, transform 0s; z-index: 2 }
  .congaFx .congaBlob { position: absolute; left: 0; top: 0; border-radius: 999px; background: var(--sc); opacity: .28; filter: blur(3px); transform-origin: center; z-index: 1 }
  .token.congaHide { opacity: 0 !important; transition: none !important }
  .token.congaPool { animation: congaPool .65s cubic-bezier(.3,1.6,.5,1) }
  @keyframes congaPool { 0% { transform: scale(.35, .35); opacity: .2 } 55% { transform: scale(1.12, .9); opacity: 1 } 80% { transform: scale(.96, 1.04) } 100% { transform: none } }
</style>`);
swarmHTML = (orig => function (m) { const h = orig.apply(this, arguments); return m && m.bunched && h ? h.replace(' squares</span>', ' squares · bunched up to fit</span>') : h; })(swarmHTML);
