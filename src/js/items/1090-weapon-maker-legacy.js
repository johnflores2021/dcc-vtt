/* ---------- v.0078: ⚔️ Weapon Maker (GM Tools) — make a weapon, give it to a crawler (equipped if they want), keep it for later ----------
   A weapon is a Hand item that unlocks an Attack Skill while held (the Skill sets its damage), with optional To hit / Damage bonuses. */
let wmUI = { name: '', skill: '', hands: '1', hit: 0, dmg: 0, weight: 0, notes: '', to: '', equip: true, keep: true };
function wmHTML() {
  const u = wmUI, atk = CATALOG.skills.filter(d => d.kind === 'attack' && !d.passive), crew = state.tokens.filter(t => t.kind === 'crawler' && !t.dead);
  const guess = !u.skill && u.name.trim() ? guessWeaponSkill(u.name) : '', lib = state.weaponLib || [];
  const sk = CATALOG.skills.find(d => low(d.n) === low(u.skill || guess));
  return `<h3 style="margin-top:0">⚔️ Weapon Maker</h3>
    <div class="grid2" style="margin-top:0">
      <div><label>Name</label><input data-wm="name" value="${esc(u.name)}" placeholder="e.g. Rebar Club, Mall Cop Taser"></div>
      <div><label>Attack Skill it uses</label><select data-wm="skill"><option value="">${guess ? `Auto: ${esc(guess)}` : '— pick one —'}</option>${atk.map(d => `<option ${low(d.n) === low(u.skill) ? 'selected' : ''}>${esc(d.n)}</option>`).join('')}</select></div>
      <div><label>Hands</label><select data-wm="hands"><option value="1" ${u.hands === '1' ? 'selected' : ''}>1 hand</option><option value="2" ${u.hands === '2' ? 'selected' : ''}>2 hands</option></select></div>
      <div><label>Weight (lb)</label><input type="number" min="0" data-wm="weight" value="${num(u.weight)}"></div>
      <div><label>To hit bonus</label><input type="number" data-wm="hit" value="${num(u.hit)}"></div>
      <div><label>Damage bonus</label><input type="number" data-wm="dmg" value="${num(u.dmg)}"></div></div>
    ${sk ? `<div class="muted small" style="margin:6px 0">${esc(sk.n)}: ${esc((sk.r1 || sk.eff || '').split('\n')[0].slice(0, 160))}</div>` : ''}
    <div class="row" style="margin-top:6px"><input class="grow" data-wm="notes" placeholder="Notes (shown on the item)" value="${esc(u.notes)}"></div>
    <div class="row" style="margin-top:6px"><label>Give to</label><select data-wm="to"><option value="">— nobody yet —</option>${crew.map(t => `<option value="${t.id}" ${u.to === t.id ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}</select>
      <label><input type="checkbox" data-wm="equip" ${u.equip ? 'checked' : ''}> Equip it</label><label><input type="checkbox" data-wm="keep" ${u.keep ? 'checked' : ''}> Keep in my weapon list</label></div>
    <div class="row" style="margin-top:8px"><span class="grow"></span><button class="pri" data-act="wmMake" ${u.name.trim() && (u.skill || guess) && (u.to || u.keep) ? '' : 'disabled'}>${u.to ? 'Make and give' : 'Make'}</button></div>
    ${lib.length ? `<div class="sec" style="margin-top:10px"><h3>My weapons</h3>${lib.map((w, i) => `<div class="row small"><span class="grow"><b>${esc(w.name)}</b> <span class="muted">${esc(w.skill)} · ${num(w.hands) === 2 ? '2 hands' : '1 hand'}${num(w.mods.hit) ? ` · ${num(w.mods.hit) > 0 ? '+' : ''}${num(w.mods.hit)} to hit` : ''}${num(w.mods.dmg) ? ` · ${num(w.mods.dmg) > 0 ? '+' : ''}${num(w.mods.dmg)} dmg` : ''}</span></span>
      <select data-wmgive="${i}"><option value="">Give to…</option>${crew.map(t => `<option value="${t.id}">${esc(t.name)}</option>`).join('')}</select><button class="sm warn" data-act="wmDrop" data-id="${i}" title="Remove from the list">✕</button></div>`).join('')}</div>` : ''}`;
}
const wmOpen = () => openModal(wmHTML());
function wmItem(w) { return normItem({ id: uid(), name: w.name, slot: 'hand', skill: w.skill, hands: num(w.hands) === 2 ? 2 : 1, weight: num(w.weight), notes: w.notes || '', mods: { ...(w.mods || {}) } }); }
function wmGive(t, w, equip) {
  const it = wmItem(w); if (num(it.weight) > liftLimit(t)) { toast(`${t.name} can only lift ${liftLimit(t)} lbs.`); return false; }
  t.inventory.push(it); log(`⚔️ ${t.name} receives ${it.name}.`);
  if (equip) { if (gearChangeOK(t, it.id, true)) log(equipItem(t, it.id)); else log(`${it.name} goes in ${t.name}'s Inventory (couldn't equip it right now).`); }
  return true;
}
act = (orig => function (name, id, el) {
  if (name === 'wmOpen') { wmOpen(); return; }
  if (name === 'wmMake') {
    const u = wmUI, w = { name: u.name.trim().slice(0, 60), skill: u.skill || guessWeaponSkill(u.name), hands: u.hands, weight: num(u.weight), notes: u.notes.trim(), mods: { hit: num(u.hit), dmg: num(u.dmg) } };
    if (!w.name || !w.skill) return toast('Give it a name and an Attack Skill.');
    const t = tok(u.to);
    mutate(() => { if (u.keep) (state.weaponLib = state.weaponLib || []).push(w); if (t) wmGive(t, w, u.equip); });
    toast(t ? `⚔️ ${t.name} has ${w.name}${u.equip ? ' in hand' : ''}.` : `⚔️ ${w.name} saved to your weapon list.`);
    wmUI = { ...wmUI, name: '', skill: '', hit: 0, dmg: 0, weight: 0, notes: '' }; wmOpen(); return;
  }
  if (name === 'wmDrop') { mutate(() => { (state.weaponLib || []).splice(num(id), 1); }); wmOpen(); return; }
  return orig(name, id, el);
})(act);
document.addEventListener('change', e => {
  const el = e.target; if (!el.closest || !el.closest('#modal')) return;
  if (el.dataset.wm) { const k = el.dataset.wm; wmUI[k] = el.type === 'checkbox' ? el.checked : el.value; setTimeout(wmOpen, 0); return; } // after the blur, so the form isn't rebuilt mid-event
  if (el.dataset.wmgive) { const w = (state.weaponLib || [])[num(el.dataset.wmgive)], t = tok(el.value); if (!w || !t) return;
    mutate(() => { wmGive(t, w, true); }); toast(`⚔️ ${t.name} has ${w.name} in hand.`); setTimeout(wmOpen, 0); }
});
document.addEventListener('input', e => { const el = e.target; if (!el.closest || !el.closest('#modal') || !el.dataset.wm || el.type === 'checkbox' || el.tagName === 'SELECT') return;
  wmUI[el.dataset.wm] = el.value; const b = $('#modal [data-act="wmMake"]'); if (b) { const g = !wmUI.skill && wmUI.name.trim() ? guessWeaponSkill(wmUI.name) : ''; b.disabled = !(wmUI.name.trim() && (wmUI.skill || g) && (wmUI.to || wmUI.keep)); } });

