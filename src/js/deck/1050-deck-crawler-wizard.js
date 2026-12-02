/* ---------- v.0076: a player can build a new crawler from their deck with the Crawler Creation Wizard; the GM approves it ---------- */
const DK_NEW = 'dccvtt.deck.newReq';
const dkNewReq = () => { try { return sessionStorage.getItem(DK_NEW) || ''; } catch (e) { return ''; } };
deckHTML = (orig => function () {
  const h = orig(); if (dkMe()) return h;
  const rid = dkNewReq(), done = rid && (state.crawlerDone || {})[rid];
  const wait = rid && !done ? '<div class="deckCall"><b>⏳ Sent</b><span class="grow">Your new crawler is waiting for the GM to approve it. It shows up here when they do.</span></div>' : '';
  const no = done === 'declined' ? '<div class="deckCall"><b>✕ Declined</b><span class="grow">The GM declined that crawler. Talk to them, then try again.</span></div>' : '';
  return h.replace('<h2 class="g-t">Claim your crawler</h2>', `<h2 class="g-t">Claim your crawler</h2>${wait}${no}<div class="row" style="margin:4px 0 12px"><button class="pri" data-dkwiz="1" ${wait ? 'disabled' : ''}>✨ Create a new crawler</button><span class="muted small grow">Build one with the Crawler Creation Wizard. The GM approves it.</span></div>`);
})(deckHTML);
if (IS_DECK) {
  document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-dkwiz]'); if (!b || b.disabled) return; act('wizOpen'); });
  act = (orig => function (name, id, el) {
    if (name !== 'wizCreate' || !wiz) return orig(name, id, el);
    const probs = wizProblems(); if (probs.length) { toast(probs[0]); return; }
    const rid = uid(); try { sessionStorage.setItem(DK_NEW, rid); } catch (x) {}
    playerRequest('deckNewCrawler', '', { dev: DEV, rid, W: JSON.parse(JSON.stringify(wiz)) });
    closeModal(); wiz = null; gmTool = null; renderDeck();
  })(act);
  renderDeck = (orig => function () { // once the GM approves, this deck claims the new crawler
    const rid = dkNewReq(), done = rid && (state.crawlerDone || {})[rid];
    if (done && done !== 'declined' && !deckClaim() && tok(done)) { try { sessionStorage.setItem(DECK_KEY, done); sessionStorage.setItem(CLAIM_AT, String(Date.now())); sessionStorage.removeItem(DK_NEW); } catch (e) {} deckTab = 'combat'; }
    return orig();
  })(renderDeck);
}
// GM side: the request waits in a list; the GM approves (the crawler is built exactly as the GM's own wizard builds it) or declines
function crawlerReqOK(m) { const W = m && m.W; return !!(W && typeof W === 'object' && typeof W.name === 'string' && W.stats && Array.isArray(W.bg) && W.combat && m.rid && m.dev); }
function crawlerReqHTML(q) {
  const W = q.W, bgs = (W.bg || []).flatMap(b => (b && b.picks) || []), stats = ['str', 'int', 'con', 'dex', 'cha'].map(k => `${k[0].toUpperCase() + k.slice(1)} ${num((W.stats || {})[k])}`).join(' · ');
  return `<div class="sec"><div class="row"><b class="grow">✨ ${esc(W.name)}</b><span class="tag">Level ${Math.max(1, num(W.level, 1))}</span></div>
    <div class="muted small">${esc(stats)}<br>Combat: ${esc(W.combat.kind === 'spell' ? 'Spell' : W.combat.kind === 'weapon' ? 'Weapon' : 'Hand to hand')}: ${esc(W.combat.choice || '')}${bgs.length ? `<br>Background Skills: ${bgs.map(esc).join(', ')}` : ''}</div>
    <div class="row" style="margin-top:6px"><button class="sm pri" data-act="crwApprove" data-id="${esc(q.rid)}">Add to the game</button><button class="sm warn" data-act="crwDecline" data-id="${esc(q.rid)}">Decline</button></div></div>`;
}
function crawlerReqsModal() {
  const L = state.crawlerReqs || []; if (!L.length) return closeModal();
  openModal(`<h3 style="margin-top:0">🎭 New crawlers from player decks</h3><div class="muted small" style="margin-bottom:8px">Built with the Crawler Creation Wizard. Approving adds them to the map and hands them to that player's deck.</div>${L.map(crawlerReqHTML).join('')}`);
}
handleRequest = (orig => function (m) {
  if (m && m.kind === 'deckNewCrawler') {
    if (!crawlerReqOK(m)) return;
    const L = state.crawlerReqs = state.crawlerReqs || []; if (L.some(q => q.rid === m.rid)) return;
    if (L.length >= 8) L.shift();
    mutate(() => { L.push({ rid: String(m.rid), dev: m.dev, fbUid: m.fbUid || null, W: m.W, at: Date.now() }); log(`🎭 A player deck built a new crawler: ${String(m.W.name).slice(0, 40)}. Approve it in Session.`); });
    toast(`🎭 New crawler from a player deck: ${String(m.W.name).slice(0, 40)}`);
    if (!$('#modal.on')) crawlerReqsModal();
    return;
  }
  return orig(m);
})(handleRequest);
act = (orig => function (name, id, el) {
  if (name === 'crwOpen') { crawlerReqsModal(); return; }
  if (name !== 'crwApprove' && name !== 'crwDecline') return orig(name, id, el);
  const L = state.crawlerReqs || [], q = L.find(x => x.rid === id); if (!q) return crawlerReqsModal();
  if (name === 'crwDecline') { mutate(() => { state.crawlerReqs = L.filter(x => x !== q); (state.crawlerDone = state.crawlerDone || {})[q.rid] = 'declined'; log(`🎭 Declined the new crawler ${q.W.name}.`); }); return crawlerReqsModal(); }
  const was = wiz; wiz = q.W; const probs = wizProblems(); wiz = was;
  if (probs.length) { toast(`Can't add ${q.W.name}: ${probs[0]}`); return; }
  let made = null;
  mutate(() => {
    const W = q.W, t = tokenDefaults('crawler'), p = viewCenterCell(); Object.assign(t, { name: String(W.name).trim().slice(0, 60), color: W.color || '#2f6fd6', x: p.x, y: p.y });
    buildCrawler(t, W); if (num(W.level, 1) > 1) levelUpTo(t, clamp(num(W.level, 1), 1, 30), W.combat.kind === 'spell' ? 'caster' : 'auto', combatSkillsOf(W.combat));
    t.actions = state.combat.active ? actionsMax(t) : 0; state.tokens.push(t); made = t;
    (state.claims = state.claims || {})[t.id] = { dev: q.dev, at: Date.now(), fbUid: q.fbUid || null };
    (state.crawlerDone = state.crawlerDone || {})[q.rid] = t.id; state.crawlerReqs = L.filter(x => x !== q);
    log(`New crawler: ${t.name} (built on a player deck, Level ${t.level} Human). Their deck now plays them.`);
  });
  if (made) celebrate('NEW CRAWLER', [made.name, 'Welcome to the dungeon'], '#22d3ee');
  crawlerReqsModal();
})(act);
sessionTab = (orig => function () {
  const L = state.crawlerReqs || [];
  return (L.length ? `<div class="sec" style="border-color:#22d3ee"><div class="row"><b class="grow">🎭 ${L.length} new crawler${L.length > 1 ? 's' : ''} waiting for you</b><button class="sm pri" data-act="crwOpen">Review</button></div></div>` : '') + orig();
})(sessionTab);
playerState = (orig => function () { const s = orig(); delete s.crawlerReqs; return s; })(playerState);

