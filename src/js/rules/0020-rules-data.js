/* ---------- Rules data ---------- */
// Table 2: Stat Mods (p. 57)
function statMod(score) {
  score = num(score, 0);
  if (score < 1) return 0;
  const t = [[2, 1], [5, 2], [9, 3], [19, 4], [49, 5], [99, 6], [149, 7], [199, 8], [299, 9]];
  for (const [max, m] of t) if (score <= max) return m;
  return 10;
}
const SIZE_CLASSES = ['', 'Tiny', 'Small', 'Petite', 'Medium', 'Large', 'Huge', 'Colossal', 'Gargantuan']; // Table 9 (p. 85)
const DAMAGE_TYPES = ['Acid', 'Bludgeoning', 'Electric', 'Fire', 'Force', 'Holy', 'Ice', 'Necrotic', 'Piercing', 'Poison', 'Psychic', 'Slashing', 'Sonic']; // Table 10 (p. 93)
const STEPS = [ // Step-by-step combat (p. 80–86)
  ['Mob Action Declaration', 'Announce each Mob\'s movement, attacks and targets.'],
  ['Crawler Reaction Phase', 'Crawlers may spend Actions on Interrupts: Evade, Intervene, Catcher, Heal, Taunt.'],
  ['Mob Attack Resolution', 'Roll damage for attacks that weren\'t evaded. Apply DR, then Debuffs.'],
  ['Crawler Action Phase', 'Crawlers spend remaining Actions: Attack vs Evade, Spells, Move, Checks, Call a Play…'],
  ['Clean Up', 'End-of-round effects run automatically: Debuff damage, Dying countdown, timed Debuffs.']
];
// Table 50: Boss Severity (p. 271) — HB slots = base + F
const BOSS_TIERS = { Neighborhood: { pts: 3, hb: 10 }, Borough: { pts: 4, hb: 15 }, City: { pts: 5, hb: 20 }, Province: { pts: 6, hb: 25 }, Country: { pts: 8, hb: 30 }, Floor: { pts: 10, hb: 40 } };
// Table 51: Mob level → damage dice (p. 271)
function mobDice(level) {
  const t = [[4, 1], [9, 2], [29, 3], [59, 5], [99, 7], [159, 9], [249, 12]];
  for (const [max, d] of t) if (level <= max) return d;
  return 15;
}
// Table 11: Debuffs (p. 97) — summaries; dmg = end-of-round damage (ignores DR); rounds = auto-expiry
const DEBUFFS = {
  'Blinded': { fx: 'Sight-based Checks at Disadvantage', rounds: 1 },
  'Blood Trail': { fx: '1d6+F dmg each round (stackable)', dmg: '1d6+F', stack: true },
  'Burned': { fx: '1d10+F Fire each round; Dex Stat Check (Action) to put out', dmg: '1d10+F', type: 'Fire' },
  'Drowning': { fx: '1d6+F dmg each round', dmg: '1d6+F' },
  'Enraged': { fx: 'Only Attack and Move Actions', rounds: 2 },
  'Fatigued': { fx: '−1 all Checks, Move halved (stackable)', stack: true },
  'Held': { fx: 'No Move or Step; Attacks vs them at Advantage' },
  'Minor Injury': { fx: '−2 all Checks (2nd → Long-Term)' },
  'Major Injury': { fx: '−5 all Checks (2nd → Long-Term)' },
  'Long-Term Minor Injury': { fx: '−2 all Checks until long rest' },
  'Long-Term Major Injury': { fx: '−5 all Checks until full day of rest' },
  'Muted': { fx: 'Can\'t speak or cast Spells' },
  'Paralyzed': { fx: 'Can\'t take Actions', rounds: 1 },
  'Poisoned': { fx: '1d8+F Poison each round (stackable)', dmg: '1d8+F', type: 'Poison', stack: true },
  'Queasy': { fx: 'Next rolled Action at Disadvantage' },
  'Sepsis': { fx: 'Staggered for the next Action + 1d10+F Poison each round until healed', dmg: '1d10+F', type: 'Poison' },
  'Shit-Faced': { fx: 'All Checks at Disadvantage (10 min)' },
  'Shocked': { fx: 'Loses next Action' },
  'Sore as Shit': { fx: '−1 all rolls (1 hour)' },
  'Staggered': { fx: 'Next Action not a Move; Attack at Disadvantage; no Step' },
  'Stiff Legs': { fx: 'No 10ft Steps' },
  'Stunned': { fx: 'Disadvantage on next Check' },
  'Take Down': { fx: 'Prone: Attacks vs them at Advantage; Step to stand' },
  'Terrified': { fx: 'No Move/Steps; Attacks at Disadvantage', rounds: 1 },
  'The Taint': { fx: 'Can\'t be healed' },
  'Woozy': { fx: 'No Dex Mod on Attack or Evade', rounds: 1 }
};

