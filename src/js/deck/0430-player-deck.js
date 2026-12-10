/* ----- Player deck: a window per player, on this PC (#deck). Shows one crawler and sends requests to the GM. ----- */
const DECK_KEY = 'dccvtt.deck.claim';
let deckTab = 'combat';
function deckClaim() { try { return sessionStorage.getItem(DECK_KEY) || ''; } catch (e) { return ''; } }
function playerRequest(kind, crawlerId, extra = {}) {
  const msg = { t: 'req', kind, crawlerId, ...extra };
  if (window.NET && window.NET.status === 'on') window.NET.send(msg); // v.0046: online decks talk to the GM only through the room, so nothing arrives twice
  else try { if (chan) chan.postMessage(msg); else if (window.opener) window.opener.postMessage(msg, '*'); } catch (e) {}
  const el = $('#deckToast'); if (el) { el.textContent = '📣 Sent to the GM'; el.classList.add('on'); setTimeout(() => el.classList.remove('on'), 1800); }
}
function handleRequest(m) { // GM side: player decks ask, the GM's app decides
  const t = tok(m.crawlerId); if (!t || t.kind !== 'crawler') return;
  if (m.kind === 'lock') { if (state.combat.active && state.combat.step === 1 && !t.dead && t.dying == null) act('lockToggle', t.id); return; }
  if (m.kind === 'openBox') { if (inSaferoom(t)) mutate(() => openLootBox(t, m.itemId)); else toast(`${t.name} wants to open a loot box, but isn't in a saferoom.`); return; }
  if (m.kind === 'rx') { if (['rxTaunt', 'rxTactics', 'rxClues', 'rxHeal', 'rxFirstAid', 'rxPlay', 'rxCatch', 'rxEvade', 'rxReveal', 'rxFavor', 'rxInterv', 'rxPendInterv'].includes(m.a)) mutate(() => rxDo(m.a, t, m.P || {})); return; }
  if (m.kind === 'ping') { const txt = String(m.text || '').slice(0, 160); mutate(() => log(`📣 ${t.name}: ${txt}`)); toast(`📣 ${t.name}: ${txt}`); }
}
function deckRollHTML(t) { // the player's own open roll (AI Favor / reveal), and chances to help others
  const r = state.roll, c = state.combat, out = []; if (t.dead || t.dying != null) return '';
  if (r && !r.batch && r.crawlerId === t.id && !r.revealed) out.push(`<div class="rxBox"><div class="rxH"><b>🎲 ${esc(r.label)}</b><span class="muted small">d20 ${r.dice.join('/')} → ${r.total}</span></div>
    <div class="row"><button class="sm" data-deck="rx" data-a="rxFavor" data-id="${t.id}" ${t.favor > 0 && !r.rerolled && r.nat !== 1 ? '' : 'disabled'}>★ AI Favor reroll (${t.favor})</button><span class="grow"></span><button class="sm pri" data-deck="rx" data-a="rxReveal" data-id="${t.id}" title="Lock in this roll and see how it went">Commit</button></div></div>`);
  if (r && !r.batch && r.revealed && !r.sealed && r.crawlerId !== t.id && r.kind !== 'stat' && r.tier && !SUCCESS_TIERS.includes(r.tier) && r.tier !== 'Critical Fail' && (!c.active || t.actions > 0)) {
    const who = tok(r.crawlerId); out.push(`<div class="rxBox"><div class="rxH"><b>🤝 Intervene</b><span class="muted small">${esc(who ? who.name : 'An ally')}: ${esc(r.tier)} on ${esc(r.label)}</span></div><div class="row"><span class="muted small grow">Add 1d6 to their roll${c.active ? ' · 1 Action' : ''}</span><button class="sm pri" data-deck="rx" data-a="rxInterv" data-id="${t.id}">+1d6</button></div></div>`);
  }
  if (c.active && c.step === 2 && t.actions > 0) state.pending.forEach((p, pi) => p.targets.forEach((tg, ti) => { const ev = state.evades[`${p.declId}:${tg.id}`];
    if (ev && ev.tier === 'Near Miss' && !tg.applied && tg.id !== t.id) out.push(`<div class="rxBox"><div class="rxH"><b>🤝 Intervene</b><span class="muted small">${esc((tok(tg.id) || {}).name || '?')} nearly Evaded ${esc(p.label)}</span></div><div class="row"><span class="grow"></span><button class="sm pri" data-deck="rx" data-a="rxPendInterv" data-id="${t.id}" data-k="${pi}|${ti}">+1d6 to their Evade</button></div></div>`); }));
  return out.join('');
}
function deckHTML() {
  const crew = state.tokens.filter(t => t.kind === 'crawler'), claim = deckClaim(), t = crew.find(x => x.id === claim);
  if (!t) return `<div class="dk-claim"><div class="g-k">🎭 PLAYER DECK</div><h2 class="g-t">Claim your crawler</h2><div class="muted small" style="margin-bottom:10px">Pick the crawler you're playing. This window follows them and can send requests to the GM.</div>
    ${crew.length ? crew.map(c => { const a = artFor(c); return `<div class="claimRow">${a ? `<span class="dk-pic" style="width:40px;height:40px;background-image:url(${a});background-size:${artZoom(c)}%"></span>` : `<span class="dk-pic ini" style="width:40px;height:40px;background:${esc(c.color)}">${esc(initials(c.name))}</span>`}
      <div class="grow"><b>${esc(c.name)}</b> <span class="muted small">Lvl ${c.level} · ${esc(c.race || 'Human')}${c.dead ? ' · dead' : ''}</span></div><button class="pri" data-deck="claim" data-id="${c.id}">Claim</button></div>`; }).join('') : '<div class="muted">The GM hasn\'t added any crawlers yet.</div>'}</div>`;
  const c = state.combat, n = Math.max(1, t.hbSlots), am = actionsMax(t), safe = inSaferoom(t), a = artFor(t);
  const incoming = c.active && c.step >= 1 ? incomingFor(t).map(x => { const m = tok(x.d.mobId); return `${m ? m.name : x.d.unseen ? 'Something unseen' : 'A mob'}${x.d.attackName ? ' (' + x.d.attackName + ')' : ''}`; }) : [];
  const lockable = c.active && c.step === 1 && !t.dead && t.dying == null, locked = lockable && isLocked(t);
  const pips = Array.from({ length: Math.min(n, 40) }, (_, i) => `<i class="${i < t.hb ? 'on' : ''}" style="${i < t.hb ? `background:${HB_COLORS[hbBand(t.hb, n)]}` : ''}"></i>`).join('');
  const tabs = [['combat', '⚔️ Combat'], ['inspect', '🔍 Inspect'], ['skills', '🛠️ Skills'], ['spells', '🔮 Spells'], ['hot', '⚡ Hotlist'], ['inv', '🎒 Inventory'], ['craft', '🔨 Workshop'], ...((state.shops || []).some(s => s.open) ? [['shop', '🛒 Shop']] : []), ['story', '📜 Story']]; // v.0053: Shop tab while a shop is open
  let body = '';
  if (deckTab === 'combat') {
    const atks = crawlerAttacks(t);
    body = `${lockable ? `<div class="deckCall ${locked ? 'ok' : ''}"><b>${locked ? '✓ Locked in' : 'Step 2: React'}</b><span class="grow">${incoming.length ? `Incoming: ${incoming.map(esc).join(', ')}` : 'Choose your reaction, then lock in.'}</span>${incoming.length && !locked ? `<button data-deck="rx" data-a="rxEvade" data-id="${t.id}" ${t.actions < 1 ? 'disabled' : ''}>🛡️ Evade</button>` : ''}${deckStepBtn(t, locked)}<button class="${locked ? '' : 'pri'}" data-deck="lock">${locked ? 'Unlock' : 'Lock in'}</button></div>` : ''}
      <div class="deckMapBox"><canvas id="deckMap"></canvas></div>${deckRollHTML(t)}${rxHTML(t, true)}
      ${atkTabsHTML(t, true)}${atks.map((k, ki) => !atkInTab(t, k, deckAtkTab) ? '' : `<div class="deckRow"><div class="grow"><b>${esc(k.name)}</b>${k.fromSkill ? ` <span class="tag atk">R${k.rank}</span>` : ''}${k.viaItem ? ` <span class="tag">✨ ${esc(k.from)} · no Mana</span>` : ''}${k.wname ? ` <span class="tag">${esc(k.wname)}</span>` : ''}<div class="muted small">+${num(k.hit)} to hit · ${esc(k.dmg)} ${esc(k.type || '')} · ${rangeLabel(k)}${k.untrained ? ' · untrained (Disadvantage)' : ''}</div></div><button data-deck="ping" data-ki="${ki}" data-text="I attack with ${esc(k.name)}">I attack</button></div>`).join('') || '<div class="muted">No attacks.</div>'}
      <div class="row chips" style="margin-top:8px">${['I move', 'I use an item', 'I attack'].map(x => `<button class="sm" data-deck="ping" data-text="${x}">${x}</button>`).join('')}</div>`;
  } else if (deckTab === 'skills') body = (effectiveSkills(t) || []).map(s => { const d = skillDef(s.name); return `<div class="deckRow"><div class="grow"><b>${esc(s.name)}</b> <span class="tag ${d && d.kind === 'attack' ? 'atk' : 'util'}">R${s.rank}</span>${s.mark ? ' <span class="advPend" title="You used this Skill: it gets a Skill Advancement roll (d20 ≥ Rank → +1 Rank) at the next Advancement check">📈 Advancement roll pending</span>' : ''}${s.from ? ` <span class="muted small">from ${esc(s.from)}</span>` : ''}
      <div class="muted small">${esc(String(d ? d.r1 : '').split('\n').join(' ').slice(0, 120))}</div></div>${d && !d.passive ? `<button class="sm" data-deck="ping" data-text="I use ${esc(s.name)}">Use</button>` : '<span class="muted small">passive</span>'}</div>`; }).join('');
  else if (deckTab === 'spells') body = (effectiveSpells(t) || []).map(s => { const d = spellDef(s.name); return `<div class="deckRow"><div class="grow"><b>${esc(s.name)}</b> <span class="tag spell">R${s.rank}${d && d.mana ? ' · ' + esc(d.mana) + ' MP' : ''}</span>${s.viaItem ? ` <span class="muted small">from ${esc(s.from)} · no Mana · doesn't level up</span>` : ''}${!s.viaItem && ((t.spells || []).find(x => x.name === s.name) || {}).mark ? ' <span class="advPend" title="You used this Spell: it gets a Skill Advancement roll (d20 ≥ Rank → +1 Rank) at the next Advancement check">📈 Advancement roll pending</span>' : ''}<div class="muted small">${esc(String(d ? d.r1 : '').split('\n').join(' ').slice(0, 120))}</div></div><button class="sm" data-deck="ping" data-text="I cast ${esc(s.name)}">Cast</button></div>`; }).join('') || '<div class="muted">No spells.</div>';
  else if (deckTab === 'hot') body = deckHotEditHTML(t); // v.0093
  else if (deckTab === 'inv') body = deckInvHTML(t, safe); // v.0051
  else if (deckTab === 'shop') body = deckShopHTML(t); // v.0053
  else if (deckTab === 'craft') body = deckCraftHTML(t); // v.0054
  else if (deckTab === 'inspect') body = deckInspectHTML(t); // v.0068
  else body = `<div class="story">${esc(t.notes || '').split('\n').map(l => `<div>${l}</div>`).join('')}</div>`;
  return `<div class="deckHead">${a ? `<span class="deckPic" style="background-image:url(${a})"></span>` : `<span class="deckPic ini" style="background:${esc(t.color)}">${esc(initials(t.name))}</span>`}
      <div class="grow"><div class="deckName">${esc(t.name)}</div><div class="muted small">Level ${t.level} ${esc(t.race || 'Human')}${t.cls ? ' ' + esc(t.cls) : ''} · Floor ${F()}${state.hood && state.hood.name ? ' · ' + esc(state.hood.name) : ''}</div></div>
      <button class="sm" data-tour="help" title="Guided tours">❓</button><button class="sm" data-deck="unclaim">Switch crawler</button></div>
    <div class="deckBars"><div class="dk-pips">${pips}</div><div class="row small"><b>HB ${t.hb}/${n}</b>${mpMax(t) ? `<b class="mp">MP ${t.mp}/${mpMax(t)}</b>` : ''}<b class="ap">AP ${c.active ? t.actions : am}/${am}</b><b>★ ${t.favor} AI Favor</b>
      ${t.dead ? '<b class="bad">Dead</b>' : t.dying != null ? `<b class="bad">Dying: ${t.dying} rounds</b>` : ''}${safe ? '<b class="safe">⛺ Saferoom</b>' : ''}</div>
      <div class="row chips">${(t.buffs || []).map(b => `<span class="chip buff" data-tip="b:${esc(b.name)}">${esc(b.name)}</span>`).join('')}${t.debuffs.map(d => `<span class="chip" data-tip="d:${esc(d.name)}">${esc(d.name)}${d.stacks > 1 ? ' ×' + d.stacks : ''}</span>`).join('')}</div></div>
    <div class="tiles"><div class="tile"><span>Evade</span><b>+${statMod(st(t, 'dex')) + gearMod(t, 'evade')}</b></div><div class="tile"><span>DR</span><b>${drOf(t)}</b></div><div class="tile"><span>Move</span><b>${t.move} ft</b></div><div class="tile"><span>${c.active ? 'Round' : 'Mode'}</span><b>${c.active ? (c.round ? rShow() : 'S') : state.mode === 'explore' ? 'Explore' : 'Battle'}</b>${c.active && c.round ? `<i>${STEP_SHORT[c.step]}</i>` : ''}</div></div>
    <div class="subtabs">${tabs.map(([k, l]) => `<button class="${deckTab === k ? 'on' : ''}" data-deck="tab" data-id="${k}">${l}</button>`).join('')}</div>
    <div class="deckBody">${body}</div>
    <div class="row" style="margin-top:10px"><input id="deckMsg" class="grow" placeholder="Tell the GM something…" autocomplete="off"><button data-deck="say">Send</button></div>`;
}
function renderDeck() { if (!IS_DECK) return; const el = $('#deckApp'), a = document.activeElement, keep = a && a.id === 'deckMsg' ? a.value : null; el.innerHTML = deckHTML(); if (keep !== null) { const i = $('#deckMsg'); i.value = keep; i.focus(); } }
function deckClick(e) {
  const b = e.target.closest('[data-deck]'); if (!b || b.disabled) return;
  const k = b.dataset.deck, claim = deckClaim();
  if (k === 'claim') { try { sessionStorage.setItem(DECK_KEY, b.dataset.id); } catch (x) {} deckTab = 'combat'; return renderDeck(); }
  if (k === 'unclaim') { try { sessionStorage.removeItem(DECK_KEY); } catch (x) {} return renderDeck(); }
  if (k === 'tab') { deckTab = b.dataset.id; return renderDeck(); }
  if (k === 'lock') return deckSend('lock', {});
  if (k === 'openBox') return deckSend('openBox', { itemId: b.dataset.id });
  if (k === 'ping') return deckSend('ping', { text: b.dataset.text });
  if (k === 'rx') return deckSend('rx', { a: b.dataset.a, P: rxParams(b) });
  if (k === 'say') { const i = $('#deckMsg'); if (i && i.value.trim()) { deckSend('ping', { text: i.value.trim() }); i.value = ''; } }
}

