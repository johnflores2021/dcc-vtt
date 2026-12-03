/* ---------- Helpers ---------- */
function initials(name) {
  const w = String(name || '?').trim().split(/\s+/).filter(Boolean);
  return ((w[0] || '?')[0] + (w[1] ? w[1][0] : (w[0] || '').slice(1, 2))).toUpperCase();
}
// Health Bar colour bands from the HUD table (p. 17): green 100–66%, yellow 66–33%, red 33–0%
const hbBand = (cur, max) => { const p = max ? cur / max : 0; return p > 0.66 ? 'g' : p > 0.33 ? 'y' : 'r'; };
const HB_COLORS = { g: '#3fbf5f', y: '#e6c229', r: '#e0393e' };
function pipBar(cur, max) {
  max = Math.max(1, max | 0);
  if (max > 40) return `<div class="bar hp"><b style="width:${(cur / max) * 100}%;background:${HB_COLORS[hbBand(cur, max)]}"></b></div>`;
  let h = ''; for (let i = 0; i < max; i++) h += `<i class="${i < cur ? 'on' : ''}"></i>`;
  return `<div class="pips ${hbBand(cur, max)}">${h}</div>`;
}
const solidBar = (cur, max) => `<div class="bar hp" style="height:7px"><b style="width:${max ? (cur / max) * 100 : 0}%;background:${HB_COLORS[hbBand(cur, max)]}"></b></div>`;
// Arc path on a circle centred at (c,c), angles in degrees clockwise from 12 o'clock
function arcPath(c, r, a0, a1) {
  const p = a => { const t = (a - 90) * Math.PI / 180; return [c + r * Math.cos(t), c + r * Math.sin(t)]; };
  const [x0, y0] = p(a0), [x1, y1] = p(a1), large = a1 - a0 > 180 ? 1 : 0;
  return `M${x0.toFixed(2)} ${y0.toFixed(2)} A${r} ${r} 0 ${large} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`;
}
// Segmented Health Bar ring (1 segment per slot), Mana arc, and attacker/target rings, all wrapped around the token.
// Everything fits inside the token's own squares: selection ring on the edge, then Mana, then Health, then the disc
function tokenGeom(t, d) {
  const w = Math.max(2.5, d * 0.055), gap = Math.max(.5, d * 0.01), mw = w * 0.5, hasMP = t.kind === 'crawler' && mpMax(t) > 0;
  const rSel = d / 2 - 1.5, edge = rSel - 1 - gap;
  const rMP = edge - mw / 2, rHB = hasMP ? rMP - mw / 2 - gap - w / 2 : edge - w / 2, rDisc = rHB - w / 2 - gap;
  return { w, gap, mw, rSel, rMP, rHB, rDisc };
}
// Tokens are drawn as tabletop miniature bases (the look from the first DCCVTT build): a tilted top face sitting on a coloured puck with a shadow.
const PUCK_TILT = 0.84;
const puckWall = d => Math.round(Math.max(4, Math.min(12, d * 0.13)));
function puckZoom(t) { const k = artKeyFor(t); return k && artCrop[k] ? 104 : 100; } // keep the painted frame as the rim of the base
function puckBase(t, d) {
  const R = d / 2, ry = R * PUCK_TILT, w = puckWall(d), cy = d / 2 - w / 2, col = esc(t.color || (t.kind === 'crawler' ? '#38bdf8' : '#ef4444'));
  return `<i class="pshadow" style="left:${R - R * .96}px;top:${cy + w + 2 - ry * .56}px;width:${R * 1.92}px;height:${ry * 1.12}px"></i>
    <i class="pwall" style="left:0;top:${cy - ry}px;width:${d}px;height:${2 * ry + w}px;border-radius:${R}px / ${ry}px;--pc:${col}"></i>
    <i class="ptop" style="--pc:${col}"></i>`;
}
function tokenRing(t, d, isAtk, isTgt) {
  const { w, rHB, rMP, rSel } = tokenGeom(t, d);
  const size = d, c = size / 2;
  const n = Math.max(1, t.hbSlots), col = HB_COLORS[hbBand(t.hb, n)];
  let g = '';
  if (t.kind === 'crawler' && n <= 40) {
    const seg = 360 / n, pad = n > 1 ? Math.min(seg * 0.18, 6) : 0;
    for (let i = 0; i < n; i++) {
      // slots are lost from the end (book: health decreases right to left) → remaining fill clockwise from 12 o'clock
      const on = i < t.hb, a0 = i * seg + pad / 2, a1 = (i + 1) * seg - pad / 2;
      g += n === 1 ? `<circle cx="${c}" cy="${c}" r="${rHB}" fill="none" stroke="${on ? col : '#55262b'}" stroke-width="${w}"/>`
                   : `<path d="${arcPath(c, rHB, a0, a1)}" fill="none" stroke="${on ? col : '#55262b'}" stroke-width="${w}" stroke-linecap="butt"/>`;
    }
  } else { // Mobs (and very long bars): one solid ring that drops by percentage — players never see the slot count
    g += `<circle cx="${c}" cy="${c}" r="${rHB}" fill="none" stroke="#55262b" stroke-width="${w}"/>`;
    if (t.hb > 0) g += t.hb >= n ? `<circle cx="${c}" cy="${c}" r="${rHB}" fill="none" stroke="${col}" stroke-width="${w}"/>`
                                 : `<path d="${arcPath(c, rHB, 0, 360 * t.hb / n)}" fill="none" stroke="${col}" stroke-width="${w}"/>`;
  }
  if (t.kind === 'crawler' && mpMax(t)) {
    const mw = tokenGeom(t, d).mw, frac = t.mp / mpMax(t);
    g += `<circle cx="${c}" cy="${c}" r="${rMP}" fill="none" stroke="#0c2733" stroke-width="${mw}"/>`;
    if (frac > 0) g += frac >= 1 ? `<circle cx="${c}" cy="${c}" r="${rMP}" fill="none" stroke="#2fb8e8" stroke-width="${mw}"/>`
                                 : `<path d="${arcPath(c, rMP, 0, 360 * frac)}" fill="none" stroke="#2fb8e8" stroke-width="${mw}" stroke-linecap="round"/>`;
  }
  if (isAtk) g += `<circle cx="${c}" cy="${c}" r="${rSel}" fill="none" stroke="#4ade80" stroke-width="2.5"/>`;
  if (isTgt) g += `<circle cx="${c}" cy="${c}" r="${rSel}" fill="none" stroke="#f43f5e" stroke-width="2.5" stroke-dasharray="6 4"/>`;
  return `<svg class="ring" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">${g}</svg>`;
}
const mpBar = (cur, max) => max ? `<div class="bar"><b style="width:${(cur / max) * 100}%"></b></div>` : '';
function actionDots(t) { const m = Math.max(t.actions, actionsMax(t)); let h = ''; for (let i = 0; i < m; i++) h += `<i class="${i < t.actions ? 'on' : ''}"></i>`; return `<span class="adots" title="Actions left">${h}</span>`; }
function hexToRgba(hex, a) { const m = /^#?([0-9a-f]{6})$/i.exec(hex || ''); const n = m ? parseInt(m[1], 16) : 0xffffff; return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${a})`; }
// Edge-to-edge distance in feet; diagonals count the same as straight (p. 80). Adjacent = 5 ft.
function distFt(a, b) {
  const gx = Math.max(0, b.x - (a.x + a.size), a.x - (b.x + b.size));
  const gy = Math.max(0, b.y - (a.y + a.size), a.y - (b.y + b.size));
  if (rangeMetric() === 'true') return Math.round((Math.hypot(gx, gy) + 1) * 5); // house rule: true straight-line distance
  return Math.round(Math.max(gx, gy) + 1) * 5;
}
function rangeMetric() { return (typeof state !== 'undefined' && state && state.rangeMetric) || 'true'; } // house rule 'true' (straight line) or 'book' (squares, diagonals 5 ft)
const pct = t => Math.round((t.hb / t.hbSlots) * 100);
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.style.display = 'block'; clearTimeout(toast.h); toast.h = setTimeout(() => t.style.display = 'none', 2400); }
const abbr = n => n.split(/[\s-]+/).map(w => w[0]).join('').slice(0, 2).toUpperCase();

const rangeLabel = a => num(a && a.range, 5) >= 1000 ? 'line of sight' : num(a && a.range, 5) + ' ft'; // v.0118
