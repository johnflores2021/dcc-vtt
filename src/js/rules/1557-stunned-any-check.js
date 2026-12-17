/* ---------- v.0393 (bug: Stunned stayed through Cody's failed Stealth check): Stunned is used up by the crawler's next Check of any kind ----------
   Book: Stunned = Disadvantage on your next Check; it ends once you make a Check. The shared roller (attacks, Evades, Skill and Stat
   checks) already did this, but several checks roll their own d20 and skipped it: Stealth / sneaking, Hide In Shadows, door Listen and
   forcing a door, dodging a trap or a blast, crafting, Explosives Handling, Spell Siphon. They now all go through stunMode().
   Automatic passive rolls (spotting hidden Mobs, noticing traps) don't use it up: they aren't the crawler's own Check. */
function stunMode(t, mode) {
  if (!t || t.kind !== 'crawler' || !(t.debuffs || []).some(d => d.name === 'Stunned')) return mode || 'normal';
  t.debuffs = t.debuffs.filter(d => d.name !== 'Stunned'); log(`${t.name}: Stunned ends (Disadvantage on this Check).`);
  return typeof combineModes === 'function' ? combineModes([mode || 'normal', 'dis']) : 'dis';
}
