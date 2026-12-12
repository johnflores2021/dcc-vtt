/* ---------- v.0305 (GM note): a Natural 1 clears the card ----------
   On a single roll that lands a Natural 1, everything else falls away (the other die from Advantage/Disadvantage too, and the
   kept die itself), and the red Natural 1 box slides into the middle of the card and stays there. A Natural 20 keeps its
   own finish (the bonuses fall away and the die and the box come together). Rows on an Evade ×N card are left as they are. */
rollCardHTML = (orig => function (r, gm) {
  const h = orig.apply(this, arguments); if (!r || r.batch || natOf(r) !== 1) return h;
  // the dice go in one wrapper (a cracked die pins its own transform/opacity, so the wrapper is what falls)
  return h.replace(/(<div class="rc-dice (nat20Fin|nat20Done)"[^>]*>)([^]*?)(?=<span class="rc-parts"|<span class="rc-eq"|<span class="rc-total)/,
    (m, open, k, dice) => `${open.replace(k, k + (k === 'nat20Fin' ? ' nat1Fin' : ' nat1Done'))}<span class="n1dice">${dice}</span>`);
})(rollCardHTML);
