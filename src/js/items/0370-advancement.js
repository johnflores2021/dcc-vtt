/* ----- Advancement & grinding ----- */
function markSkill(c, label) { // a Skill Check marks the Skill (p. 169); passive Skills don't get marks
  if (!c || c.kind !== 'crawler' || !label) return;
  const l = low(label), s = (c.skills || []).find(x => l === low(x.name) || l.startsWith(low(x.name) + ' ') || l.startsWith(low(x.name) + ' ('));
  if (!s) return; const d = skillDef(s.name); if (d && d.passive) return; s.mark = true;
}
function gainLevels(t, n, why) {
  if (!t || n <= 0) return; t.level = num(t.level, 1) + n;
  const pts = F() >= 3 ? 3 * n : 0; if (pts) t.statPts = num(t.statPts) + pts;
  log(`${t.name} gains ${n} Level${n > 1 ? 's' : ''} (${why}) → Level ${t.level}${pts ? `, +${pts} Stat points to spend in a saferoom` : ''}.`);
}
function advChecks(which) { // Skill Advancement Checks: d20 ≥ Rank → +1 Rank, max 15
  const out = [];
  for (const t of state.tokens.filter(x => x.kind === 'crawler' && !x.dead)) for (const s of t.skills) {
    if (!s.mark) continue; const r = num(s.rank, 1); if (which === 'two' ? r > 4 : r < 5) continue;
    const pen = debuffEffects(t).pen || 0, roll = dN(1, 20), tot = roll + pen, ok = tot >= r && r < 15;
    if (ok) s.rank = r + 1; s.mark = false; out.push(`${t.name} · ${s.name} R${r}: d20 ${roll}${pen ? ` ${pen}` : ''} → ${ok ? `Rank ${s.rank}! 🎉` : 'no change'}`);
  }
  log(out.length ? `Skill Advancement (${which === 'two' ? '2 hours, Rank ≤4' : 'end of floor, Rank ≥5'}): ` + out.join(' · ') : 'Skill Advancement: no marked Skills to roll.');
  return out;
}
function advHTML() {
  const A = toolUI.adv, crew = state.tokens.filter(t => t.kind === 'crawler' && !t.dead);
  if (!crew.some(t => t.id === A.who)) A.who = crew[0] ? crew[0].id : '';
  const g = tok(A.who), credit = num(A.hours) + (num(A.hours) >= 5 ? (A.map === 'nmap' ? 1 : A.map === 'guide' ? 2 : 0) : 0);
  const grindSkills = g ? g.skills.filter(s => { const d = skillDef(s.name); return !(d && d.passive); }) : [];
  return `<div class="g-k">📈 GM TOOLS</div><h2 class="g-t">Advancement &amp; Grinding</h2><div class="g-tag">Book p. 169–171 · Floor ${F()}${F() >= 3 ? ' · each Level gives 3 Stat points' : ' · Stat points start on the Third Floor'}</div>
    <div class="g-sec"><div class="g-h">🏆 Levels for the whole party</div>
      <div class="row chips"><button class="sm pri" data-act="advParty" data-id="1|2 hours of play">⏱ 2 hours of play (+1)</button><button class="sm" data-act="advParty" data-id="1|Quest complete">📜 Quest complete (+1)</button></div>
      <div class="row chips">${[['Neighborhood', 1], ['Borough', 2], ['City', 3], ['Province', 4], ['Country', 5], ['Floor', 6]].map(([n, v]) => `<button class="sm" data-act="advParty" data-id="${v}|${n} Boss killed">👑 ${n} Boss (+${v})</button>`).join('')}</div>
      <div class="row"><label>Crawler killer</label><select data-mf="adv.killer">${crew.map(t => `<option value="${t.id}" ${A.killer === t.id ? 'selected' : ''}>${esc(t.name)} (Lvl ${t.level})</option>`).join('')}</select><label>victim Lvl</label><input type="number" min="1" data-mf="adv.victim" value="${num(A.victim, 1)}"><button class="sm" data-act="advKill">💀 1d6 ± Level gap</button></div></div>
    <div class="g-sec"><div class="g-h">📋 Party</div>${crew.map(t => { const marked = [...t.skills, ...(t.spells || [])].filter(s => s.mark), safe = inSaferoom(t);
      return `<div class="advRow"><div class="row"><b class="grow">${esc(t.name)}</b><span class="tag hb">Level ${t.level}</span><button class="sm" data-act="advOne" data-id="${t.id}" title="+1 Level">+1</button>
        ${num(t.statPts) ? `<span class="tag util">${t.statPts} Stat point${t.statPts > 1 ? 's' : ''}</span>` : ''}</div>
        ${num(t.statPts) ? `<div class="row small">${safe ? STATS5.map(k => `<button class="sm" data-act="advStat" data-id="${t.id}|${k}">+1 ${k[0].toUpperCase() + k.slice(1)} (${t[k]})</button>`).join('') : '<span class="muted">Spend Stat points in a saferoom.</span>'}</div>` : ''}
        <div class="small">${t.skills.map((s, i) => `<button class="mk ${s.mark ? 'on' : ''}" data-act="advMark" data-id="${t.id}|${i}" title="Marked for a Skill Advancement Check">${s.mark ? '✔' : '○'} ${esc(s.name)} R${s.rank}${num((t.grind || {})[s.name]) ? ` · ${t.grind[s.name]}h` : ''}</button>`).join('')}${(t.spells || []).map((s, i) => `<button class="mk ${s.mark ? 'on' : ''}" data-act="advMarkSp" data-id="${t.id}|${i}" title="Spell marked for a Skill Advancement Check">${s.mark ? '✔' : '○'} ✦ ${esc(s.name)} R${s.rank}</button>`).join('')}</div>
        <div class="muted small">${marked.length} marked · grinding toward next Level: ${num(t.grindLvl)}/${t.level} h</div></div>`; }).join('') || '<div class="muted small">No crawlers.</div>'}
      <div class="row"><button class="sm pri" data-act="advCheck" data-id="two">🎲 2-hour checks (Rank ≤4)</button><button class="sm" data-act="advCheck" data-id="floor">🎲 End-of-floor checks (Rank ≥5)</button></div>
      ${A.last ? `<div class="rolls">${A.last.map(esc).join('<br>')}</div>` : ''}
      <div class="muted small">Skills and Spells (✦) get a ✔ mark automatically when a crawler rolls a check or attack with them, or casts the Spell. Click a mark to change it.</div></div>
    <div class="g-sec"><div class="g-h">⛏️ Grinding</div>
      <div class="row"><select data-mf="adv.who">${crew.map(t => `<option value="${t.id}" ${t.id === A.who ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}</select><label>Hours</label><input type="number" min="1" max="16" data-mf="adv.hours" value="${num(A.hours, 5)}">
        <select data-mf="adv.map"><option value="none" ${A.map === 'none' ? 'selected' : ''}>No map</option><option value="nmap" ${A.map === 'nmap' ? 'selected' : ''}>Neighborhood Map (+1 h at 5+)</option><option value="guide" ${A.map === 'guide' ? 'selected' : ''}>Borough Field Guide (+2 h at 5+)</option></select></div>
      <div class="muted small">Every hour past 5 needs an Unopposed Endurance check (DC ${10 + 2 * F()}); a failed hour gives no credit and the Fatigued Debuff. Time passes on the collapse clock.</div>
      ${g ? `<div class="grindGrid">${grindSkills.map(s => `<label>${esc(s.name)} <span class="muted">R${s.rank} · has ${num((g.grind || {})[s.name])}/${s.rank} h</span><input type="number" min="0" max="16" data-mf="adv.alloc.${esc(s.name)}" value="${num((A.alloc || {})[s.name])}"></label>`).join('')}</div>
        <div class="row"><span class="muted small grow">Up to ${credit} hour${credit === 1 ? '' : 's'} of credit if every hour counts. A Skill can only be ground once per day.</span><button class="pri" data-act="advGrind">⛏️ Grind</button></div>` : ''}</div>`;
}
function advAct(name, id) {
  const A = toolUI.adv;
  switch (name) {
    case 'advParty': { const [n, why] = id.split('|'); mutate(() => state.tokens.filter(t => t.kind === 'crawler' && !t.dead).forEach(t => gainLevels(t, num(n), why)));
      celebrate('LEVEL UP', [why, `+${n} Level${num(n) > 1 ? 's' : ''} for the party`], '#fbbf24'); renderTool(); return true; }
    case 'advOne': { const t = tok(id); mutate(() => gainLevels(t, 1, 'GM award')); renderTool(); return true; }
    case 'advKill': { const t = tok(A.killer) || state.tokens.find(x => x.kind === 'crawler' && !x.dead); if (!t) return true;
      const r = dN(1, 6), gap = num(A.victim, 1) - num(t.level, 1), n = gap > 0 ? Math.min(15, r + gap) : Math.max(1, r + gap);
      mutate(() => gainLevels(t, n, `crawler kill: d6 ${r} ${gap >= 0 ? '+' : '−'} ${Math.abs(gap)}`)); renderTool(); return true; }
    case 'advStat': { const [tid, k] = id.split('|'), t = tok(tid); if (!t || !num(t.statPts) || !inSaferoom(t)) return true;
      mutate(() => { t[k] = num(t[k]) + 1; t.statPts--; log(`${t.name} spends a Stat point: ${STAT_NAMES[k]} ${t[k]}.`); }); renderTool(); return true; }
    case 'advMark': { const [tid, i] = id.split('|'), t = tok(tid), s = t && t.skills[num(i)]; if (s) mutate(() => { s.mark = !s.mark; }); renderTool(); return true; }
    case 'advCheck': { let out; mutate(() => { out = advChecks(id); }); A.last = out.length ? out : ['No marked Skills in that Rank range.']; renderTool(); return true; }
    case 'advGrind': { const t = tok(A.who); if (!t) return true; const hrs = clamp(num(A.hours, 0), 1, 16), lines = [];
      let credit = hrs;
      mutate(() => {
        const end = (effectiveSkills(t) || []).find(s => low(s.name) === 'endurance'), endR = end ? num(end.rank) : 0, dc = 10 + 2 * F();
        for (let h = 6; h <= hrs; h++) { const r = dN(1, 20), tot = r + endR + statMod(st(t, 'con')) + (debuffEffects(t).pen || 0);
          if (tot < dc) { credit--; lines.push(`Hour ${h}: Endurance ${tot} vs ${dc} → not productive, Fatigued`); log(addDebuff(t, 'Fatigued')); } else lines.push(`Hour ${h}: Endurance ${tot} vs ${dc} → productive`); }
        if (hrs >= 5) credit += A.map === 'nmap' ? 1 : A.map === 'guide' ? 2 : 0;
        passTime(hrs * 3600, `${t.name} grinds for ${hrs} hour${hrs > 1 ? 's' : ''}`, { mend: false });
        t.grind = t.grind || {}; let pool = credit;
        for (const s of t.skills) { const want = Math.min(pool, num((A.alloc || {})[s.name])); if (!want) continue; pool -= want;
          const r = num(s.rank, 1), prev = num(t.grind[s.name]), have = prev + want;
          if (have >= r) { pool += have - r; /* extra hours can't be banked for the same Skill; they go back to the pool */ const roll = dN(1, 20) + (debuffEffects(t).pen || 0), ok = roll >= r && r < 15; if (ok) s.rank = r + 1; t.grind[s.name] = 0;
            lines.push(`${s.name}: ${have}/${r} h → Advancement Check d20 ${roll} → ${ok ? `Rank ${s.rank}! 🎉` : 'no change'}`); }
          else { t.grind[s.name] = have; lines.push(`${s.name}: ${have}/${r} h banked`); } }
        if (pool > 0) lines.push(`${pool} hour${pool > 1 ? 's' : ''} left unassigned.`);
        t.grindLvl = num(t.grindLvl) + credit;
        if (t.grindLvl >= num(t.level, 1)) { t.grindLvl = 0; gainLevels(t, 1, 'grinding'); lines.push(`Level up from grinding → Level ${t.level}. (If they're the lowest-Level crawler and not tied, they gain 1d2 instead.)`); }
        log(`${t.name} grind: ${credit} hour${credit === 1 ? '' : 's'} of credit. ` + lines.join(' · '));
      });
      A.last = [`${t.name}: ${credit} hours of credit`, ...lines]; A.alloc = {}; renderTool(); return true; }
  }
  return false;
}

