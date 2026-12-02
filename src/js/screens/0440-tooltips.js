/* ---------- Tooltips: hover any skill, spell, debuff, buff, item, stat or mob attack ---------- */
// Explicit data-tip="kind:key" wins. Otherwise a short label whose text names a skill, spell, debuff or buff gets one automatically.
const STAT_INFO = {
  str: ['Strength', 'Physical power. The backbone for physical combat and Skills that use brawn.'],
  int: ['Intelligence', 'Smarts and knowledge. Skills that use your head, and your Mana (Mana = Intelligence).'],
  con: ['Constitution', 'Toughness. Your Con Mod is how much damage each Health Bar slot absorbs.'],
  dex: ['Dexterity', 'Agility and reflexes. Your Dex Mod is added to Evade Checks.'],
  cha: ['Charisma', 'Force of personality. Social Skills, and what the viewers think of you.'] };
let TIPIX = null;
function tipIndex() {
  if (TIPIX) return TIPIX; const m = new Map();
  for (const d of CATALOG.skills) m.set(low(d.n), ['k', d.n]);
  for (const d of CATALOG.spells) if (!m.has(low(d.n))) m.set(low(d.n), ['p', d.n]);
  for (const n of Object.keys(DEBUFFS)) if (!m.has(low(n))) m.set(low(n), ['d', n]);
  for (const b of BUFF_PRESETS) if (!m.has(low(b.name))) m.set(low(b.name), ['b', b.name]);
  return (TIPIX = m);
}
function tipGuess(el) { // the text of a small label, cleaned of ranks, stacks, rounds and buttons
  if (!el || el.closest('input,select,textarea,#tip')) return null;
  const tag = el.tagName, ok = /^(B|EM|I|SPAN|LABEL|BUTTON|SUMMARY|STRONG)$/.test(tag) || el.classList.contains('chip');
  if (!ok || el.children.length > 3) return null;
  let tx = [...el.childNodes].filter(n => n.nodeType === 3 || (n.nodeType === 1 && !/^(BUTTON|INPUT|SELECT)$/.test(n.tagName) && !n.classList.contains('tag'))).map(n => n.textContent).join('').trim();
  if (!tx || tx.length > 48) return null;
  tx = tx.replace(/^[^A-Za-z]+/, '').replace(/\s*\((Spell|Rank \d+|\d+r|passive)\)\s*$/i, '').replace(/\s+(R\d+|×\d+|Rank \d+)\b.*$/i, '').replace(/\s*[—·:].*$/, '').replace(/\s*✕$/, '').trim();
  return tipIndex().get(low(tx)) || null;
}
const tline = (k, v) => v ? `<div class="tp-l"><span>${k}</span><b>${esc(v)}</b></div>` : '';
const tclip = (s, n = 220) => { s = String(s || '').replace(/\s*\n\s*/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
function tipHTML(kind, key) {
  if (kind === 'k') { const d = skillDef(key); if (!d) return '';
    return `<div class="tp-h"><b>${esc(d.n)}</b><span class="tp-tag ${d.kind === 'attack' ? 'atk' : 'util'}">${d.kind === 'attack' ? 'Attack Skill' : 'Utility Skill'}${d.passive ? ' · Passive' : ''}</span></div>
      ${tline('Stat', d.mod)}${tline('Range', d.rng)}${tline('Cost / Cooldown', d.cd)}${d.eff && !/^passive$/i.test(d.eff) ? tline('Check', d.eff) : ''}
      <div class="tp-r1"><span>Rank 1</span>${esc(tclip(d.r1, 320))}</div>
      ${d.r5 || d.r10 || d.r15 ? `<div class="tp-up">${d.r5 ? `<div><span>R5</span>${esc(tclip(d.r5, 120))}</div>` : ''}${d.r10 ? `<div><span>R10</span>${esc(tclip(d.r10, 120))}</div>` : ''}${d.r15 ? `<div><span>R15</span>${esc(tclip(d.r15, 120))}</div>` : ''}</div>` : ''}
      ${d.lim ? `<div class="tp-n">Limits: ${esc(tclip(d.lim, 200))}</div>` : ''}${d.fav ? `<div class="tp-n">AI Favor: ${esc(tclip(d.fav, 140))}</div>` : ''}<div class="tp-s">${esc(d.src || 'Core Rulebook')}</div>`; }
  if (kind === 'p') { const d = spellDef(key); if (!d) return '';
    return `<div class="tp-h"><b>${esc(d.n)}</b><span class="tp-tag spell">Spell${d.type ? ' · ' + esc(d.type) : ''}</span></div>
      ${tline('Mana', d.mana)}${tline('Range', d.rng)}${tline('Duration', d.dur)}${tline('Cooldown', d.cd)}${tline('Stat', d.mod)}${tline('Favored by', d.favored)}
      <div class="tp-r1"><span>Rank 1</span>${esc(tclip(d.r1, 320))}</div>
      ${d.r5 || d.r10 || d.r15 ? `<div class="tp-up">${d.r5 ? `<div><span>R5</span>${esc(tclip(d.r5, 120))}</div>` : ''}${d.r10 ? `<div><span>R10</span>${esc(tclip(d.r10, 120))}</div>` : ''}${d.r15 ? `<div><span>R15</span>${esc(tclip(d.r15, 120))}</div>` : ''}</div>` : ''}
      ${d.lim ? `<div class="tp-n">Limits: ${esc(tclip(d.lim, 200))}</div>` : ''}<div class="tp-s">Spells can't be cast untrained. Casting costs Mana and 1 Action.</div>`; }
  if (kind === 'd' && !DEBUFFS[key]) { const x = state.tokens.flatMap(t => t.debuffs || []).find(d => d.name === key && d.note); return x ? `<div class="tp-h"><b>${esc(key)}</b><span class="tp-tag atk">Special Debuff</span></div><div class="tp-r1">${esc(x.note)}</div>` : ''; }
  if (kind === 'd') { const d = DEBUFFS[key]; if (!d) return '';
    return `<div class="tp-h"><b>${esc(key)}</b><span class="tp-tag atk">Debuff</span></div><div class="tp-r1">${esc(d.fx || '')}</div>
      ${tline('Damage each round', d.dmg ? d.dmg + (d.type ? ' ' + d.type : '') : '')}${tline('Lasts', d.rounds ? d.rounds + ' round' + (d.rounds > 1 ? 's' : '') : '')}${d.stack ? tline('Stacks', 'Yes') : ''}`; }
  if (kind === 'b') { const b = BUFF_PRESETS.find(x => x.name === key); if (!b) return '';
    return `<div class="tp-h"><b>${esc(b.name)}</b><span class="tp-tag util">Buff</span></div><div class="tp-r1">${esc(b.note)}</div>${tline('Modifiers', modText(b.mods))}${tline('Lasts', b.rounds ? b.rounds + ' rounds' : 'Until removed')}`; }
  if (kind === 'stat') { const s = STAT_INFO[key]; if (!s) return '';
    return `<div class="tp-h"><b>${s[0]}</b><span class="tp-tag">Stat</span></div><div class="tp-r1">${s[1]}</div>
      <div class="tp-n">Stat Mod: 1–2 → +1 · 3–5 → +2 · 6–9 → +3 · 10–19 → +4 · 20–49 → +5</div>`; }
  if (kind === 'item') { const [tid, iid] = String(key).split('|'), t = tok(tid), i = t && (t.inventory || []).find(x => x.id === iid); if (!i) return '';
    const slot = i.slot && i.slot !== 'none' ? (SLOT_TYPES.find(x => x[0] === i.slot) || ['', ''])[1].split(' (')[0] : '';
    return `<div class="tp-h"><b>${esc(i.name)}</b><span class="tp-tag">${i.lootBox ? 'Loot box' : esc(slot || 'Item')}</span></div>
      ${itemSummary(i) ? `<div class="tp-r1" style="color:#9fe3ff">${esc(itemSummary(i))}</div>` : ''}${i.notes ? `<div class="tp-n">${esc(tclip(i.notes, 260))}</div>` : ''}
      ${tline('Quantity', i.qty > 1 || i.consumable ? String(i.qty) : '')}${i.consumable ? tline('Use', 'Consumable') : ''}${i.lootBox ? `<div class="tp-n">${esc((LOOT_TIERS[i.lootBox.tier] || {}).label || '')} box: open it in a saferoom.</div>` : ''}${i.broken ? '<div class="tp-n bad">Broken: needs Repair.</div>' : ''}`; }
  if (kind === 'matk') { const [mid, ix] = String(key).split('|'), m = tok(mid), a = m && m.attacks[num(ix)]; if (!a) return '';
    return `<div class="tp-h"><b>${esc(a.name)}</b><span class="tp-tag atk">${esc(m.name)}'s attack</span></div>${tline('Evade DC', `${atkDC(m, a)} (${num(a.hit) + edgeAdj(m)}+F)`)}${tline('Damage', `${a.dmg} ${a.type || ''}`)}
      ${tline('Range / area', a.area ? a.area : num(a.range, 5) + ' ft')}${(a.effects || []).map(f => `<div class="tp-n">${esc(f.trigger)}: ${esc(f.debuff)}</div>`).join('')}${a.notes ? `<div class="tp-n">${esc(tclip(a.notes))}</div>` : ''}`; }
  if (kind === 'bg') { const [i, r] = String(key).split('|'), st2 = BG_STEPS[num(i)], row = st2 && st2[1][num(r)]; if (!row) return '';
    return `<div class="tp-h"><b>${esc(row[0])}</b><span class="tp-tag">${st2[0]} · Rank ${st2[2]}</span></div><div class="tp-n">Pick 2 of these Skills:</div>${row[1].map(n => { const d = skillDef(n); return `<div class="tp-up"><div><span>${esc(n)}</span>${esc(tclip(d ? d.r1 : '', 110))}</div></div>`; }).join('')}`; }
  return '';
}
(() => {
  const tip = document.createElement('div'); tip.id = 'tip'; tip.setAttribute('role', 'tooltip'); document.body.appendChild(tip);
  let cur = null, timer = 0;
  const hide = () => { clearTimeout(timer); tip.classList.remove('on'); cur = null; };
  const show = (el, html) => {
    tip.innerHTML = html; tip.classList.add('on');
    const r = el.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight;
    let x = Math.min(innerWidth - w - 8, Math.max(8, r.left + r.width / 2 - w / 2)), y = r.bottom + 8;
    if (y + h > innerHeight - 8) y = Math.max(8, r.top - h - 8);
    tip.style.left = x + 'px'; tip.style.top = y + 'px';
  };
  document.addEventListener('mouseover', e => {
    let el = e.target.closest('[data-tip]'), spec = null;
    if (el) { const v = el.dataset.tip; if (v === 'none') return hide(); const i = v.indexOf(':'); spec = [v.slice(0, i), v.slice(i + 1)]; }
    else { el = e.target.closest('b,em,span,label,button,i,strong,.chip'); spec = el && tipGuess(el); }
    if (!spec) { if (cur && !(cur.contains(e.target))) hide(); return; }
    if (el === cur) return;
    cur = el; clearTimeout(timer);
    timer = setTimeout(() => { if (cur !== el) return; const h = tipHTML(spec[0], spec[1]); if (h) show(el, h); else hide(); }, 160);
  });
  document.addEventListener('mouseout', e => { if (cur && !cur.contains(e.relatedTarget)) hide(); });
  document.addEventListener('scroll', hide, true); document.addEventListener('mousedown', hide, true);
})();

