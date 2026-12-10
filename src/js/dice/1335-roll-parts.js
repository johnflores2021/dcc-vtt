/* ---------- v.0132 (GM request): the roll card says what each number added to the d20 is ----------
   When a roll starts, its modifier is split into labelled parts (Dex +4, Rank +10, Gear +1, Debuffs −2 …) that add up to it.
   Attacks are split from the attack itself (its Stat and Rank); checks and Evades from the text the roll was started with.
   Anything left over is labelled "Bonus" so the parts always add up. Words with no number (an arrow type, "clue: Advantage")
   become notes under the dice. Players see the parts and notes too; only the DC and margin stay GM-only. */
const STAT_WORDS = { str: 'Str', dex: 'Dex', con: 'Con', int: 'Int', cha: 'Cha' };
function rollPartsFor(opts, c, r) {
  const parts = [], notes = [], a = opts.ctx && opts.ctx.attack;
  const segs = String(opts.modText || '').split(' · ').map(x => x.trim()).filter(Boolean);
  const add = (label, v) => { v = num(v); if (v) parts.push({ label, v }); };
  if (a && c && c.kind === 'crawler') {
    let stat = a.hitStat, rank = a.untrained ? 0 : num(a.rank);
    if (!stat && a.autoSpell) { const sd = spellDef(String(a.name || '').replace(/ \(Spell\)$/, '')), m = sd && /\d+d\d+\s*\+\s*(Int|Cha|Con|Str|Dex)/i.exec(sd.r1 || ''); if (m) { stat = statKey(m[1]); rank = num(a.hit) - statMod(st(c, stat)); } }
    if (stat) {
      const sm = statMod(st(c, stat)); add(STAT_WORDS[stat] || stat, sm); add('Rank', rank);
      add('Gear', num(a.hit) - sm - rank);
    } else add('To hit', a.hit);
    for (const s of segs) { if (/^[+−-]?\d+ to hit$/.test(s) || /^[+−-]?\d+ \(Stat Mod only/.test(s)) continue; if (!/\d/.test(s)) notes.push(s); }
  } else {
    for (const s of segs) {
      let m = /^Rank (\d+)/.exec(s);
      if (m) { add('Rank', m[1]); continue; }
      m = /^(.*?)\s*([+−-])\s*(\d+)\s*(.*)$/.exec(s);
      if (m && !/^Debuffs$/.test(m[1])) { const label = (m[1] + ' ' + m[4]).replace(/[:·]\s*$/, '').trim() || 'Bonus'; const nice = STAT_WORDS[label.toLowerCase()] || label; add(nice.length > 18 ? nice.slice(0, 17) + '…' : nice, (m[2] === '+' ? 1 : -1) * +m[3]); }
      else if (!/\d/.test(s)) notes.push(s);
    }
  }
  const pen = (() => { try { return num(debuffEffects(c).pen); } catch (e) { return 0; } })();
  let left = num(r.mod) - parts.reduce((x, p) => x + p.v, 0);
  if (pen && left === pen) { add('Debuffs', pen); left = 0; }
  if (left) add('Bonus', left);
  return { parts, notes };
}
startRoll = (orig => function (opts) {
  const before = state.roll, err = orig.apply(this, arguments);
  const r = state.roll;
  if (!err && r && r !== before) { try { const c = tok(r.crawlerId), x = rollPartsFor(opts || {}, c, r); r.parts = x.parts; r.notes = x.notes; } catch (e) { console.warn('roll parts', e); } }
  return err;
})(startRoll);
function rollChips(r) { // the chips in order: labelled parts, Intervene/Plays, then anything unlabelled — they always add up to total − d20
  let parts = r.parts; if (!parts) parts = r.mod ? [{ label: 'Bonus', v: r.mod }] : []; // a roll started before v.0132
  const out = parts.map(p => ({ v: p.v, label: p.label, cls: '' }));
  (r.intervene || []).forEach(iv => { const t = tok(iv.helperId); out.push({ v: num(iv.v), label: `${iv.play ? 'Play' : 'Intervene'}${t ? ' · ' + t.name : ''}`, cls: 'iv' }); });
  const rest = num(r.total) - num(r.kept) - out.reduce((x, c) => x + c.v, 0);
  if (rest) out.push({ v: rest, label: 'Bonus', cls: '' });
  return out;
}
function chipsHTML(list, pulse = -1, delay = 0, tally = false) { // v.0156: shared by single rolls and Evade rows
  const h = list.map((c, i) => `<span class="rcp ${c.cls || ''} ${c.v < 0 ? 'neg' : ''}${i === pulse ? ' tPulse' : ''}${tally && i > pulse ? ' dim' : ''}"${i === pulse ? ` style="animation-delay:-${delay}ms"` : ''}${c.tip ? ` title="${esc(c.tip)}" data-tip="none"` : ''}><b>${c.v < 0 ? '−' : '+'}${Math.abs(c.v)}</b><i>${esc(c.label)}</i></span>`).join('');
  return h ? `<span class="rc-parts">${h}</span>` : '';
}
function rollPartsHTML(r, pulse = -1, delay = 0, tally = false) { return chipsHTML(rollChips(r), pulse, delay, tally); } // v.0138: during the count, chips not added yet are greyed; added ones stay lit
function evadeRowChips(c, e) { // an Evade row's d20 + Dex + gear (+ anything else, e.g. an Intervene)
  const out = [], add = (label, v) => { v = num(v); if (v) out.push({ label, v, cls: '' }); };
  if (c) { const woozy = (c.debuffs || []).some(d => d.name === 'Woozy'); add('Dex', woozy ? 0 : statMod(st(c, 'dex'))); add('Gear', gearMod(c, 'evade')); }
  const left = num(e.total) - num(e.nat) - out.reduce((x, p) => x + p.v, 0), pen = (() => { try { return c ? num(debuffEffects(c).pen) : 0; } catch (x) { return 0; } })();
  add(pen && left === pen ? 'Debuffs' : left < 0 ? 'Penalty' : 'Bonus', left); // v.0234: a minus is labelled as one
  return out;
}
applyHelp = (orig => function () { // Help (p. 64) lands after the roll starts: its own chip
  const r = state.roll, m0 = r ? num(r.mod) : 0, res = orig.apply(this, arguments);
  if (r && state.roll === r && num(r.mod) !== m0) (r.parts = r.parts || []).push({ label: 'Help', v: num(r.mod) - m0 });
  return res;
})(applyHelp);
