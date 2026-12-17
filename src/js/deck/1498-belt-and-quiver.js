/* ---------- v.0314 (GM request): the 💣 Bomb Belt and the 🏹 Quiver ----------
   Every crawler has both. They're screen elements for keeping special things at hand, not items you have to find.
     • Bomb Belt: 4 slots for explosives, potions and throwables.
     • Quiver: 3 slots for special arrows and bolts. Plain arrows never go in it: they're just the ammo count.
   Costs work like the Hotlist: putting something on costs 1 Action in a fight. Throwing a bomb from the belt is 1 Action
   (2 from the bag); a potion from the belt is 1 Action. Nocking a special arrow from the quiver is free; from the bag it's a
   Retrieve, 1 Action, in a fight.
   Shown as: two collapsible strips on the deck's ⚔️ Combat tab and on the GM's crawler panel. The header shows the art (the
   quiver is drawn live with whatever special arrows are in it, dropping into the mouth). Open, each slot is an icon: tap to
   use (aim a bomb, drink a potion, nock an arrow, which lights up while nocked); the small × takes it off; an empty slot is a
   ＋ picker of what's in the bag that fits. Item art comes from assets/items/<item-name>.png when there is one. */
const PACKS = { belt: { n: 4, label: 'Bomb Belt', icon: '💣', art: 'assets/gear/bomb-belt.png', about: 'explosives, potions, throwables' },
  quiver: { n: 3, label: 'Quiver', icon: '🏹', art: 'assets/gear/quiver.png', about: 'special arrows and bolts' } };
const QGEOM = { quiver: { x: 53.7, y: 207.7, w: 305.4 }, slots: [
  { cx: 251.4, cy: 218.5, deg: -17.4, w: 305.5, ex: 249.7, ey: 246.6, dx: .235, dy: -.972, trim: 28.6 },
  { cx: 302.0, cy: 220.6, deg: 4.3, w: 305.5, ex: 280.0, ey: 260.2, dx: .577, dy: -.816, trim: 28.6 },
  { cx: 287.5, cy: 189.2, deg: -6.9, w: 305.5, ex: 264.3, ey: 253.2, dx: .408, dy: -.913, trim: 28.6 }] };
const packArtSlug = n => String(n || '').toLowerCase().replace(/^rigged arrow:.*$/, 'rigged-arrow').replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const PACK_IMG = {};
function packArtImg(src, onload) { // cached; null until loaded, false if missing
  let e = PACK_IMG[src]; if (!e) { e = PACK_IMG[src] = { img: new Image(), ok: null }; e.img.onload = () => { e.ok = true; (e.cbs || []).forEach(f => f()); }; e.img.onerror = () => { e.ok = false; (e.cbs || []).forEach(f => f()); }; e.img.src = src; }
  if (e.ok === null && onload) (e.cbs = e.cbs || []).push(onload);
  return e.ok ? e.img : e.ok === false ? false : null;
}
const itemArtSrc = it => `assets/items/${packArtSlug(it && it.name)}.png`;
// ---- what fits where ----
function packFits(kind, it) {
  if (!it || it.lootBox || num(it.qty, 1) <= 0) return false;
  if (kind === 'quiver') return !!(it.ammo && specialAmmo(it) && (/^(bow|crossbow)$/i.test(it.ammo.kind || '') || /arrow|bolt/i.test(it.name || ''))); // v.0389: plain arrows never go in
  if (it.ammo || it.slot !== 'none') return false;
  if (typeof explosiveOf === 'function' && explosiveOf(it)) return true;
  return !!it.consumable && /potion|antidote|elixir|vial|flask|tonic|grenade|bomb|molotov|throw/i.test(`${it.name} ${it.notes || ''}`);
}
const packsOf = t => { t.packs = t.packs || {}; for (const k of Object.keys(PACKS)) { const a = t.packs[k] = Array.isArray(t.packs[k]) ? t.packs[k] : []; while (a.length < PACKS[k].n) a.push(null); a.length = PACKS[k].n; } return t.packs; };
const packHas = (t, id, kind) => !!(t && t.packs && Object.entries(t.packs).some(([k, a]) => (!kind || k === kind) && Array.isArray(a) && a.includes(id)));
const inFight = () => { const c = state.combat; return !!(c.active && !c.quiet && c.round > 0); };
function packClean(t) { if (!t.packs) return; for (const k of Object.keys(PACKS)) packsOf(t)[k] = t.packs[k].map(id => { const i = id && itemOf(t, id); return i && num(i.qty, 1) > 0 && packFits(k, i) ? id : null; }); }
// v.0396 (GM rule): whatever goes into a pack (🧪 Satchel, 🏹 Quiver, 💣 Bomb Belt) also goes on the Hotlist, as part of the same
// move, and the move costs exactly what putting it on the Hotlist costs: 1 Action (a Retrieve) in a fight, free out of combat or in
// Setup, and nothing extra if it's already on the Hotlist. If the Hotlist is full it still goes in the pack (same cost).
function packPut(t, kind, slot, itemId) {
  const P = PACKS[kind], it = itemOf(t, itemId); if (!P || !t) return 'Pick a crawler.';
  if (!packFits(kind, it)) return `${it ? it.name : 'That'} doesn't go on the ${P.label}.`;
  const a = packsOf(t)[kind]; if (a.includes(itemId)) return `${it.name} is already on the ${P.label}.`;
  if (slot == null || a[slot]) slot = a.indexOf(null); if (slot < 0) return `The ${P.label} is full (${P.n}).`;
  const bar = t.hotbar = Array.isArray(t.hotbar) ? t.hotbar : [], onHot = bar.some(x => x && x.type === 'item' && x.ref === itemId), free = bar.findIndex(x => !x);
  const fight = !!state.combat.active, cost = fight && !onHot;
  if (fight && typeof debuffBlock === 'function') { const why = debuffBlock(t, 'item'); if (why) return why; }
  if (cost) { if (num(t.actions) < 1) return `${t.name} has no Actions left (putting ${it.name} on costs 1 Action, the same as Retrieving it to the Hotlist).`; t.actions = num(t.actions) - 1; }
  a[slot] = itemId; if (!onHot && free >= 0) bar[free] = { type: 'item', ref: itemId };
  log(`${P.icon} ${t.name} puts ${it.name} on their ${P.label}${onHot ? '' : free >= 0 ? ' and Hotlist' : ' (the Hotlist is full)'}${cost ? ' (1 Action)' : ''}.`); return '';
}
function packTake(t, kind, slot) { const a = packsOf(t)[kind]; if (!a || !a[slot]) return ''; const it = itemOf(t, a[slot]); a[slot] = null; if (it) log(`${PACKS[kind].icon} ${t.name} takes ${it.name} off their ${PACKS[kind].label}.`); return ''; }
function beltUse(t, itemId) { // a potion or throwable that isn't an explosive: like using it from the Hotlist (1 Action in a fight)
  const it = itemOf(t, itemId); if (!it || !packHas(t, itemId, 'belt')) return 'That isn\'t on the belt.';
  const k = t.hotbar.length; t.hotbar.push({ type: 'item', ref: itemId });
  let r; try { r = useHotbar(t, k); } finally { t.hotbar.splice(k, 1); }
  return r === false ? `${t.name} can't use ${it.name} right now.` : '';
}
tidy = (orig => function () { const r = orig.apply(this, arguments); if (!IS_PLAYER) for (const t of state.tokens) if (t.kind === 'crawler' && t.packs) try { packClean(t); } catch (e) {} return r; })(tidy);
// costs: nocking from the bag is a Retrieve (1 Action) in a fight; from the quiver it's free
usePower = (orig => function (t, it) {
  const nock = it && it.power && (it.power.fx || []).some(f => f.k === 'nock');
  if (nock && inFight() && t.nocked !== it.id && !packHas(t, it.id, 'quiver')) {
    if (num(t.actions) < 1) { toast(`${t.name} needs 1 Action to dig ${it.name} out of the bag (put it in the Quiver to nock it free).`); return false; }
    const r = orig.apply(this, arguments); if (r !== false && t.nocked === it.id) { t.actions = num(t.actions) - 1; log(`${t.name} digs ${it.name} out of the bag (Retrieve: 1 Action).`); } return r;
  }
  return orig.apply(this, arguments);
})(usePower);

// ---- the strips ----
let packOpen = (() => { try { return JSON.parse(localStorage.getItem('dccvtt.packsOpen')) || { belt: true, quiver: true }; } catch (e) { return { belt: true, quiver: true }; } })();
function slotIcon(it, kind) {
  const src = itemArtSrc(it), ok = packArtImg(src, () => packRedraw()), fb = kind === 'quiver' ? '🏹' : (typeof explosiveOf === 'function' && explosiveOf(it)) ? '💣' : '🧪';
  return ok ? `<img src="${src}" alt="" class="packImg">` : `<span class="abI">${fb}</span>`;
}
function packStripHTML(t, kind, gm) {
  const P = PACKS[kind], a = packsOf(t)[kind], items = a.map(id => id && itemOf(t, id)), n = items.filter(Boolean).length, open = !!packOpen[kind];
  const can = (t.inventory || []).filter(i => packFits(kind, i) && !a.includes(i.id)), cid = gm ? `data-cid="${t.id}"` : '';
  const slots = items.map((it, s) => {
    if (!it) return `<label class="packSlot empty" title="${can.length ? `Put something on the ${P.label} and Hotlist${state.combat.active && !state.combat.setup ? ' (1 Action)' : ''}` : 'Nothing in the bag fits here'}"><span>＋</span>${can.length ? `<select data-packput="${kind}" data-slot="${s}" ${cid}><option value="">＋ Add…</option>${can.map(i => `<option value="${i.id}">${esc(i.name)}${num(i.qty, 1) > 1 ? ` ×${num(i.qty, 1)}` : ''}</option>`).join('')}</select>` : ''}</label>`;
    const nocked = kind === 'quiver' && t.nocked === it.id, e = kind === 'belt' && typeof explosiveOf === 'function' && explosiveOf(it);
    const tip = kind === 'quiver' ? (nocked ? `${it.name}: nocked. Your next shot fires it. Tap to put it back.` : `${it.name}: tap to nock it (free from the Quiver).`) : e ? `${it.name}: tap to throw it (1 Action from the belt). ${expDesc(e)}.` : `${it.name}: tap to use it (1 Action from the belt).`;
    return `<div class="packSlot ${nocked ? 'on' : ''}"><button class="abBtn ic" data-packuse="${kind}" data-slot="${s}" data-iid="${it.id}" ${cid} title="${esc(tip)}">${slotIcon(it, kind)}<span class="abL">${esc(String(it.name).replace(/^(Stick of |Rigged Arrow: )/, ''))}</span>${num(it.qty, 1) > 1 ? `<span class="abAmmo">×${num(it.qty, 1)}</span>` : ''}</button><button class="packX" data-packoff="${kind}" data-slot="${s}" ${cid} title="Take it off">×</button></div>`;
  }).join('');
  return `<div class="packStrip ${open ? 'open' : ''}" data-pack="${kind}"><div class="packHead" data-packtoggle="${kind}"><canvas class="packArt" data-packart="${kind}" data-cid="${t.id}" width="152" height="152"></canvas>
    <div class="packTitle"><b>${P.label}</b><span class="muted small">${n}/${P.n} · ${P.about}</span></div><span class="grow"></span><span class="packChev">${open ? '▾' : '▸'}</span></div>
    ${open ? `<div class="packSlots">${slots}</div>` : ''}</div>`;
}
// v.0358: the 🧪 Potion Satchel (1549-potion-satchel.js) comes first, when it's set up
const packsHTML = (t, gm) => !t || t.kind !== 'crawler' || t.dead ? '' : `<div class="packsRow">${PACKS.potions ? packStripHTML(t, 'potions', gm) : ''}${packStripHTML(t, 'quiver', gm)}${packStripHTML(t, 'belt', gm)}</div>`;
deckHTML = (orig => function () {
  const h = orig.apply(this, arguments), t = tok(deckClaim()); if (!t || deckTab !== 'combat') return h;
  const box = packsHTML(t, false); return box && h.includes('<div class="deckMapBox">') ? h.replace('<div class="deckMapBox">', box + '<div class="deckMapBox">') : h;
})(deckHTML);
spellActionRowsHTML = (orig => function (t) { const h = orig.apply(this, arguments); return (sUI.atkTab || 'hot') === 'hot' && !IS_PLAYER ? packsHTML(t, true) + h : h; })(spellActionRowsHTML);
// header art: the belt picture, or the quiver drawn with its loaded arrows dropping into the mouth
function drawQuiver(cv, t) {
  const g = cv.getContext('2d'), S = cv.width / 512, q = packArtImg(PACKS.quiver.art, packRedraw), mask = packArtImg('assets/gear/quiver-allowed.png', packRedraw);
  g.clearRect(0, 0, cv.width, cv.height);
  if (!q) { g.font = `${cv.width * .55}px serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('🏹', cv.width / 2, cv.height / 2); return; }
  g.drawImage(q, QGEOM.quiver.x * S, QGEOM.quiver.y * S, QGEOM.quiver.w * S, QGEOM.quiver.w * S);
  const ids = packsOf(t).quiver; if (!ids.some(Boolean) || !mask) return;
  const L = document.createElement('canvas'); L.width = L.height = 512; const c = L.getContext('2d');
  ids.forEach((id, s) => { const it = id && itemOf(t, id); if (!it) return; const G = QGEOM.slots[s];
    const img = packArtImg(itemArtSrc(it), packRedraw) || packArtImg('assets/items/arrow.png', packRedraw); if (!img) return;
    const bx = G.ex - G.dx * G.trim, by = G.ey - G.dy * G.trim, nx = -G.dy, ny = G.dx, F = 2000;
    c.save(); c.beginPath(); c.moveTo(bx + nx * F, by + ny * F); c.lineTo(bx + nx * F + G.dx * F, by + ny * F + G.dy * F); c.lineTo(bx - nx * F + G.dx * F, by - ny * F + G.dy * F); c.lineTo(bx - nx * F, by - ny * F); c.closePath(); c.clip();
    c.translate(G.cx, G.cy); c.rotate(G.deg * Math.PI / 180); c.drawImage(img, -G.w / 2, -G.w / 2, G.w, G.w); c.restore(); });
  c.globalCompositeOperation = 'destination-in'; c.drawImage(mask, 0, 0, 512, 512);
  g.drawImage(L, 0, 0, cv.width, cv.height);
}
function drawBelt(cv) {
  const g = cv.getContext('2d'), b = packArtImg(PACKS.belt.art, packRedraw); g.clearRect(0, 0, cv.width, cv.height);
  if (b) g.drawImage(b, 0, 0, cv.width, cv.height); else { g.font = `${cv.width * .55}px serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('💣', cv.width / 2, cv.height / 2); }
}
function packRedraw() { document.querySelectorAll('canvas[data-packart]').forEach(cv => { const t = tok(cv.dataset.cid); if (!t) return; try { cv.dataset.packart === 'quiver' ? drawQuiver(cv, t) : drawBelt(cv); } catch (e) {} }); }
if (IS_DECK) renderDeck = (orig => function () { const r = orig.apply(this, arguments); try { packRedraw(); } catch (e) {} return r; })(renderDeck);
renderSide = (orig => function () { const r = orig.apply(this, arguments); try { packRedraw(); } catch (e) {} return r; })(renderSide);
// ---- taps ----
function packAct(t, op, kind, slot, itemId) {
  if (op === 'put') return packPut(t, kind, slot, itemId);
  if (op === 'take') return packTake(t, kind, slot);
  const id = packsOf(t)[kind][slot], it = id && itemOf(t, id); if (!it) return 'That slot is empty.';
  if (kind === 'quiver') { const r = usePower(t, it); return r === false ? `${t.name} can't nock ${it.name} right now.` : ''; }
  return beltUse(t, id);
}
document.addEventListener('click', ev => {
  const tg = ev.target.closest && ev.target.closest('[data-packtoggle], [data-packuse], [data-packoff]'); if (!tg) return;
  if (tg.dataset.packtoggle && ev.target.closest('select, button')) return;
  ev.stopImmediatePropagation(); ev.preventDefault();
  if (tg.dataset.packtoggle) { packOpen[tg.dataset.packtoggle] = !packOpen[tg.dataset.packtoggle]; try { localStorage.setItem('dccvtt.packsOpen', JSON.stringify(packOpen)); } catch (e) {} if (IS_DECK) renderDeck(); else renderSide(); return; }
  const kind = tg.dataset.packuse || tg.dataset.packoff, slot = num(tg.dataset.slot), cid = tg.dataset.cid || deckClaim(), t = tok(cid); if (!t) return;
  const op = tg.dataset.packoff ? 'take' : 'use', id = packsOf(t)[kind][slot], it = id && itemOf(t, id);
  if (op === 'use' && kind === 'belt' && it && typeof explosiveOf === 'function' && explosiveOf(it)) return expAimStart(t.id, it.id); // aim first, then it's thrown like any explosive
  if (IS_DECK) return dkSend('deckPack', { op, pk: kind, slot });
  let why = ''; mutate(() => { why = packAct(t, op, kind, slot); if (why) return false; }); if (why) toast(why);
}, true);
document.addEventListener('change', ev => {
  const s = ev.target.closest && ev.target.closest('select[data-packput]'); if (!s || !s.value) return;
  const kind = s.dataset.packput, slot = num(s.dataset.slot), t = tok(s.dataset.cid || deckClaim()), itemId = s.value; if (!t) return;
  if (IS_DECK) return dkSend('deckPack', { op: 'put', pk: kind, slot, itemId });
  let why = ''; mutate(() => { why = packPut(t, kind, slot, itemId); if (why) return false; }); if (why) toast(why);
}, true);
handleRequest = (orig => function (m) {
  if (m && m.kind === 'deckPack') { const t = deckClaimOK(m); if (!t || !PACKS[m.pk] || !['put', 'take', 'use'].includes(m.op)) return; let why = '';
    mutate(() => { why = packAct(t, m.op, m.pk, num(m.slot), m.itemId); if (why) return false; }); if (why) { deckNote(t, why); commit(); } return; }
  return orig.apply(this, arguments);
})(handleRequest);
document.head.insertAdjacentHTML('beforeend', `<style>
  .packsRow { display: flex; flex-direction: column; gap: 8px; margin: 6px 0 10px }
  .packStrip { border: 1px solid rgba(148,163,184,.25); border-radius: 12px; background: rgba(255,255,255,.025); overflow: hidden }
  .packStrip.open { border-color: rgba(251,191,36,.35) }
  .packHead { display: flex; align-items: center; gap: 10px; padding: 4px 10px 4px 4px; cursor: pointer; user-select: none }
  .packArt { width: 76px; height: 76px; flex: none; filter: drop-shadow(0 3px 5px rgba(0,0,0,.5)) }
  .packTitle { display: flex; flex-direction: column; line-height: 1.2 } .packTitle b { letter-spacing: .02em }
  .packChev { color: #94a3b8; font-size: 14px }
  .packSlots { display: flex; gap: 8px; padding: 2px 10px 10px; flex-wrap: wrap }
  .packSlot { position: relative; width: 64px; height: 64px }
  .packSlot .abBtn { width: 64px; height: 64px; margin: 0 }
  .packSlot.on .abBtn { border-color: #fbbf24; box-shadow: 0 0 0 2px rgba(251,191,36,.45), 0 0 14px rgba(251,191,36,.35) }
  .packSlot .packImg { width: 46px; height: 46px; object-fit: contain; filter: drop-shadow(0 2px 3px rgba(0,0,0,.6)) }
  .packX { position: absolute; top: -6px; right: -6px; width: 18px; height: 18px; border-radius: 50%; padding: 0; font-size: 12px; line-height: 16px; background: #1e293b; border: 1px solid #475569; color: #cbd5e1 }
  .packSlot.empty { display: flex; align-items: center; justify-content: center; border: 1px dashed rgba(148,163,184,.4); border-radius: 10px; color: #64748b; font-size: 22px; cursor: pointer }
  .packSlot.empty select { position: absolute; inset: 0; opacity: 0; cursor: pointer }
</style>`);
