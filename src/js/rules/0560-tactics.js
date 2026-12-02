/* ----- Tactics (Int, once per combat): +1 per degree of Success to the party's Attack, Damage or Evade; Rank 15 = all three; Rank 10 = Call a Play rolls 2d10 ----- */
const TACTIC_DISC = [['attack', 'Attack'], ['damage', 'Damage'], ['evade', 'Evade']];
const tacticsBonus = (t, disc) => t && t.kind === 'crawler' && state.combat.active && state.combat.tactics && state.combat.tactics[disc] ? num(state.combat.tactics[disc].bonus) : 0;
function doTactics(t, disc, observed) {
  const c = state.combat, rank = rankOf(t, 'Tactics');
  if (!c.active) { toast('Tactics is used during combat.'); return false; }
  if (!actPhase()) { toast('Tactics is a Make a Check Action: use it in Step 4 (Act) or the surprise round.'); return false; }
  if (!canReact(t)) { toast(`${t.name} can't act.`); return false; }
  if ((c.tacticsUsed || []).includes(t.id)) { toast(`${t.name} already tried Tactics this combat.`); return false; }
  if (state.roll && !state.roll.revealed) { toast('Finish the open roll first.'); return false; }
  if (!TACTIC_DISC.some(([k]) => k === disc) && rank < 15) { toast('Pick Attack, Damage or Evade.'); return false; }
  if (!spendAction(t, 'Tactics')) return false;
  c.tacticsUsed = [...(c.tacticsUsed || []), t.id];
  const im = statMod(st(t, 'int')), modes = rank ? [] : ['dis']; if (observed && rank >= 5) modes.push('adv');
  const err = startRoll({ crawlerId: t.id, label: `Tactics (${rank >= 15 ? 'all three' : TACTIC_DISC.find(([k]) => k === disc)[1]})`, kind: 'check', dc: 10 + 2 * F(), mod: rank + im,
    modText: `Int +${im} · Rank ${rank}${rank ? '' : ' (untrained)'}${observed && rank >= 5 ? ' · observed first: Advantage' : ''}`, modes, ctx: { tactics: rank >= 15 ? 'all' : disc } });
  if (err) { toast(err); return false; }
}
function applyTactics(r) {
  if (!r || !r.revealed || !r.ctx || !r.ctx.tactics || r.ctx.tacticsDone) return;
  const n = tierDegrees(r.tier), t = tok(r.crawlerId); if (!n || !t) return;
  r.ctx.tacticsDone = true;
  const discs = r.ctx.tactics === 'all' ? TACTIC_DISC.map(([k]) => k) : [r.ctx.tactics], T = state.combat.tactics = { ...(state.combat.tactics || {}) };
  discs.forEach(k => { if (!T[k] || T[k].bonus < n) T[k] = { bonus: n, by: t.id }; });
  log(`🧠 ${poss(t.name)} Tactics (${r.tier}): the party gets +${n} to ${discs.map(k => TACTIC_DISC.find(x => x[0] === k)[1]).join(', ')} for the rest of this combat.`);
}
startRoll = (orig => function (opts) { // the party's Tactics Attack bonus
  const c = tok(opts && opts.crawlerId), b = opts && opts.kind === 'attack' ? tacticsBonus(c, 'attack') : 0;
  return orig(b ? { ...opts, mod: num(opts.mod) + b, modText: [opts.modText, `Tactics +${b}`].filter(Boolean).join(' · ') } : opts);
})(startRoll);
startCombat = (orig => function (s) { const r = orig(s); state.combat.tactics = null; state.combat.tacticsUsed = []; return r; })(startCombat);
revealRoll = (orig => function () { const res = orig(); applyTactics(state.roll); return res; })(revealRoll);
interveneRoll = (orig => function (h) { const res = orig(h); applyTactics(state.roll); return res; })(interveneRoll);
function tacticsHTML(t, deck, A, busy) {
  const c = state.combat, out = [], T = c.tactics || {};
  const act = Object.entries(T).filter(([, v]) => v && v.bonus);
  if (c.active && act.length) out.push(`<div class="rxBox play"><b>🧠 Tactics:</b> party +${act.map(([k, v]) => `${v.bonus} ${TACTIC_DISC.find(x => x[0] === k)[1]}`).join(', +')} (from ${esc((tok(act[0][1].by) || {}).name || '?')})</div>`);
  if (!c.active || !actPhase() || t.dying != null || (c.tacticsUsed || []).includes(t.id)) return out.join('');
  const rank = rankOf(t, 'Tactics');
  if (!rank) return out.join(''); // untrained Tactics is allowed by the rules, but only offered to crawlers who have the Skill
  out.push(`<div class="rxBox"><div class="rxH"><b data-tip="k:Tactics">🧠 Tactics</b><span class="muted small">Make a Check · 1 Action · once per combat · Unopposed DC ${deck ? '' : 10 + 2 * F() + ' · '}Rank ${rank}</span></div>
    <div class="row">${rank >= 15 ? '<span class="grow small">Rank 15: Attack, Damage and Evade</span>' : `<select data-rx="tacDisc" class="grow">${TACTIC_DISC.map(([k, n]) => `<option value="${k}">${n}</option>`).join('')}</select>`}
      ${rank >= 5 ? `<label class="small"><input type="checkbox" data-rx="tacObs"> watched the field 5+ min</label>` : ''}<button class="sm pri" ${A('rxTactics')} ${busy || t.actions < 1 ? 'disabled' : ''}>Roll Tactics</button></div>
    <div class="muted small">Success: +1 for the whole party, +1 more per higher degree.${rank >= 10 ? ' Afterwards your Called Plays roll 2d10.' : ''}</div></div>`);
  return out.join('');
}

