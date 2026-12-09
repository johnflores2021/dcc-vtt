/* ---------- v.0174 (GM request): debuff tooltips say how the Debuff ends and how to get rid of it ----------
   From Table 11 (p. 97) and Debuff Durations (p. 96). Each Debuff's tooltip now has:
   • Ends: its duration in the book's terms
   • Remove it: what a crawler can actually do about it (Bandage, First Aid, an antidote, a Dex Stat Check, a Step to stand,
     Escape Artist, healing, rest…), and on Mobs how the penalty works for them
   Every Debuff chip and token badge already opens this tooltip on hover. The GM can also end any Debuff early (p. 96). */
const DEBUFF_END = {
  'Blinded': ['Until the end of the next round.', ['Wait it out (1 round).']],
  'Blood Trail': ['Until cured.', ['Use a Bandage (Hotlist item, 1 Action).', 'A First Aid Skill Check from anyone next to them.']],
  'Burned': ['End of combat or 5 minutes.', ['A Dex Stat Check as an Action puts the flames out.', 'Water, or drop and roll (GM call).']],
  'Drowning': ['Until their head is above water.', ['Get out of the water, or get their head up.']],
  'Enraged': ['End of 2 rounds (20 seconds).', ['Wait it out (2 rounds).']],
  'Fatigued': ['Until the end of a long rest.', ['A long rest in a saferoom.']],
  'Held': ['Until released, or they escape.', ['Escape Artist Check: Str-Opposed vs whoever holds them, Unopposed if not physically held.', 'Whatever holds them lets go or is defeated.']],
  'Minor Injury': ['Until the end of a short rest.', ['A short rest. A second Minor Injury turns it into Long-Term.']],
  'Major Injury': ['Until the end of a long rest.', ['A long rest. A second Major Injury turns it into Long-Term.']],
  'Long-Term Minor Injury': ['Until the end of a long rest.', ['A long rest.']],
  'Long-Term Major Injury': ['Until the end of a full day of rest.', ['30 hours of rest (p. 94).']],
  'Muted': ['End of combat or 5 minutes.', ['Wait it out.']],
  'Paralyzed': ['Until the end of the next round.', ['Wait it out (1 round).']],
  'Poisoned': ['Until treated.', ['Drink an antidote (Hotlist item, 1 Action).']],
  'Queasy': ['After their next Action.', ['Goes away once they take their next Action.']],
  'Sepsis': ['Staggered as usual; the damage goes on until healed.', ['Any healing (potion, Heal Spell) stops the damage.']],
  'Shit-Faced': ['Until the end of 10 minutes.', ['Wait it out.']],
  'Shocked': ['Once they lose that Action.', ['Goes away after the lost Action.']],
  'Sore as Shit': ['Until the end of 1 hour.', ['Wait it out.']],
  'Staggered': ['After their next Action.', ['Goes away once they take their next Action.']],
  'Stiff Legs': ['End of combat or 5 minutes.', ['Wait it out.']],
  'Stunned': ['Once they make a Check.', ['Goes away after their next Check.']],
  'Take Down': ['Until they stand.', ['Use their 10 ft Step to stand up.']],
  'Terrified': ['End of the next round, or when they take at least 1 Health Bar slot of damage.', ['Wait it out, or take a hit.']],
  'The Taint': ['End of combat or 5 minutes.', ['Wait it out: no healing works until then.']],
  'Woozy': ['Until the end of the next round.', ['Wait it out (1 round).']],
};
tipHTML = (orig => function (kind, key) {
  const h = orig.apply(this, arguments); if (kind !== 'd' || !h) return h;
  const e = DEBUFF_END[key]; if (!e) return h + `<div class="tp-n">Ends: as the GM rules (p. 96).</div>`;
  return h + `${tline('Ends', e[0])}<div class="tp-up">${e[1].map(x => `<div><span>Remove</span>${esc(x)}</div>`).join('')}</div>
    <div class="tp-s">On a Mob: damage lands at the end of each round; Disadvantage = −5 to its DC (p. 96). The GM can end any Debuff early.</div>`;
})(tipHTML);
// token badges (the little Debuff letters on a token) carry data-tip="d:Name" in the board markup, so they open this tooltip too
