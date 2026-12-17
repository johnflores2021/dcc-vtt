/* ---------- v.0391 (GM request): a collapsible Status effects box on the player deck ----------
   Under the Evade / DR / AI Favor / Move / Round tiles, right above the tab box: "Status effects" with a red Debuff count and a green
   Buff count. Open, it shows the Debuffs row and the Buffs row as icons with their names (stacks / rounds-left badge in the corner;
   tap or hover for what it does). Always there, "No active buffs or debuffs" when clear. Fold state remembered per device. */
let dkStatusOpen = (() => { try { return localStorage.getItem('dccvtt.statusOpen') !== '0'; } catch (e) { return true; } })();
statusIconsHTML = (orig => function (t) {
  if (!IS_DECK) return orig.apply(this, arguments);
  const nb = (t.buffs || []).length, nd = (t.debuffs || []).length;
  const inner = nb || nd ? orig.apply(this, arguments) : '<div class="muted small">No active buffs or debuffs.</div>';
  return `<div class="dkStatus ${dkStatusOpen ? 'open' : ''}"><div class="dkStH" data-dkstatus="1"><b>Status effects</b>
      ${nd ? `<span class="stCnt bad">${nd} debuff${nd === 1 ? '' : 's'}</span>` : ''}${nb ? `<span class="stCnt good">${nb} buff${nb === 1 ? '' : 's'}</span>` : ''}
      <span class="grow"></span><span class="dkStChev">${dkStatusOpen ? '▾' : '▸'}</span></div>${dkStatusOpen ? `<div class="dkStBody">${inner}</div>` : ''}</div>`;
})(statusIconsHTML);
// names under the icons
const stNameTag = html => html.replace(/(<span class="stIc [^"]*"[^>]*aria-label="([^"]*)"[^>]*>[\s\S]*?<\/span>)/g, (m, ic, n) => `<span class="stCell">${ic}<em>${n}</em></span>`);
statusIconsHTML = (orig => function (t) { const h = orig.apply(this, arguments); return IS_DECK ? stNameTag(h) : h; })(statusIconsHTML);
if (IS_DECK) document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-dkstatus]'); if (!b) return;
  dkStatusOpen = !dkStatusOpen; try { localStorage.setItem('dccvtt.statusOpen', dkStatusOpen ? '1' : '0'); } catch (x) {} renderDeck();
});
document.head.insertAdjacentHTML('beforeend', `<style>
  .dkStatus { margin: 8px 0 10px; padding: 8px 10px; border: 1px solid rgba(148,163,184,.25); border-radius: 10px; background: rgba(255,255,255,.02) }
  body.skinShow .dkStatus { border-color: transparent; border-radius: 0; background: transparent; border-image: url(assets/skin/show-frame-card.png) 46 fill / 20px / 3px stretch; padding: 10px 12px }
  .dkStH { display: flex; align-items: center; gap: 8px; cursor: pointer; user-select: none }
  .dkStH b { font: 700 12px var(--ui2, var(--hud)); letter-spacing: .12em; text-transform: uppercase; color: #fcd34d }
  .stCnt { font: 800 10.5px var(--hud, monospace); padding: 1px 7px; border-radius: 9px } .stCnt.bad { color: #fca5a5; background: rgba(239,68,68,.15); border: 1px solid rgba(239,68,68,.45) }
  .stCnt.good { color: #86efac; background: rgba(34,197,94,.12); border: 1px solid rgba(34,197,94,.45) }
  .dkStChev { color: #94a3b8 }
  .dkStBody { margin-top: 8px } .dkStBody .stIcons { margin: 0 0 6px; align-items: flex-start }
  .dkStBody .stCell { display: inline-flex; flex-direction: column; align-items: center; gap: 2px; width: 52px }
  .dkStBody .stCell em { font-style: normal; font-size: 9.5px; line-height: 1.1; color: #cbd5e1; text-align: center; max-width: 52px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap }
  .dkStBody .stIc { width: 34px; height: 34px }
</style>`);
