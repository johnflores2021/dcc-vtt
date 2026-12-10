/* ---------- v.0070: spell attacks follow the Spell's Rank — upgrade dice at Rank 5/10/15, extra Rank dice, on-hit Debuffs; recalculated on every change ---------- */
spellAttackOf = function (t, name, rank) {
  const sd = spellDef(name); if (!sd) return null;
  const m = /(\d+d\d+)\s*\+\s*(Int|Cha|Con|Str|Dex)\s+(\w+)/i.exec(sd.r1 || ''), rng = /(\d+)\s*ft/i.exec(sd.rng || '');
  if (!m) return null;
  rank = num(rank); const sk = statKey(m[2]), sm = statMod(st(t, sk)), onHit = []; let base = m[1], extra = [], rankN = 0, endDie = 0, mult = 1; // v.0164: Rank dice only from "1 Rank damage die" Upgrades (p. 176)
  for (const [need, raw] of [[5, sd.r5], [10, sd.r10], [15, sd.r15]]) {
    if (rank < need || !raw) continue; const txt = String(raw).replace(/\s+/g, ' ');
    const add = /^\s*(?:Rank \d+:)?\s*\+\s*(\d+)\s*d\s*(\d+)\s+(?:base\s+|[A-Za-z]+\s+)?damage/i.exec(txt); // "+2d2 base damage", "+1d10 Fire damage"
    if (add) extra.push(`${add[1]}d${add[2]}`);
    const to = /damage increases to (\d+\s*d\s*\d+)\s*\+\s*(?:Int|Cha|Con|Str|Dex)/i.exec(txt); // "damage increases to 2d8 + Cha"
    if (to) base = to[1].replace(/\s+/g, '');
    if (/(?:1|one) rank damage die/i.test(txt) && !/\bif\b/i.test(txt) && !/\d+\s*Mana:\s*Add (?:1|one) Rank damage die/i.test(txt)) { if (/rank damage die[^.]*at the end of the round/i.test(txt)) endDie++; else rankN++; } // v.0258: Shock Treatment's die lands at the end of the round // v.0257: not an option you pick (Magic Missile's "6 Mana: Add 1 Rank damage die")
    if (!/\bif\b|or better|\bon an? /i.test(txt)) for (const x of txt.matchAll(/[Tt]he target gains the ([A-Z][\w’' -]+?) Debuff/g)) onHit.push(x[1].trim()); // v.0258: also "The target gains…"
    const mx = !/\bif\b|\bon an? |\bwhen\b/i.test(txt) && /deals base damage\s*[×x]\s*(\d+)/i.exec(txt); if (mx) mult = Math.max(mult, +mx[1]); // v.0258: Magic Missile R15 "base damage ×3"
  }
  return { name: name + ' (Spell)', hit: rank + sm, dmg: compactDice(String(compactDice([base, ...extra].join('+'))).replace(/(\d+)d(\d+)/g, (q, n, d) => `${n * mult}d${d}`) + `+${sm}`), rankDie: rankDie(rank), rankDice: rankN, endDie, onHit,
    type: m[3][0].toUpperCase() + m[3].slice(1).toLowerCase(), range: rng ? +rng[1] : /sight/i.test(sd.rng || '') ? 1000 : 5, notes: `${sd.mana} Mana per cast`, autoSpell: true, rank, hitStat: sk };
};
syncSpellAttacks = function (t) { // learned Spells and Spells from equipped gear
  if (!t || t.kind !== 'crawler') return;
  const spellNames = new Set(CATALOG.spells.map(d => low(d.n) + ' (spell)'));
  t.attacks = (t.attacks || []).filter(a => !a.autoSpell && !spellNames.has(low(a.name)));
  for (const s of effectiveSpells(t)) { const a = spellAttackOf(t, s.name, s.rank); if (!a) continue; if (s.viaItem) Object.assign(a, { viaItem: true, itemId: s.itemId, from: s.from });
    if (!t.attacks.some(x => x.name === a.name && (x.itemId || '') === (a.itemId || ''))) t.attacks.push(a); }
};
tidy = (orig => function () { orig(); if (IS_PLAYER) return; for (const t of state.tokens) if (t.kind === 'crawler') try { syncSpellAttacks(t); } catch (e) {} })(tidy);

