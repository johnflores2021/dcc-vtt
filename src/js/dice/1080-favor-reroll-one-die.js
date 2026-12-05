/* ---------- v.0078: AI Favor rerolls ONE die (the one the player picks), with a ★ button under each die on the roll pop-up.
   The other die keeps its number, and only the rerolled die is thrown again on screen. Once per Check, never on a Natural 1. ---------- */
function favPickKept(dice, mode) { return dice.length < 2 ? dice[0] : mode === 'adv' ? Math.max(...dice) : mode === 'dis' ? Math.min(...dice) : dice[0]; }
function favEvMode(e) { // Evade records don't store Advantage/Disadvantage: read it off the dice
  if (e.dice.length < 2) return 'normal'; const hi = Math.max(...e.dice), lo = Math.min(...e.dice);
  return hi === lo ? ((state.roll && state.roll.mode) || 'dis') : e.nat === hi ? 'adv' : 'dis';
}
favorReroll = function (idx) {
  const r = state.roll, c = r && tok(r.crawlerId);
  if (!r || r.batch || r.revealed || r.rerolled || r.nat === 1 || !c || c.favor < 1) return false;
  const i = clamp(Math.round(num(idx, r.dice.indexOf(r.kept))), 0, r.dice.length - 1), was = r.dice[i];
  c.favor--; r.dice = r.dice.slice(); r.dice[i] = d20();
  r.kept = r.nat = favPickKept(r.dice, r.mode); r.total = r.kept + r.mod + r.intervene.reduce((a, b) => a + b.v, 0); r.rerolled = true; r.rerollPick = { slot: i, n: uid(), was, now: r.dice[i] };
  log(`${c.name} spends AI Favor to reroll one die: ${was} → ${r.dice[i]}${r.dice.length > 1 ? ` (dice ${r.dice.join('/')}, keeps ${r.kept})` : ''} = ${r.total}`);
};
rerollEvade = function (key, idx) {
  const e = state.evades[key], c = e && tok(e.crawlerId);
  if (!e || !c || e.rerolled || e.nat === 1 || c.favor < 1 || state.combat.step !== 1) return false;
  const mode = favEvMode(e), i = clamp(Math.round(num(idx, e.dice.indexOf(e.nat))), 0, e.dice.length - 1), was = e.dice[i];
  c.favor--; e.dice = e.dice.slice(); e.dice[i] = d20(); e.nat = favPickKept(e.dice, mode); e.total = e.nat + e.mod; e.tier = tierOf(e.nat, e.total, e.dc); e.rerolled = true;
  const r = state.roll; if (r && r.batch && (r.items || []).includes(key)) { let slot = 0; for (const k of r.items) { if (k === key) break; slot += ((state.evades[k] || {}).dice || []).length; } r.rerollPick = { slot: slot + i, key, n: uid(), was, now: e.dice[i] }; }
  log(`${c.name} spends AI Favor to reroll one Evade die vs ${e.label}: ${was} → ${e.dice[i]} = ${e.total} ${e.tier} (locked in)`);
};
// which dice to throw on screen: everything for a new roll, only the rerolled die after AI Favor
function diceToThrow(r) {
  const all = diceFromRoll(r).map((d, slot) => ({ ...d, slot })), p = r && r.rerollPick;
  if (p && all[p.slot]) return [all[p.slot]];
  return all;
}
diceScene = (orig => function (lib, dice, color, run) { const out = orig(lib, dice, color, run); try { (DICE.gfx.meshes || []).forEach((m, i) => { m.userData.slot = dice[i] && dice[i].slot != null ? dice[i].slot : i; }); } catch (e) {} return out; })(diceScene);
// the ★ buttons
function favWho(r, gm) { const c = r && tok(r.crawlerId); if (!c || c.dead) return null; if (gm) return c; return IS_DECK && r.crawlerId === deckClaim() ? c : null; }
function favRollBtn(r, i, gm) {
  const c = favWho(r, gm); if (!c || r.revealed) return '';
  const ok = c.favor > 0 && !r.rerolled && r.nat !== 1;
  return `<button class="fdie" data-fdie="${i}" ${ok ? '' : 'disabled'} title="${r.nat === 1 ? "AI Favor can't reroll a Natural 1" : r.rerolled ? 'AI Favor already used on this Check' : c.favor < 1 ? 'No AI Favor left' : `Reroll just this die (AI Favor: ${c.favor})`}">★ Reroll</button>`;
}
function favEvadeBtn(r, e, i, gm) {
  const c = favWho(r, gm); if (!c || state.combat.step !== 1 || !e.key) return '';
  const ok = c.favor > 0 && !e.rerolled && e.nat !== 1;
  return `<button class="fdie" data-fdie="${i}" data-fkey="${esc(e.key)}" ${ok ? '' : 'disabled'} title="${e.nat === 1 ? "AI Favor can't reroll a Natural 1" : e.rerolled ? 'Already rerolled' : c.favor < 1 ? 'No AI Favor left' : `Reroll just this die (AI Favor: ${c.favor})`}">★ Reroll</button>`;
}
const favDieWrap = (die, btn) => btn ? `<span class="dieCol">${die}${btn}</span>` : die;
function favKeep(r, _x, i, e) { const p = r.rerollPick; if (!p) return ''; let slot = 0; for (const k of r.items || []) { if (k === e.key) break; slot += (((state.evades || {})[k] || (r.view || {})[k] || {}).dice || []).length; } return slot + i === p.slot ? '' : 'keepShown'; }
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('#rollCard [data-fdie]'); if (!b || b.disabled) return;
  const i = num(b.dataset.fdie), key = b.dataset.fkey || '';
  if (IS_DECK) { deckSend('deckFavor', key ? { what: 'evadeDie', key, i } : { what: 'die', i }); return; }
  if (IS_PLAYER) return;
  mutate(() => key ? rerollEvade(key, i) : favorReroll(i));
});
$('#rollCard').addEventListener('pointerdown', e => { if (e.target.closest('button')) e.stopPropagation(); }); // a click on the buttons doesn't pan the map
handleRequest = (orig => function (m) {
  if (m && m.kind === 'deckFavor' && (m.what === 'die' || m.what === 'evadeDie')) {
    const t = deckClaimOK(m); if (!t) return;
    const said = withToasts(() => mutate(() => {
      if (m.what === 'die') { if (!state.roll || state.roll.crawlerId !== t.id) return false; return favorReroll(m.i); }
      const e = (state.evades || {})[m.key]; if (!e || e.crawlerId !== t.id) return false; return rerollEvade(m.key, m.i);
    }));
    if (said.length) deckNote(t, said[said.length - 1]); else commit();
    return;
  }
  return orig(m);
})(handleRequest);

