/* ---------- v.0404 (GM request): learning Skills by trying them, on the Tutorial Floors only ----------
   Book: anyone can try an Attack or Utility Skill untrained (Disadvantage, Stat Mod, no Ranks; Core p. 58). On the Third Floor
   and below that never teaches the Skill (p. 58). On the Tutorial Floors (1–2) it does: after two hours of play a crawler gains
   Rank 1 in ONE Skill they attempted untrained. The Starter Set booklet with this rule (Rules for Survival) isn't in the GM's
   folder; this follows the Starter Set as described in PostRoll's review. Swap in the booklet's exact wording if it differs.
   • Floors 1–2: every untrained Skill Check or attack (success or not) adds the Skill to the crawler's "tried" list.
     Passive Skills (can't be tried untrained) and Race/Class/item-only Skills never count; Spells aren't Skills.
   • Skill Advancement "every 2 hours" (GM Tools → Advancement) turns each crawler's tried list into a choice: the crawler's deck
     shows 📘 Learn one, and the GM can pick for them in the Advancement tool. The pick is added at Rank 1. Tries after that
     start a new list for the next two hours. An unpicked choice waits and merges with the next one.
   • Floor 3 and below: nothing is tracked or offered. */
const tutFloor = () => F() <= 2;
const TUT_SKILLS = () => (TUT_SKILLS.c = TUT_SKILLS.c || CATALOG.skills.slice().sort((a, b) => b.n.length - a.n.length));
function tutSkillOfRoll(r) { // the catalog Skill an untrained roll was for, or null
  if (!r || r.batch || !r.crawlerId) return null;
  const lbl = String(r.label || ''), untrained = /\(untrained\)/i.test(lbl) || /\(untrained\)/i.test(String(r.modText || ''));
  if (!untrained) return null;
  const d = TUT_SKILLS().find(x => low(lbl).startsWith(low(x.n))); if (!d) return null;
  if (d.passive || LIMITED_RX.test(`${d.lim || ''} ${d.r1 || ''}`)) return null;
  return d;
}
const tutKnows = (c, n) => effectiveSkills(c).some(s => low(s.name) === low(n) && num(s.rank) > 0);
revealRoll = (orig => function () {
  const res = orig.apply(this, arguments), r = state.roll;
  try { if (r && r.revealed && tutFloor() && !(r.ctx && r.ctx.tutDone)) { const d = tutSkillOfRoll(r), c = tok(r.crawlerId);
    if (d && c && c.kind === 'crawler' && !tutKnows(c, d.n)) { r.ctx = { ...(r.ctx || {}), tutDone: true }; c.tutTried = c.tutTried || [];
      if (!c.tutTried.includes(d.n) && !(c.learnOffer || []).includes(d.n)) { c.tutTried.push(d.n); log(`📘 ${c.name} tried ${d.n} untrained. On the Tutorial Floors that counts: they can learn it at the next 2-hour Skill Advancement.`); } } } } catch (e) { console.warn('tutorial learning', e); }
  return res;
})(revealRoll);
advChecks = (orig => function (which) {
  const out = orig.apply(this, arguments);
  if (which === 'two' && tutFloor()) for (const c of state.tokens.filter(x => x.kind === 'crawler' && !x.dead)) {
    const tried = (c.tutTried || []).filter(n => !tutKnows(c, n)); c.tutTried = [];
    if (!tried.length) continue;
    c.learnOffer = [...new Set([...(c.learnOffer || []), ...tried])];
    const line = `${c.name} · 📘 can learn one Skill they tried: ${c.learnOffer.join(', ')}`; out.push(line); log(`📘 ${line}.`);
  }
  return out;
})(advChecks);
function tutLearn(c, name) {
  if (!c || !(c.learnOffer || []).includes(name)) return `${name} isn't one of ${c ? c.name : 'their'} choices.`;
  if (tutKnows(c, name)) { c.learnOffer = c.learnOffer.filter(n => n !== name); return `${c.name} already has ${name}.`; }
  const s = (c.skills || []).find(x => low(x.name) === low(name)); if (s) s.rank = Math.max(1, num(s.rank)); else c.skills.push({ name, rank: 1 });
  delete c.learnOffer; log(`📘 ${c.name} learns ${name} (Rank 1) from trying it on the Tutorial Floor.`); return '';
}
// GM: the choices show in the Advancement tool
if (!IS_PLAYER) {
  advHTML = (orig => function () {
    const h = orig.apply(this, arguments), offers = state.tokens.filter(c => c.kind === 'crawler' && !c.dead && (c.learnOffer || []).length);
    const tried = state.tokens.filter(c => c.kind === 'crawler' && !c.dead && (c.tutTried || []).length);
    if (!tutFloor() && !offers.length) return h;
    return h + `<div class="sec"><h3>📘 Tutorial Floor learning</h3>
      <div class="muted small">Floors 1–2: a crawler gains Rank 1 in one Skill they tried untrained, at each 2-hour Skill Advancement. Their deck asks them to pick; you can pick here too.</div>
      ${offers.map(c => `<div class="row small" style="margin-top:6px"><b>${esc(c.name)}</b><span class="muted">learn one:</span>${c.learnOffer.map(n => `<button class="sm" data-act="tutLearn" data-id="${esc(c.id + '|' + n)}">${esc(n)}</button>`).join('')}</div>`).join('')}
      ${tried.map(c => `<div class="muted small" style="margin-top:4px">${esc(c.name)} has tried: ${c.tutTried.map(esc).join(', ')} (counts at the next 2-hour check)</div>`).join('')}
      ${!offers.length && !tried.length ? '<div class="muted small" style="margin-top:4px">Nobody has tried a Skill untrained yet.</div>' : ''}</div>`;
  })(advHTML);
  act = (orig => function (name, id, el) {
    if (name !== 'tutLearn') return orig.apply(this, arguments);
    const [cid, n] = String(id).split('|'); let why = ''; mutate(() => { why = tutLearn(tok(cid), n); if (why) return false; }); if (why) toast(why); renderTool(); return true;
  })(act);
}
handleRequest = (orig => function (m) {
  if (!m || m.kind !== 'deckTutLearn') return orig.apply(this, arguments);
  const t = deckClaimOK(m); if (!t) return; let why = ''; mutate(() => { why = tutLearn(t, m.name); if (why) return false; }); if (why) { deckNote(t, why); commit(); }
})(handleRequest);
// deck: the choice, right under the crawler's bars; and a note on untrained Skills while on a Tutorial Floor
if (IS_DECK) {
  renderDeck = (orig => function () {
    const res = orig.apply(this, arguments);
    try { const t = tok(deckClaim()), app = document.getElementById('deckApp'); if (t && app && (t.learnOffer || []).length) {
      const box = document.createElement('div'); box.className = 'sec dkTutLearn';
      box.innerHTML = `<h3>📘 Learn one Skill</h3><div class="muted small">Tutorial Floor: you tried these untrained. Pick one to learn at Rank 1.</div>
        <div class="row" style="margin-top:6px;flex-wrap:wrap;gap:6px">${t.learnOffer.map(n => `<button class="pri" data-dktut="${esc(n)}">${esc(n)}</button>`).join('')}</div>`;
      const at = app.querySelector('.dkStatus'); if (at) at.before(box); else app.prepend(box); }
      if (tutFloor()) app && app.querySelectorAll('[data-dkuntrained]').forEach(b => { const row = b.closest('.row'); const note = row && row.querySelector('.muted');
        if (note && !note.dataset.tut) { note.dataset.tut = 1; note.textContent += ' Tutorial Floor: trying it lets you learn it at the next 2-hour advancement.'; } });
    } catch (e) { console.warn('tutorial learn box', e); }
    return res;
  })(renderDeck);
  document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-dktut]'); if (!b) return; deckSend('deckTutLearn', { name: b.dataset.dktut }); });
}
document.head.insertAdjacentHTML('beforeend', `<style>.dkTutLearn { border-color: rgba(96,165,250,.6) !important; box-shadow: 0 0 14px rgba(96,165,250,.2) } .dkTutLearn h3 { color: #93c5fd }</style>`);
