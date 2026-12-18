/* ---------- v.0439 (GM request): crawlers see the dice for the damage a Mob does to them ----------
   Until now only a crawler's own attacks (and traps) showed damage dice; a Mob's hit just changed the Health Bar. Now, when a
   Mob's attack lands on a crawler in Resolve (Evaded or not), the hit goes into the 🎲 Rolls box on the decks as a damage
   entry: the Mob's damage dice (each die in its own shape, tumbling in), what was rolled, and what that crawler took after
   their Evade (Evaded = none, half from an area, Major/Critical Fail extras). It's only recorded when the damage actually lands
   (after the attack's animation, the same moment the Health Bar drops), so nothing is shown early. It counts as a 🤖 System
   roll for the filter. An attacker no crawler can see shows as "Something unseen". DR isn't shown (that's the crawler's own
   gear, but the Mob's numbers stay with the GM: only the dice and the result are sent). */
const MOB_HIT_KEEP_MS = 120000;
applyPendingTarget = (orig => function (p, tg, mode) {
  const t = tg && tok(tg.id), was = tg && tg.applied, hb0 = t ? num(t.hb) : 0, res = orig.apply(this, arguments);
  if (IS_PLAYER || !t || was || !tg.applied || t.kind !== 'crawler' || !p) return res;
  try {
    const m = tok(p.mobId), o = mode === 'auto' || !mode ? outcomeFor(p, tg) : { amount: mode === 'none' ? 0 : Math.floor(p.total * (mode === 'half' ? .5 : 1)), tier: null },
      seen = m && !m.hidden, an = String(p.label || '').split(': ').slice(1).join(': ') || 'attack';
    (state.mobHits = (state.mobHits || []).filter(h => Date.now() - h.t < MOB_HIT_KEEP_MS).slice(-24)).push({ id: uid(), t: Date.now(), cid: t.id,
      mob: seen ? m.name : 'Something unseen', attack: seen ? an : 'attack', dice: (p.dice || []).map(d => ({ s: d.s, v: d.v, neg: !!d.neg })), rolled: num(p.total),
      took: num(o.amount), tier: o.tier || (tg.catcher ? 'Caught' : 'no Evade'), zone: tg.zone || 'single', lost: Math.max(0, hb0 - num(t.hb)) });
  } catch (e) { console.warn('mob hit dice', e); }
  return res;
})(applyPendingTarget);
playerState = (orig => function () { const s = orig.apply(this, arguments); s.mobHits = (state.mobHits || []).filter(h => Date.now() - h.t < MOB_HIT_KEEP_MS); return s; })(playerState);
newRoundState = (orig => function () { if (state.mobHits) state.mobHits = state.mobHits.filter(h => Date.now() - h.t < MOB_HIT_KEEP_MS); return orig.apply(this, arguments); })(newRoundState);
if (IS_DECK) {
  // record each hit into the Rolls box history (once), with its dice
  dkRollRecord = (orig => function () {
    orig.apply(this, arguments);
    let added = false;
    for (const h of state.mobHits || []) {
      const key = 'mh:' + h.id; if (dkRollHist.some(x => x.key === key)) continue;
      const c = tok(h.cid), zone = h.zone === 'splash' ? ' (splash)' : h.zone === 'full' ? ' (area)' : '';
      dkRollHist.unshift({ key, at: Date.now(), who: c ? c.name : '?', cid: h.cid, enemy: true, hit: true, label: `${h.mob}'s ${h.attack}${zone}: damage`, nat: null,
        total: h.took, tier: h.took > 0 ? `took ${h.took}` : 'no damage', dice: h.dice, rolled: h.rolled, why: h.tier });
      added = true;
    }
    if (added) { dkRollHist = dkRollHist.slice(0, 30); try { sessionStorage.setItem(DK_ROLL_HIST_KEY, JSON.stringify(dkRollHist)); } catch (x) {} }
  })(dkRollRecord);
  dkRollHistHTML = (orig => function () {
    const h0 = orig.apply(this, arguments), me = deckClaim(), hits = dkRollHist.filter(h => h.hit);
    if (!hits.length) return h0;
    // swap the plain rows of damage entries for ones that show the dice
    const wrap = document.createElement('div'); wrap.innerHTML = h0;
    const shown = dkRollHist.filter(h => dkRollShows({ ...h, enemy: h.enemy != null ? h.enemy : /evade/i.test(h.label) }, me)), rows = wrap.querySelectorAll('.dkRh');
    shown.forEach((h, i) => { if (!h.hit || !rows[i]) return; const fresh = Date.now() - h.at < 2500;
      rows[i].className = `dkRh dkRhHit ${h.cid === me ? 'mine' : ''} ${fresh ? 'fresh' : ''}`;
      rows[i].innerHTML = `<span class="dkRhNat">💥</span><span class="dkRhWhat"><b>${esc(h.who.split(' ')[0])}</b> ${esc(h.label)}
        <span class="dkRhDice">${(h.dice || []).map((d, k) => `<i class="mhDie m${dmgShape(d.s)}" style="animation-delay:${(k * .12).toFixed(2)}s" title="d${d.s}">${d.neg ? '−' : ''}${d.v}</i>`).join('')}${(() => { const f = num(h.rolled) - (h.dice || []).reduce((a, d) => a + (d.neg ? -d.v : d.v), 0); return f ? `<em>${f > 0 ? '+' : '−'}${Math.abs(f)}</em>` : ''; })()}<em>= ${h.rolled}${h.why && h.why !== 'no Evade' ? ` · ${esc(h.why)}` : ''}</em></span></span>
        <span class="dkRhTot">${h.total}</span><span class="dkRhTier ${h.total > 0 ? 'bad' : 'ok'}">${esc(h.tier)}</span>`; });
    return wrap.innerHTML;
  })(dkRollHistHTML);
}
document.head.insertAdjacentHTML('beforeend', `<style>
  .dkRh.dkRhHit { background: rgba(239,68,68,.07) } .dkRh.dkRhHit.mine { background: rgba(239,68,68,.14); box-shadow: inset 2px 0 0 #f87171 }
  .dkRhDice { display: flex; flex-wrap: wrap; align-items: center; gap: 4px; margin-top: 3px }
  .dkRhDice .mhDie { display: inline-grid; place-items: center; width: 24px; height: 24px; padding: 0; box-sizing: border-box; line-height: 1; font: 800 11px Inter, system-ui; font-style: normal; color: #fff; background: #3b1d1d; border: 1.5px solid #f87171; border-radius: 4px }
  .dkRhDice .mhDie.mdd4 { clip-path: polygon(50% 0, 100% 100%, 0 100%); padding-top: 6px; border-radius: 0 } .dkRhDice .mhDie.mdd8 { clip-path: polygon(50% 0, 100% 50%, 50% 100%, 0 50%); border-radius: 0 }
  .dkRhDice .mhDie.mdd10 { clip-path: polygon(50% 0, 100% 40%, 50% 100%, 0 40%); border-radius: 0 } .dkRhDice .mhDie.mdd12, .dkRhDice .mhDie.mdd20 { clip-path: polygon(25% 0, 75% 0, 100% 50%, 75% 100%, 25% 100%, 0 50%); border-radius: 0 }
  .dkRhDice em { font-style: normal; color: #fca5a5; font-size: 11px; font-weight: 700 }
  .dkRh.fresh .dkRhDice .mhDie { animation: dkHitDie .7s cubic-bezier(.2,.9,.3,1.3) both } .dkRh.fresh { animation: dkHitRow 1.2s ease-out }
  @keyframes dkHitDie { from { transform: rotate(-200deg) scale(.3); opacity: 0 } }
  @keyframes dkHitRow { 0% { box-shadow: 0 0 0 2px rgba(248,113,113,.9) } 100% { box-shadow: 0 0 0 0 rgba(248,113,113,0) } }
</style>`);
