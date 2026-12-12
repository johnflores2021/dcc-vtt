/* ----- Token DOM reconcile: keeps each token element so moves glide (and leave a trail) instead of jumping ----- */
function patchTokens(box, html) {
  if (box.__html === html && box.childElementCount === box.__n) return; // v.0086: nothing on the token layer changed
  const tpl = document.createElement('template'); tpl.innerHTML = html;
  const keyOf = el => el.dataset ? (el.dataset.id ? 't:' + el.dataset.id : el.dataset.drop ? 'd:' + el.dataset.drop : el.dataset.party ? 'party' : null) : null;
  const old = new Map(); [...box.children].forEach(el => { const k = keyOf(el); if (k) old.set(k, el); else el.remove(); });
  const out = [], c = state.map.cell;
  for (const nu of [...tpl.content.children]) {
    const k = keyOf(nu), ex = k && old.get(k);
    if (!ex) { out.push(nu); continue; }
    old.delete(k);
    const ol = parseFloat(ex.style.left), ot = parseFloat(ex.style.top), nl = parseFloat(nu.style.left), nt = parseFloat(nu.style.top);
    ex.className = nu.className; ex.style.cssText = nu.style.cssText; if (nu.title !== ex.title) ex.title = nu.title;
    if (k.startsWith('t:') && (Math.abs(ol - nl) > .5 || Math.abs(ot - nt) > .5)) {
      const t = tok(nu.dataset.id), cells = Math.max(Math.abs(nl - ol), Math.abs(nt - ot)) / c;
      if (state.fxOff || state.dragId === nu.dataset.id || ($('#wrap') || {}).classList?.contains('dragging')) ex.style.transition = 'left 80ms linear, top 80ms linear';
      else {
        // v.0305 (GM note): a square-by-square walk (Resolve) glides at the walk's own pace, linearly, as one smooth move
        // with one continuous trail. It used to start a slow 650 ms eased glide on every square, so the token kept
        // restarting from mid-way and each step drew its own trail from where the token wasn't.
        const now = performance.now(), gap = now - (ex.__stepAt || 0), stepping = t && t.kind !== 'crawler' && cells <= 1.5 && (t.walking || gap < 450);
        ex.__stepAt = now;
        const dur = stepping ? Math.round(Math.max(110, Math.min(320, t.walking && gap >= 450 ? (typeof WALK_MS === 'number' ? WALK_MS : 190) : gap)))
          : t && t.kind === 'crawler' ? Math.min(730, Math.max(290, cells * 92)) : Math.max(650, Math.min(1600, cells * 5 / 30 * 2000));
        ex.style.transition = stepping ? `left ${dur}ms linear, top ${dur}ms linear` : `left ${dur}ms cubic-bezier(.2,.7,.3,1), top ${dur}ms cubic-bezier(.2,.7,.3,1)`;
        if (t && cells >= .9 && !state.fxOff) { const h = (t.size * c) / 2; FX_TRAILS.push({ a: { x: ol + h, y: ot + h }, b: { x: nl + h, y: nt + h }, t0: now, dur, color: t.color || '#38bdf8', cont: stepping && gap < 450, step: stepping }); }
      }
    }
    if (ex.innerHTML !== nu.innerHTML) ex.innerHTML = nu.innerHTML;
    out.push(ex);
  }
  old.forEach(el => el.remove());
  out.forEach((el, i) => { if (box.children[i] !== el) box.insertBefore(el, box.children[i] || null); });
  box.__html = html; box.__n = box.childElementCount;
  if (state.tokens.some(t => t.dodgeAt && Date.now() - t.dodgeAt < 600)) { clearTimeout(patchTokens.dT); patchTokens.dT = setTimeout(() => renderBoard(), 650); }
}
function dodgeStyle(t) { // Evade sidestep: a quick hop sideways, away from the attacker's line (old app's dodge)
  if (!t.dodgeAt || Date.now() - t.dodgeAt > 600 || !t.dodgeFrom) return '';
  const dx = t.dodgeFrom.x - t.x, dy = t.dodgeFrom.y - t.y, L = Math.hypot(dx, dy) || 1, s = state.map.cell * .22 * (t.dodgeSide || 1);
  return `;--ddx:${(-dy / L * s).toFixed(1)}px;--ddy:${(dx / L * s).toFixed(1)}px`;
}
function statusBadge(t) {
  if (t.kind === 'crawler' && t.dying != null && !t.dead) return '<span class="stBadge downed">DOWNED</span>';
  if (t.dead) return `<span class="stBadge ${t.looted ? 'looted' : 'slain'}">${t.kind === 'crawler' ? 'DEAD' : t.looted ? 'LOOTED' : 'SLAIN'}</span>`;
  return '';
}

