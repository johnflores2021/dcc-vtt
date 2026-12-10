/* ---------- v.0269 (GM request): crawlers don't see the math behind door options ----------
   What a crawler reads about a door (the door menu, the barricade picker, 🌍 Around you, Door Brace and furniture notes, the
   barricaded door's tooltip on the TV and decks) is plain words now: no Difficulties, no target numbers, no +bonuses, no
   distances. How risky or how sturdy something is comes across in words ("much harder to break", "very risky without Stealth").
   The GM's screen keeps the numbers: the GM's door panel buttons show them, the log has every roll. */
const DOOR_ACT_GM = { ...DOOR_ACT_TIPS }; // the GM keeps the exact rules
Object.assign(DOOR_ACT_TIPS, {
  open: 'Open the door.', close: 'Close the door.',
  quiet: 'Ease it open without the Mobs beyond noticing. Stealth helps a lot; without it, it’s very risky.',
  peek: 'Open a crack, take a look, close it again. Anyone who’d see you might notice. Stealth helps a lot; without it, it’s very risky.',
  listen: 'Listen for anything beyond the door. Perception helps.',
  knock: 'Anything near the other side hears it and comes to look.',
  hold: 'Hold it shut until after the Mobs’ next turn. Anything forcing it has to out-muscle you.',
  barricade: 'Push something against it: a chair, table or crate close by, something big enough from your pack, or a Door Brace. Bigger things make it harder to break.',
  unbar: 'Take the barricade down.',
  breach: 'Throw your weight into it and burst it in. Whoever’s behind it may be knocked down, anyone close is staggered. Loud. Locked or barricaded doors are harder.'
});
function barWord(bonus) { const b = num(bonus); return b <= 3 ? 'a little harder to break' : b <= 5 ? 'harder to break' : b <= 8 ? 'much harder to break' : b <= 12 ? 'far harder to break' : 'very hard to break'; }
// furniture and Door Braces made before this still carry "+N" in their notes: players get the words instead
const barNoteWords = s => typeof s !== 'string' ? s : s.replace(/(Can barricade a door|Barricade a door): \+(\d+)( to break it)?/g, (all, lead, n) => `${lead}: ${barWord(n)}`);
playerState = (orig => function () {
  const s = orig.apply(this, arguments);
  (s.objects || []).forEach((o, i) => { if (o && /barricade a door: \+/i.test(o.notes || '')) s.objects[i] = { ...o, notes: barNoteWords(o.notes) }; });
  (s.tokens || []).forEach(t => { if (Array.isArray(t.inventory) && t.inventory.some(i => /barricade a door: \+/i.test(i && i.notes || ''))) t.inventory = t.inventory.map(i => i && /barricade a door: \+/i.test(i.notes || '') ? { ...i, notes: barNoteWords(i.notes) } : i); });
  return s;
})(playerState);
