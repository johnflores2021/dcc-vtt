/* ---------- v.0274 (GM notes): a crawler's Buffs and Debuffs as small icons; a clearer End turn ----------
   • Deck: under the Evade / DR / AI Favor / Move tiles, small square icons: a Debuffs row (red edges) and a Buffs row under it
     (green edges): its own picture (🙈 Blinded, 🩸 Blood Trail, 🔥 Burned, ☠️ Poisoned…; a Buff uses its Spell's or Skill's icon), with a
     corner badge for stacks (×2) or rounds left (3r). Tap or hover for what it does. The text chips under the Health Bar go.
   • The deck's ✅ End my turn (Step 4) is a full-width green button now; it was a small grey one off to the side. */
const DEBUFF_ICONS = { 'Blinded': '🙈', 'Blood Trail': '🩸', 'Burned': '🔥', 'Drowning': '🌊', 'Enraged': '😡', 'Fatigued': '😩', 'Held': '✊',
  'Minor Injury': '🩹', 'Major Injury': '🦴', 'Long-Term Minor Injury': '🩼', 'Long-Term Major Injury': '🦽', 'Muted': '🤐', 'Paralyzed': '🧊',
  'Poisoned': '☠️', 'Queasy': '🤢', 'Sepsis': '🦠', 'Shit-Faced': '🍺', 'Shocked': '⚡', 'Sore as Shit': '😖', 'Staggered': '😵', 'Stiff Legs': '🦵',
  'Stunned': '💫', 'Take Down': '⤵️', 'Terrified': '😱', 'The Taint': '🕳️', 'Woozy': '🥴', 'Intimidated': '😨', 'Prone': '⤵️', 'Wet': '💧', 'Slowed': '🐌' };
function statusGlyph(name, buff) {
  if (name === 'Debris Cloud') return '🌫️'; // v.0277
  if (!buff && DEBUFF_ICONS[name]) return DEBUFF_ICONS[name];
  try { const ic = typeof iconFor === 'function' ? iconFor(name) : null; if (ic && ic.glyph && !ic.text) return ic.glyph; } catch (e) {}
  return buff ? '✨' : '⚠️';
}
function statusIconsHTML(t) {
  const b = (t.buffs || []).map(x => ({ n: x.name, buff: true, badge: x.rounds != null ? x.rounds + 'r' : '', tip: 'b:' + x.name }));
  const d = (t.debuffs || []).map(x => ({ n: x.name, buff: false, badge: x.stacks > 1 ? '×' + x.stacks : x.rounds != null ? x.rounds + 'r' : '', tip: 'd:' + x.name }));
  const ic = s => `<span class="stIc ${s.buff ? 'buff' : 'debuff'}" data-tip="${esc(s.tip)}" title="${esc(s.n)}" aria-label="${esc(s.n)}">${statusGlyph(s.n, s.buff)}${s.badge ? `<i>${esc(s.badge)}</i>` : ''}</span>`;
  // v.0274 (GM): Debuffs on one row, Buffs on their own row below it
  return (d.length ? `<div class="stIcons"><span class="stLbl bad">Debuffs</span>${d.map(ic).join('')}</div>` : '') + (b.length ? `<div class="stIcons"><span class="stLbl good">Buffs</span>${b.map(ic).join('')}</div>` : '');
}
deckHTML = (orig => function () {
  let h = orig.apply(this, arguments); if (!IS_DECK) return h;
  const t = typeof dkMe === 'function' && dkMe(); if (!t) return h;
  const at = h.indexOf('<div class="subtabs">'); if (at < 0) return h;
  return h.slice(0, at) + statusIconsHTML(t) + h.slice(at);
})(deckHTML);
document.head.insertAdjacentHTML('beforeend', `<style>
.deckBars .row.chips { display: none }
.stIcons { display: flex; flex-wrap: wrap; align-items: center; gap: 5px; margin: -2px 0 8px } .stLbl { font-size: 10px; font-weight: 800; letter-spacing: .06em; text-transform: uppercase; width: 58px } .stLbl.bad { color: #f87171 } .stLbl.good { color: #4ade80 }
.stIc { position: relative; width: 30px; height: 30px; display: inline-flex; align-items: center; justify-content: center; font-size: 17px; border-radius: 7px; background: #111827; cursor: help; user-select: none }
.stIc.debuff { border: 1.5px solid #ef4444aa; box-shadow: inset 0 0 8px #ef444433 } .stIc.buff { border: 1.5px solid #22c55eaa; box-shadow: inset 0 0 8px #22c55e33 }
.stIc i { position: absolute; right: -5px; bottom: -5px; font-style: normal; font-size: 9px; font-weight: 800; line-height: 1; padding: 2px 3px; border-radius: 5px; background: #0b1220; border: 1px solid #475569; color: #e5e7eb }
.endTurnBtn { width: 100%; padding: 9px 12px !important; font-size: 14px !important; font-weight: 700; background: #14532d !important; border: 1px solid #22c55e !important; color: #dcfce7 !important; border-radius: 9px }
.endTurnBtn .muted { color: #86efac !important }
</style>`);
