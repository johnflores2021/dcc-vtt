/* ---------- v.0178 (GM request, UI package): an icon action bar, World of Warcraft style ----------
   The "🧰 Heal · First Aid · Call a Play · Tactics" drop-down under the reactions is replaced by a row of square icon buttons
   (GM Inspect page and the player deck alike). Every healing source on the Hotlist gets its own icon (🔮 Spell, 🧪 item).
   Hover an icon for what it does, what it costs and its range; click it to open its small panel (target, options, Go) right
   under the bar; click again to close. Built so attacks can move onto the same bar later.
   Also (player deck): the ★ AI Favor bar is gone; AI Favor is a tile next to Evade / DR / Move. In a fight, tap it to spend
   1 AI Favor on +1 non-Attack Action (once per round). */
const ABTIPS = {}; const abOpen = new Set(); let healSourcesForBar = null; // set by the potion belt
function abTip(title, tag, lines, foot) {
  return `<div class="tp-h"><b>${esc(title)}</b>${tag ? `<span class="tp-tag util">${esc(tag)}</span>` : ''}</div>${lines.filter(Boolean).map(([k, v]) => k ? tline(k, v) : `<div class="tp-r1">${esc(v)}</div>`).join('')}${foot ? `<div class="tp-s">${esc(foot)}</div>` : ''}`;
}
function healSrcTip(t, s) {
  const h = (t.hotbar || [])[s.i]; if (!h) return abTip(s.name, 'Heal', []);
  if (h.type === 'spell') { const d = spellDef(h.ref) || {}, sp = effectiveSpells(t).find(x => low(x.name) === low(h.ref));
    return abTip(h.ref, `Spell${sp ? ' · R' + sp.rank : ''}`, [[null, tclip(d.r1 || d.eff || '', 260)], ['Cost', `${h.item ? 'no Mana (from an item)' : (parseInt(d.mana, 10) || 0) + ' Mana'} · 1 Action`], ['Range', d.rng || ''], ['When', 'Interrupt in React, or in Act']], 'Click to pick who to heal.'); }
  const it = itemOf(t, h.ref) || {};
  return abTip(it.name || s.name, 'Item', [[null, tclip(it.notes || '', 260)], ['Cost', `1 Action · uses 1 (${num(it.qty, 1)} left)`], ['When', 'Interrupt in React, or in Act']], 'Click to pick who to heal.');
}
// only real heals count as healing sources (a "Potion of +2 Skill" isn't one)
healSources = (orig => function (t) { return orig.apply(this, arguments).filter(s => { const h = (t.hotbar || [])[s.i]; if (!h || h.type !== 'item') return true;
  const u = typeof itemUse === 'function' ? itemUse(itemOf(t, h.ref)) : null; return !u || u.kind === 'heal' || u.kind === 'cure'; }); })(healSources);
rxHTML = (orig => function (t, deck) {
  const h = orig.apply(this, arguments); if (!h || !h.includes('rxMore')) return h;
  const tpl = document.createElement('template'); tpl.innerHTML = h;
  const det = tpl.content.querySelector('details.rxMore'); if (!det) return h;
  const btns = [], pops = [];
  [...det.querySelectorAll(':scope > .rxBox')].forEach((box, n) => {
    const title = (box.querySelector('.rxH b') || {}).textContent || 'Action', desc = (box.querySelector('.rxH .muted') || {}).textContent || '';
    const go = box.querySelector('button.pri'), off = go && go.disabled;
    const icon = (title.match(/^\p{Extended_Pictographic}️?/u) || ['⚡'])[0], name = title.replace(/^\p{Extended_Pictographic}️?\s*/u, '');
    const src = box.querySelector('select[data-rx="healSrc"]');
    const add = (key, ic, label, tip, popBox) => {
      ABTIPS[key] = tip; const open = abOpen.has(key);
      const cat = typeof iconCat === 'function' ? iconCat(t, label, null) : 'skill'; // v.0181: coloured by kind like the attack / Spell icons
      btns.push(`<button class="abBtn ic${off ? ' off' : ''}${open ? ' on' : ''}" data-ab="${esc(key)}" data-tip="ab:${esc(key)}" data-cat="${cat}" style="${typeof iconCatStyle === 'function' ? iconCatStyle(cat) : ''}" aria-label="${esc(label)}"><span class="abI">${ic}</span><span class="abL">${esc(label)}</span></button>`);
      pops.push(`<div class="abPop" data-abpop="${esc(key)}" ${open ? '' : 'hidden'}>${popBox.outerHTML}</div>`);
    };
    if (src) { // one icon per healing source
      const list = typeof healSourcesForBar === 'function' ? healSourcesForBar(t, deck) : healSources(t);
      [...src.options].filter(o => list.some(x => String(x.i) === o.value)).forEach(o => {
        const s = list.find(x => String(x.i) === o.value) || { i: o.value, name: o.textContent, spell: false };
        const b2 = box.cloneNode(true), sel = b2.querySelector('select[data-rx="healSrc"]');
        [...sel.options].forEach(x => { x.selected = x.value === o.value; if (x.value === o.value) x.setAttribute('selected', ''); else x.removeAttribute('selected'); });
        sel.style.display = 'none'; const tg = b2.querySelector('[data-rx="healTgt"]'); if (tg) tg.style.display = s.self || tg.options.length < 2 ? 'none' : '';
        const hb = b2.querySelector('.rxH b'); if (hb) hb.textContent = `💚 ${s.name}`;
        add(`${t.id}:heal:${o.value}`, s.spell ? '🔮' : '🧪', s.name, healSrcTip(t, s), b2);
      });
    } else add(`${t.id}:${low(name).replace(/[^a-z]+/g, '-')}`, icon, name, abTip(name, 'Action', [[null, desc]], 'Click to open.'), box);
  });
  if (!btns.length) return h;
  const bar = tpl.content.ownerDocument.createElement('div'); bar.className = 'abWrap';
  bar.innerHTML = `<div class="abBar">${btns.join('')}</div>${pops.join('')}`;
  det.replaceWith(bar);
  return tpl.innerHTML;
})(rxHTML);
tipHTML = (orig => function (kind, key) { if (kind === 'ab') return ABTIPS[key] || ''; return orig.apply(this, arguments); })(tipHTML);
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-ab]'); if (!b) return;
  const k = b.dataset.ab, open = !abOpen.has(k);
  [...abOpen].filter(x => x.split(':')[0] === k.split(':')[0]).forEach(x => abOpen.delete(x)); // one panel at a time per crawler
  if (open) abOpen.add(k);
  const wrap = b.closest('.abWrap'); if (!wrap) return;
  wrap.querySelectorAll('[data-ab]').forEach(x => x.classList.toggle('on', abOpen.has(x.dataset.ab)));
  wrap.querySelectorAll('[data-abpop]').forEach(p => { p.hidden = !abOpen.has(p.dataset.abpop); });
});
// ----- player deck: AI Favor becomes a tile -----
deckFavorHTML = function () { return ''; };
deckHTML = (orig => function () {
  let h = orig.apply(this, arguments); const t = tok(deckClaim()); if (!t || t.kind !== 'crawler') return h;
  const c = state.combat, f = num(t.favor), can = c.active && f > 0 && !t.favorUsed && !t.dead && t.dying == null;
  h = h.replace(`<b>★ ${t.favor} AI Favor</b>`, '');
  const tip = `AI Favor: ${f}. Spend 1 to reroll one of your dice before it's revealed (★ Reroll on the roll pop-up, not on a Natural 1)${c.active ? `, or tap here for +1 non-Attack Action (once per round${t.favorUsed ? ': used this round' : ''})` : ''}.`;
  const tile = can ? `<button class="tile favTile" data-dkfav="action" title="${esc(tip)}"><span>AI Favor</span><b>★ ${f}</b><i>tap: +1 Action</i></button>`
    : `<div class="tile favTile" title="${esc(tip)}"><span>AI Favor</span><b>★ ${f}</b>${c.active && t.favorUsed ? '<i>used</i>' : ''}</div>`;
  return h.replace('<div class="tile"><span>Move</span>', tile + '<div class="tile"><span>Move</span>');
})(deckHTML);
document.head.insertAdjacentHTML('beforeend', `<style>
  #deckApp .tiles:has(.favTile) { grid-template-columns: repeat(5, 1fr) }
  .tile.favTile b { color: #fbbf24 } button.tile.favTile { cursor: pointer; border-color: rgba(251,191,36,.55); font: inherit; color: inherit; text-align: inherit }
  button.tile.favTile:hover { background: rgba(251,191,36,.08) } .tile.favTile i { font-style: normal; font-size: 10px; opacity: .75 }
  .abWrap { margin: 6px 0 }
  .abBar { display: flex; flex-wrap: wrap; gap: 6px }
  .abBtn { position: relative; width: 52px; height: 52px; padding: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 1px;
    border-radius: 10px; border: 1px solid rgba(148,163,184,.35); background: linear-gradient(180deg, rgba(30,41,59,.95), rgba(15,23,42,.95));
    box-shadow: inset 0 1px 0 rgba(255,255,255,.06), 0 2px 6px rgba(0,0,0,.35); cursor: pointer; overflow: hidden }
  .abBtn .abI { font-size: 22px; line-height: 1 } .abBtn .abL { font-size: 8.5px; line-height: 1.05; max-width: 48px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; color: #cbd5e1 }
  .abBtn:hover { border-color: rgba(251,191,36,.7); box-shadow: 0 0 0 1px rgba(251,191,36,.35), 0 2px 10px rgba(0,0,0,.45) }
  .abBtn.on { border-color: #fbbf24; box-shadow: 0 0 0 2px rgba(251,191,36,.45) }
  .abBtn.off { filter: grayscale(.85) brightness(.7) }
  .abPop { margin-top: 6px } .abPop > .rxBox { margin: 0 }
  body.deck .abBtn { width: 58px; height: 58px } body.deck .abBtn .abI { font-size: 25px }
</style>`);
