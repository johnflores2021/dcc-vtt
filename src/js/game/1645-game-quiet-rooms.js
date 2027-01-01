/* ---------- v.0668 (GM: "maybe we make the areas quite a bit larger in size"; "ya lets do that with the bigger rooms … lets have space for them in open rooms"): 🕯️ bigger areas, and rooms without a fight ----------
   The three quarters have about a dozen rooms now (GAME_RUN gen, 1600; it was 6 or 7). `fights` in GAME_RUN says how many of them have a group in it, the others are quiet. What a quiet room is, in this order as long as there are rooms left (GAME_QUIET):
   • spring: a fountain. One drink for the whole party, GAME_SPRING % of everybody's Health. Once.
   • open: nothing but floor, its furniture pushed to the walls. Space for a puzzle later (GM: pinned until it's talked through; docs/GAME.md, section 9).
   • scene: something strange to find (GAME_SCENES, a few for each area): props round the middle, and a line from the Announcer for whoever looks closer. Pays a few viewers, once.
   • cart: Tallow and her handcart: potions and two pieces of gear, and she buys. The same shop window as Pinch's.
   • stash: one of the area's chests stands in here instead of in a fight. No extra chest, so a bigger area gives no more loot.
   A quiet room is never the one with the way out, and the mini boss's room doesn't count. Everything here is a thing of the area (g.things), so who has seen it, the name over it and the minimap work as for a chest. */
const GAME_QUIET = ['spring', 'open', 'scene', 'cart', 'stash', 'scene', 'open'], GAME_SPRING = 30;
const GAME_TALLOW = { name: 'Tallow', figure: { sex: 'female', head: 2, skin: 3, hair: 3, beard: 0, hc: 3, top: 3, tc: 5, bottom: 2, bc: 1, shoes: 2 } };
/* one row: [name over it, [[prop, squares right of the middle, squares down, quarter turns], …], what the Announcer says]. The first prop is the one you look at */
const GAME_SCENES = {
  0: [['A dead lamp', [['Tipped Cone', 0, 0], ['Band Seat', -2, 2, 2], ['Band Seat', 0, 2, 2], ['Band Seat', 2, 2, 2], ['Potted Fern', -2, 0], ['Potted Fern', 2, 0], ['Sheet Music', -1, 1]], 'Three chairs, two ferns, and a lamp that went out. They held a service. It was lovely.'],
    ['An unfinished game', [['Card Table', 0, 0], ['Playing Cards', -1, 1], ['Loose Bottles', 2, 1], ['Suitcases', -2, -1]], 'Four hands dealt, nobody here. One of them was winning. That’s usually when it happens.'],
    ['Packed bags', [['Suitcases', 0, 0], ['Suitcases', -2, 0], ['Suitcases', 2, 0], ['Suitcases', 0, 2], ['Open Crate', -2, 2]], 'Everybody packed. Nobody left. There’s a train ticket in each one, all for yesterday.']],
  2: [['A fishing chair', [['Old Armchair', 0, 0], ['Rain Barrel', 2, 0], ['Loose Bottles', -1, 1], ['Mossy Rocks', -2, -1]], 'The line is still in the water. Something has been eating the bait. And the fisherman.'],
    ['The other boat', [['Rowboat', 0, 0], ['Suitcases', -2, 1], ['Broken Pier', 2, 2]], 'The Ferryman’s other boat. It has teeth marks. On the inside.'],
    ['A bus stop', [['Band Seat', 0, 0], ['Band Seat', -1, 0], ['Band Seat', 1, 0], ['Suitcases', 3, 0], ['Rain Barrel', -3, 0]], 'They’re still waiting for the 7:15. It’s been eleven years. It’s running late.']],
  4: [['A ring of mushrooms', [['Stone Idol', 0, 0], ['Glowing Mushrooms', -2, -1], ['Glowing Mushrooms', 2, -1], ['Glowing Mushrooms', -2, 2], ['Glowing Mushrooms', 2, 2], ['Amber Mushrooms', 0, 3]], 'A perfect circle, all facing the idol. One of them just turned to look at you.'],
    ['Somebody’s camp', [['Camp Tent', 0, 0], ['Fruit Baskets', -2, 1], ['Hammock', 2, 2]], 'The fruit is fresh. The bed is made. The tent is breathing.'],
    ['An unfinished painting', [['Paint Pots', 0, 0], ['Giant Flower', -2, -2], ['Giant Flower', 2, -2], ['Flower Patch', -1, 1]], 'Somebody was painting the flowers. From the splashes, the flowers had notes.']] };
function gameQuiet(L, g, A, rooms) { // which of these rooms have no fight, and what's in them; called by gamePeople (1600) before the Mobs are put down. Returns those rooms
  const E = g.things.find(t => t.k === 'exit'), inR = (r, t) => t.x >= r.x && t.x < r.x + r.w && t.y >= r.y && t.y < r.y + r.h, from = rooms.filter(r => !r.den && !(E && inR(r, E))), n = Math.min(from.length, rooms.filter(r => !r.den).length - num(A.fights)); if (!A.fights || n < 1) return [];
  const shuf = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }, out = shuf(from).slice(0, n), told = shuf(GAME_SCENES[g.area] || []), water = state.fog.water || {}, fl = (x, y) => L.cell[y * L.cols + x] === 1 && !water[CK(x, y)], tpl = k => OBJECT_TEMPLATES.find(q => q.name === k);
  const mid = r => { let b = null; for (let y = r.y + 1; y < r.y + r.h - 1; y++) for (let x = r.x + 1; x < r.x + r.w - 1; x++) { if (!fl(x, y)) continue; let v = -Math.hypot(x - r.x - (r.w - 1) / 2, y - r.y - (r.h - 1) / 2); for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) if (fl(x + i, y + j)) v += .5; if (!b || v > b.v) b = { x, y, v }; } return b; }; // the middle, on dry floor with room round it
  const hasChest = o => o.name === 'Treasure Chest', wipe = (r, hit) => { const gone = state.objects.filter(o => !hasChest(o) && objCells(o).some(c => c[0] >= r.x && c[0] < r.x + r.w && c[1] >= r.y && c[1] < r.y + r.h) && hit(o)), ids = new Set(gone.map(o => o.id)); state.objects = state.objects.filter(o => !ids.has(o.id)); state.lights = (state.lights || []).filter(l => !l.obj || !ids.has(l.obj)); }, near = (o, m, d) => objCells(o).some(c => Math.max(Math.abs(c[0] - m.x), Math.abs(c[1] - m.y)) <= d);
  const put = (k, x, y, turn) => { const t = tpl(k), w = num(t && t.fw, 1), h = num(t && t.fh, 1); if (!t) return null; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (!fl(x + i, y + j) || (!t.flat && state.objects.some(o => !o.flat && objCells(o).some(c => c[0] === x + i && c[1] === y + j)))) return null; const o = placeObject(t, x, y); if (turn) o.turn = turn; return o; };
  const thing = (k, m, o) => { const t = { id: uid(), k, x: m.x, y: m.y, ...o }; g.things.push(t); return t; }, can = { spring: 1, open: 1, scene: told.length, cart: 1, stash: 1 };
  const todo = GAME_QUIET.filter((k, i, a) => k !== 'scene' || a.slice(0, i).filter(q => q === 'scene').length < can.scene);
  out.forEach((r, i) => { const k = todo[i] || 'open', m = mid(r); r.quiet = k; if (!m) return;
    if (k === 'open') { wipe(r, o => !o.flat && objCells(o).every(c => c[0] > r.x && c[0] < r.x + r.w - 1 && c[1] > r.y && c[1] < r.y + r.h - 1)); return; }
    if (k === 'stash') { const c = g.things.find(t => t.k === 'chest' && !out.some(q => inR(q, t)) && !rooms.some(q => q.den && inR(q, t))), o = c && state.objects.find(q => q.id === c.obj); if (!o) return; wipe(r, q => !q.flat && near(q, m, 1)); o.x = c.x = m.x; o.y = c.y = m.y; o.turn = 0; return; }
    wipe(r, o => near(o, m, 3));
    if (k === 'spring') { const t = tpl('Old Fountain'), w = num(t && t.fw, 1), o = put('Old Fountain', m.x - (w >> 1), m.y - (num(t && t.fh, 1) >> 1)) || put('Rain Barrel', m.x, m.y); if (o) thing('spring', m, { name: 'Fountain', label: 'Drink' }); }
    if (k === 'cart') { put('Handcart', m.x - 2, m.y - 1); put('Open Crate', m.x + 2, m.y - 1); put('Bottle Crate', m.x + 2, m.y); gameThing('npc', m.x, m.y, { npc: 'cart', name: GAME_TALLOW.name, figure: GAME_TALLOW.figure }); gameShop(2); }
    if (k === 'scene') { const S = told.pop(), [n2, P, say] = S; P.forEach(([q, x, y, u]) => put(q, m.x + x, m.y + y, u)); thing('look', m, { name: n2, label: 'Look closer', say }); }
  });
  return out;
}
function gameQuietUse(x, t) { // the fountain and the scenes; inside a mutate
  const g = state.game; if (x.open) return;
  if (x.k === 'spring') { if (!gUp().some(c => c.hb < gStatsOf(c).hpMax)) return gSay('Nobody is hurt. Save it for later.', 'no'); x.open = true; g.cue = { id: uid(), k: 'cleanse', at: Date.now() }; for (const c of gUp()) { const M = gStatsOf(c).hpMax, n = Math.min(M - c.hb, Math.round(M * GAME_SPRING / 100)); c.hb += n; if (n) floatText(c, '+' + n, '#7be08a'); } gSay(`⛲ The water is warm. +${GAME_SPRING}% Health for everybody. It runs dry.`); }
  if (x.k === 'look') { x.open = true; gView(40); gAiPush({ k: 'say', x: x.say }); }
}
const gShopNear = t => state.game.kind === 'safe' || !gFight() && state.game.things.some(q => q.npc === 'cart' && distFt(t, { x: q.x, y: q.y, size: 1 }) <= 10); // trading is for saferooms, and at the cart
GAME_TALK.cart = () => ({ say: gorePickOnce(['Mind the wheel, it bites. Everything here was found, more or less.', 'I go where the fighting was. Good prices, still warm.', 'You’re alive! Lovely. The alive ones pay better.']), opts: [['shop', '🛒 See what is on the cart']] });
function gorePickOnce(L) { return L[String((state.game || {}).run || '').length % L.length + num((state.game || {}).area) / 2 | 0] || L[0]; } // the same line as long as you stand there
