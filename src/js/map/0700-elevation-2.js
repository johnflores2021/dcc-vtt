/* ---------- Elevation, part 2: true sight lines, light, lifted objects, forced movement off ledges ---------- */
// Sight and light run from about 5 ft above the source's feet to the floor of each square (to the body of a creature).
// No slack: from the middle of a roof you can't see the ground at the foot of the wall; step to the edge and you can.
function elevBlockZ(ax, ay, za, bx, by, zb, slack = 0) {
  if (!hasElev()) return false;
  const L = Math.hypot(bx - ax, by - ay), n = Math.ceil(L * 4); if (n < 2) return false;
  const ca = CK(Math.floor(ax), Math.floor(ay)), cb = CK(Math.floor(bx), Math.floor(by));
  for (let i = 1; i < n; i++) { const f = i / n, x = ax + (bx - ax) * f, y = ay + (by - ay) * f, k = CK(Math.floor(x), Math.floor(y)); if (k === ca || k === cb) continue;
    if (elevAt(x, y) > za + (zb - za) * f + slack) return true; }
  return false;
}
elevBlockedPts = function (ax, ay, ha, bx, by, hb, slack = 0) { return elevBlockZ(ax, ay, ha + 1, bx, by, hb + .5, slack); };
const lightZ = L => elevAt(L.x, L.y) + 1; // a torch or lamp sits about 5 ft above its square
coverBetween = (orig => function (a, b) { const c = orig(a, b); return c === 'high terrain' || c ? (c === 'high terrain' ? (elevBlocked(a, b, -.5) ? 'high terrain' : '') : c) : (hasElev() && elevBlocked(a, b, -.5) ? 'high terrain' : ''); })(coverBetween);

// Lift props, map objects and the party token with the ground
let elevPropKey = '';
renderProps = (orig => function () { const k = JSON.stringify(elevMap()); if (k !== elevPropKey) { elevPropKey = k; propSig = ''; } return orig(); })(renderProps);
propHTML = (orig => function (p, cls) { const h = orig(p, cls); if (!hasElev() || !p) return h; const e = elevAt(p.x, p.y); return e ? h.replace('style="', `style="translate:0 ${-liftPx(e, state.map.cell)}px;`) : h; })(propHTML);
objectsHTML = (orig => function () { let h = orig(); if (!hasElev()) return h;
  for (const o of state.objects || []) { const e = elevAt(o.x, o.y); if (e) h = h.replace(`data-obj="${o.id}" style="`, `data-obj="${o.id}" style="translate:0 ${-liftPx(e, state.map.cell)}px;`); } return h; })(objectsHTML);
partyTokenHTML = (orig => function (c, m) { const h = orig(c, m); if (!h || !hasElev()) return h; const e = elevAt(state.party.x, state.party.y);
  return e ? h.replace('data-party="1" style="', `data-party="1" style="translate:0 ${-liftPx(e, c)}px;`) : h; })(partyTokenHTML);

// Forced movement (p. 70: push, pull, slide): square by square. It stops at walls, other creatures and rises of 5 ft or more;
// going over a drop of 10 ft or more is a fall (1d6 per 10 ft, max 20d6, prone; p. 76) and ends the movement.
function forcedPath(t, cells, why) {
  const walls = moveWalls(), { cols, rows } = gridDims(), s = Math.max(1, Math.round(num(t.size, 1)));
  let moved = 0, cur = elevOf(t), stop = '';
  for (const [nx, ny] of cells) {
    if (nx < 0 || ny < 0 || nx + s > cols || ny + s > rows) { stop = 'the edge of the map'; break; }
    const ax = t.x + s / 2, ay = t.y + s / 2, bx = nx + s / 2, by = ny + s / 2;
    if (anyCross(walls, ax, ay, bx, by)) { stop = 'a wall'; break; }
    const o = occupiedBy(t, nx, ny); if (o) { stop = o.name; break; }
    const nh = elevOf({ x: nx, y: ny, size: s });
    if (nh - cur >= 1 && !freeClimber(t)) { stop = `a ${(nh - cur) * ELEV_FT} ft rise`; break; }
    t.x = nx; t.y = ny; moved++;
    if (cur - nh >= 2 && !freeClimber(t)) { log(`${t.name} is ${why} ${moved * 5} ft and goes over the edge!`); log(fallDamage(t, (cur - nh) * ELEV_FT)); return moved; }
    cur = nh;
  }
  log(`${t.name} is ${why} ${moved * 5} ft${stop ? ` and stops against ${stop}` : ''}.`);
  return moved;
}
function forcedMove(t, dx, dy, n, why = 'pushed') { const cells = []; let x = Math.round(t.x), y = Math.round(t.y); for (let i = 0; i < n; i++) { x += dx; y += dy; cells.push([x, y]); } return forcedPath(t, cells, why); }
function lineCells(ax, ay, bx, by) { const n = Math.max(Math.abs(bx - ax), Math.abs(by - ay)), out = []; for (let i = 1; i <= n; i++) out.push([Math.round(ax + (bx - ax) * i / n), Math.round(ay + (by - ay) * i / n)]); return out; }
pushAway = function (c, t, cells) { // Toss and friends
  const dx = Math.sign(Math.round(t.x - c.x)), dy = Math.sign(Math.round(t.y - c.y)) || (dx ? 0 : 1);
  forcedMove(t, dx, dy, cells, 'thrown');
};
// Ctrl-drag = forced movement along a straight line (push, pull, slide): no Move cost, falls happen on their own
elevLanding = (orig => function (t, drag, e) {
  if (!(e && e.ctrlKey)) return orig(t, drag, e);
  const end = { x: Math.round(t.x), y: Math.round(t.y) }; t.x = Math.round(drag.start.x); t.y = Math.round(drag.start.y);
  forcedPath(t, lineCells(t.x, t.y, end.x, end.y), 'forced');
})(elevLanding);
function forcedHTML(t) {
  const others = state.tokens.filter(o => o.id !== t.id && inScene(o) && !o.dead && !o.pet);
  if (!others.length) return '';
  const near = others.slice().sort((a, b) => distFt(a, t) - distFt(b, t))[0];
  const arrows = [['↖', -1, -1], ['↑', 0, -1], ['↗', 1, -1], ['←', -1, 0], ['→', 1, 0], ['↙', -1, 1], ['↓', 0, 1], ['↘', 1, 1]];
  return `<details class="forcedBox"><summary class="small">↔ Forced movement <span class="muted">(push, pull, slide · falls off ledges)</span></summary>
    <div class="row small"><select data-fmdist="${t.id}">${[5, 10, 15, 20, 30, 40, 60].map(v => `<option value="${v / 5}">${v} ft</option>`).join('')}</select>
      <span>from</span><select data-fmsrc="${t.id}">${others.map(o => `<option value="${o.id}" ${o === near ? 'selected' : ''}>${esc(o.name)}</option>`).join('')}</select>
      <button class="sm" data-act="fmPush" data-id="${t.id}">Push</button><button class="sm" data-act="fmPull" data-id="${t.id}">Pull</button></div>
    <div class="row small"><span class="muted">Slide</span>${arrows.map(([a, dx, dy]) => `<button class="sm" data-act="fmSlide" data-id="${t.id}|${dx}|${dy}">${a}</button>`).join('')}</div>
    <div class="muted small">Or Ctrl-drag a token. Shift-drop = it jumps or falls.</div></details>`;
}
envFlagsHTML = (orig => function (t) { return orig(t) + forcedHTML(t); })(envFlagsHTML);
function elev2Act(name, id) {
  if (!['fmPush', 'fmPull', 'fmSlide'].includes(name)) return false;
  const [tid, sdx, sdy] = id.split('|'), t = tok(tid); if (!t) return true;
  const n = num(($(`[data-fmdist="${tid}"]`) || {}).value, 1);
  if (name === 'fmSlide') { mutate(() => { forcedMove(t, num(sdx), num(sdy), n, 'slid'); }); return true; }
  const src = tok(($(`[data-fmsrc="${tid}"]`) || {}).value); if (!src) return true;
  const sx = src.x + src.size / 2, sy = src.y + src.size / 2, tx = t.x + t.size / 2, ty = t.y + t.size / 2;
  let dx = Math.sign(Math.round(tx - sx)), dy = Math.sign(Math.round(ty - sy)); if (!dx && !dy) dy = 1;
  if (name === 'fmPull') { dx = -dx; dy = -dy; }
  mutate(() => { forcedMove(t, dx, dy, name === 'fmPull' ? Math.min(n, Math.max(0, Math.max(Math.abs(Math.round(tx - sx)), Math.abs(Math.round(ty - sy))) - Math.ceil((t.size + src.size) / 2))) : n, name === 'fmPull' ? 'pulled' : 'pushed'); });
  return true;
}

