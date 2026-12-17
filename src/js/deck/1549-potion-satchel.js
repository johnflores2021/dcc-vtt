/* ---------- v.0358 (GM request): the 🧪 Potion Satchel replaces the drawn potion belt ----------
   • Potions get their own collapsible box, the same as the 🏹 Quiver and 💣 Bomb Belt: 4 slots, art in the header
     (assets/gear/potion-satchel.png, the GM's own Gemini art since v.0359), tap a slot to drink, × takes it off, ＋ picks from the bag.
   • Costs are the Bomb Belt's: putting a potion in costs 1 Action in a fight, drinking from the satchel is 1 Action.
   • The Bomb Belt is explosives and throwables only now. Potions already on a belt move into the satchel (while there's room).
   • The old leather potion belt (1405-potion-belt.js) isn't drawn any more. Slots show the painted bottle art by kind and size. */
PACKS.potions = { n: 4, label: 'Potion Satchel', icon: '🧪', art: 'assets/gear/potion-satchel.png', about: 'potions and elixirs' };
PACKS.belt.about = 'explosives and throwables';
if (packOpen.potions === undefined) packOpen.potions = true;
packFits = (orig => function (kind, it) {
  if (kind === 'potions') return !!it && !it.lootBox && num(it.qty, 1) > 0 && isPotion(it);
  if (kind === 'belt' && isPotion(it)) return false;
  return orig.apply(this, arguments);
})(packFits);
// potions on an old Bomb Belt move into the satchel before the belt is tidied
packClean = (orig => function (t) {
  if (t && t.packs && Array.isArray(t.packs.belt)) {
    const sat = packsOf(t).potions;
    t.packs.belt = t.packs.belt.map(id => { const it = id && itemOf(t, id); if (!it || !isPotion(it)) return id; const k = sat.indexOf(null); if (k >= 0 && !sat.includes(id)) sat[k] = id; return null; });
  }
  return orig.apply(this, arguments);
})(packClean);
// drinking from the satchel: like the belt (a Hotlist use, 1 Action in a fight)
packAct = (orig => function (t, op, kind, slot, itemId) {
  if (kind !== 'potions' || op !== 'use') return orig.apply(this, arguments);
  const id = packsOf(t).potions[slot], it = id && itemOf(t, id); if (!it) return 'That slot is empty.';
  const k = t.hotbar.length; t.hotbar.push({ type: 'item', ref: id });
  let r; try { r = useHotbar(t, k); } finally { t.hotbar.splice(k, 1); }
  return r === false ? `${t.name} can't drink ${it.name} right now.` : '';
})(packAct);
// slot pictures: item art if there is any, otherwise the painted bottle for its kind and strength
slotIcon = (orig => function (it, kind) {
  if (kind !== 'potions' || !it) return orig.apply(this, arguments);
  if (packArtImg(itemArtSrc(it), () => packRedraw())) return orig.apply(this, arguments);
  const L = potionLook(it); return `<img src="${uiArtSrc(`potion-${L.kind}-${'sml'[L.size - 1] || 's'}`)}" alt="" class="packImg">`;
})(slotIcon);
packStripHTML = (orig => function (t, kind) {
  const h = orig.apply(this, arguments);
  return kind === 'potions' ? h.replace(/\(1 Action from the belt\)/g, '(1 Action from the satchel)') : h;
})(packStripHTML);
// header art for the satchel (and anything else that isn't the quiver): the picture, or its emoji until the art exists
// v.0360: like the Quiver, the art shows what's in it.
//   Satchel: the empty bag (potion-satchel-empty.png) with one painted bottle per filled slot, recoloured for the potion's
//   kind (assets/gear/satchel/s<slot>-<kind>.png, cut by tools/cut_potion_satchel.py). Drawn back to front: 4, 2, 1, 3.
//   Bomb Belt: each filled slot's explosive sticks up out of its pouch (item art if there is any, otherwise a drawn stick of
//   dynamite, goblin bundle, pipe bomb, tin-can IED or round bomb), then the pouch fronts are drawn back over them.
const SATCHEL_ORDER = [4, 2, 1, 3];
const BELT_POUCH = [ // 512-px art: pouch mouth (left x, right x, rim y at each end) and how low the front goes
  { x0: 78, x1: 148, y0: 290, y1: 284, bot: 362 }, { x0: 170, x1: 240, y0: 300, y1: 296, bot: 388 },
  { x0: 264, x1: 336, y0: 300, y1: 287, bot: 380 }, { x0: 364, x1: 438, y0: 290, y1: 280, bot: 370 }];
function drawSatchel(cv, t) {
  const g = cv.getContext('2d'), W = cv.width, P = PACKS.potions, ids = packsOf(t).potions;
  const empty = packArtImg('assets/gear/potion-satchel-empty.png', packRedraw); g.clearRect(0, 0, W, W);
  if (!empty) { const b = packArtImg(P.art, packRedraw); if (b) g.drawImage(b, 0, 0, W, W); else { g.font = `${W * .55}px serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(P.icon, W / 2, W / 2); } return; }
  g.drawImage(empty, 0, 0, W, W);
  for (const slot of SATCHEL_ORDER) { const id = ids[slot - 1], it = id && itemOf(t, id); if (!it) continue;
    const L = packArtImg(`assets/gear/satchel/s${slot}-${potionLook(it).kind}.png`, packRedraw); if (L) g.drawImage(L, 0, 0, W, W); }
}
function bombLook(it) { const n = low(it.name || ''); return /molotov|cocktail|fire ?bomb|incendiar/.test(n) ? 'molotov' : /pipe/.test(n) ? 'pipe' : /improvised|\bied\b|can\b/.test(n) ? 'can' : /goblin/.test(n) && /dynamite/.test(n) ? 'goblin' : /dynamite/.test(n) ? 'stick' : 'round'; }
function drawBomb(g, kind, cx, base, w) { // drawn standing on 'base' (hidden by the pouch), w = pouch width
  const stick = (x, top, sw, col) => {
    const gr = g.createLinearGradient(x - sw / 2, 0, x + sw / 2, 0); gr.addColorStop(0, '#5a0d0d'); gr.addColorStop(.35, col); gr.addColorStop(.6, '#ef5350'); gr.addColorStop(1, '#4a0a0a');
    g.fillStyle = gr; g.fillRect(x - sw / 2, top, sw, base - top); g.fillStyle = 'rgba(255,240,210,.85)'; g.fillRect(x - sw / 2, top + (base - top) * .3, sw, (base - top) * .14);
    g.fillStyle = '#3b2412'; g.beginPath(); g.ellipse(x, top, sw / 2, sw / 5, 0, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#d6c2a0'; g.lineWidth = Math.max(2, sw / 7); g.beginPath(); g.moveTo(x, top); g.quadraticCurveTo(x + sw * .6, top - sw * .9, x + sw * .2, top - sw * 1.5); g.stroke();
    g.fillStyle = '#fbbf24'; g.beginPath(); g.arc(x + sw * .2, top - sw * 1.5, sw / 5, 0, Math.PI * 2); g.fill(); };
  if (kind === 'stick') stick(cx, base - w * 1.25, w * .34, '#c62828');
  else if (kind === 'goblin') { const sw = w * .26; [-1, 0, 1].forEach(k => stick(cx + k * sw * .95, base - w * (k ? 1.05 : 1.25), sw, k ? '#b71c1c' : '#c62828'));
    g.fillStyle = 'rgba(190,195,200,.9)'; g.fillRect(cx - sw * 1.5, base - w * .72, sw * 3, sw * .55); }
  else if (kind === 'pipe') { const pw = w * .42, top = base - w * 1.05, gr = g.createLinearGradient(cx - pw / 2, 0, cx + pw / 2, 0);
    gr.addColorStop(0, '#3f3a36'); gr.addColorStop(.4, '#8d6e63'); gr.addColorStop(.6, '#a1887f'); gr.addColorStop(1, '#2e2a27'); g.fillStyle = gr; g.fillRect(cx - pw / 2, top, pw, base - top);
    g.fillStyle = '#5d4037'; g.fillRect(cx - pw / 2 - 3, top - 4, pw + 6, 10); g.fillStyle = 'rgba(200,200,205,.85)'; g.fillRect(cx - pw / 2, top + (base - top) * .4, pw, 9);
    g.strokeStyle = '#d6c2a0'; g.lineWidth = 3; g.beginPath(); g.moveTo(cx, top - 4); g.quadraticCurveTo(cx + 14, top - 20, cx + 6, top - 30); g.stroke(); }
  else if (kind === 'can') { const cw = w * .62, top = base - w * .95, gr = g.createLinearGradient(cx - cw / 2, 0, cx + cw / 2, 0);
    gr.addColorStop(0, '#546e7a'); gr.addColorStop(.45, '#cfd8dc'); gr.addColorStop(1, '#455a64'); g.fillStyle = gr; g.fillRect(cx - cw / 2, top, cw, base - top);
    g.fillStyle = '#90a4ae'; g.beginPath(); g.ellipse(cx, top, cw / 2, cw / 7, 0, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#ef4444'; g.lineWidth = 3; g.beginPath(); g.moveTo(cx - 6, top); g.lineTo(cx - 12, top - 16); g.stroke(); g.strokeStyle = '#3b82f6'; g.beginPath(); g.moveTo(cx + 5, top); g.lineTo(cx + 12, top - 14); g.stroke();
    g.fillStyle = '#ef4444'; g.beginPath(); g.arc(cx, top + 14, 5, 0, Math.PI * 2); g.fill(); }
  else { const r = w * .36, cy = base - w * .55, gr = g.createRadialGradient(cx - r * .35, cy - r * .35, r * .1, cx, cy, r);
    gr.addColorStop(0, '#6b7280'); gr.addColorStop(1, '#111827'); g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#4b5563'; g.fillRect(cx - r * .3, cy - r - 8, r * .6, 10); g.strokeStyle = '#d6c2a0'; g.lineWidth = 3; g.beginPath(); g.moveTo(cx, cy - r - 8); g.quadraticCurveTo(cx + 14, cy - r - 22, cx + 6, cy - r - 32); g.stroke(); }
}
function drawBeltLoaded(cv, t) {
  const g = cv.getContext('2d'), W = cv.width, k = W / 512, b = packArtImg(PACKS.belt.art, packRedraw); g.clearRect(0, 0, W, W);
  if (!b) { g.font = `${W * .55}px serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('💣', W / 2, W / 2); return; }
  g.drawImage(b, 0, 0, W, W);
  const ids = packsOf(t).belt; if (!ids.some(Boolean)) return;
  const L = document.createElement('canvas'); L.width = L.height = 512; const c = L.getContext('2d');
  // v.0361: painted bombs cut from the GM's Gemini edits of this belt (assets/gear/belt/s<slot>-<type>.png, tools/cut_bomb_belt.py)
  // sit behind the pouch rims already, so they go straight on; anything without one is drawn below and gets the fronts redrawn
  const painted = new Set();
  ids.forEach((id, s) => { const it = id && itemOf(t, id); if (!it) return; const has = k => !!packArtImg(`assets/gear/belt/s${s + 1}-${k}.png`, packRedraw); let ty = bombLook(it); if (ty === 'stick' && !has('stick')) ty = 'goblin'; if (ty === 'pipe' && !has('pipe')) ty = 'can'; /* v.0365: the junk-bomb set (tin cans and pipes) covers IEDs and pipe bombs */ if (ty !== 'round' && !has(ty)) ty = 'round'; // v.0363: painted goblin dynamite (single sticks) also stands in for plain dynamite
    // v.0362: every explosive uses the painted round bomb unless its own painted version exists
    const lay = packArtImg(`assets/gear/belt/s${s + 1}-${ty}.png`, packRedraw); if (lay) { g.drawImage(lay, 0, 0, W, W); painted.add(s); } });
  if (painted.size === ids.filter(Boolean).length) return;
  ids.forEach((id, s) => { const it = id && itemOf(t, id), P = BELT_POUCH[s]; if (!it || !P || painted.has(s)) return;
    const w = P.x1 - P.x0, cx = (P.x0 + P.x1) / 2, base = (P.y0 + P.y1) / 2 + w * .45, art = packArtImg(itemArtSrc(it), packRedraw);
    if (art) { const h = w * 1.5; c.drawImage(art, cx - h / 2, base - h, h, h); } else drawBomb(c, bombLook(it), cx, base, w); });
  // pouch fronts back over the bombs
  c.save(); c.beginPath(); BELT_POUCH.forEach(P => { c.moveTo(P.x0 - 4, P.y0); c.lineTo(P.x1 + 4, P.y1); c.lineTo(P.x1 + 4, P.bot); c.lineTo(P.x0 - 4, P.bot); c.closePath(); });
  c.clip(); c.drawImage(b, 0, 0, 512, 512); c.restore();
  g.drawImage(L, 0, 0, W, W);
}
packRedraw = function () {
  document.querySelectorAll('canvas[data-packart]').forEach(cv => {
    const t = tok(cv.dataset.cid), kind = cv.dataset.packart; if (!t) return;
    try {
      if (kind === 'quiver') return drawQuiver(cv, t);
      if (kind === 'potions') return drawSatchel(cv, t);
      if (kind === 'belt') return drawBeltLoaded(cv, t);
      const g = cv.getContext('2d'), P = PACKS[kind], b = packArtImg(P.art, packRedraw); g.clearRect(0, 0, cv.width, cv.height);
      if (b) g.drawImage(b, 0, 0, cv.width, cv.height); else { g.font = `${cv.width * .55}px serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(P.icon, cv.width / 2, cv.height / 2); }
    } catch (e) { console.warn('pack art', e); }
  });
};
// the old drawn belt is retired
beltHTML = () => '';
// v.0366: painted explosive icons (the GM's Gemini set, assets/icons/explosive-<type>.png): round bomb, dynamite stick,
// molotov, junk can. Used on the deck's Explosives hotkeys and the Bomb Belt slot buttons; the round bomb also became the
// general 💣 picture (ui-explosive). Item art of its own (assets/items/<name>.png) still wins in the belt slots.
function explosiveIconSlug(it) { const ty = bombLook(it); return 'explosive-' + ({ goblin: 'stick', stick: 'stick', pipe: 'can', can: 'can', molotov: 'molotov' }[ty] || 'round'); }
hotkeysHTML = (orig => function (t) { // 1500-icon-art already gave each Explosives hotkey the general 💣 picture: swap in its type
  const h = orig.apply(this, arguments); if (!h || !t) return h;
  return h.replace(/(data-exthrow="([^"]+)"[^>]*>(?:\s*<span class="abI[^"]*">\s*)?<img src="assets\/icons\/)ui-explosive(\.png")/g, (m, a, iid, b) => {
    const it = itemOf(t, iid); return it ? a + explosiveIconSlug(it) + b : m; });
})(hotkeysHTML);
slotIcon = (orig => function (it, kind) {
  if (kind !== 'belt' || !it || !(typeof explosiveOf === 'function' && explosiveOf(it))) return orig.apply(this, arguments);
  if (packArtImg(itemArtSrc(it), () => packRedraw())) return orig.apply(this, arguments);
  return `<img src="assets/icons/${explosiveIconSlug(it)}.png" alt="" class="packImg">`;
})(slotIcon);
// v.0385 (GM request): a row of three buttons above the packs — 🧪 Potion Satchel · 🏹 Quiver · 💣 Bomb Belt — each shows or hides its
// box completely (for crawlers who don't use one). Lit = shown. Remembered per device. The ▾ inside each box still folds its slots.
// v.0394 (GM request): on the player deck the three are columns instead: each button opens and closes its own column of slots
// right beneath it (art and count on top, slots stacked downward). No folding inside a column; the button is the only switch.
// v.0395 (GM request): each column is one framed piece. Closed, it's just the button. Opening it lights the frame (the button's
// own gold frame) and the frame grows downward to show the slots, so the button looks like it unfolds into the box; closing
// slides it back up into a button. The GM's crawler panel keeps the full-width strips.
let packHidden = (() => { try { return JSON.parse(localStorage.getItem('dccvtt.packsHidden')) || {}; } catch (e) { return {}; } })();
const PACK_ORDER = ['potions', 'quiver', 'belt'];
let packJustOpened = '';
if (IS_DECK) for (const k of PACK_ORDER) packOpen[k] = true; // deck columns always show their slots (not saved, so the GM panel keeps its own folds)
function packVisRow(root) {
  (root || document).querySelectorAll('.packsRow').forEach(row => {
    if (row.querySelector(':scope > .packVis, :scope > .packCol')) return;
    const btn = k => `<button class="${packHidden[k] ? '' : 'on'}" data-packvis="${k}" title="${packHidden[k] ? 'Open' : 'Close'} the ${PACKS[k].label}">${PACKS[k].icon} ${PACKS[k].label}</button>`;
    const strips = {}; row.querySelectorAll(':scope > .packStrip').forEach(s => { strips[s.dataset.pack] = s; if (!IS_DECK) s.hidden = !!packHidden[s.dataset.pack]; });
    if (!IS_DECK) { row.insertAdjacentHTML('afterbegin', `<div class="packVis">${PACK_ORDER.map(btn).join('')}</div>`); return; }
    row.classList.add('packCols');
    for (const k of PACK_ORDER) {
      const open = !packHidden[k], grow = open && k === packJustOpened;
      const col = document.createElement('div'); col.className = `packCol${open && !grow ? ' open' : ''}`; col.dataset.packcol = k;
      col.innerHTML = `${btn(k).replace('<button class="', '<button class="packColBtn ')}<div class="packBody"></div>`;
      const s = strips[k];
      if (s) {
        const head = s.querySelector('.packHead'); if (head) head.removeAttribute('data-packtoggle');
        const sub = s.querySelector('.packTitle .muted'); if (sub) sub.textContent = sub.textContent.split('·')[0].trim();
        col.querySelector('.packBody').appendChild(s);
      }
      row.appendChild(col);
      if (grow) requestAnimationFrame(() => requestAnimationFrame(() => col.classList.add('open'))); // starts as a button, then unfolds
    }
    packJustOpened = '';
  });
}
if (IS_DECK) renderDeck = (orig => function () { const r = orig.apply(this, arguments); try { packVisRow(document.getElementById('deckApp')); } catch (e) {} return r; })(renderDeck);
renderSide = (orig => function () { const r = orig.apply(this, arguments); try { if (!IS_PLAYER) packVisRow(document.getElementById('side')); } catch (e) {} return r; })(renderSide);
function packVisSet(k, hide) {
  packHidden[k] = hide; packJustOpened = hide ? '' : k; try { localStorage.setItem('dccvtt.packsHidden', JSON.stringify(packHidden)); } catch (x) {}
  if (IS_DECK) renderDeck(); else renderSide();
}
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-packvis]'); if (!b) return;
  e.stopImmediatePropagation(); e.preventDefault();
  const k = b.dataset.packvis, hide = !packHidden[k], col = b.closest('.packCol');
  if (!(hide && col && col.classList.contains('open'))) return packVisSet(k, hide);
  if (col.dataset.closing) return; col.dataset.closing = '1'; // fold back up into the button, then save it as closed
  col.classList.remove('open'); let done = false; const fin = () => { if (done) return; done = true; packVisSet(k, true); };
  col.querySelector('.packBody').addEventListener('transitionend', ev => { if (ev.propertyName === 'grid-template-rows') fin(); }, { once: true }); setTimeout(fin, 400);
}, true);
document.head.insertAdjacentHTML('beforeend', `<style>
  .packVis { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px }
  .packVis button, .packColBtn { height: 34px; font-size: 12px; font-weight: 700; white-space: nowrap; overflow: hidden; display: flex; align-items: center; justify-content: center; gap: 4px; padding: 0 2px !important }
  .packVis button:not(.on) { opacity: .6 }
  :is(.packVis button, .packColBtn) img { width: 16px !important; height: 16px !important; margin: 0 !important }
  .packStrip[hidden] { display: none !important }
  /* v.0394/v.0395: deck columns, each one frame that unfolds from its button */
  .packsRow.packCols { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px; align-items: start }
  .packCol { display: flex; flex-direction: column; min-width: 0; border: 1px solid rgba(148,163,184,.3); border-radius: 10px; background: rgba(255,255,255,.03);
    transition: border-color .25s, background-color .25s, box-shadow .25s }
  .packCol.open { border-color: rgba(251,191,36,.55); background: rgba(40,34,18,.55); box-shadow: 0 0 12px rgba(251,191,36,.12) }
  .packCol:not(.open) .packColBtn { opacity: .65 }
  .packCol .packColBtn, body.skinShow .packCol .packColBtn { width: 100%; margin: 0; border: 0 !important; border-image: none !important; background: transparent !important; box-shadow: none !important; transform: none !important }
  .packCol.open .packColBtn { color: #fff1c2 !important; text-shadow: 0 0 8px rgba(252,191,36,.55), 0 1px 2px #000 }
  .packBody { display: grid; grid-template-rows: 0fr; transition: grid-template-rows .3s cubic-bezier(.2,.8,.2,1) }
  .packCol.open .packBody { grid-template-rows: 1fr }
  .packBody > .packStrip { min-height: 0; overflow: hidden; border: 0 !important; border-image: none !important; background: transparent !important; border-radius: 0 !important; margin: 0 6px;
    border-top: 1px solid rgba(251,191,36,.25) !important; opacity: 0; transition: opacity .2s }
  .packCol.open .packBody > .packStrip { opacity: 1; transition: opacity .25s .08s }
  body.skinShow .packCol { border-color: transparent; border-radius: 0; background: transparent; border-image: url(assets/skin/show-btn.png) 40 fill / 9px stretch }
  body.skinShow .packCol.open { border-color: transparent; background: linear-gradient(180deg, rgba(58,48,22,.0) 0, rgba(28,24,13,.92) 40px, rgba(18,16,10,.95) 100%) padding-box;
    border-image: url(assets/skin/show-btn-primary.png) 40 / 9px stretch; box-shadow: 0 0 14px rgba(251,191,36,.18) }
  .packCol .packHead { flex-direction: column; gap: 0; padding: 6px 4px 2px; cursor: default; text-align: center }
  .packCol .packArt { width: 60px; height: 60px }
  .packCol .packTitle b, .packCol .packChev, .packCol .packHead > .grow { display: none }
  .packCol .packSlots { flex-direction: column; flex-wrap: nowrap; align-items: center; gap: 10px; padding: 4px 4px 12px }
</style>`);
