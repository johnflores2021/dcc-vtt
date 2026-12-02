/* ----- Hotlist slots: click an empty slot to put a Skill or Spell on it; ✕ in the corner clears it ----- */
function hotOptions(t) { // non-passive Skills and learned Spells that aren't on the Hotlist yet
  const on = (type, ref) => t.hotbar.some(x => x && x.type === type && low(x.ref) === low(ref));
  const sk = effectiveSkills(t).filter(s => { const d = skillDef(s.name); return !(d && d.passive) && !on('skill', s.name); });
  const sp = effectiveSpells(t).filter(s => !on('spell', s.name));
  return { sk, sp };
}
function hotSlotHTML(t, x, i) {
  if (!x) {
    if (sUI.pick === i) { const { sk, sp } = hotOptions(t);
      return `<div class="hslot picking"><span class="k">${i + 1} · add</span><select data-hbpick="${i}" autofocus><option value="">Choose…</option>
        ${sk.length ? `<optgroup label="Skills">${sk.map(s => { const d = skillDef(s.name); return `<option value="skill|${esc(s.name)}">${esc(s.name)} R${s.rank}${d && d.kind === 'attack' ? ' ⚔' : ''}</option>`; }).join('')}</optgroup>` : ''}
        ${sp.length ? `<optgroup label="Spells${state.combat.active ? ' (1 Action to ready in combat)' : ''}">${sp.map(s => { const d = spellDef(s.name); return `<option value="spell|${esc(s.name)}">${esc(s.name)} R${s.rank}${d && d.mana ? ' · ' + d.mana + ' MP' : ''}</option>`; }).join('')}</optgroup>` : ''}
        ${!sk.length && !sp.length ? '<option disabled>Nothing left to add</option>' : ''}</select><button class="sm" data-act="hbPick" data-id="-1">Cancel</button></div>`; }
    return `<button class="hslot empty" data-act="hbPick" data-id="${i}" title="Put a Skill or Spell here"><span class="k">${i + 1}</span><span class="plus">＋</span></button>`;
  }
  let name = x.ref, kind = '', tipk = '';
  if (x.type === 'spell') { const d = spellDef(x.ref); kind = `Spell${d && d.mana ? ' ' + d.mana + ' MP' : ''}`; tipk = 'p:' + x.ref; }
  else if (x.type === 'skill') { const d = skillDef(x.ref), s = effectiveSkills(t).find(q => low(q.name) === low(x.ref)); kind = `${d && d.kind === 'attack' ? 'Attack' : 'Skill'}${s ? ' R' + s.rank : ' (gone)'}`; tipk = 'k:' + x.ref; }
  else { const it = itemOf(t, x.ref); name = it ? it.name + (it.consumable ? ` ×${it.qty}` : '') : '(missing)'; kind = it && it.consumable ? 'Consumable' : 'Item'; tipk = it ? `item:${t.id}|${it.id}` : 'none'; }
  return `<div class="hslot ${x.type}"><button class="hx" data-act="hbClear" data-id="${i}" title="Remove from the Hotlist" aria-label="Remove">✕</button><span class="k">${i + 1}</span><b data-tip="${esc(tipk)}">${esc(name)}</b><span class="kd">${esc(kind)}</span>
    <div class="row" style="margin:auto 0 0;gap:3px"><button class="sm pri" data-act="hbUse" data-id="${i}">${x.type === 'skill' ? 'Use' : x.type === 'spell' ? 'Cast' : 'Use'}</button></div></div>`;
}
function placeOnHotbar(t, i, type, ref) {
  if (!t || t.hotbar[i]) return false;
  if (t.hotbar.some(x => x && x.type === type && low(x.ref) === low(ref))) { toast('Already on the Hotlist.'); return false; }
  if (type === 'spell' && state.combat.active) { if (t.actions < 1) { toast(`${t.name} has no Actions left to ready a Spell.`); return false; } t.actions--; log(`${t.name} readies ${ref} on the Hotlist (1 Action).`); }
  t.hotbar[i] = { type, ref };
}
function useSkillSlot(t, ref) { // Skills don't need a Hotlist slot (p. 64): the slot is a shortcut to the attack or the check
  const d = skillDef(ref), s = effectiveSkills(t).find(q => low(q.name) === low(ref));
  if (!s) { toast(`${t.name} doesn't have ${ref} right now.`); return; }
  state.sel.attacker = t.id;
  if (d && d.kind === 'attack') { tab = 'inspect'; renderSide(); const i = crawlerAttacks(t).findIndex(a => low(a.name).startsWith(low(s.name)));
    setTimeout(() => { const card = document.querySelectorAll('#panel .atkCard')[i]; if (card) { card.scrollIntoView({ block: 'center' }); card.classList.add('flashPick'); setTimeout(() => card.classList.remove('flashPick'), 1400); } }, 30); return; }
  Object.assign(ck, { who: t.id, label: s.name, stat: statKey((d && d.mod) || 'Int') || 'int', rank: num(s.rank), dcType: 'unopp', mode: 'normal' });
  tab = 'combat'; renderSide();
  setTimeout(() => { const b = document.querySelector('#panel [data-act="rollCheck"]'); if (b) { b.closest('.sec').scrollIntoView({ block: 'center' }); b.closest('.sec').classList.add('flashPick'); setTimeout(() => b.closest('.sec').classList.remove('flashPick'), 1400); } }, 30);
}
document.addEventListener('change', e => {
  const el = e.target; if (el.dataset.hbpick == null || !el.value) return;
  const t = tok(sUI.id), i = num(el.dataset.hbpick), k = el.value.indexOf('|'), type = el.value.slice(0, k), ref = el.value.slice(k + 1);
  sUI.pick = null; mutate(() => placeOnHotbar(t, i, type, ref));
});

