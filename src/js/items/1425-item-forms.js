/* ---------- v.0212 (GM request): items with two forms you switch between (e.g. Cody's Sword Cane) ----------
   it.forms = [{ label, skill, mods, rollMods, notes }...], it.form = which one is active. Switching copies that form's weapon
   Skill and bonuses onto the item, so only one form's bonus works at a time. Switching is free (like swapping weapons as part
   of an Attack, p. 82). Deck: ⇄ button on the item in Inventory. GM: ⇄ on the item in the Sheet's Inventory. */
function itemSetForm(it, k) {
  const f = (it.forms || [])[k]; if (!f) return false;
  it.form = k; it.skill = f.skill || ''; it.mods = { ...(f.mods || {}) }; it.rollMods = { ...(f.rollMods || {}) };
  it.name = `${it.baseName || it.name.replace(/\s*\([^)]*form\)$/, '')} (${f.label.toLowerCase()} form)`; if (!it.baseName) it.baseName = it.name.replace(/\s*\([^)]*form\)$/, '');
  return true;
}
const formNext = it => ((num(it.form) + 1) % (it.forms || []).length);
invOp = (orig => function (t, op, a = {}) {
  if (op !== 'form') return orig.apply(this, arguments);
  const it = a.itemId ? itemOf(t, a.itemId) : null; if (!it || !(it.forms || []).length) return false;
  const k = formNext(it); itemSetForm(it, k); log(`⇄ ${t.name} switches the ${it.baseName} to its ${it.forms[k].label.toLowerCase()} form.`);
})(invOp);
const formBtn = (t, i, gm) => (i.forms || []).length > 1 ? `<button class="sm" ${gm ? `data-act="itemForm" data-id="${t.id}|${i.id}"` : `data-inv="form" data-id="${i.id}"`} title="Switch to ${esc(i.forms[formNext(i)].label)} form: ${esc(i.forms[formNext(i)].notes || '')}">⇄ ${esc(i.forms[formNext(i)].label)}</button>` : '';
const addFormBtns = (h, t, gm) => { for (const i of t.inventory || []) { if (!(i.forms || []).length) continue; const tag = `<b data-tip="item:${t.id}|${i.id}">`; h = h.split(tag).join(formBtn(t, i, gm) + tag); } return h; };
deckInvHTML = (orig => function (t) { return addFormBtns(orig.apply(this, arguments), t, false); })(deckInvHTML);
sheetInv = (orig => function (t) { return addFormBtns(orig.apply(this, arguments), t, true); })(sheetInv);
act = (orig => function (name, id) {
  if (name === 'itemForm') { const [tid, iid] = String(id).split('|'), t = tok(tid); if (t) mutate(() => invOp(t, 'form', { itemId: iid })); return; }
  return orig.apply(this, arguments);
})(act);
