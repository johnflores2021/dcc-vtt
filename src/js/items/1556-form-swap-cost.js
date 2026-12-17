/* ---------- v.0392 (GM request): switching a weapon's form costs 1 Action in a fight; players do it from the deck ----------
   • In a fight (not its Setup phase) the ⇄ form switch costs 1 Action; outside a fight, or in Setup, it's free. No Actions left → refused.
   • The deck asks "Switching … uses 1 Action. Go ahead?" first, and the switch goes straight through (no GM step), as before.
   • A ⇄ button for each held weapon with forms sits in the deck's Attacks row, so it's on hand mid-fight (Inventory keeps its ⇄ too). */
invOp = (orig => function (t, op, a = {}) {
  if (op !== 'form') return orig.apply(this, arguments);
  const c = state.combat, it = a.itemId ? itemOf(t, a.itemId) : null;
  if (it && (it.forms || []).length > 1 && c.active && !c.setup) {
    if (num(t.actions) < 1) { toast(`${t.name} has no Actions left to switch the ${it.baseName || it.name}'s form.`); return false; }
    const r = orig.apply(this, arguments); if (r === false) return r;
    t.actions = num(t.actions) - 1; log(`⇄ ${t.name} spends 1 Action switching form.`); return r;
  }
  return orig.apply(this, arguments);
})(invOp);
actionCostText = (orig => function (t, kind, a) {
  if (kind === 'inv' && a && a.op === 'form' && state.combat.active && !state.combat.setup) { const it = a.itemId && itemOf(t, a.itemId); return `Switching ${it ? (it.baseName || it.name) : 'that weapon'} to its other form`; }
  return orig.apply(this, arguments);
})(actionCostText);
hotkeysHTML = (orig => function (t) {
  const h = String(orig.apply(this, arguments) || ''); if (!t || t.dead) return h;
  const ws = heldItems(t).filter(i => (i.forms || []).length > 1); if (!ws.length) return h;
  const c = state.combat, cost = c.active && !c.setup;
  const btns = ws.map(i => { const nx = i.forms[formNext(i)], key = `${t.id}:form:${i.id}`;
    ABTIPS[key] = `<div class="tp-h"><b>${esc(i.baseName || i.name)}</b><span class="tp-tag util">Switch form</span></div><div class="tp-r1">Now: ${esc(((i.forms[num(i.form)] || {}).label) || '?')} · switch to <b>${esc(nx.label)}</b>${nx.notes ? ': ' + esc(nx.notes) : ''}.</div>${tline('Cost', cost ? '1 Action' : 'Free (outside a fight / Setup)')}`;
    return `<button class="abBtn ic" data-inv="form" data-id="${i.id}" data-tip="ab:${esc(key)}" data-cat="phys" style="${iconCatStyle('phys')}" aria-label="${esc(nx.label)} form" ${cost && num(t.actions) < 1 ? 'disabled' : ''}><span class="abI">⇄</span><span class="abL">${esc(nx.label)}</span></button>`; }).join('');
  return h ? h.replace(/<\/div><\/div>$/, btns + '</div></div>') : `<div class="abWrap hkWrap"><div class="abBar">${btns}</div></div>`;
})(hotkeysHTML);
