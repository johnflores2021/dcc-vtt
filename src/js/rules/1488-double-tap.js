/* ---------- v.0302 (GM request): Double Tap (p. Skills, "Double Tap") ----------
   Declared at the start of a round, before the Mobs act: in Setup or Step 1 (Declare). Once it's on, every Action that round
   goes to Attacking one target with the same weapon or Spell (no Evade, Move, items or doors that round).
     R1  If the 1st Attack is an Amazing Success or better, the 2nd (if it hits) becomes a Critical Hit.
     R5  The 1st Attack has Advantage.
     R10 The 1st Attack only needs a Standard Success for that upgrade.
     R15 The 2nd Attack has Advantage, and a Critical 2nd Attack deals ×3 base dice instead of ×2.
     Marked for advancement on an Amazing Success or better while using it.
   Shown as: a 🔫 Double Tap box on the deck's Combat tab and on the GM's crawler panel (Declare / Cancel, then what each
   Attack gets and how the 1st one went), a 🔫🔫 badge on the token, and the usual roll card with the Advantage and the
   upgrade written on it. A "DOUBLE TAP!" banner only when the 2nd hit is upgraded. It wears off when the round ends. */
const DT = 'Double Tap';
const dtRank = t => (t && t.kind === 'crawler' ? rankOf(t, DT) : 0);
const dtOn = t => { const c = state.combat; return !!(t && t.dtap && c.active && t.dtap.round === c.round); };
function dtWindowWhy(t) {
  const c = state.combat;
  if (!dtRank(t)) return `${t ? t.name : 'They'} doesn't have Double Tap.`;
  if (!c.active || c.quiet) return 'Double Tap is declared at the start of a combat round.';
  if (c.step !== 0) return 'Declare Double Tap at the start of the round (Setup or Step 1: Declare), before the Mobs act.';
  if (t.dead || t.dying != null) return `${t.name} can't fight right now.`;
  return '';
}
function dtSet(t, on, byGM) {
  if (!t) return 'Pick a crawler.';
  if (on) { const why = dtWindowWhy(t); if (why) return why;
    t.dtap = { round: state.combat.round, n: 0, target: null, weapon: null, first: null };
    log(`🔫🔫 ${t.name} declares a Double Tap: every Action this round attacks one target with the same weapon.`);
    try { floatText(t, 'DOUBLE TAP', '#fbbf24'); } catch (e) {} return ''; }
  if (!dtOn(t)) return '';
  if (!byGM && (t.dtap.n > 0 || state.combat.step !== 0)) return 'Too late to call off the Double Tap: you\'re committed this round.';
  delete t.dtap; log(`${t.name} calls off the Double Tap.`); return '';
}
newRoundState = (orig => function () { state.tokens.forEach(t => { if (t.dtap) delete t.dtap; }); return orig.apply(this, arguments); })(newRoundState);
// committed: no other Actions this round
debuffBlock = (orig => function (t, kind) {
  const b = orig.apply(this, arguments); if (b || !dtOn(t) || kind === 'attack' || kind === 'spell') return b;
  const tg = t.dtap.target && tok(t.dtap.target);
  return `Double Tap: ${t.name}'s Actions this round all go to attacking${tg ? ' ' + tg.name : ' one target'}.`;
})(debuffBlock);
// the Attacks: same target and weapon, Advantage where the Ranks give it
startRoll = (orig => function (opts) {
  const t = opts && tok(opts.crawlerId), a = opts && opts.ctx && opts.ctx.attack;
  if (!(opts && opts.kind === 'attack' && dtOn(t) && a)) return orig.apply(this, arguments);
  const d = t.dtap, tid = opts.ctx.targetId, wname = String(a.name || '');
  if (d.target && (d.target !== tid || low(d.weapon) !== low(wname))) { const tg = tok(d.target); return `Double Tap: keep attacking ${tg ? tg.name : 'the same target'} with ${d.weapon}.`; }
  const k = d.n + 1, rk = dtRank(t), adv = (k === 1 && rk >= 5) || (k === 2 && rk >= 15);
  const o2 = { ...opts, label: `${opts.label} · Double Tap ${k === 1 ? '1st' : k === 2 ? '2nd' : k + 'th'}`,
    modes: adv ? [...(opts.modes || []), 'adv'] : opts.modes, modText: [opts.modText, adv ? `Double Tap R${k === 1 ? 5 : 15}: Advantage` : ''].filter(Boolean).join(' · '),
    ctx: { ...opts.ctx, dtap: k } };
  const why = orig.call(this, o2); if (why) return why;
  d.n = k; if (!d.target) { d.target = tid; d.weapon = wname; }
  return '';
})(startRoll);
// checked before anything is spent (the attack button path spends the Action before the roll opens)
act = (orig => function (name, id, el) {
  if (name === 'inspAttack' && !IS_PLAYER) { const t = tok(id), d = t && dtOn(t) && t.dtap, ds = el && el.dataset;
    if (d && d.target && ds) { const a = crawlerAttacks(t)[num(ds.k)], tg = tok(d.target);
      if (ds.tgt !== d.target || !a || low(a.name) !== low(d.weapon)) { const msg = `Double Tap: keep attacking ${tg ? tg.name : 'the same target'} with ${d.weapon}.`; toast(msg); deckNote(t, msg); return false; } } }
  return orig.apply(this, arguments);
})(act);
const DT_AMAZING = ['Amazing Success', 'Critical Hit'];
revealRoll = (orig => function () {
  const r = state.roll, res = orig.apply(this, arguments);
  try {
    const k = r && r.revealed && r.ctx && r.ctx.dtap, t = k && tok(r.crawlerId); if (!t || !t.dtap || r.dtDone) return res; r.dtDone = 1;
    const rk = dtRank(t), d = t.dtap;
    if (DT_AMAZING.includes(r.tier)) { const s = (t.skills || []).find(x => low(x.name) === low(DT)); if (s) s.mark = true; } // passive, so marked here
    if (k === 1) { d.first = r.tier;
      const up = DT_AMAZING.includes(r.tier) || (rk >= 10 && SUCCESS_TIERS.includes(r.tier));
      log(`🔫🔫 Double Tap: 1st Attack ${r.tier}${up ? ' → the 2nd Attack becomes a Critical Hit if it hits.' : ' → no upgrade for the 2nd.'}`);
      deckNote(t, up ? '🔫🔫 Double Tap: your 2nd Attack becomes a Critical Hit if it hits.' : '🔫🔫 Double Tap: no upgrade this time.');
      d.up = up;
    }
  } catch (e) { console.warn('double tap', e); }
  return res;
})(revealRoll);
// R15: a Critical 2nd Attack deals ×3 base dice (the attack is fed in with its base dice tripled and not doubled again)
rollCrawlerDamage = (orig => function () {
  const r = state.roll, t = r && tok(r.crawlerId);
  // the upgrade happens as the damage is rolled (that can be inside the reveal itself)
  if (r && !r.damageDone && r.ctx && r.ctx.dtap === 2 && t && t.dtap && t.dtap.up && SUCCESS_TIERS.includes(r.tier) && r.tier !== 'Critical Hit') {
    r.tier = 'Critical Hit'; r.dtUpgraded = 1; log(`🔫🔫 Double Tap: ${t.name}'s 2nd Attack is upgraded to a Critical Hit.`);
  }
  const tri = r && r.ctx && r.ctx.dtap === 2 && r.tier === 'Critical Hit' && !r.damageDone && t && dtRank(t) >= 15;
  if (!tri && !(r && r.dtUpgraded && !r.damageDone)) return orig.apply(this, arguments);
  const a0 = r.ctx.attack, a = a0 || (t && t.attacks[r.ctx.attackIdx]);
  if (tri && a) { const p = splitDmg(a.dmg); r.ctx.attack = { ...a, dmg: `${String(p.dice).replace(/(\d*)d(\d+)/gi, (m, n, s) => `${(parseInt(n || '1', 10)) * 3}d${s}`)}${p.flat ? (p.flat > 0 ? '+' : '') + p.flat : ''}` }; r.tier = 'Standard Success'; }
  let res; try { res = orig.apply(this, arguments); } finally { if (tri && a) { r.ctx.attack = a0; r.tier = 'Critical Hit'; } }
  if (r.dmg) { r.dmg.notes = [...(r.dmg.notes || []).filter(n => !/Critical Hit: base dice/.test(n)), tri ? 'Double Tap R15 Critical: base dice ×3' : '', r.dtUpgraded ? 'Double Tap: upgraded to a Critical Hit' : ''].filter(Boolean); }
  if (r.dtUpgraded || tri) { celebrate('🔫🔫 DOUBLE TAP!', [`${t.name} · ${a ? a.name : ''}`, r.dtUpgraded ? '2nd shot upgraded to a Critical Hit' : 'Critical 2nd shot', tri ? 'base dice ×3' : 'base dice ×2'], '#fbbf24');
    const h = r.dmg && (state.holds || []).find(x => x.dmg === r.dmg.id); if (h) h.cel = state.celebrate.id; } // the banner waits for the damage count too
  return res;
})(rollCrawlerDamage);

// ===== the box: deck Combat tab and GM crawler panel =====
function dtBoxHTML(t, gm) {
  if (!dtRank(t) || !state.combat.active || state.combat.quiet || t.dead) return '';
  const rk = dtRank(t), on = dtOn(t), why = dtWindowWhy(t), d = t.dtap || {};
  const first = rk >= 5 ? 'Advantage' : 'normal roll', upAt = rk >= 10 ? 'Standard Success' : 'Amazing Success';
  const tg = d.target && tok(d.target);
  const info = on ? `<div class="dtRows">
      <div><b>1st Attack</b> <span class="muted small">${first}${d.first ? ` → <b>${esc(d.first)}</b>` : ''}</span></div>
      <div><b>2nd Attack</b> <span class="muted small">${rk >= 15 ? 'Advantage · ' : ''}${d.first ? (d.up ? '<b class="dtUp">Critical Hit if it hits</b>' : 'no upgrade') : `Critical Hit if it hits, when the 1st is ${upAt}+`}${rk >= 15 ? ' · Crit = ×3 dice' : ''}</span></div>
      <div class="muted small">${tg ? `Locked on ${esc(tg.name)} with ${esc(d.weapon)}.` : 'All Actions attack one target with the same weapon.'}</div></div>` : '';
  const canCancel = on && (gm || (d.n === 0 && state.combat.step === 0));
  const btn = on ? (canCancel ? `<button class="sm" data-dtap="off" ${gm ? `data-cid="${t.id}"` : ''}>Call it off</button>` : '')
    : `<button class="sm ${why ? '' : 'pri'}" data-dtap="on" ${gm ? `data-cid="${t.id}"` : ''} ${why ? `disabled title="${esc(why)}"` : ''}>🔫🔫 Declare Double Tap</button>`;
  return `<div class="rxBox dtBox ${on ? 'on' : ''}"><div class="rxH"><b>🔫🔫 Double Tap${on ? ' · ON' : ''}</b><span class="muted small">R${rk}${on ? ' · this round' : why ? ' · declare in Setup or Declare' : ' · every Action attacks one target'}</span><span class="grow"></span>${btn}</div>${info}</div>`;
}
deckHTML = (orig => function () {
  const h = orig.apply(this, arguments), t = tok(deckClaim()); if (!t || deckTab !== 'combat') return h;
  const box = dtBoxHTML(t, false); return box && h.includes('<div class="deckMapBox">') ? h.replace('<div class="deckMapBox">', box + '<div class="deckMapBox">') : h;
})(deckHTML);
spellActionRowsHTML = (orig => function (t) { const h = orig.apply(this, arguments); return (sUI.atkTab || 'hot') === 'hot' && !IS_PLAYER ? dtBoxHTML(t, true) + h : h; })(spellActionRowsHTML);
statusBadge = (orig => function (t) { const s = orig(t); return dtOn(t) ? s + '<span class="stBadge" title="Double Tap this round">🔫🔫</span>' : s; })(statusBadge);
document.addEventListener('click', ev => {
  const b = ev.target.closest && ev.target.closest('[data-dtap]'); if (!b || b.disabled) return;
  ev.stopImmediatePropagation(); ev.preventDefault();
  const on = b.dataset.dtap === 'on';
  if (IS_DECK) return dkSend('deckDoubleTap', { on });
  const t = tok(b.dataset.cid); let why = ''; mutate(() => { why = dtSet(t, on, true); if (why) return false; }); if (why) toast(why);
}, true);
handleRequest = (orig => function (m) {
  if (m && m.kind === 'deckDoubleTap') { const t = deckClaimOK(m); if (!t) return; let why = ''; mutate(() => { why = dtSet(t, !!m.on, false); if (why) return false; }); if (why) { deckNote(t, why); commit(); } return; }
  return orig(m);
})(handleRequest);
document.head.insertAdjacentHTML('beforeend', `<style>
  .dtBox.on { border-color: rgba(251,191,36,.7) !important; box-shadow: 0 0 0 1px rgba(251,191,36,.25) inset }
  .dtBox .dtRows { display: flex; flex-direction: column; gap: 3px; margin-top: 4px } .dtBox .dtUp { color: #fbbf24 }
</style>`);
