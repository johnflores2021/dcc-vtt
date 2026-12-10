/* ---------- v.0288 (GM request): an ability that can't be used says why, right on the button ----------
   Click (or tap) an attack, Spell or Skill icon that can't be used right now and a short red line floats up off the button:
   "Not enough Mana (needs 3)", "No Actions left", "Wait for Act", "Out of range", "No line of sight", "No target in sight",
   "Gun empty: reload", "Out of ammo", "Recharging", "Not on your Hotlist", "Paralyzed"… Deck and GM screen alike. The panel
   still opens as usual; this just answers "why won't it work?" before anyone has to ask. */
function whyNotShort(txt) { // the game's own reasons, cut down to a few words
  const s = String(txt || ''); if (!s) return '';
  if (/is empty/i.test(s)) return 'Gun empty: reload'; if (/out of /i.test(s)) return 'Out of ammo';
  if (/no Actions left|has no Actions/i.test(s)) return 'No Actions left'; if (/Mana/i.test(s) && /needs/i.test(s)) return 'Not enough Mana';
  if (/Paralyzed/i.test(s)) return 'Paralyzed'; if (/Muted/i.test(s)) return 'Muted: no Spells'; if (/Enraged/i.test(s)) return 'Enraged: Attack or Move only';
  if (/recharges|once per|short rest|used\b/i.test(s)) return 'Recharging';
  return s.replace(/^[^:]+? (is|has|needs|can't) /, m => m).split(/[.:]/)[0].slice(0, 40);
}
function abilityWhyNot(t, a, name) {
  const c = state.combat; if (!t) return '';
  if (t.dead) return 'Dead'; if (t.dying != null) return 'Dying: can’t act';
  const spellName = a ? (/\s\(Spell\)$/.test(a.name || '') ? a.name.replace(/\s\(Spell\)$/, '') : '') : (spellDef(String(name || '').replace(/\s*\(Spell\)$/i, '')) ? String(name).replace(/\s*\(Spell\)$/i, '') : '');
  const db = debuffBlock(t, spellName ? 'spell' : a ? 'attack' : 'other'); if (db) return whyNotShort(db);
  if (c.active && !c.setup && c.round > 0 && c.step !== 3 && a) return 'Wait for Act';
  if (c.active && num(t.actions) < 1 && a) return 'No Actions left';
  if (spellName) { const sd = spellDef(spellName), cost = sd && !(a && a.viaItem) ? parseInt(sd.mana, 10) || 0 : 0; if (cost > num(t.mp)) return `Not enough Mana (needs ${cost})`;
    if (a && !a.viaItem && typeof atkOnHot === 'function' && !atkOnHot(t, a)) return 'Not on your Hotlist'; }
  if (!a) return '';
  const bl = typeof attackBlocked === 'function' && attackBlocked(t, a); if (bl) return whyNotShort(bl);
  if (typeof skillCdWhy === 'function') { const cd = skillCdWhy(t, a.name); if (cd) return 'Recharging'; }
  const foes = state.tokens.filter(m => m.kind === 'mob' && !m.dead && inScene(m) && !(IS_PLAYER && m.hidden));
  if (!foes.length) return 'No target in sight';
  const near = foes.filter(m => { try { return distFt(t, m) <= num(a.range, 5); } catch (e) { return false; } });
  if (!near.length) return 'Out of range';
  if (!near.some(m => { try { return losOK(t, m); } catch (e) { return true; } })) return 'No line of sight';
  return '';
}
function floatFromButton(btn, text) {
  const r = btn.getBoundingClientRect(), el = document.createElement('div'); el.className = 'whyNot'; el.textContent = text;
  el.style.left = `${r.left + r.width / 2}px`; el.style.top = `${r.top}px`; document.body.appendChild(el); setTimeout(() => el.remove(), 1700);
}
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('.abBtn[data-who]'); if (!b) return;
  const t = tok(b.dataset.who); if (!t || t.kind !== 'crawler') return;
  const a = b.dataset.atk != null ? crawlerAttacks(t)[num(b.dataset.atk)] : null;
  const why = abilityWhyNot(t, a, b.dataset.abname || ''); if (why) floatFromButton(b, why);
}, true);
document.head.insertAdjacentHTML('beforeend', `<style>
.whyNot { position: fixed; z-index: 99999; transform: translate(-50%, -100%); pointer-events: none; white-space: nowrap; font: 900 14px var(--hud, Inter, system-ui); color: #fca5a5; text-shadow: 0 0 3px #000, 0 0 6px #000, 0 0 10px #7f1d1d; animation: whyUp 1.6s ease-out forwards }
@keyframes whyUp { 0% { opacity: 0; margin-top: 6px } 12% { opacity: 1; margin-top: 0 } 70% { opacity: 1 } 100% { opacity: 0; margin-top: -34px } }
</style>`);
