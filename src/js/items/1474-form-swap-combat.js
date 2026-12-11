/* ---------- v.0289 (GM request): ⇄ form swap right on the Combat tab ----------
   Weapons with more than one form (Cody's Sword Cane: staff ⇄ sword, and any item with it.forms) get a ⇄ row at the top of the
   deck's Combat tab (and the GM's Inspect): the weapon, the form it's in, and a ⇄ button naming the form it switches to and what
   that form does. Switching is free, as before (it was only in Inventory). This is the standard place for multi-form weapons. */
function formRowHTML(t, deck) {
  const hot = new Set((t.hotbar || []).filter(h => h && h.type === 'item').map(h => h.ref)), held = new Set(heldItems(t).map(i => i.id));
  const list = (t.inventory || []).filter(i => (i.forms || []).length > 1 && (held.has(i.id) || hot.has(i.id))); if (!list.length) return '';
  return `<div class="formRow">${list.map(i => { const cur = i.forms[num(i.form)] || i.forms[0], nx = i.forms[formNext(i)];
    return `<span class="formChip" title="${esc(cur.notes || '')}"><span class="fIc">⇄</span><b>${esc(i.baseName || i.name)}</b> <i>${esc(cur.label)} form${held.has(i.id) ? '' : ' · Hotlist'}</i>
      <button class="sm pri" ${deck ? `data-inv="form" data-id="${i.id}"` : `data-act="itemForm" data-id="${t.id}|${i.id}"`} title="Switch to ${esc(nx.label)} form (free): ${esc(nx.notes || nx.skill || '')}">⇄ ${esc(nx.label)}</button></span>`; }).join('')}</div>`;
}
deckHTML = (orig => function () { // always at the top of the Combat tab, in a fight or not
  const h = orig.apply(this, arguments); if (!IS_DECK || deckTab !== 'combat') return h;
  const t = typeof dkMe === 'function' && dkMe(); if (!t) return h; const row = formRowHTML(t, true); if (!row) return h;
  const at = h.indexOf('<div class="deckMapBox">'); return at < 0 ? h : h.slice(0, at) + row + h.slice(at);
})(deckHTML);
inspectCrawler = (orig => function (t) { const h = orig.apply(this, arguments); return IS_PLAYER ? h : formRowHTML(t, false) + h; })(inspectCrawler);
document.head.insertAdjacentHTML('beforeend', `<style>
.formRow { display: flex; flex-wrap: wrap; gap: 6px; margin: 4px 0 8px }
.formChip { display: inline-flex; align-items: center; gap: 7px; padding: 4px 6px 4px 4px; border-radius: 9px; background: #1e1b4b; border: 1px solid #6366f1aa; font-size: 12px }
.formChip .fIc { display: inline-grid; place-items: center; width: 24px; height: 24px; border-radius: 6px; background: #4338ca; color: #fff; font-weight: 900 }
.formChip i { font-style: normal; color: #c7d2fe }
</style>`);
