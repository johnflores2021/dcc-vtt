/* ----- The random crawler prompt ----- */
function randHTML() {
  const R = toolUI.rand;
  return `<div class="g-k">🎲 RANDOM CRAWLER · BOOK CHAPTER 3</div><h2 class="g-t">Roll a crawler</h2>
    <div class="g-sec"><div class="row"><label>Level</label><select data-mf="rand.level">${Array.from({ length: 20 }, (_, i) => i + 1).map(n => `<option ${num(R.level) === n ? 'selected' : ''}>${n}</option>`).join('')}</select>
      <label>Build</label><select data-mf="rand.focus" class="grow">${FOCI.map(([k, n]) => `<option value="${k}" ${R.focus === k ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
      <div class="row"><label>Race & Class</label><select data-mf="rand.rc" class="grow">${[['auto', `Random from the book on Floor 3+ (now Floor ${F()})`], ['random', 'Always random from the book'], ['none', 'None (Human, no Class)']].map(([v, n]) => `<option value="${v}" ${(R.rc || 'auto') === v ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
      <div class="row"><label>How many</label><select data-mf="rand.count">${[1, 2, 3, 4, 5, 6].map(n => `<option ${num(R.count, 1) === n ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
      <div class="muted small" style="margin-top:6px">Stats use the Standard Array (2–6), with the 6 in the stat their combat Skill uses.
        ${num(R.level) > 1 ? ` Level ${R.level}: ${(num(R.level) - 1) * 3} Stat points ${F() >= 3 ? 'are spent for you' : 'are banked until the Third Floor (you are on Floor ' + F() + ')'}, Skills advance with the book's d20 checks, and they pick up ${Math.floor((num(R.level) - 1) / 3)} extra Skill${Math.floor((num(R.level) - 1) / 3) === 1 ? '' : 's'}${R.focus === 'caster' ? ` and ${Math.floor((num(R.level) - 1) / 2)} extra Spells` : ''}.` : ''}</div></div>
    <div class="row" style="margin-top:10px"><span class="grow"></span><button class="pri" data-act="randGo">🎲 Roll ${num(R.count, 1) > 1 ? R.count + ' crawlers' : 'crawler'}</button></div>`;
}
function makeRandom(level, focus) {
  const t = tokenDefaults('crawler'), p = viewCenterCell(), n = state.tokens.filter(x => x.kind === 'crawler').length + 1;
  Object.assign(t, { name: randomCrawlerName(), x: p.x + (n % 3), y: p.y, color: ['#2f6fd6', '#2a9d8f', '#7b4fd6', '#d6862f', '#3fa34d'][(n - 1) % 5] });
  const ch = randomChoicesFor(focus); buildCrawler(t, ch); givePortrait(t, level); levelUpTo(t, level, ch.focus, combatSkillsOf(ch.combat));
  t.actions = state.combat.active ? actionsMax(t) : 0; state.tokens.push(t); return t;
}

