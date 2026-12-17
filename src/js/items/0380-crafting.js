/* ----- Crafting (p. 221–226) ----- */
const ITEM_SIZES = [['Tiny', 'Soda can', 1], ['Small', 'Toaster', 4], ['Petite', 'Chair', 16], ['Medium', 'Desk', 32], ['Large', 'Statue', 64], ['Huge', 'Dumpster', 128], ['Colossal', 'Barn', 256], ['Gargantuan', 'Grain silo', 512]];
const ENCH_TYPES = [['stat', 'Stat bonus', 2], ['skill', 'Non-passive Skill or Spell', 4], ['dr', 'Damage Resistance', 6], ['passive', 'Passive Skill or Spell', 6], ['other', 'Anything else (Table 46)', 4]];
const CRAFT_SKILLS = ['Smithing', 'Alchemy', 'Calligraphy', 'Arcane', 'Tattoo Artistry', 'Explosives Handling', 'Goblin Explosives', 'Engineering', 'Fabricate'];
function craftRoll(t, skillName, dc, bonus) { // d20 + Rank + Stat Mod (+ table tier); Rank 0 = Disadvantage
  const s = (effectiveSkills(t) || []).find(x => low(x.name) === low(skillName)), rank = s ? num(s.rank) : 0, d = skillDef(skillName), sk = statKey(d && d.mod) || 'int';
  const r = throwD20(stunMode(t, rank ? 'normal' : 'dis')), pen = debuffEffects(t).pen || 0, tot = r.kept + rank + statMod(st(t, sk)) + num(bonus) + pen;
  markSkill(t, skillName);
  return { nat: r.kept, tot, ok: r.kept !== 1 && tot >= dc, crit: r.kept === 1, miss: Math.max(0, dc - tot), text: `d20 ${r.kept}${rank ? ` + Rank ${rank}` : ' (untrained, Disadvantage)'} + ${sk.toUpperCase()} ${statMod(st(t, sk))}${bonus ? ` + table ${bonus}` : ''}${pen ? ` ${pen}` : ''} = ${tot} vs DC ${dc}` };
}
const salvage = m => m >= 10 ? 'nothing left to salvage' : m >= 3 ? 'half the raw materials salvaged' : 'all raw materials salvaged';
