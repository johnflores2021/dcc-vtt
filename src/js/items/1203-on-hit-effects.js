/* ---------- v.0097: on-hit effects are a normal item part (Item Maker, item summaries, random loot) ----------
   item.onHit = [
     { k: 'coinDebuff', list: ['Take Down', 'Sepsis'], minTier: 'Amazing Success', text: 'flavor' }  — one Debuff at random from the list
                                                         (two = a coin flip; one = always that Debuff)
     { k: 'statSwap', hours: 1 }                                                                    — two of the target's Stats swap
   ]  minTier: 'Standard Success' (any hit) | 'Amazing Success' (Amazing or a Critical Hit) | 'Critical Hit' (crits only)
   item.resist = 'Acid, Fire' — Resistance while equipped (½ damage of those types). */
const HIT_TIERS = [['Standard Success', 'any hit'], ['Amazing Success', 'Amazing Success or a Critical Hit'], ['Critical Hit', 'a Critical Hit']];
const LOOT_HIT_PAIRS = [['Take Down', 'Sepsis', 'a snapping beast lunges out!'], ['Burned', 'Blood Trail', 'the edge flares white-hot!'], ['Queasy', 'Woozy', 'a wave of nausea rolls off it!'],
  ['Stunned', 'Staggered', 'it rings like a church bell!'], ['Poisoned', 'Blinded', 'it spits a cloud of something foul!'], ['Shocked', 'Stiff Legs', 'it crackles with stray voltage!']];
function onHitText(f) {
  if (!f) return '';
  if (f.k === 'statSwap') return `on a hit, two of the target's Stats swap for ${num(f.hours, 1)} h`;
  if (f.k === 'coinDebuff') { const when = (HIT_TIERS.find(x => x[0] === f.minTier) || HIT_TIERS[0])[1], l = f.list || [];
    return `on ${when}: ${l.length === 2 ? `coin flip, ${l[0]} or ${l[1]}` : l.length === 1 ? l[0] : `one of ${l.join(', ')}`}`; }
  return '';
}
itemSummary = (orig => function (i) { const b = [orig(i)];
  for (const f of (i && i.onHit) || []) b.push('🎲 ' + onHitText(f));
  if (i && i.resist) b.push(`Resist ${listOf(i.resist).map(x => x[0].toUpperCase() + x.slice(1)).join(', ')}`);
  return b.filter(Boolean).join(' · '); })(itemSummary);
// ----- Item Maker -----
imLoad = (orig => function (w) { orig(w); imUI.onHit = JSON.parse(JSON.stringify(w.onHit || [])); imUI.resist = w.resist || ''; })(imLoad);
imSpec = (orig => function (u) { const s = orig(u); if ((u.onHit || []).length && s.slot === 'hand') s.onHit = JSON.parse(JSON.stringify(u.onHit)); if (String(u.resist || '').trim() && s.slot !== 'none') s.resist = String(u.resist).trim(); return s; })(imSpec);
imHTML = (orig => function () {
  imUI.onHit = imUI.onHit || []; const u = imUI, h = orig(), anchor = '<label style="margin-top:8px">Skill bonus while equipped</label>'; if (!h.includes(anchor)) return h;
  const hit = u.slot === 'hand' ? `<label style="margin-top:8px">On a hit (weapon)</label>
    ${u.onHit.length ? `<div class="row chips">${u.onHit.map((f, i) => `<span class="chip">🎲 ${esc(onHitText(f))}${f.text ? ` — “${esc(f.text)}”` : ''}<button data-act="imHitDel" data-id="${i}">✕</button></span>`).join('')}</div>` : ''}
    <div class="row small"><select id="imHitTier">${HIT_TIERS.map(([k, n]) => `<option value="${k}" ${k === 'Amazing Success' ? 'selected' : ''}>${n[0].toUpperCase() + n.slice(1)}</option>`).join('')}</select>
      <input id="imHitList" class="grow" list="imDebuffNames" placeholder="Debuffs, e.g. Take Down, Sepsis (two = coin flip)"><datalist id="imDebuffNames">${Object.keys(DEBUFFS).map(n => `<option value="${esc(n)}">`).join('')}</datalist></div>
    <div class="row small"><input id="imHitText" class="grow" placeholder="Flavor for the log (optional), e.g. a crocodile bursts out of the barrel!"><button class="sm" data-act="imHitAdd">+ 🎲 Random Debuff</button><button class="sm" data-act="imHitSwap">+ 🔀 Stat swap (1 h)</button></div>` : '';
  const res = u.slot !== 'none' ? `<div class="row small" style="margin-top:6px"><label>Resistance while equipped</label><input class="grow" data-im="resist" value="${esc(u.resist || '')}" placeholder="e.g. Acid, Fire (½ damage of those types)"></div>` : '';
  return h.replace(anchor, hit + res + anchor);
})(imHTML);
act = (orig => function (name, id, el) {
  if (name === 'imHitAdd') { const raw = (($('#imHitList') || {}).value || '').split(',').map(x => x.trim()).filter(Boolean), list = [], bad = [];
    for (const r of raw) { const n = Object.keys(DEBUFFS).find(d => low(d) === low(r) || (low(r) === 'prone' && d === 'Take Down')); if (n) list.push(n); else bad.push(r); }
    if (!list.length) return toast(bad.length ? `Not a Debuff: ${bad.join(', ')}.` : 'Type one or more Debuffs (two makes a coin flip).');
    if (bad.length) toast(`Skipped (not a Debuff): ${bad.join(', ')}.`);
    (imUI.onHit = imUI.onHit || []).push({ k: 'coinDebuff', list, minTier: ($('#imHitTier') || {}).value || 'Amazing Success', text: ((($('#imHitText') || {}).value) || '').trim() }); imOpen(); return; }
  if (name === 'imHitSwap') { (imUI.onHit = imUI.onHit || []).push({ k: 'statSwap', hours: 1 }); imOpen(); return; }
  if (name === 'imHitDel') { (imUI.onHit || []).splice(num(id), 1); imOpen(); return; }
  return orig(name, id, el);
})(act);
// ----- random loot: weapons can roll a themed on-hit coin flip (Homebrew item properties) -----
rollLootBox = (orig => function (tierKey, crawler, o = {}) {
  const box = orig(tierKey, crawler, o); if (state.lootHomebrew === false) return box;
  const chance = [0, .08, .12, .18, .25, .3][Math.min(5, tierIdx(tierKey))] || .1;
  for (const it of box.items) { if (!it || it.slot !== 'hand' || !(it.skill || guessWeaponSkill(it.name)) || it.onHit || Math.random() > chance) continue;
    const [a, b, text] = pick(LOOT_HIT_PAIRS), crit = tierIdx(tierKey) < 3;
    it.onHit = [{ k: 'coinDebuff', list: [a, b], minTier: crit ? 'Critical Hit' : 'Amazing Success', text }];
    (it.lines = it.lines || []).push(`Homebrew: ${onHitText(it.onHit[0])}`);
    it.notes = `${it.notes ? it.notes + ' ' : ''}${onHitText(it.onHit[0])[0].toUpperCase() + onHitText(it.onHit[0]).slice(1)}.`; }
  return box;
})(rollLootBox);
