/* ---------- v.0396 (GM request): the roll card docks into the player deck's side bar ----------
   On the deck the roll card no longer floats over the map. It sits in a collapsible 🎲 Rolls box under Status effects and above
   the tab box, with a history of the rolls this deck has seen (newest first, the deck's own crawler highlighted).
   • Folded, the box is just its header. A roll that's open shows a pulsing "Rolling" badge there, and the box opens by itself when
     the roll is this player's own and still waiting on them (AI Favor, Commit), so nobody misses their turn to act.
   • The card is the same #rollCard element, moved into the box after every deck render, so the 3D dice still fly to it.
   • History only keeps what the player could see: a roll goes in once its result is shown (Evades once they're no longer locked
     in). Kept for this window's session, up to 30 rolls.
   v.0401 (GM request): with the box open, a filter picks which rolls you see, in the history and on the live card:
     🙋 Self (your crawler's rolls) · 🤝 Allies (the other crawlers') · 🤖 System (rolls the dungeon makes you take: Evades
     against a Mob's attack or a trap, whoever made them) · 🎲 All. Remembered per device. A roll of your own that's waiting on you always shows. */
let dkRollOpen = (() => { try { return localStorage.getItem('dccvtt.rollDock') !== '0'; } catch (e) { return true; } })();
const DK_ROLL_HIST_KEY = 'dccvtt.rollHist', dkRollSeen = {};
let dkRollHist = (() => { try { return JSON.parse(sessionStorage.getItem(DK_ROLL_HIST_KEY)) || []; } catch (e) { return []; } })();
let dkRollAutoFor = '';
let dkRollFilter = (() => { try { return localStorage.getItem('dccvtt.rollFilter') || 'all'; } catch (e) { return 'all'; } })();
const DK_RF = [['self', '🙋 Self'], ['allies', '🤝 Allies'], ['system', '🤖 System'], ['all', '🎲 All']];
const dkRollIsEnemy = r => !!r && (r.kind === 'evade' || !!r.batch || !!(r.ctx && (r.ctx.mobId || r.ctx.trap)));
function dkRollShows(h, me) { // h: { cid, enemy }
  const f = dkRollFilter; if (f === 'all') return true;
  if (f === 'self') return h.cid === me; if (f === 'allies') return !!h.cid && h.cid !== me; if (f === 'system') return !!h.enemy; return true;
}
const DK_RC = document.getElementById('rollCard');
const dkTierTone = tier => !tier ? '' : tier === 'Critical Hit' || tier === 'Amazing Success' ? 'great' : SUCCESS_TIERS.includes(tier) ? 'ok' : tier === 'Near Miss' ? 'near' : 'bad';
function dkRollRecord() {
  const r = state.roll; if (!r || !IS_DECK) return;
  const c = tok(r.crawlerId), who = c ? c.name : '?', put = (key, e) => {
    const sig = JSON.stringify(e); if (dkRollSeen[key] === sig) return; dkRollSeen[key] = sig;
    const i = dkRollHist.findIndex(h => h.key === key); if (i >= 0) dkRollHist[i] = { ...dkRollHist[i], ...e }; else dkRollHist.unshift({ key, at: Date.now(), ...e });
    dkRollHist = dkRollHist.slice(0, 30); try { sessionStorage.setItem(DK_ROLL_HIST_KEY, JSON.stringify(dkRollHist)); } catch (x) {}
  };
  if (r.batch) {
    /* v.0467 (GM: the Evade card can close right away, results play out on their own): a locked-in Evade goes into the Rolls box
       at once as "Locked in" (the card closes as soon as its dice stop), and the row fills in its result when Resolve reveals it
       (dkRollFillEvades, from the results the GM screen sends from Resolve on). */
    (r.items || []).forEach(k => { const e = (r.view || {})[k] || state.evades[k]; if (e && e.tier) put(r.id + ':' + k, { who, cid: r.crawlerId, enemy: true, ek: k, label: e.label || 'Evade', nat: e.nat, total: e.total, tier: r.sealed ? 'Locked in' : e.tier, mode: r.mode }); });
    return;
  }
  if (r.revealed && r.tier) put(r.id, { who, cid: r.crawlerId, enemy: dkRollIsEnemy(r), label: String(r.label || 'Roll'), nat: r.nat, total: r.total, tier: r.tier, mode: r.mode, fav: !!r.rerolled });
}
function dkRollFillEvades() { // a "Locked in" Evade row gets its real result once Resolve sends it
  if (!IS_DECK) return; let changed = false;
  for (const h of dkRollHist) { if (h.tier !== 'Locked in' || !h.ek) continue; const e = (state.evades || {})[h.ek]; if (e && e.tier && e.tier !== 'Locked in') { h.tier = e.tier; changed = true; } }
  if (changed) try { sessionStorage.setItem(DK_ROLL_HIST_KEY, JSON.stringify(dkRollHist)); } catch (x) {}
}
function dkRollHistHTML() {
  dkRollFillEvades();
  const me = deckClaim(), list = dkRollHist.filter(h => dkRollShows({ ...h, enemy: h.enemy != null ? h.enemy : /evade/i.test(h.label) }, me));
  if (!list.length) return `<div class="muted small dkRhEmpty">${dkRollHist.length ? 'No rolls match this filter yet.' : 'No rolls yet.'}</div>`;
  return `<div class="dkRhList">${list.map(h => `<div class="dkRh ${h.cid === me ? 'mine' : ''}">
    <span class="dkRhNat ${h.nat === 20 ? 'n20' : h.nat === 1 ? 'n1' : ''}">${h.nat == null ? '–' : h.nat}</span>
    <span class="dkRhWhat"><b>${esc(h.who.split(' ')[0])}</b> ${esc(h.label)}${h.mode === 'adv' ? ' <i class="adv">▲</i>' : h.mode === 'dis' ? ' <i class="dis">▼</i>' : ''}${h.fav ? ' ★' : ''}</span>
    <span class="dkRhTot">${h.total == null ? '' : h.total}</span><span class="dkRhTier ${dkTierTone(h.tier)}">${esc(h.tier)}</span></div>`).join('')}</div>`;
}
function dkRollDock() {
  if (!IS_DECK || !DK_RC) return;
  const app = document.getElementById('deckApp'), t = tok(deckClaim()), r = state.roll;
  const park = () => { if (DK_RC.parentNode !== document.body) document.body.appendChild(DK_RC); DK_RC.classList.add('dkParked'); };
  if (!app || !t) { DK_RC.classList.remove('dkDocked', 'dkParked'); return; }
  try { dkRollRecord(); } catch (e) { console.warn('roll history', e); }
  // the player's own roll that's waiting on them opens the box once
  if (r && !r.batch && r.crawlerId === t.id && !r.revealed && dkRollAutoFor !== r.id) { dkRollAutoFor = r.id; if (!dkRollOpen) dkRollOpen = true; }
  const anchor = app.querySelector('.dkStatus');
  const box = document.createElement('div'); box.className = `dkRollBox ${dkRollOpen ? 'open' : ''}`;
  box.innerHTML = `<div class="dkRollH" data-dkrolldock="1"><b>🎲 Rolls</b>${r ? '<span class="dkRollLive">Rolling</span>' : ''}${dkRollHist.length ? `<span class="muted small">${dkRollHist.length}</span>` : ''}<span class="grow"></span><span class="dkStChev">${dkRollOpen ? '▾' : '▸'}</span></div>
    ${dkRollOpen ? `<div class="dkRollBody"><div class="dkRfBar">${DK_RF.map(([k, l]) => `<button class="${dkRollFilter === k ? 'on' : ''}" data-dkrollf="${k}">${l}</button>`).join('')}</div><div class="dkRollSlot"></div>${dkRollHistHTML()}</div>` : ''}`;
  if (anchor) anchor.after(box); else { const tabs = app.querySelector('.subtabs'); if (tabs) tabs.before(box); else app.prepend(box); }
  const slot = box.querySelector('.dkRollSlot');
  const waiting = r && !r.batch && r.crawlerId === t.id && !r.revealed, liveShows = r && (waiting || dkRollShows({ cid: r.crawlerId, enemy: dkRollIsEnemy(r) }, t.id));
  if (slot && r && liveShows) { if (DK_RC.parentNode !== slot) slot.appendChild(DK_RC); DK_RC.classList.add('dkDocked'); DK_RC.classList.remove('dkParked'); }
  else { park(); DK_RC.classList.add('dkDocked'); }
}
if (IS_DECK) {
  renderDeck = (orig => function () {
    if (DK_RC && DK_RC.parentNode !== document.body) document.body.appendChild(DK_RC); // keep the card out of the way while the deck redraws
    const res = orig.apply(this, arguments); try { dkRollDock(); } catch (e) { console.warn('roll dock', e); } return res;
  })(renderDeck);
  renderRollOverlay = (orig => function () { const res = orig.apply(this, arguments); try { if (DK_RC && DK_RC.classList.contains('dkDocked') && !DK_RC.closest('.dkRollSlot')) DK_RC.style.display = 'none'; dkRollRecord(); } catch (e) {} return res; })(renderRollOverlay);
  document.addEventListener('click', e => {
    const h = e.target.closest && e.target.closest('[data-dkrolldock]'); if (!h) return;
    e.stopImmediatePropagation(); e.preventDefault();
    dkRollOpen = !dkRollOpen; try { localStorage.setItem('dccvtt.rollDock', dkRollOpen ? '1' : '0'); } catch (x) {} renderDeck();
  }, true);
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('[data-dkrollf]'); if (!b) return;
    e.stopImmediatePropagation(); e.preventDefault();
    dkRollFilter = b.dataset.dkrollf; try { localStorage.setItem('dccvtt.rollFilter', dkRollFilter); } catch (x) {} renderDeck();
  }, true);
}
document.head.insertAdjacentHTML('beforeend', `<style>
  .dkRollBox { margin: 0 0 10px; padding: 8px 10px; border: 1px solid rgba(148,163,184,.25); border-radius: 10px; background: rgba(255,255,255,.02) }
  body.skinShow .dkRollBox { border-color: transparent; border-radius: 0; background: transparent; border-image: url(assets/skin/show-frame-card.png) 46 fill / 20px / 3px stretch; padding: 10px 12px }
  .dkRollH { display: flex; align-items: center; gap: 8px; cursor: pointer; user-select: none }
  .dkRollH b { color: #fbbf24; letter-spacing: .08em; text-transform: uppercase; font-size: 13px }
  .dkRollLive { font-size: 11px; font-weight: 800; color: #1a1306; background: #fbbf24; border-radius: 9px; padding: 1px 8px; animation: dkRollPulse 1.1s ease-in-out infinite }
  @keyframes dkRollPulse { 50% { box-shadow: 0 0 10px rgba(251,191,36,.8); opacity: .75 } }
  .dkRollBody { margin-top: 8px; display: flex; flex-direction: column; gap: 8px }
  .dkRollSlot:empty { display: none }
  body.deck #rollCard.dkParked { display: none !important }
  body.deck #rollCard.dkDocked:not(.dkParked) { position: relative !important; top: auto !important; left: auto !important; transform: none !important; width: auto !important; max-width: none !important;
    margin: 0 !important; padding: 10px 10px 12px !important; display: block !important; animation: none !important; z-index: auto }
  /* v.0403: Evade rows (several attacks on one card) wrap to fit the side bar: attack name on top, dice, then the result */
  body.deck #rollCard.dkDocked .rc-row { display: grid !important; grid-template-columns: 1fr; justify-items: center; gap: 4px; text-align: center }
  body.deck #rollCard.dkDocked .rc-row .rc-rl, body.deck #rollCard.dkDocked .rc-row .rc-rt { white-space: normal; max-width: 100% }
  body.deck #rollCard.dkDocked .rc-dice { flex-wrap: wrap; justify-content: center }
  .dkRhList { display: flex; flex-direction: column; gap: 3px; max-height: 220px; overflow-y: auto; padding-right: 2px }
  .dkRh { display: grid; grid-template-columns: 30px minmax(0, 1fr) auto auto; align-items: center; gap: 8px; padding: 4px 6px; border-radius: 6px; background: rgba(255,255,255,.03); font-size: 12px }
  .dkRh.mine { background: rgba(34,211,238,.08); box-shadow: inset 2px 0 0 #22d3ee }
  .dkRhNat { text-align: center; font-weight: 800; color: #cbd5e1; background: rgba(0,0,0,.35); border-radius: 5px; padding: 2px 0 }
  .dkRhNat.n20 { color: #1a1306; background: #fbbf24 } .dkRhNat.n1 { color: #fff; background: #b91c1c }
  .dkRhWhat { white-space: nowrap; overflow: hidden; text-overflow: ellipsis } .dkRhWhat i.adv { color: #4ade80; font-style: normal } .dkRhWhat i.dis { color: #f87171; font-style: normal }
  .dkRhTot { font-weight: 800; font-size: 14px; color: #f8fafc }
  .dkRhTier { font-size: 11px; font-weight: 700 } .dkRhTier.great { color: #fbbf24 } .dkRhTier.ok { color: #4ade80 } .dkRhTier.near { color: #fb923c } .dkRhTier.bad { color: #f87171 }
  .dkRhEmpty { padding: 2px 2px 4px }
  .dkRfBar { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 4px }
  .dkRfBar button { height: 28px; padding: 0 2px !important; font-size: 11.5px; font-weight: 700; white-space: nowrap; overflow: hidden; border-radius: 7px; border: 1px solid rgba(148,163,184,.3);
    background: rgba(255,255,255,.04); color: #cbd5e1; opacity: .75 }
  .dkRfBar button.on { opacity: 1; color: #1a1306; background: #fbbf24; border-color: #fbbf24; box-shadow: 0 0 8px rgba(251,191,36,.35) }
</style>`);
