/* ---------- v.0217 (GM request): no ⚡ Hotlist strip on the player deck's combat card ----------
   Its chips cast Spells the old way (spend the Mana, play the animation, no attack roll, no damage), which looked like a
   double cast. Attacks and Spells go through their icons (and the ⚡ Hotlist button above them), potions through the belt. */
deckAtkHTML = (orig => function () { return orig.apply(this, arguments).replace(/\s*<div class="deckHot">[\s\S]*$/, ''); })(deckAtkHTML);
