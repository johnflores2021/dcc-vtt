/* ---------- v.0173 (GM question): Skills don't need a Hotlist slot (p. 64, 98: the Hotlist holds items and Spells) ----------
   The deck's 🛠️ Skills tab "Use" button used to only send "I use …" to the log. It now does what a Skill on the Hotlist does:
   the GM's side panel opens that Skill's check (Stat, Rank) ready to roll, or the attack card for an Attack Skill.
   So a utility Skill works the same whether or not it's on the Hotlist. */
renderDeck = (orig => function () {
  const r = orig.apply(this, arguments);
  if (IS_DECK && deckTab === 'skills') document.querySelectorAll('#deckApp [data-deck="ping"][data-text^="I use "]').forEach(b => {
    b.dataset.deckskill = b.dataset.text.replace(/^I use /, ''); b.removeAttribute('data-deck'); b.title = 'Ask the GM to set up this Skill Check'; });
  return r;
})(renderDeck);
if (IS_DECK) document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-deckskill]'); if (!b || b.disabled) return;
  deckSend('deckSkill', { ref: b.dataset.deckskill });
});
handleRequest = (orig => function (m) {
  if (!m || m.kind !== 'deckSkill') return orig.apply(this, arguments);
  const t = deckClaimOK(m); if (!t) return;
  const s = effectiveSkills(t).find(q => low(q.name) === low(m.ref)); if (!s) { deckNote(t, `You don't have ${m.ref} right now.`); commit(); return; }
  useSkillSlot(t, s.name); log(`📣 ${t.name} uses ${s.name}.`); toast(`📣 ${t.name} uses ${s.name}: the check is set up in the side panel.`); commit();
})(handleRequest);
