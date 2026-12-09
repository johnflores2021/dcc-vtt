/* ---------- v.0188 (GM request): Learned / Unlearned on the deck's Skills and Spells tabs ----------
   Two buttons at the top of each tab: 📘 Learned (what the crawler has, as before) and 📕 Unlearned (everything else in the
   book), shown as icons with the same hover / click rules.
   • An unlearned utility Skill can be tried untrained from its panel (p. 58): Stat Mod only, no Ranks, Disadvantage. The GM's
     side panel gets the check set up. Not for Passive Skills (p. 58: they can't be attempted untrained) or Skills only a
     Race / Class / item can give.
   • Unlearned Attack Skills: hold their weapon and they show up with your attacks (untrained, Disadvantage).
   • Unlearned Spells are look-only: a Spell can't be attempted without Ranks, except from a scroll (p. 58, 202). */
let dkLearn = { skills: 'learned', spells: 'learned' };
const LIMITED_RX = /class only|race only|limited skill|only available to|usable only by|only acquired via|can only be learned/i;
function untrainedOK(d) {
  if (!d) return 'Not a Skill in the book.';
  if (d.passive) return "Passive Skills can't be attempted untrained (p. 58).";
  if (LIMITED_RX.test(`${d.lim || ''} ${d.r1 || ''}`)) return 'Only a Race, Class or item can give this Skill.';
  if (d.kind === 'attack') return 'Hold its weapon and it shows up with your attacks (untrained: Disadvantage).';
  return '';
}
function unlearnedHTML(t, which) {
  const known = new Set((which === 'spells' ? effectiveSpells(t) : effectiveSkills(t)).map(s => low(s.name)));
  const all = (which === 'spells' ? CATALOG.spells : CATALOG.skills).filter(d => !known.has(low(d.n))).sort((a, b) => a.n.localeCompare(b.n));
  const groups = which === 'spells' ? [['🔮 Spells you don\'t know', all]] : [['🛠 Utility Skills', all.filter(d => d.kind !== 'attack')], ['⚔️ Attack Skills', all.filter(d => d.kind === 'attack')]];
  const c = state.combat;
  return groups.filter(([, l]) => l.length).map(([title, list]) => {
    const btns = [], pops = [];
    for (const d of list) {
      const key = `${t.id}:un${which}:${d.n}`, open = abOpen.has(key), why = which === 'spells' ? "Spells can't be cast without Ranks, except from a scroll." : untrainedOK(d);
      btns.push(iconBtnHTML(key, d.n, (tipHTML(which === 'spells' ? 'p' : 'k', d.n) || `<div class="tp-h"><b>${esc(d.n)}</b></div>`) + `<div class="tp-s">${esc(why || 'Not learned: you can try it untrained (Disadvantage, no Ranks).')}</div>`, !!why, open, iconCat(t, d.n, null)));
      pops.push(`<div class="abPop" data-abpop="${esc(key)}" ${open ? '' : 'hidden'}><div class="rxBox"><div class="rxH"><b>${esc(d.n)}</b><span class="muted small">not learned${d.mod ? ' · ' + esc(d.mod) : ''}${which === 'spells' && d.mana ? ' · ' + esc(d.mana) + ' Mana' : ''}</span></div>
        <div class="muted small">${esc(tclip(String(d.r1 || d.eff || '').replace(/\s+/g, ' '), 220))}</div>
        <div class="row"><span class="muted small grow">${esc(why || `Untrained: ${d.mod || 'Stat'} Mod only, rolled with Disadvantage${c.active ? ' · Make a Check: 1 Action' : ''}.`)}</span>${why ? '' : `<button class="sm pri" data-dkuntrained="${esc(d.n)}">Try it untrained</button>`}</div></div></div>`);
    }
    return `<div class="dkSub">${title} <span class="muted small">(${list.length})</span></div><div class="abWrap icWrap"><div class="abBar">${btns.join('')}</div>${pops.join('')}</div>`;
  }).join('') || '<div class="muted">You know everything in the book. Show-off.</div>';
}
renderDeck = (orig => function () {
  const r = orig.apply(this, arguments); if (!IS_DECK || !['skills', 'spells'].includes(deckTab)) return r;
  const t = tok(deckClaim()), body = document.querySelector('#deckApp .deckBody'); if (!t || t.kind !== 'crawler' || !body) return r;
  const mode = dkLearn[deckTab], B = (k, lab) => `<button class="sm ${mode === k ? 'pri' : ''}" data-dklearn="${k}">${lab}</button>`;
  const bar = `<div class="row chips dkLearnBar">${B('learned', '📘 Learned')}${B('unlearned', '📕 Unlearned')}</div>`;
  if (mode === 'unlearned') body.innerHTML = bar + unlearnedHTML(t, deckTab);
  else body.insertAdjacentHTML('afterbegin', bar);
  return r;
})(renderDeck);
if (IS_DECK) document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-dklearn], [data-dkuntrained]'); if (!b || b.disabled) return;
  if (b.dataset.dklearn) { dkLearn[deckTab] = b.dataset.dklearn; return renderDeck(); }
  deckSend('deckUntrained', { ref: b.dataset.dkuntrained });
});
handleRequest = (orig => function (m) {
  if (!m || m.kind !== 'deckUntrained') return orig.apply(this, arguments);
  const t = deckClaimOK(m); if (!t) return;
  const d = skillDef(m.ref), why = untrainedOK(d); if (why) { deckNote(t, why); commit(); return; }
  Object.assign(ck, { who: t.id, label: `${d.n} (untrained)`, stat: statKey(d.mod || 'Int') || 'int', rank: 0, dcType: 'unopp', mode: 'normal', untrained: true });
  state.sel.attacker = t.id; tab = 'combat'; log(`📣 ${t.name} tries ${d.n} untrained (Disadvantage).`); toast(`📣 ${t.name} tries ${d.n} untrained: the check is set up in the side panel.`); commit(); renderSide();
})(handleRequest);
document.head.insertAdjacentHTML('beforeend', `<style>.dkLearnBar { margin: 2px 0 8px } .dkSub { margin: 8px 0 4px; font-weight: 700; color: #cbd5e1 }</style>`);
