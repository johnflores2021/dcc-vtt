/* ---------- v.0290 (GM request): a 💚 Healing tab on the deck's Combat tab ----------
   Next to ⚡ Hotlist and 🛠 Skills there's a 💚 Healing (n) tab holding every heal the crawler can use in a fight: healing
   Spells, healing items like Bandages (they leave the row of icons above the tabs) and First Aid (it leaves the Skills tab).
   Healing potions stay where they are, on the potion belt. Everything works as before; it's just all in one place. */
const isHealSkill = n => /^first aid$/i.test(String(n || ''));
atkInTab = (orig => function (t, k, tab) { return orig.call(this, t, k, tab === 'heal' ? 'hot' : tab); })(atkInTab); // the Healing tab hides the attacks; it doesn't empty them
utilSkillsNow = (orig => function (t) { const l = orig.apply(this, arguments); return IS_DECK ? l.filter(s => !isHealSkill(s.name)) : l; })(utilSkillsNow);
function healTabBuild() {
  const app = document.getElementById('deckApp'); if (!app || deckTab !== 'combat') return;
  const t = typeof dkMe === 'function' && dkMe(); if (!t) return;
  app.querySelectorAll('.healWrap').forEach(e => e.remove());
  // the heal icons in the support row above the tabs (not the potion belt)
  const support = [...app.querySelectorAll('.abWrap:not(.icWrap)')].find(w => w.querySelector('.abBtn[data-cat="heal"]'));
  const moved = support ? [...support.querySelectorAll('.abBar > .abBtn[data-cat="heal"]')] : [];
  const pops = moved.map(b => support.querySelector(`.abPop[data-abpop="${CSS.escape(b.dataset.ab)}"]`)).filter(Boolean);
  const fa = rankOf(t, 'First Aid') > 0, faKey = `${t.id}:heal:First Aid`, faOpen = abOpen.has(faKey);
  const n = moved.length + (fa ? 1 : 0); if (!n) return;
  // the tab button (and a tab row, if the crawler had no other tabs)
  let tabs = app.querySelector('.atkTabs');
  if (!tabs) { const at = app.querySelector('.abWrap.icWrap') || app.querySelector('.potionBelt, .pBelt'); tabs = document.createElement('div'); tabs.className = 'row chips atkTabs'; tabs.style.margin = '2px 0 6px';
    tabs.innerHTML = `<button class="sm ${deckAtkTab !== 'heal' ? 'pri' : ''}" data-dkatktab="hot">⚡ Hotlist</button>`; if (at) at.before(tabs); else (support || app.lastElementChild).after(tabs); }
  tabs.insertAdjacentHTML('beforeend', `<button class="sm ${deckAtkTab === 'heal' ? 'pri' : ''}" data-dkatktab="heal">💚 Healing (${n})</button>`);
  if (deckAtkTab === 'heal') tabs.querySelectorAll('[data-dkatktab]:not([data-dkatktab="heal"])').forEach(b => b.classList.remove('pri'));
  // the Healing bar, right under the tabs
  const wrap = document.createElement('div'); wrap.className = 'abWrap icWrap healWrap'; wrap.innerHTML = '<div class="abBar"></div>';
  const bar = wrap.firstChild; moved.forEach(b => bar.appendChild(b));
  if (fa) { bar.insertAdjacentHTML('beforeend', iconBtnHTML(faKey, 'First Aid', plainTip(t, 'First Aid', ''), !!(t.dead || t.dying != null), faOpen, 'heal'));
    wrap.insertAdjacentHTML('beforeend', `<div class="abPop" data-abpop="${esc(faKey)}" ${faOpen ? '' : 'hidden'}><div class="rxBox"><div class="rxH"><b>First Aid</b><span class="muted small">R${rankOf(t, 'First Aid')} · Int${state.combat.active ? ' · 1 Action' : ''}</span></div>
      <div class="muted small">${esc(tclip(String((skillDef('First Aid') || {}).r1 || '').replace(/\s+/g, ' '), 200))}</div><div class="row"><span class="grow"></span><button class="sm pri" data-deckskill="First Aid">Use</button></div></div></div>`); }
  pops.forEach(p => wrap.appendChild(p));
  tabs.after(wrap);
  if (support && !support.querySelector('.abBar > .abBtn')) support.remove(); // nothing left up there
  // show one or the other
  const heal = deckAtkTab === 'heal';
  wrap.hidden = !heal;
  for (const w of app.querySelectorAll('.abWrap.icWrap:not(.healWrap)')) if (w.compareDocumentPosition(tabs) & Node.DOCUMENT_POSITION_PRECEDING) w.hidden = heal; // the attack / skills bars below the tabs
}
renderDeck = (orig => function () { const r = orig.apply(this, arguments); if (IS_DECK) try { healTabBuild(); } catch (e) { console.warn('healing tab', e); } return r; })(renderDeck);
document.head.insertAdjacentHTML('beforeend', `<style>.atkTabs [data-dkatktab="heal"].pri { background: #166534; border-color: #22c55e; color: #dcfce7 }</style>`);
