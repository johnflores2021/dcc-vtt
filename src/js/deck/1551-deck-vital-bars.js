/* ---------- v.0374: Game Show vitals — the GM's Gemini-made Health, Mana and Actions bars on the player deck ----------
   With the Game Show skin on, the deck's ❤️ Health / 🔷 Mana / ⚡ Actions rows use painted bars (assets/skin/bars/, cut by
   tools/cut_vital_bars.py):
   • Health: one glowing segment per Health Bar slot inside the framed bar (arrow-shaped ends), green → yellow → red with the
     Health Bar's own colour bands, dark when lost; still pulses when low. Over 40 slots it stays one continuous bar.
   • Mana: the glowing blue bar empties from the right as Mana is spent.
   • Actions: one gold block per Action, dark once used.
   v.0376 (GM request): the bar is green until only 2 or fewer slots are left, then red (no yellow step).
   v.0380 (GM request): compact layout — one line each with a small icon and the number beside the bar; Mana and Actions share a line.
   Frames stretch only in the middle (their gold brackets stay put); numbers come from the cut script's output. */
const VB = { hp: { side: 38.95, pad: [8.08, 7.98, 8.17, 8.17], gap: 1.9, h: 40 }, mp: { side: 39.51, pad: [7.21, 7.51, 7.7, 7.41], fill: 3.95, h: 24 },
  ap: { side: 19.97, pad: [5.73, 5.94, 5.84, 5.84], gap: 1.79, h: 34 } };
const vbSrc = f => `assets/skin/bars/${f}.png`;
const vbFrame = (k, f, h) => { const g = VB[k], z = (h || g.h) / g.h, s = Math.round(g.side * 4);
  return `height:${(h || g.h)}px;padding:${g.pad.map(x => (x * z).toFixed(2) + 'px').join(' ')};border-image:url(${vbSrc(f)}) 0 ${s} 0 ${s} fill / 0 ${(g.side * z).toFixed(2)}px 0 ${(g.side * z).toFixed(2)}px stretch`; };
const vbSegs = (n, lit, name, cap) => Array.from({ length: n }, (_, i) => {
  const shape = n === 1 ? 'm' : i === 0 ? 'l' : i === n - 1 ? 'r' : 'm', on = i < lit, src = vbSrc(name(shape, on));
  // v.0383: the arrow-shaped end pieces keep their taper at its true proportions (only the flat part stretches), so they follow
  // the frame's angled ends instead of leaving a gap. cap = { l: image px of the taper, r: …, w: on-screen px }
  if (cap && shape !== 'm') { const sl = shape === 'l' ? `0 0 0 ${cap.l}` : `0 ${cap.r} 0 0`, wd = shape === 'l' ? `0 0 0 ${cap.w}px` : `0 ${cap.w}px 0 0`;
    return `<i class="${on ? 'on' : ''}" style="border:0 solid transparent;border-image:url(${src}) ${sl} fill / ${wd} stretch"></i>`; }
  return `<i class="${on ? 'on' : ''}" style="background-image:url(${src})"></i>`; }).join('');
vitalsHTML = (orig => function (t) {
  if (state.showOff) return orig.apply(this, arguments);
  const c = state.combat, n = num(t.hbSlots), hb = Math.max(0, num(t.hb)), band = hb <= 2 ? 'r' : 'g', col = HB_COLORS[band]; // v.0376: green until 2 or fewer slots are left, then red
  const mpM = mpMax(t), mp = Math.max(0, num(t.mp)), am = actionsMax(t), ap = c.active ? Math.max(0, num(t.actions)) : am;
  const banner = t.dead ? '<div class="vBan dead">💀 Dead</div>' : t.dying != null ? `<div class="vBan dying">🩸 Dying: ${t.dying} round${t.dying === 1 ? '' : 's'} left</div>` : '';
  const hpInner = n <= 40 ? `<div class="gSegs" style="gap:${(VB.hp.gap * 28 / VB.hp.h).toFixed(2)}px">${vbSegs(n, hb, (s, on) => `hp-${s}-${on ? band : 'off'}`, { l: 32, r: 33, w: +((28 - (VB.hp.pad[0] + VB.hp.pad[2]) * 28 / VB.hp.h) * 32 / 95).toFixed(2) })}</div>`
    : `<div class="gFill hpCont" style="width:${Math.round(100 * hb / Math.max(1, n))}%;background:${col}"></div>`;
  // v.0380: compact — one line each (icon · bar · number); Mana and Actions share the second line
  const mpPct = Math.round(100 * Math.min(mp, mpM) / Math.max(1, mpM)), fz = (VB.mp.fill * 16 / VB.mp.h).toFixed(2);
  return `<div class="vitals gShow">${banner}
    <div class="gRow"><span class="gI" title="❤️ Health">❤️</span><div class="gBar hp ${band === 'r' && hb > 0 ? 'low' : ''}" style="${vbFrame('hp', 'hp-frame', 28)}">${hpInner}</div><span class="gN" style="color:${col}"><b>${hb}</b>/${n}</span></div>
    <div class="gRow two">${mpM ? `<span class="gI" title="🔷 Mana">🔷</span><div class="gBar mp" style="${vbFrame('mp', 'mp-frame', 16)}"><div class="gFill" style="width:${mpPct}%;border-image:url(${vbSrc('mp-fill')}) 0 ${Math.round(VB.mp.fill * 4)} 0 ${Math.round(VB.mp.fill * 4)} fill / 0 ${fz}px 0 ${fz}px stretch"></div></div><span class="gN mp"><b>${mp}</b>/${mpM}</span>` : ''}
      <span class="gI" title="⚡ Actions">⚡</span><div class="gBar ap" style="${vbFrame('ap', 'ap-frame', 22)}"><div class="gSegs" style="gap:${(VB.ap.gap * 22 / VB.ap.h).toFixed(2)}px">${vbSegs(am, ap, (s, on) => `ap-${s}-${on ? 'on' : 'off'}`)}</div></div><span class="gN ap"><b>${ap}</b>/${am}</span></div></div>`;
})(vitalsHTML);
document.head.insertAdjacentHTML('beforeend', `<style>
  .vitals.gShow { gap: 5px }
  .gRow { display: flex; align-items: center; gap: 6px; min-width: 0 }
  .gRow .gBar { flex: 1 1 auto; margin: 0; min-width: 0 }
  .gRow.two .gBar.mp { flex: 2.2 1 0 } .gRow.two .gBar.ap { flex: 1 1 0; max-width: 120px }
  .gRow .gI { display: none !important } /* v.0384: no heart / crystal / bolt icons or names beside the bars: the colours say which is which */
  .gRow .gIx { flex: none; width: 16px; text-align: center; font-size: 13px; line-height: 1 } .gRow .gI img { width: 15px !important; height: 15px !important; margin: 0 !important }
  .gRow .gN { flex: none; font: 600 11px var(--hud, monospace); color: #94a3b8; white-space: nowrap; min-width: 34px; text-align: right }
  .gRow .gN b { font-size: 16px; font-weight: 900; color: inherit; margin-right: 1px }
  .gRow .gN.mp { color: #67e8f9 } .gRow .gN.ap { color: #fbbf24; min-width: 26px }
  body.skinShow .deckBars:has(.vitals.gShow) { border-image: none !important; padding: 4px 2px !important }
  .gBar { position: relative; box-sizing: border-box; width: 100%; margin: 0 0 6px; border: 0 solid transparent } /* v.0382: no default 3px border: it pushed the Mana fill low */
  .gBar .gSegs { display: flex; width: 100%; height: 100% }
  .gBar .gSegs i { flex: 1 1 0; min-width: 0; height: 100%; background: center / 100% 100% no-repeat; transition: filter .25s }
  .gBar.hp.low .gSegs i.on { animation: vLow 1.2s ease-in-out infinite }
  .gBar .gFill { height: 100%; max-width: 100%; box-sizing: border-box; border: 0 solid transparent; transition: width .35s ease; filter: drop-shadow(0 0 4px rgba(56,189,248,.55)) }
  .gBar .gFill.hpCont { border: 0; border-radius: 3px; filter: none }
  .gBar.ap .gSegs i.on { filter: drop-shadow(0 0 4px rgba(251,191,36,.5)) }
</style>`);
