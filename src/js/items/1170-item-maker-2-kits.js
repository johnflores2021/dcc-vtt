/* ---------- v.0083: Item Maker — Skill bonuses, "when used" effects, charges; campaign items and crawler kits ---------- */
function imEnsure() { imUI.skillMods = imUI.skillMods || {}; imUI.fx = imUI.fx || []; imUI.powMax = num(imUI.powMax, 1) || 1; imUI.powPer = imUI.powPer || 'floor'; return imUI; }
imSpec = (orig => function (u) {
  imEnsure(); const s = orig(u), fx = (u.fx || []).map(f => JSON.parse(JSON.stringify(f)));
  s.skillMods = Object.fromEntries(Object.entries(u.skillMods || {}).filter(([, v]) => num(v)));
  if (fx.length) { if (s.consumable) s.use = { kind: 'fx', fx, potion: /potion/i.test(s.name) }; else s.power = { fx, max: u.powPer === 'unlimited' ? 0 : num(u.powMax, 1), per: u.powPer, left: num(u.powMax, 1) }; }
  return s;
})(imSpec);
imDesc = (orig => function (i) {
  const bits = [orig(i)];
  if (i.use && i.use.kind === 'fx') bits.push('use: ' + fxListText(i.use.fx));
  return bits.filter(Boolean).join(' · ');
})(imDesc);
function imFxRow(f, i) {
  const k = f.k, F_ = (fld, v, w = 70, ph = '') => `<input data-imfx="${i}|${fld}" value="${esc(String(v ?? ''))}" style="width:${w}px" placeholder="${ph}">`;
  let body = '';
  if (k === 'heal') body = `${F_('amt', f.amt, 80, '5 or 1d4+F')} Health Bar slots`;
  else if (k === 'mana') body = `${F_('amt', f.amt, 80, 'full or 10')} Mana`;
  else if (k === 'buff') body = `${F_('modsText', f.modsText != null ? f.modsText : modText(f.mods), 150, '+5 Max Mana, +2 Str')} for ${F_('hours', f.hours || '', 46, 'h')} hours or ${F_('rounds', f.rounds || '', 46, 'r')} rounds`;
  else if (k === 'debuff') body = `<select data-imfx="${i}|name"><option value="">Debuff…</option>${Object.keys(DEBUFFS).map(n => `<option ${f.name === n ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>`;
  else if (k === 'spell') body = `<select data-imfx="${i}|spell"><option value="">Spell…</option>${CATALOG.spells.map(d => `<option ${f.spell === d.n ? 'selected' : ''}>${esc(d.n)}</option>`).join('')}</select> Rank ${F_('rank', f.rank || 1, 46)}`;
  else if (k === 'light') body = `${F_('ft', f.ft || 20, 46)} ft for ${F_('hours', f.hours || 1, 46)} hours`;
  else if (k === 'random') body = `<textarea data-imfx="${i}|rowsText" rows="4" style="width:100%" placeholder="One outcome per line: what happens => effect&#10;Sees through walls for an hour&#10;Gut rot => debuff Queasy&#10;Feels invincible => buff +2 Str 1h&#10;Weirdly refreshing => heal 1d4">${esc(f.rowsText != null ? f.rowsText : (f.rows || []).map(r => r.text + (r.fx ? ' => ' + fxLine(r.fx) : '')).join('\n'))}</textarea>`;
  return `<div class="row small" style="align-items:flex-start"><b style="min-width:110px">${(FX_KINDS.find(x => x[0] === k) || ['', k])[1]}</b><span class="grow">${body}</span><button class="sm warn" data-act="imFxDel" data-id="${i}">✕</button></div>`;
}
function fxLine(f) { if (!f) return ''; if (f.k === 'heal') return `heal ${f.amt}`; if (f.k === 'mana') return `mana ${f.amt}`; if (f.k === 'debuff') return `debuff ${f.name}`;
  if (f.k === 'buff') return `buff ${Object.entries(f.mods || {}).map(([k, v]) => `${v > 0 ? '+' : ''}${v} ${k}`).join(', ')}${num(f.hours) ? ` ${f.hours}h` : num(f.rounds) ? ` ${f.rounds}r` : ''}`; if (f.k === 'spell') return `cast ${f.spell} ${f.rank}`; return ''; }
imHTML = (orig => function () {
  const u = imEnsure(); let h = orig();
  const extra = `<label style="margin-top:8px">Skill bonus while equipped</label>
    <div class="row"><select id="imSkB" class="grow"><option value="">Skill…</option>${CATALOG.skills.map(d => `<option>${esc(d.n)}</option>`).join('')}</select><input id="imSkBn" type="number" value="2" style="width:56px"><button class="sm" data-act="imSkAdd">+ Bonus</button></div>
    ${Object.keys(u.skillMods).length ? `<div class="row chips">${Object.entries(u.skillMods).map(([k, v]) => `<span class="chip">${num(v) > 0 ? '+' : ''}${v} ${esc(k)}<button data-act="imSkDel" data-id="${esc(k)}">✕</button></span>`).join('')}</div>` : ''}
    <label style="margin-top:8px">${u.consumable ? 'When used (it\'s used up)' : 'Power: when activated'}</label>
    ${u.fx.map(imFxRow).join('')}
    <div class="row chips">${FX_KINDS.map(([k, n]) => `<button class="sm" data-act="imFxAdd" data-id="${k}">+ ${n}</button>`).join('')}</div>
    ${!u.consumable && u.fx.length ? `<div class="row small"><label>Uses</label><input type="number" min="1" data-impow="powMax" value="${num(u.powMax, 1)}" style="width:56px" ${u.powPer === 'unlimited' ? 'disabled' : ''}><select data-impow="powPer">${[['floor', 'per floor'], ['day', 'per day'], ['once', 'total (never refills)'], ['unlimited', 'unlimited']].map(([v, n]) => `<option value="${v}" ${u.powPer === v ? 'selected' : ''}>${n}</option>`).join('')}</select><span class="muted">Worn gear must be equipped to use it. In combat it's 1 Action.</span></div>` : ''}`;
  h = h.replace('<div class="row" style="margin-top:6px"><label><input type="checkbox" data-im="consumable"', extra + '<div class="row" style="margin-top:6px"><label><input type="checkbox" data-im="consumable"');
  const crew = state.tokens.filter(t => t.kind === 'crawler' && !t.dead);
  h += `<div class="sec" style="margin-top:10px"><h3>Campaign items</h3><div class="muted small" style="margin-bottom:4px">Items made for your game. ✎ loads one into the form.</div>
    ${CAMPAIGN_ITEMS.map((w, i) => `<div class="row small"><span class="grow"><b>${esc(w.name)}</b>${num(w.qty) > 1 ? ` ×${w.qty}` : ''} <span class="muted">${esc(imDesc(w))}</span></span>
      <select data-cigive="${i}"><option value="">Give to…</option>${crew.map(t => `<option value="${t.id}">${esc(t.name)}</option>`).join('')}</select><button class="sm" data-act="ciEdit" data-id="${i}" title="Load into the form">✎</button></div>`).join('')}
    ${Object.keys(CAMPAIGN_KITS).length ? `<div class="row small" style="margin-top:6px"><b class="grow">Crawler kits</b>${Object.entries(CAMPAIGN_KITS).map(([k, kit]) => `<select data-kitgive="${esc(k)}"><option value="">🎒 ${esc(k)}'s gear${kit.gold ? ` + ${kit.gold} gold` : ''} → …</option>${crew.map(t => `<option value="${t.id}" ${low(t.name) === low(k) ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}</select><button class="sm pri" data-act="kitGive" data-id="${esc(k)}">Give</button>`).join('')}</div>` : ''}</div>`;
  return h;
})(imHTML);
function imLoad(w) { imUI = { ...IM_BLANK(), name: w.name, slot: w.slot || 'none', hands: w.shield ? 'shield' : num(w.hands) === 2 ? '2' : '1', accType: w.accType || '', skill: w.skill || '', mods: { ...(w.mods || {}) }, consumable: !!w.consumable, qty: num(w.qty, 1), weight: num(w.weight), notes: w.notes || '',
  grantSkills: (w.grantSkills || []).map(g => ({ ...g })), grantSpells: (w.grantSpells || []).map(g => ({ ...g })), keep: false, skillMods: { ...(w.skillMods || {}) },
  fx: JSON.parse(JSON.stringify((w.use && w.use.kind === 'fx' ? w.use.fx : w.power ? w.power.fx : []) || [])), powMax: w.power ? num(w.power.max, 1) || 1 : 1, powPer: w.power ? w.power.per : 'floor' }; }
function giveSpec(t, w) { const spec = JSON.parse(JSON.stringify(w)); if (spec.power) spec.power.left = num(spec.power.max, 1); return imGive(t, spec, spec.slot !== 'none'); }
act = (orig => function (name, id, el) {
  const u = imEnsure();
  if (name === 'imSkAdd') { const n = ($('#imSkB') || {}).value, v = num(($('#imSkBn') || {}).value); if (!n || !v) return toast('Pick a Skill and a bonus.'); u.skillMods[n] = v; imOpen(); return; }
  if (name === 'imSkDel') { delete u.skillMods[id]; imOpen(); return; }
  if (name === 'imFxAdd') { u.fx.push(id === 'heal' ? { k: 'heal', amt: '5' } : id === 'mana' ? { k: 'mana', amt: 'full' } : id === 'buff' ? { k: 'buff', name: '', mods: {}, hours: 1 } : id === 'light' ? { k: 'light', ft: 20, hours: 1 } : id === 'spell' ? { k: 'spell', spell: '', rank: 1 } : id === 'random' ? { k: 'random', rows: [] } : { k: id, name: '' }); imOpen(); return; }
  if (name === 'imFxDel') { u.fx.splice(num(id), 1); imOpen(); return; }
  if (name === 'imEdit') { const w = (state.itemLib || [])[num(id)]; if (!w) return; imLoad(w); imOpen(); return; }
  if (name === 'ciEdit') { const w = CAMPAIGN_ITEMS[num(id)]; if (!w) return; imLoad(w); imUI.keep = true; imOpen(); return; }
  if (name === 'kitGive') { const sel = [...document.querySelectorAll('#modal [data-kitgive]')].find(x => x.dataset.kitgive === id), t = tok(sel && sel.value), kit = CAMPAIGN_KITS[id];
    if (!t || !kit) return toast('Pick who gets the kit.');
    mutate(() => { for (const [nm, qty] of kit.items) { const w = CAMPAIGN_ITEMS.find(x => x.name === nm); if (w) giveSpec(t, { ...w, qty: qty || w.qty || 1 }); } if (kit.gold) { t.gold = num(t.gold) + num(kit.gold); log(`🪙 ${t.name} gets ${kit.gold} gold.`); } });
    toast(`🎒 ${t.name} has ${id}'s gear.`); setTimeout(imOpen, 0); return; }
  return orig(name, id, el);
})(act);
document.addEventListener('change', e => {
  const el = e.target; if (!el.closest || !el.closest('#modal')) return; const u = imEnsure();
  if (el.dataset.imfx) { const [i, fld] = el.dataset.imfx.split('|'), f = u.fx[num(i)]; if (!f) return;
    if (fld === 'modsText') { f.modsText = el.value; const p = parseFxLine('buff ' + el.value); f.mods = p ? p.mods : {}; }
    else if (fld === 'rowsText') { f.rowsText = el.value; f.rows = el.value.split('\n').map(l => l.trim()).filter(Boolean).map(l => { const [a, b] = l.split('=>'); return { text: (a || '').trim(), fx: b ? parseFxLine(b) : null }; }); }
    else f[fld] = ['hours', 'rounds', 'rank', 'ft'].includes(fld) ? num(el.value) : el.value;
    if (f.k === 'buff' && !f.name) f.name = String(u.name || '').trim();
    setTimeout(imOpen, 0); return; }
  if (el.dataset.impow) { u[el.dataset.impow] = el.dataset.impow === 'powMax' ? Math.max(1, num(el.value, 1)) : el.value; setTimeout(imOpen, 0); return; }
  if (el.dataset.cigive) { const w = CAMPAIGN_ITEMS[num(el.dataset.cigive)], t = tok(el.value); if (!w || !t) return; let ok = true; mutate(() => { ok = giveSpec(t, w); }); if (ok) toast(`🧰 ${t.name} has ${w.name}.`); setTimeout(imOpen, 0); }
});
// ----- items made for this campaign (add more here as we go) -----
const CAMPAIGN_ITEMS = [
  { name: 'Nipple Ring of Protection', slot: 'accessory', notes: 'Once per floor: cast Shield at Rank 5 (no Mana).', mods: {}, power: { fx: [{ k: 'spell', spell: 'Shield', rank: 5 }], max: 1, per: 'floor', left: 1 } },
  { name: 'Wizard Cloak of Int', slot: 'accessory', accType: 'cape', notes: '', mods: { int: 2, str: 1 } },
  { name: 'Mana Potion', slot: 'none', consumable: true, qty: 5, notes: 'Fully restores Mana.', mods: {} },
  { name: 'Healing Potion', slot: 'none', consumable: true, qty: 2, notes: 'Heals 5 Health Bar slots.', mods: {} },
  { name: 'Mana Taco', slot: 'none', consumable: true, qty: 1, notes: '+5 Max Mana for 30 hours.', mods: {}, use: { kind: 'fx', fx: [{ k: 'buff', name: 'Mana Taco', mods: { mp: 5 }, hours: 30 }] } },
  { name: 'Fruitfolk Juice', slot: 'none', consumable: true, qty: 1, notes: 'A random drug effect. (Placeholder table: swap in the real one.)', mods: {},
    use: { kind: 'fx', fx: [{ k: 'random', rows: [
      { text: 'Euphoric and fearless', fx: { k: 'buff', name: 'Fruitfolk High', mods: { cha: 2 }, hours: 1 } },
      { text: 'Jittery fast hands', fx: { k: 'buff', name: 'Fruitfolk Jitters', mods: { dex: 2 }, hours: 1 } },
      { text: 'Hulking rage', fx: { k: 'buff', name: 'Fruitfolk Rage', mods: { str: 2 }, hours: 1 } },
      { text: 'Gut rot', fx: { k: 'debuff', name: 'Queasy' } },
      { text: 'Room spins', fx: { k: 'debuff', name: 'Woozy' } },
      { text: 'Completely shit-faced', fx: { k: 'debuff', name: 'Shit-Faced' } }] }] } },
  { name: 'Sword', slot: 'hand', skill: 'Longsword', hands: 1, notes: '', mods: {} },
  { name: 'Tragus Clamp of the Beard-Faced Liar', slot: 'accessory', notes: '+2 Deception.', mods: {}, skillMods: { Deception: 2 } },
  { name: 'Torches', slot: 'none', consumable: true, qty: 14, notes: 'Bright light 20 ft. Burns about an hour.', mods: {}, use: { kind: 'fx', fx: [{ k: 'light', ft: 20, hours: 1 }] } },
];
const CAMPAIGN_KITS = {
  Cody: { gold: 181, items: [['Nipple Ring of Protection', 1], ['Wizard Cloak of Int', 1], ['Mana Potion', 5], ['Healing Potion', 2], ['Mana Taco', 1], ['Fruitfolk Juice', 1], ['Sword', 1], ['Tragus Clamp of the Beard-Faced Liar', 1], ['Torches', 14]] },
};

