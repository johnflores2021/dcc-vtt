/* ---------- v.0280 (GM request): players can report bugs from their deck; the GM decides what goes in ----------
   • Deck: 🐞 next to ❓ opens a box; the player types what went wrong and sends it to the GM.
   • GM: it lands in a waiting list (the top bar's 🐞 shows a red count). The 🐞 window has a "From players" section at the top:
     ✓ Accept turns it into a regular bug note (tagged with who sent it, with what was going on when it came in); ✕ Reject
     drops it. Nothing reaches GitHub until the GM sends their notes as usual (☁️ Send to GitHub).
   The waiting list stays on the GM's side (it isn't sent to the TV or the decks). */
const bugInbox = () => (state.bugInbox = state.bugInbox || []);
// ----- GM: receive, list, accept / reject -----
handleRequest = (orig => function (m) {
  if (m && m.kind === 'deckBug') {
    const t = deckClaimOK(m), text = String(m.text || '').trim().slice(0, 1000); if (!t || !text) return;
    mutate(() => { bugInbox().push({ id: uid(), at: Date.now(), who: t.name, color: t.color || '#38bdf8', text, ctx: { ...bugContext(), deckTab: String(m.tab || '').slice(0, 30), deckVersion: String(m.version || '').slice(0, 20) } }); });
    toast(`🐞 ${t.name} reported a bug: check your 🐞 notes.`); deckNote(t, '🐞 Sent to the GM. Thanks!'); renderTopbar(); return;
  }
  return orig(m);
})(handleRequest);
playerState = (orig => function () { const s = orig.apply(this, arguments); delete s.bugInbox; return s; })(playerState);
bugOpen = (orig => function () {
  const r = orig.apply(this, arguments), box = bugInbox(), card = document.querySelector('#modal .mdl-card'); if (!card || !box.length) return r;
  const h3 = card.querySelector('h3');
  const sec = `<div class="sec bugInbox" style="margin:0 0 10px"><h3 style="margin:0 0 4px">From players (${box.length})</h3><div class="muted small" style="margin-bottom:4px">Accept adds it to your notes below; nothing goes to GitHub until you send your notes.</div>
    ${box.map(b => `<div class="crRow"><span class="grow"><b style="color:${esc(b.color)}">${esc(b.who)}:</b> ${esc(b.text)}<br><span class="muted small">${esc(new Date(b.at).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }))} · ${esc((b.ctx && b.ctx.mode) || '')}</span></span>
      <button class="sm pri" data-act="bugAccept" data-id="${b.id}">✓ Accept</button><button class="sm warn" data-act="bugReject" data-id="${b.id}">✕ Reject</button></div>`).join('')}</div>`;
  if (h3) h3.insertAdjacentHTML('afterend', sec); else card.insertAdjacentHTML('afterbegin', sec);
  return r;
})(bugOpen);
act = (orig => function (name, id) {
  if (name === 'bugAccept' || name === 'bugReject') {
    const b = bugInbox().find(x => x.id === id); if (!b) return;
    if (name === 'bugAccept') { const r = bugRead(); r.push({ id: uid(), at: b.at, text: `[${b.who}] ${b.text}`, ctx: b.ctx, from: b.who }); if (!bugWrite(r)) return; toast(`🐞 Added ${b.who}'s report to your notes.`); }
    mutate(() => { state.bugInbox = bugInbox().filter(x => x.id !== id); }); bugOpen(); renderTopbar(); return;
  }
  return orig.apply(this, arguments);
})(act);
renderTopbar = (orig => function () { // a red count on 🐞 for reports waiting
  const r = orig.apply(this, arguments); if (IS_PLAYER) return r;
  const b = $('#bugBtn'), n = bugInbox().length; if (!b) return r;
  b.querySelectorAll('.bugIn').forEach(x => x.remove());
  if (n) { b.insertAdjacentHTML('beforeend', `<span class="bugIn" title="${n} from players, waiting for you">${n}</span>`); b.title += ` · ${n} from players waiting`; }
  return r;
})(renderTopbar);
// ----- deck: 🐞 next to ❓ -----
deckHTML = (orig => function () {
  const h = orig.apply(this, arguments); if (!IS_DECK || !dkMe()) return h;
  return h.replace(/(<button class="sm" data-tour="help"[^>]*>❓<\/button>)/, '$1<button class="sm" data-dkbug="1" title="Report a bug to the GM">🐞</button>');
})(deckHTML);
if (IS_DECK) {
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('[data-dkbug],[data-dkbugsend]'); if (!b) return; e.preventDefault();
    if (b.dataset.dkbug) { openModal(`<h3 style="margin-top:0">🐞 Report a bug</h3><div class="small muted" style="margin-bottom:6px">Tell the GM what went wrong. A sentence is plenty.</div>
      <textarea id="dkBugText" rows="3" style="width:100%" placeholder="e.g. My second pistol didn't get its +1"></textarea>
      <div class="row" style="margin-top:6px"><span class="grow"></span><button class="sm" data-close="1">Cancel</button><button class="sm pri" data-dkbugsend="1">Send to the GM</button></div>`);
      setTimeout(() => { const t = $('#dkBugText'); if (t) t.focus(); }, 30); return; }
    const t = $('#dkBugText'), text = ((t && t.value) || '').trim(); if (!text) return toast('Type a few words first.');
    deckSend('deckBug', { text: text.slice(0, 1000), tab: typeof deckTab !== 'undefined' ? deckTab : '', version: APP_VERSION }); closeModal(); toast('🐞 Sent to the GM.');
  });
}
document.head.insertAdjacentHTML('beforeend', `<style>#bugBtn { position: relative } #bugBtn .bugIn { position: absolute; top: -6px; right: -6px; min-width: 16px; height: 16px; padding: 0 4px; border-radius: 9px; background: #ef4444; color: #fff; font: 800 10px/16px Inter, system-ui; text-align: center }</style>`);
