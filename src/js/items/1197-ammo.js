/* ---------- v.0090: ammunition is used up automatically ----------
   Book: Bow, Crossbow, Handgun and Shotgun say "Each Attack requires proper ammunition" (their Skill's limits text). Homebrew
   Skills limited to "Bow or Crossbow" (Big Boy Shot, Arrow to the knee, Wyvern Shot) use the held weapon's ammo too.
   Each Attack roll uses 1 from a matching stack in the crawler's inventory (Arrows / Bolts / Handgun rounds / Shotgun shells,
   matched by name); with none left, the Attack is blocked until they Retrieve or buy more. An empty stack leaves the inventory.
   Rerolls (AI Favor) don't use another one: the shot was already fired. */
const AMMO_RX = { Bow: /arrow/i, Crossbow: /bolt/i, Handgun: /round|bullet/i, Shotgun: /shell/i };
const AMMO_NAME = { Bow: 'Arrows', Crossbow: 'Bolts', Handgun: 'Handgun rounds', Shotgun: 'Shotgun shells' };
function ammoKindFor(c, k) { // which ammo this Attack fires, or '' if none
  if (!c || c.kind !== 'crawler' || !k || !k.name) return '';
  const base = baseSkillName(String(k.name).replace(/\s*\(swap to .*\)$/, '')), d = skillDef(base);
  if (!d) return '';
  if (/requires proper ammunition/i.test(d.lim || '') && AMMO_RX[d.n]) return d.n;
  if (/bow or crossbow/i.test(d.lim || '')) {
    const w = (k.itemId && itemOf(c, k.itemId)) || (k.swapId && itemOf(c, k.swapId)) || heldItems(c).find(i => /^(bow|crossbow)$/i.test(i.skill || ''));
    return w && /crossbow/i.test(w.skill || '') ? 'Crossbow' : 'Bow';
  }
  return '';
}
function ammoStack(c, kind) { // the stack it draws from: an exact name first ("Arrows"), else any stack whose name fits
  const ok = i => i && i.slot === 'none' && num(i.qty, 1) > 0 && AMMO_RX[kind].test(i.name || '');
  return (c.inventory || []).find(i => ok(i) && low(i.name) === low(AMMO_NAME[kind])) || (c.inventory || []).find(ok) || null;
}
// v.0389: "special" ammo is ammo that does something (a debuff, a blast, extra damage, a power); plain arrows tagged as Bow ammo
// (e.g. made in the Item Maker) still count as the plain stack, so the Bow shows its normal arrows instead of ×0
const specialAmmo = i => !!(i && (i.power || (i.ammo && Object.keys(i.ammo).some(k => k !== 'kind' && i.ammo[k] != null && i.ammo[k] !== ''))));
const ammoLeft = (c, kind) => (c.inventory || []).filter(i => i.slot === 'none' && !specialAmmo(i) && AMMO_RX[kind].test(i.name || '')).reduce((a, i) => a + Math.max(0, num(i.qty, 1)), 0);
const ammoOut = (c, kind) => `${c.name} is out of ${AMMO_NAME[kind]}: each ${kind} Attack needs one. Retrieve or buy more first.`;
attackBlocked = (orig => function (c, k) {
  const kind = ammoKindFor(c, k); if (kind && !ammoStack(c, kind)) return ammoOut(c, kind);
  return orig(c, k);
})(attackBlocked);
startRoll = (orig => function (opts) {
  const c = opts && opts.kind === 'attack' && opts.ctx && opts.ctx.attack ? tok(opts.crawlerId) : null, kind = c ? ammoKindFor(c, opts.ctx.attack) : '';
  if (!kind) return orig(opts);
  const stack = ammoStack(c, kind); if (!stack) return ammoOut(c, kind);
  const err = orig(opts); if (err) return err;
  stack.qty = num(stack.qty, 1) - 1;
  if (stack.qty <= 0) { c.inventory = c.inventory.filter(i => i !== stack); c.hotbar = (c.hotbar || []).map(h => h && h.type === 'item' && h.ref === stack.id ? null : h); }
  const left = ammoLeft(c, kind);
  log(`🏹 ${c.name} ${stack.ammo ? `fires the ${stack.name}` : `uses 1 ${AMMO_NAME[kind].replace(/s$/, '').toLowerCase()}`} (${left} ${AMMO_NAME[kind].toLowerCase()} left).`);
  if (left <= 3) toast(left ? `🏹 ${c.name} has ${left} ${left === 1 ? AMMO_NAME[kind].replace(/s$/, '').toLowerCase() : AMMO_NAME[kind].toLowerCase()} left.` : `🏹 That was ${c.name}'s last ${AMMO_NAME[kind].replace(/s$/, '').toLowerCase()}.`);
  return err;
})(startRoll);
// the Attack list shows the count: "Bow · 🏹 18"
crawlerAttacks = (orig => function (t, noSwap) {
  const a = orig(t, noSwap); if (!t || t.kind !== 'crawler') return a;
  return a.map(k => { const kind = ammoKindFor(t, k); return kind ? { ...k, ammo: kind, ammoLeft: ammoLeft(t, kind) } : k; });
})(crawlerAttacks);
// plain ammo on the Hotlist (older crawlers have it there): using it would waste a round, so it just explains instead
useHotbar = (orig => function (t, i) {
  const h = t && t.hotbar && t.hotbar[i], it = h && h.type === 'item' ? itemOf(t, h.ref) : null;
  if (it && !it.ammo && it.slot === 'none' && Object.values(AMMO_RX).some(rx => rx.test(it.name || ''))) { toast(`${it.name} are used automatically: one per Attack with the weapon.`); return false; }
  return orig(t, i);
})(useHotbar);
