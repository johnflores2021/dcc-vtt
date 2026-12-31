/* ---------- v.0655 (GM: "can we jazz up the menus and interfaces to look better right now its just a box with text and a few buttons"; the title and "You died" pictures are his): 🖼️ the look of the menus ----------
   One look for every window: his blue and gold frame (assets/skin/show-frame-modal.png), night blue instead of brown, a picture beside everything you can own, and you standing next to it. The styles are in app.css under v.0655.
   • gItemKey(i) says what an item is in a word or two, gItemPic(key, grade) draws its tile. A new kind of item only needs a row in GAME_PICS: a picture from assets/icons, or #name for a symbol in assets/skin/talent-icons.svg, or a shape in PIC_SHAPE.
   • gameFigPic(token or person, 'full' | 'bust') is a still picture of a figure: the stand-in until there's a painted one. Paint one and name it in GAME_PORTRAITS, and it takes over.
     It's taken once per outfit in a 3D window that is closed again right after, so nothing stays open behind the menus. */
const PIC_SHAPE = { // 24 x 24
  helm: 'M12 2C7 2 4 6 4 11v8l4 3v-8h3v7h2v-7h3v8l4-3v-8c0-5-3-9-8-9zm-1 3h2v6h-2z', plate: 'M7 2 3 5v6l2 2-1 8h16l-1-8 2-2V5l-4-3-2 3h-6zm4 5h2v12h-2z', arms: 'M4 3h6l1 6-2 3 1 9H5l-1-9-1-3zm10 0h6l1 6-1 3-1 9h-5l1-9-2-3z', legs: 'M5 2h14l1 8-2 12h-4l-1-11h-2L10 22H6L4 10zM6 5v1h12V5z' };
const GAME_PICS = { box: 'emo-loot-box', potion: 'potion-heal-m', mpotion: 'potion-mana-m', shield: 'shield', offhand: 'dagger', libram: 'emo-book', Mace: 'club', Longsword: 'longsword', Dagger: 'dagger', Bow: 'bow', Quarterstaff: 'quarterstaff', Greatsword: '#broadsword', 'Battle Axe': 'axe', Rapier: 'rapier', Knuckles: '#brass-knuckles', Wand: '#crystal-wand', Crossbow: 'crossbow',
  'head heavy': '!helm', 'torso heavy': '!plate', head: '#hood', torso: '#robe', 'torso medium': 'emo-jacket', arms: '!arms', gloves: '#mailed-fist', legs: '!legs', feet: '#leather-boot', bag: 'ui-backpack' };
/* v.0657 (GM: "for all gear pieces id like to include what slot it fills"): wherever gear is named (Bag, shop, opened boxes, what you'd be replacing) its slot comes first */
const GAME_SLOTS = { head: 'Head', torso: 'Chest', arms: 'Arms', gloves: 'Hands', legs: 'Legs', feet: 'Feet' };
const gSlotName = i => !i || i.gbox || i.gk ? '' : GAME_SLOTS[i.slot] || (i.shield || i.off ? 'Off hand' : i.skill ? num(i.hands) > 1 || (GAME_WEAPONS[i.skill] || {}).both ? 'Weapon, both hands' : 'Weapon' : '');
const gSlotHTML = i => { const n = typeof i === 'string' ? i : gSlotName(i); return n ? `<u class="gwSlotN">${n}</u>` : ''; };
const gItemKey = i => i.gbox ? 'box' : i.gk || (GAME_LOOK[i.wt] ? `${i.slot} ${i.wt}` : i.wt || i.skill || 'bag');
function gItemPic(key, tier = 0, cls = '') {
  const k = String(key || 'bag'), P = GAME_PICS[k] || GAME_PICS[k.split(' ')[0]] || GAME_PICS.bag, c = (GAME_TIERS[tier] || GAME_TIERS[0]).c;
  return `<i class="gwIc ${cls}" style="--t:${c}" data-tier="${num(tier)}" aria-hidden="true">${P[0] === '#' ? `<svg viewBox="0 0 512 512"><use href="assets/skin/talent-icons.svg${P}"/></svg>` : P[0] === '!' ? `<svg viewBox="0 0 24 24"><path fill-rule="evenodd" d="${PIC_SHAPE[P.slice(1)]}"/></svg>` : `<img src="assets/icons/${P}.png" alt="">`}</i>`;
}
const GAME_SKILL_PICS = { Dodge: 'dodge', Stealth: 'stealth', Lore: 'lore', 'Shield Block': 'shield-block', Unarmed: 'unarmed-combat', Parry: 'shield-riposte' };
const gSkillPic = n => { const p = GAME_SKILL_PICS[n], a = Object.values(GAME_AB).find(q => q.skill === n); return `<i class="gwIc sk" aria-hidden="true">${p ? `<img src="assets/icons/${p}.png" alt="">` : a ? a.icon : '⭐'}</i>`; };
const GAME_PORTRAITS = {}; // npc: file. guide, shop, quest
GP.figs = GP.figs || new Map();
const gameFigKey = (t, cut) => { const n = t && dollName(t.kind === 'crawler' ? dollOf(t) : t.figure); return n ? n + '|' + cut : ''; };
function gameFigPic(t, cut = 'full') { // '' until it's there; then the menus draw themselves again
  const k = gameFigKey(t, cut); if (!k) return ''; const have = GP.figs.get(k); if (have) return have === 1 ? '' : have; GP.figs.set(k, 1); const name = k.slice(0, k.lastIndexOf('|')); let tries = 0;
  const go = () => { if (V25.failed || !V25.T || !V25.bodySpec) { if (++tries < 40) setTimeout(go, 250); return; } if (!dollLoad(name)) { if (++tries < 40) setTimeout(go, 250); return; }
    try { GP.figs.set(k, gameFigShot(name, cut)); GP.winH = null; GP.pageH = null; gameUI(); } catch (e) { console.warn('game figure', e); } }; setTimeout(go, 0); return '';
}
function gameFigShot(name, cut) {
  const T = V25.T, bust = cut === 'bust', w = bust ? 420 : 400, h = bust ? 520 : 840, r = v25Renderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); r.outputColorSpace = T.SRGBColorSpace; r.setPixelRatio(1); r.setSize(w, h, false);
  try { const sc = new T.Scene(), cam = new T.PerspectiveCamera(26, w / h, .1, 50), D = v25BodyMake(name, 1), o = { body: D, face: Math.PI / 2, bodyName: name, ready: false }, H = V25_FIG_H; sc.add(D.m); v25BodyPose(o, { x: 0, y: 0, z: 0 }, .016); D.m.rotation.y = bust ? .28 : -.32; D.m.position.set(0, 0, 0);
    cam.position.set(0, H * (bust ? .84 : .58), H * (bust ? 1.18 : 2.42)); cam.lookAt(0, H * (bust ? .77 : .49), 0); r.render(sc, cam); return r.domElement.toDataURL('image/webp', .9); } finally { r.dispose(); r.forceContextLoss(); }
}
const gameHero = (src, name, sub = '', cls = '') => `<div class="gwHero ${cls}"><div class="gwStage">${src ? `<img src="${src}" alt="">` : ''}</div>${name ? `<b>${esc(name)}</b>` : ''}${sub ? `<span>${sub}</span>` : ''}</div>`;
const gameMeHero = me => gameHero(gameFigPic(me), me.name, `${GAME_CLASSES[me.g.cls].name}, Level ${num(me.g.level, 1)}`);
const gameNpcHero = (npc, name) => { const n = (state.game.things || []).find(q => q.npc === npc); return gameHero(GAME_PORTRAITS[npc] ? `assets/game/${GAME_PORTRAITS[npc]}` : n ? gameFigPic(n, 'bust') : '', name, '', 'npc'); };
const gameTiles = L => `<div class="gwTiles">${L.filter(Boolean).map(([ic, v, n, tip]) => `<div ${tip ? `title="${esc(tip)}"` : ''}><i aria-hidden="true">${ic}</i><b>${v}</b><span>${n}</span></div>`).join('')}</div>`;
