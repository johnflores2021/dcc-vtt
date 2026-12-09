/* ---------- v.0164 (GM request): the damage card says where each flat bonus and die comes from ----------
   The flat number in an attack's damage used to show as one "Weapon" chip, even for a Spell (Dirt Clod's "+ Int" showed as
   Weapon +3). Now it's split into what it's made of, each with a tooltip:
   • the Stat Mod the Skill or Spell names ("1d2 + Int" → Int Mod, with the crawler's score and any gear/Buff part of it)
   • gear Damage bonuses, one chip per equipped item (weapon Skills only: Spells don't use gear damage)
   • Damage Buffs
   • anything left over (a kit, an Aggressive pet's +F, a hand-edited attack) as "Bonus"
   The dice get tooltips too: base dice (Rank 1 dice plus the Rank 5/10/15 upgrades) and any Rank die (Table 37, p. 176).
   Also v.0164 (rules fix): attacks no longer roll a Rank die on every hit. Per p. 176 and p. 178, damage is base dice + Stat Mod;
   a Rank damage die is only added when an Upgrade or effect says "add 1 Rank damage die" (e.g. Dirt Clod at Rank 15, Iron Punch Rank 5).
   The same breakdown shows when you hover an attack's damage on the GM side panel and the crawler sheet. */
const STAT_FULL = { str: 'Strength', dex: 'Dexterity', con: 'Constitution', int: 'Intelligence', cha: 'Charisma' };
function dmgSourceDef(a) { // the Skill or Spell this attack comes from
  const n = String((a && a.name) || '').replace(/\s*\((Spell|untrained)\)\s*$/i, '').replace(/\s*\(swap to [^)]*\)/i, '').trim();
  if (a && a.autoSpell) return { d: spellDef(n), spell: true, n };
  const d = skillDef(n); return { d, spell: false, n: d ? d.n : n };
}
function dmgStatOf(a) { const { d } = dmgSourceDef(a), m = d && /\d+\s*d\s*\d+\s*\+\s*(Str|Dex|Con|Int|Cha)\b/i.exec(d.r1 || ''); return m ? statKey(m[1]) : null; }
function dmgDiceNotes(a) { // "1d2 base (Rank 1) · +2d2 (Rank 5)"
  const { d } = dmgSourceDef(a); if (!d) return [];
  const out = [], b = /(\d+\s*d\s*\d+)/i.exec(d.r1 || ''); if (b) out.push(`${b[1].replace(/\s+/g, '')} at Rank 1`);
  const rank = num(a.rank);
  for (const [need, raw] of [[5, d.r5], [10, d.r10], [15, d.r15]]) {
    if (rank < need || !raw) continue; const txt = String(raw).replace(/\s+/g, ' ');
    const up = /\+\s*(\d+\s*d\s*\d+)[^.;]*?damage/i.exec(txt), to = /damage increases to (\d+\s*d\s*\d+)/i.exec(txt);
    if (to) out.push(`becomes ${to[1].replace(/\s+/g, '')} at Rank ${need}`); else if (up) out.push(`+${up[1].replace(/\s+/g, '')} at Rank ${need}`);
  }
  return out;
}
function dmgFlatChips(c, a, flat) { // split an attack's flat damage into labelled chips that add up to it
  flat = num(flat); if (!flat) return [];
  const out = [], { spell, n } = dmgSourceDef(a); let left = flat;
  const take = (label, v, tip) => { v = num(v); if (!v) return; out.push({ label, v, tip }); left -= v; };
  const sk = c && c.kind === 'crawler' ? dmgStatOf(a) : null;
  if (sk) {
    const S = STAT_WORDS[sk] || sk, score = st(c, sk), base = num(c[sk]), sm = statMod(score);
    if (sm && Math.sign(sm) === Math.sign(left) && Math.abs(sm) <= Math.abs(left))
      take(`${S} Mod`, sm, `${n} adds ${S} Mod to its damage (“…d… + ${S}”).\n${c.name}'s ${STAT_FULL[sk] || S} is ${score}${score !== base ? ` (${base} base ${score > base ? '+' : '−'} ${Math.abs(score - base)} from gear/Buffs)` : ''} → ${S} Mod +${sm}.`);
  }
  if (c && c.kind === 'crawler' && !spell) {
    for (const i of equippedItems(c)) { const v = num((i.mods || {}).dmg); if (v && Math.abs(v) <= Math.abs(left)) take('Gear', v, `${i.name}: ${v > 0 ? '+' : ''}${v} Damage while equipped.`); }
    const bv = num(buffMod(c, 'dmg')); if (bv && Math.abs(bv) <= Math.abs(left)) take('Buffs', bv, `Damage Buffs on ${c.name}: ${(c.buffs || []).filter(b => num((b.mods || {}).dmg)).map(b => b.name).join(', ') || 'active Buffs'}.`);
  }
  if (left) {
    const pet = c && c.pet && c.pet.role === 'Aggressive' && left === F();
    take(pet ? 'Aggressive pet' : sk || out.length ? 'Bonus' : 'Flat bonus', left,
      pet ? `An Aggressive pet adds the Floor number (+${F()}) to its damage.`
        : sk || out.length ? `Extra flat damage on this attack that isn't from its Stat Mod or gear (a kit, an item's on-hit effect, or a hand-edited attack: ${a.dmg}).`
        : `The fixed +${left} written into this attack's damage (${a.dmg}).`);
  }
  return out;
}
function dmgTipText(c, a) { // the whole breakdown, for hovering an attack's damage
  if (!a) return '';
  const parts = splitDmg(a.dmg), lines = [`${a.name}: ${a.dmg}${rankDiceOf(a) ? ` + ${rankDiceOf(a) > 1 ? rankDiceOf(a) + '× ' : ''}${a.rankDie} Rank` : ''}`];
  const dn = dmgDiceNotes(a); if (parts.dice) lines.push(`• Dice ${parts.dice}${dn.length ? ': ' + dn.join(', ') : ''}`);
  for (const ch of dmgFlatChips(c, a, parts.flat)) lines.push(`• ${ch.v > 0 ? '+' : '−'}${Math.abs(ch.v)} ${ch.label}: ${String(ch.tip || '').replace(/\n/g, ' ')}`);
  const rn = rankDiceOf(a);
  if (rn) lines.push(`• Rank die ${a.rankDie}${rn > 1 ? ` ×${rn}` : ''}: granted by this ${a.autoSpell ? 'Spell' : 'Skill'}'s Upgrades ("add 1 Rank damage die"); ${a.rank ? `Rank ${a.rank}` : 'this Rank'} → ${a.rankDie} (Table 37, p. 176). Not doubled on a Critical Hit.`);
  else if (a.rankDie) lines.push(`• No Rank die: ${a.autoSpell ? 'this Spell' : 'this Skill'} doesn't grant one at Rank ${a.rank || '?'} (only Upgrades or effects that say "add 1 Rank damage die" do, p. 176).`);
  return lines.join('\n');
}
// hover the damage text of a crawler attack on the GM side panel or the crawler sheet
document.addEventListener('mouseover', e => {
  if (IS_PLAYER) return;
  const el = e.target.closest && e.target.closest('#side .atkCard, #side .row, #side .skRow'); if (!el || el.dataset.dmgTipDone) return;
  const id = state.sel.attacker, c = tok(id); if (!c || c.kind !== 'crawler') return;
  const nameEl = el.querySelector('b'); if (!nameEl) return;
  const nm = nameEl.textContent.trim(), a = crawlerAttacks(c).find(x => x.name === nm || x.name === nm + ' (Spell)' || x.name.replace(/ \(Spell\)$/, '') === nm); if (!a) return;
  const tgt = [...el.querySelectorAll('span.muted')].find(s => /\d+d\d+|to hit/.test(s.textContent)); if (!tgt) return;
  tgt.title = dmgTipText(c, a); tgt.dataset.tip = 'none'; tgt.style.cursor = 'help'; el.dataset.dmgTipDone = '1';
});
