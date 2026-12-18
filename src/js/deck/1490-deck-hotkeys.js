/* ---------- v.0302 (GM note): crawler-screen additions are hotkeys, not boxes ----------
   Sneak, Double Tap and each explosive (Search for traps was removed in v.0303: detection is automatic only) are single icons in the deck's action bar (with First Aid,
   Call a Play…). Hover for the details; one click does it. Greyed out when it can't be used right now.
     🥷 Sneak / Sneaking (click again to stop) · 🔍 Search · 🔫 Double Tap (lit while it's on) · 💣 one per explosive (×qty).
   Also fixes v.0293, where the new Sneak section replaced the deck's whole sneak/search area and the Search icon vanished. */
function hotkeysHTML(t) {
  if (!t || t.kind !== 'crawler' || t.dead) return '';
  const c = state.combat, btns = [], btn = (key, icon, label, tip, attrs, off, on, cat = 'skill', qty) => {
    ABTIPS[key] = tip;
    btns.push(`<button class="abBtn ic${off ? ' off' : ''}${on ? ' on' : ''}" ${attrs} ${off ? 'disabled' : ''} data-cat="${cat}" data-tip="ab:${esc(key)}" style="${iconCatStyle(cat)}" aria-label="${esc(label)}"><span class="abI">${icon}</span><span class="abL">${esc(label)}</span>${qty > 1 ? `<span class="abAmmo">×${qty}</span>` : ''}</button>`);
  };
  const tag = (txt, cat = 'skill') => `<span class="tp-tag icCat" style="${iconCatStyle(cat)}">${esc(txt)}</span>`;
  // 🥷 Sneak
  // v.0307: always there (the deck only knows the Mobs the crawlers can see, so "any Mob on the map?" hid it wrongly)
  if (t.dying == null) {
    const r = rankOf(t, 'Stealth');
    btn(`${t.id}:sneak`, '🥷', t.sneak && !t.sneak.hide ? 'Sneaking' : 'Sneak',
      `<div class="tp-h"><b>${t.sneak && !t.sneak.hide ? 'Sneaking' : 'Sneak'}</b>${tag('Skill')}</div>${tline('Stealth', r ? `Rank ${r}` : 'untrained (Disadvantage)')}
       <div class="tp-r1">${t.sneak ? 'Every Mob that gets a look at you checks your Stealth against its Surprise. Stay out of sight and out of the light.' : 'Free out of sight. In sight of a Mob it\'s a roll' + (c.active ? ' (1 Action, Disadvantage if Mobs in the fight are watching)' : '') + '. Mobs that see you later get a chance to notice you.'}</div>
       <div class="tp-s">${t.sneak ? 'Click to stop sneaking.' : 'Click to start sneaking.'}</div>`, t.sneak && !t.sneak.hide ? 'data-dkunsneak="1"' : 'data-dksneak="1"', false, !!(t.sneak && !t.sneak.hide));
  }
  // 🌑 Hide In Shadows (v.0309)
  if (rankOf(t, 'Hide In Shadows') > 0 && t.dying == null) {
    const on = !!(t.sneak && t.sneak.hide), why = on ? '' : hideWhy(t), rk = rankOf(t, 'Hide In Shadows');
    btn(`${t.id}:hide`, '🌑', on ? 'Hidden' : 'Hide', `<div class="tp-h"><b>Hide In Shadows</b>${tag(on ? 'HIDDEN' : 'Skill')}</div>${tline('Rank', rk)}${tline('Roll', 'Dex + Rank vs every Mob\'s Surprise')}
      <div class="tp-r1">${on ? 'The Mobs can\'t see you while you stay put. Moving, attacking, casting or throwing gives you away.' : `Stay still in heavy shadow or out of sight${rk >= 5 ? ' (dim light works for you)' : ''}.${c.active ? ' 1 Action (Step 4).' : ''}`}</div>
      <div class="tp-s">${on ? 'Click to come out of hiding.' : why || 'Click to hide.'}</div>`, `data-hide="${on ? 'off' : 'on'}"`, !!why, on);
  }
  // 💡 Torch orb (v.0310): unlock and move it, or dock it back on the crawler
  if (typeof torchBuff === 'function' && torchBuff(t) && t.dying == null) {
    const b = torchBuff(t), reach = orbReachFt(torchRank(t));
    btn(`${t.id}:orb`, '💡', b.orb ? 'Orb moved' : 'Orb', `<div class="tp-h"><b>Torch orb</b>${tag(b.orb ? 'Moved away' : 'On you')}</div>${tline('Light', `bright ${num(b.light, 20)} ft, dim ${num(b.light, 20)} ft more`)}${tline('Reach', reach ? reach + ' ft' : 'Rank 5 lets it move')}
      <div class="tp-s">${reach ? (b.orb ? 'Click to move it again or 🔒 dock it back on you.' : 'Click to unlock it, then tap where it should float.') : 'Torch Rank 5 lets you move the orb.'}</div>`, 'data-orb="1"', !reach, !!b.orb);
  }
  // 🔍 Search for traps: removed in v.0303 (GM ruling): trap detection is automatic only, no move-search-move
  // 🔫 Double Tap
  if (dtRank(t) && c.active && !c.quiet && t.dying == null) {
    const rk = dtRank(t), on = dtOn(t), why = dtWindowWhy(t), d = t.dtap || {}, canOff = on && d.n === 0 && c.step === 0;
    const lines = on ? `${tline('1st Attack', `${rk >= 5 ? 'Advantage' : 'normal'}${d.first ? ' → ' + d.first : ''}`)}${tline('2nd Attack', `${rk >= 15 ? 'Advantage · ' : ''}${d.first ? (d.up ? 'Critical Hit if it hits' : 'no upgrade') : `Critical Hit if it hits, when the 1st is ${rk >= 10 ? 'Standard' : 'Amazing'} Success+`}`)}`
      : `${tline('Rank', rk)}<div class="tp-r1">Declare it at the start of the round (Setup or Declare). Then every Action this round attacks one target with the same weapon: ${rk >= 5 ? '1st Attack has Advantage; ' : ''}a ${rk >= 10 ? 'Standard' : 'Amazing'} Success+ on the 1st makes the 2nd hit a Critical Hit${rk >= 15 ? ' (2nd has Advantage, Crit = ×3 dice)' : ''}.</div>`;
    const tg = d.target && tok(d.target);
    btn(`${t.id}:dtap`, '🔫', on ? 'Dbl Tap ON' : 'Dbl Tap', `<div class="tp-h"><b>Double Tap</b>${tag(on ? 'ON this round' : 'Skill')}</div>${lines}${tg ? `<div class="tp-n">Locked on ${esc(tg.name)} with ${esc(d.weapon)}. No Evade, Move or items this round.</div>` : on ? '<div class="tp-n">No Evade, Move or items this round.</div>' : ''}
      <div class="tp-s">${on ? (canOff ? 'Click to call it off.' : 'Committed for this round.') : why || 'Click to declare it for this round.'}</div>`,
      `data-dtap="${on ? "off" : "on"}"`, on ? false : !!why, on);
  }
  // 💣 explosives
  if (t.dying == null) for (const i of expItems(t)) {
    const e = explosiveOf(i), sk = expSkill(e), r = rankOf(t, sk), why = expThrowWhy(t, i), blocked = why && !/^Too far|see that spot/.test(why);
    btn(`${t.id}:exp:${i.id}`, '💣', (String(i.name).match(/(dynamite|grenade|bomb|molotov|tnt|explosive)/i) || [String(i.name).split(' ').pop()])[0].replace(/^./, x => x.toUpperCase()), `<div class="tp-h"><b>${esc(i.name)}</b>${tag('Throw', 'item')}</div>${tline('Damage', expDesc(e))}${tline('Range', `${expRange(t)} ft (Str × 10)`)}
      ${tline('Throwing', rankOf(t, 'Throwing') ? 'Rank ' + rankOf(t, 'Throwing') : 'untrained (Disadvantage)')}${tline('Handling', `${sk}${r ? ' R' + r : ' (untrained)'}`)}${c.active && !c.quiet ? tline('Cost', expOnHot(t, i) ? '1 Action' : '2 Actions (not on the Hotlist or Bomb Belt)') : ''}
      <div class="tp-s">${blocked ? esc(why) : 'Click, then tap where to throw it.'}</div>`, `data-exthrow="${i.id}"`, !!blocked, false, 'item', num(i.qty, 1));
  }
  return btns.length ? `<div class="abWrap hkWrap"><div class="abBar">${btns.join('')}</div></div>` : '';
}
sneakDeckHTML = (orig => function (t) { return hotkeysHTML(t); })(sneakDeckHTML); // the old boxes are replaced by the icons
renderDeck = (orig => function () { // sit on the same row as the other action icons when there is one
  const r = orig.apply(this, arguments); if (!IS_DECK) return r;
  const hk = document.querySelector('#deckApp .hkWrap'), bar = document.querySelector('#deckApp .abWrap:not(.icWrap):not(.hkWrap):not(.searchWrap):not(.healWrap) > .abBar');
  if (hk && bar) { [...hk.querySelectorAll('.abBtn')].forEach(b => bar.appendChild(b)); hk.remove(); }
  return r;
})(renderDeck);
// v.0306 (GM note): Skills with their own mechanic do it from the Skills tab too, instead of just "sent to the GM":
// Stealth starts (or stops) sneaking, Double Tap declares (or calls off) the Double Tap
handleRequest = (orig => function (m) {
  if (m && m.kind === 'deckSkill') { const t = deckClaimOK(m), ref = low(m.ref || '');
    if (t && ref === 'stealth') return orig.call(this, { ...m, kind: t.sneak ? 'deckUnsneak' : 'deckSneak' });
    if (t && ref === low(DT)) return orig.call(this, { ...m, kind: 'deckDoubleTap', on: !dtOn(t) });
    /* v.0454 (GM request): Shield Block is an Interrupt, so its Skills icon does the real thing in Step 2 (React): one Block roll per
       physical attack coming at them (doShieldBlock, 1265), not a generic Check. Anything that stops it is told to the deck. */
    if (t && ref === 'shield block') { mutate(() => deckTry(t, () => doShieldBlock(t), 'Shield Block')); return; } }
  return orig.apply(this, arguments);
})(handleRequest);
