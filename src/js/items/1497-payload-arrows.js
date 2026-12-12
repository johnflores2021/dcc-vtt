/* ---------- v.0312 (GM ruling): heavy payload arrows and Payload Rigging ----------
   • A rigged arrow (anything strapped to it: a stick of dynamite, a mace with fins on the back…) is heavy and awkward: it's
     fired with Disadvantage. A bow with Payload Rigging ("…fire modified arrows rigged with explosives, or any object,
     without taking any negative modifiers", Donny's Plain Ole Bow) fires them as normal. The roll card says which.
     Heavy = item.ammo.heavy, or any special arrow with an explosive on it.
   • 🏹 Rig an arrow: a crawler with a Bow can strap any item from their bag to one of their plain Arrows (Inventory, on the deck
     and the GM's crawler sheet). It uses 1 Arrow and 1 of the item and makes "Rigged Arrow: <item>", a heavy special arrow
     to 🏹 Nock and fire. An explosive payload goes off where it hits (blast + splash, like a thrown one); anything else hits
     with the arrow and the log says what it was, for the GM to rule on anything extra.
   • Exploding arrows (the Good Goblin Dynamite Arrow too) now blow up properly on a hit: full blast and splash around the
     target, the same as a thrown explosive (it used to hit only the target and leave the area to the GM). */
const hasPayloadRig = (c, a) => { const w = a && a.itemId && itemOf(c, a.itemId); return !!(w && /payload rigging/i.test(`${w.notes || ''} ${w.name || ''}`)); };
const ammoHeavy = am => !!(am && (am.heavy || am.explode || am.explodeX));
function explodeSpec(am) { // { dice, die, type, blast, splash } from an arrow's explode info
  if (am.explodeX) return am.explodeX;
  const x = am.explode; if (!x) return null;
  const d = /(\d+)\s*d\s*(\d+)/.exec(x.dice || '2d6') || [0, 2, 6], txt = String(x.area || '');
  const b = /(\d+)\s*ft\s*blast/i.exec(txt), s = /(\d+)\s*ft\s*splash/i.exec(txt);
  return { dice: +d[1], die: +d[2], type: x.type || 'Bludgeoning', blast: b ? +b[1] : 0, splash: s ? +s[1] : 5 };
}
// the heavy payload: Disadvantage, unless the bow has Payload Rigging
startRoll = (orig => function (opts) {
  const c = opts && opts.kind === 'attack' && opts.ctx && opts.ctx.attack ? tok(opts.crawlerId) : null;
  const kind = c ? ammoKindFor(c, opts.ctx.attack) : '', stack = kind ? ammoStack(c, kind) : null, am = stack && stack.ammo;
  if (!ammoHeavy(am)) return orig.apply(this, arguments);
  const rig = hasPayloadRig(c, opts.ctx.attack);
  return orig.call(this, { ...opts, modes: rig ? opts.modes : [...(opts.modes || []), 'dis'], modText: [opts.modText, rig ? 'Payload Rigging: no penalty for the heavy arrow' : 'Heavy payload arrow: Disadvantage'].filter(Boolean).join(' · ') });
})(startRoll);
// exploding arrows: a real blast around the target
rollCrawlerDamage = (orig => function () {
  const r = state.roll, am = r && r.ctx && r.ctx.ammo, spec = am && explodeSpec(am);
  if (!spec || r.damageDone) return orig.apply(this, arguments);
  const keep = { explode: am.explode, explodeX: am.explodeX }; delete am.explode; delete am.explodeX; // the old single-target pop is replaced
  let res; try { res = orig.apply(this, arguments); } finally { Object.assign(am, keep); }
  const c = tok(r.crawlerId), t = tok(r.ctx.targetId);
  if (res !== false && c && t && SUCCESS_TIERS.includes(r.tier)) {
    const at = { x: Math.round(t.x + ((t.size || 1) - 1) / 2), y: Math.round(t.y + ((t.size || 1) - 1) / 2) };
    log(`💥 ${am.name} explodes on ${t.name}!`); expBoom(c, at, spec, Math.max(10, num(r.total)), am.payload || am.name, at);
  }
  return res;
})(rollCrawlerDamage);
// 🏹 Rig an arrow
const hasBow = c => (c.inventory || []).some(i => i.skill === 'Bow');
const plainArrows = c => (c.inventory || []).find(i => !i.ammo && i.slot === 'none' && num(i.qty, 1) > 0 && /arrow/i.test(i.name || ''));
const rigOK = (c, i) => !!(c && i && hasBow(c) && plainArrows(c) && !i.ammo && !i.lootBox && i.skill !== 'Bow' && !/arrow/i.test(i.name || '') && !equippedItems(c).some(x => x.id === i.id));
function rigArrow(c, itemId) {
  const i = itemOf(c, itemId), a = plainArrows(c); if (!rigOK(c, i)) return 'Needs a Bow, a plain Arrow, and an item that isn\'t worn or held.';
  const fight = state.combat.active && !state.combat.quiet && state.combat.round > 0; if (fight) return 'Rigging an arrow takes a while: do it outside a fight.';
  const e = typeof explosiveOf === 'function' ? explosiveOf(i) : null, payload = i.name;
  a.qty = num(a.qty, 1) - 1; if (a.qty <= 0) removeFromBag(c, a.id);
  i.qty = num(i.qty, 1) - 1; if (i.qty <= 0) removeFromBag(c, i.id);
  const name = `Rigged Arrow: ${payload}`, have = (c.inventory || []).find(x => x.name === name && x.ammo);
  if (have) have.qty = num(have.qty, 1) + 1;
  else c.inventory.push(normItem({ id: uid(), name, slot: 'none', qty: 1, mods: {}, consumable: true,
    notes: `${payload} strapped to an arrow. Heavy: fired with Disadvantage (no penalty with Payload Rigging).${e ? ` Explodes where it hits: ${expDesc(e)}.` : ' The GM rules on anything it does beyond the arrow.'} 🏹 Nock it to fire it on the next shot.`,
    ammo: { kind: 'Bow', heavy: true, payload, ...(e ? { explodeX: { ...e } } : {}) }, power: { fx: [{ k: 'nock' }], max: 0, per: 'unlimited', left: 0 } }));
  log(`🏹 ${c.name} straps ${payload} to an arrow: ${name}.`); return '';
}
rollCrawlerDamage = (orig => function () { // a non-explosive payload: say what hit them
  const r = state.roll, am = r && r.ctx && r.ctx.ammo; const res = orig.apply(this, arguments);
  if (am && am.payload && !explodeSpec(am) && res !== false && SUCCESS_TIERS.includes(r.tier)) { const t = tok(r.ctx.targetId); log(`🏹 ${am.name}: ${am.payload} slams into ${t ? t.name : 'the target'} (GM: anything extra it does).`); }
  return res;
})(rollCrawlerDamage);
const rigBtn = (c, i, gm) => rigOK(c, i) ? `<button class="sm" data-rig="${i.id}" ${gm ? `data-cid="${c.id}"` : ''} title="Strap ${esc(i.name)} to one of your Arrows (uses 1 Arrow). Heavy: Disadvantage unless your bow has Payload Rigging.">🏹 Rig</button>` : '';
deckInvHTML = (orig => function (t, safe) { let h = orig.apply(this, arguments); try { for (const i of t.inventory || []) { const b = rigBtn(t, i, false); if (!b) continue; const m = `data-tip="item:${t.id}|${i.id}"`, k = h.indexOf(m); if (k < 0) continue; const end = h.indexOf('</b>', k); if (end > 0) h = h.slice(0, end + 4) + ' ' + b.replace('class="sm"', 'class="sm" style="padding:1px 7px;font-size:11px"') + h.slice(end + 4); } } catch (e) {} return h; })(deckInvHTML); // next to the item's name
sheetInv = (orig => function (t) { let h = orig.apply(this, arguments); try { for (const i of t.inventory || []) { const b = rigBtn(t, i, true); if (!b) continue; const m = `data-id="${i.id}"`, k = h.indexOf(m); if (k < 0) continue; const end = h.indexOf('</div>', k); if (end > 0) h = h.slice(0, end) + b + h.slice(end); } } catch (e) {} return h; })(sheetInv);
document.addEventListener('click', ev => {
  const b = ev.target.closest && ev.target.closest('[data-rig]'); if (!b) return; ev.stopImmediatePropagation(); ev.preventDefault();
  if (IS_DECK) return dkSend('deckRig', { itemId: b.dataset.rig });
  const c = tok(b.dataset.cid); let why = ''; mutate(() => { why = rigArrow(c, b.dataset.rig); if (why) return false; }); if (why) toast(why);
}, true);
handleRequest = (orig => function (m) {
  if (m && m.kind === 'deckRig') { const t = deckClaimOK(m); if (!t) return; let why = ''; mutate(() => { why = rigArrow(t, m.itemId); if (why) return false; }); if (why) { deckNote(t, why); commit(); } return; }
  return orig.apply(this, arguments);
})(handleRequest);
