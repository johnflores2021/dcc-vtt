/* ---------- Player decks: real attacks and the Hotlist; the GM can release a claimed crawler ---------- */
const DEV_KEY = 'dccvtt.deck.dev', CLAIM_AT = 'dccvtt.deck.claimAt';
const DEV = (() => { try { let d = sessionStorage.getItem(DEV_KEY); if (!d) { d = uid(); sessionStorage.setItem(DEV_KEY, d); } return d; } catch (e) { return uid(); } })();
let deckTgt = '', claimPing = 0;
const deckTargets = () => { const me = tok(deckClaim()); return state.tokens.filter(m => m.kind === 'mob' && !m.dead && inScene(m) && !m.hidden && (!me || losOK(me, m))); }; // v.0113: only what your crawler can see
function deckCanAct(t) { const c = state.combat; return !t.dead && t.dying == null && (!c.active || (actPhase() && t.actions > 0)); }
function deckAtkHTML(t) { // target picker + the Hotlist, above the attack list
  const ts = deckTargets(); if (!ts.some(m => m.id === deckTgt)) deckTgt = ts.length === 1 ? ts[0].id : '';
  const why = state.combat.active && !actPhase() ? 'Attacks happen in Step 4 (Act).' : state.combat.active && t.actions < 1 ? 'No Actions left this round.' : '';
  const hot = (t.hotbar || []).map((h, i) => [h, i]).filter(([h]) => h);
  return `<div class="deckTgt"><label title="Used by Hotlist spells and skills">🎯 Hotlist target</label><select id="deckTgt"><option value="">${ts.length ? 'Pick a target…' : 'No targets in view'}</option>${ts.map(m => `<option value="${m.id}" ${deckTgt === m.id ? 'selected' : ''}>${esc(m.name)}${m.hb != null ? ` (${m.hb}% HB)` : ''}</option>`).join('')}</select></div>
    ${why ? `<div class="muted small">${why}</div>` : ''}
    ${hot.length ? `<div class="deckHot"><div class="muted small">⚡ Hotlist</div><div class="row chips">${hot.map(([h, i]) => `<button class="sm" data-deck="hot" data-k="${i}" ${deckCanAct(t) ? '' : 'disabled'} title="${h.type === 'spell' ? 'Cast (1 Action)' : h.type === 'skill' ? 'Use the Skill' : 'Use the item (1 Action)'}">${h.type === 'spell' ? '🔮' : h.type === 'skill' ? '🛠️' : '🧪'} ${esc(h.ref && h.type === 'item' ? ((itemOf(t, h.ref) || {}).name || '?') : h.ref)}</button>`).join('')}</div></div>` : ''}`;
}
document.addEventListener('change', e => { if (e.target && e.target.id === 'deckTgt') deckTgt = e.target.value; });
function deckSend(kind, extra) { playerRequest(kind, deckClaim(), { dev: DEV, ...extra }); }
if (IS_DECK) document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-deck]'); if (!b || b.disabled) return;
  const k = b.dataset.deck;
  if (k === 'atk') { const tg = b.dataset.tgt || deckTgt; if (!tg) return toast('Pick a target first.'); deckTgt = tg; deckSend('deckAtk', { k: num(b.dataset.k), target: tg }); }
  if (k === 'hot') deckSend('deckHot', { k: num(b.dataset.k), target: deckTgt });
  if (k === 'claim') { try { sessionStorage.setItem(CLAIM_AT, String(Date.now())); } catch (x) {} playerRequest('claim', b.dataset.id, { dev: DEV }); }
  if (k === 'unclaim') { const c = deckClaim(); if (c) playerRequest('unclaim', c, { dev: DEV }); }
}, true);
renderDeck = (orig => function () {
  const c = deckClaim(), cl = (state.claims || {})[c], rel = num((state.released || {})[c]), at = (() => { try { return num(sessionStorage.getItem(CLAIM_AT)); } catch (e) { return 0; } })();
  if (c && ((cl && cl.dev !== DEV) || (rel && rel > at))) { try { sessionStorage.removeItem(DECK_KEY); } catch (e) {} toast('The GM released your crawler. Pick again.'); }
  else if (c && !cl && Date.now() - claimPing > 5000) { claimPing = Date.now(); playerRequest('claim', c, { dev: DEV }); }
  return orig();
})(renderDeck);
deckHTML = (orig => function () {
  let h = orig(); const c = deckClaim(), mine = state.tokens.find(x => x.id === c && x.kind === 'crawler');
  if (!mine) return h.replace(/<button class="pri" data-deck="claim" data-id="([^"]+)">Claim<\/button>/g, (m, id) => { const cl = (state.claims || {})[id]; return cl && cl.dev !== DEV ? '<span class="tag">In use</span>' : m; });
  const ok = deckCanAct(mine);
  h = h.replace(/<button data-deck="ping" data-ki="(\d+)" data-text="I attack with [^"]*">I attack<\/button>/g, (m0, ki) => `§ATK${ki}§`);
  // v.0118 (bug note): one button per target in range, like the GM's Inspect tab, instead of one Attack button + the dropdown
  const atks = crawlerAttacks(mine), ts = deckTargets();
  h = h.replace(/§ATK(\d+)§/g, (m0, ki) => { const k = +ki, a = atks[k], inR = a ? ts.filter(x => distFt(mine, x) <= num(a.range, 5)) : [];
    return inR.length ? `<span class="tgtBtns">${inR.map(x => `<button class="sm tgtBtn ${ok ? 'pri' : ''}" data-deck="atk" data-k="${k}" data-tgt="${x.id}" ${ok ? '' : 'disabled'} title="Attack ${esc(x.name)} with ${esc(a.name)}">🎯 ${esc(x.name)} <span class="muted">${distFt(mine, x)} ft</span></button>`).join('')}</span>`
      : `<span class="muted small">${ts.length ? 'No one in range' : 'No targets in view'}</span>`; });
  return h.replace('<div class="deckMapBox">', `${state.combat.active || deckTargets().length ? deckAtkHTML(mine) : ''}<div class="deckMapBox">`);
})(deckHTML);
handleRequest = (orig => function (m) {
  const t = tok(m && m.crawlerId);
  if (m && (m.kind === 'claim' || m.kind === 'unclaim')) { if (!t || t.kind !== 'crawler') return;
    const cur = (state.claims || {})[t.id];
    if (m.kind === 'claim') { if (cur && cur.dev === m.dev) { if (m.fbUid && cur.fbUid !== m.fbUid) mutate(() => { cur.fbUid = m.fbUid; }); return; } // v.0052: older claims learn their account if (cur && cur.dev !== m.dev) { toast(`Another deck tried to claim ${t.name}. Release it in Session → Player decks first.`); return; }
      mutate(() => { (state.claims = state.claims || {})[t.id] = { dev: m.dev, at: Date.now(), fbUid: m.fbUid || null }; /* v.0052: the online account that claimed it */ log(`🎭 A player deck claimed ${t.name}.`); }); }
    else if (cur && cur.dev === m.dev) mutate(() => { delete state.claims[t.id]; });
    return; }
  if (m && (m.kind === 'deckAtk' || m.kind === 'deckHot')) {
    if (!t || t.kind !== 'crawler') return; const cl = (state.claims || {})[t.id]; if (cl && m.dev && cl.dev !== m.dev) return;
    if (!deckCanAct(t)) { toast(`${t.name} can't act right now.`); return; }
    const tg = tok(m.target);
    if (m.kind === 'deckAtk') { if (!tg) return; act('inspAttack', t.id, { dataset: { k: String(m.k), tgt: tg.id } }); return; }
    const h = t.hotbar[num(m.k)]; if (!h) return;
    if (h.type === 'skill') { const d = skillDef(h.ref), ai = crawlerAttacks(t).findIndex(a => low(a.name).startsWith(low(h.ref)));
      if (d && d.kind === 'attack' && ai >= 0 && tg) { act('inspAttack', t.id, { dataset: { k: String(ai), tgt: tg.id } }); return; }
      useSkillSlot(t, h.ref); toast(`📣 ${t.name} uses ${h.ref}: set the check up in the side panel.`); return; }
    if (tg) state.sel.target = tg.id;
    mutate(() => { const r = useHotbar(t, num(m.k)); if (r === false) return false; log(`📣 ${t.name} used the Hotlist from their deck.`); });
    return;
  }
  return orig(m);
})(handleRequest);
function claimsHTML() {
  const cs = Object.entries(state.claims || {}).map(([id, c]) => [tok(id), c]).filter(([t]) => t);
  return `<div class="sec"><h3>🎭 Player decks</h3>${cs.length ? cs.map(([t, c]) => `<div class="row"><span class="grow"><b>${esc(t.name)}</b> <span class="muted small">claimed ${Math.max(1, Math.round((Date.now() - c.at) / 60000))} min ago</span></span><button class="sm warn" data-act="claimRelease" data-id="${t.id}">Release</button></div>`).join('')
    : '<div class="muted small">No decks have claimed a crawler. Players open the deck (📱) and pick one; it shows here so you can free it if a phone dies or someone switches seats.</div>'}</div>`;
}
sessionTab = (orig => function () { return claimsHTML() + orig(); })(sessionTab);
function deck2Act(name, id) {
  if (name === 'claimRelease') { mutate(() => { const t = tok(id); if (state.claims) delete state.claims[id]; (state.released = state.released || {})[id] = Date.now(); log(`🎭 GM released ${t ? t.name : 'a crawler'} from its deck.`); }); return true; }
  return false;
}

