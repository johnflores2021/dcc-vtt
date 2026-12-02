/* ---------- v.0078: Spells advance like Skills; the deck shows which Skills and Spells are waiting for an Advancement roll ---------- */
markSkill = (orig => function (c, label) {
  orig(c, label); if (!c || c.kind !== 'crawler' || !label) return;
  const l = low(String(label).replace(/\s*\(spell\)\s*$/i, '').trim()), sp = (c.spells || []).find(x => l === low(x.name) || l.startsWith(low(x.name) + ' '));
  if (sp) sp.mark = true;
})(markSkill);
useHotbar = (orig => function (t, i) { const h = t && t.hotbar && t.hotbar[i], r = orig(t, i); if (r !== false && h && h.type === 'spell' && !h.item && (t.spells || []).some(s => low(s.name) === low(h.ref))) markSkill(t, h.ref); return r; })(useHotbar);
advChecks = function (which) { // Skill Advancement Checks: d20 ≥ Rank → +1 Rank, max 15 — for marked Skills and Spells
  const out = [];
  for (const t of state.tokens.filter(x => x.kind === 'crawler' && !x.dead)) for (const [list, tag] of [[t.skills || [], ''], [t.spells || [], ' (Spell)']]) for (const s of list) {
    if (!s.mark) continue; const r = num(s.rank, 1); if (which === 'two' ? r > 4 : r < 5) continue;
    const pen = debuffEffects(t).pen || 0, roll = dN(1, 20), tot = roll + pen, ok = tot >= r && r < 15;
    if (ok) s.rank = r + 1; s.mark = false; out.push(`${t.name} · ${s.name}${tag} R${r}: d20 ${roll}${pen ? ` ${pen}` : ''} → ${ok ? `Rank ${s.rank}! 🎉` : 'no change'}`);
  }
  log(out.length ? `Skill Advancement (${which === 'two' ? '2 hours, Rank ≤4' : 'end of floor, Rank ≥5'}): ` + out.join(' · ') : 'Skill Advancement: no marked Skills or Spells to roll.');
  return out;
};
act = (orig => function (name, id, el) {
  if (name === 'advMarkSp') { const [tid, i] = String(id).split('|'), t = tok(tid), s = t && (t.spells || [])[num(i)]; if (s) mutate(() => { s.mark = !s.mark; }); renderTool(); return; }
  return orig(name, id, el);
})(act);
deckHTML = (orig => function () {
  let h = orig(); const t = tok(deckClaim()); if (!t || t.kind !== 'crawler') return h;
  const sk = (t.skills || []).filter(s => s.mark), sp = (t.spells || []).filter(s => s.mark), n = sk.length + sp.length; if (!n) return h;
  h = h.replace('data-deck="tab" data-id="skills">🛠️ Skills</button>', `data-deck="tab" data-id="skills">🛠️ Skills${sk.length ? `<span class="advDot">${sk.length}</span>` : ''}</button>`)
       .replace('data-deck="tab" data-id="spells">🔮 Spells</button>', `data-deck="tab" data-id="spells">🔮 Spells${sp.length ? `<span class="advDot">${sp.length}</span>` : ''}</button>`);
  if (deckTab === 'skills' || deckTab === 'spells') h = h.replace('<div class="subtabs">', `<div class="advBar">📈 Waiting for an Advancement roll: ${[...sk.map(s => esc(s.name)), ...sp.map(s => '✦ ' + esc(s.name))].join(', ')}. The GM rolls these at the next Skill Advancement check.</div><div class="subtabs">`);
  return h;
})(deckHTML);

