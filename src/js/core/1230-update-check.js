/* ---------- v.0110: the app notices when a newer version is published ----------
   GitHub Pages lets browsers reuse their saved copy for ~10 minutes, so a plain refresh right after an update can still load the
   old version. Now, when the app is opened from the web (not from a file), it checks the tiny version.json next to it: on load,
   every 5 minutes, and whenever the tab comes back into view. The check skips every cache (unique address, no-store).
   • GM screen: a banner "Version v.NNNN is out" with ⟳ Update now (it saves first). Nothing reloads by itself mid-game.
   • TV and player decks: they reload themselves to the new version (they get the game back from the GM screen right away). */
const APP_VER_N = v => num(String(v || '').replace(/[^\d]/g, ''), 0);
let updSeen = '';
async function updCheck() {
  if (!/^https?:$/.test(location.protocol)) return;
  try {
    const r = await fetch(new URL('version.json', location.href).pathname + '?t=' + Date.now(), { cache: 'no-store' }); if (!r.ok) return;
    const v = (await r.json()).version; if (!v || APP_VER_N(v) <= APP_VER_N(APP_VERSION) || v === updSeen) return;
    updSeen = v;
    if (new URLSearchParams(location.search).get('v') === v) return; // already tried loading it (the site may still be publishing): don't loop
    if (IS_PLAYER) { updGo(v); return; } // TV + decks: just pick it up
    let el = $('#updBanner'); if (!el) { el = document.createElement('div'); el.id = 'updBanner'; document.body.appendChild(el); }
    el.innerHTML = `⬆️ <b>Version ${esc(v)} is out</b> (you're on ${esc(APP_VERSION)}). <button class="sm pri" data-upd="go">⟳ Update now</button><button class="sm" data-upd="later">Later</button>`;
    el.classList.add('on');
  } catch (e) {}
}
function updGo(v) {
  try { if (typeof save === 'function' && !IS_PLAYER) save(); } catch (e) {}
  const u = new URL(location.href); u.searchParams.set('v', String(v).replace(/[^\w.]/g, '')); location.replace(u.pathname + u.search + u.hash); // a new address skips the stale copy
}
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-upd]'); if (!b) return;
  if (b.dataset.upd === 'go') updGo(updSeen); else { const el = $('#updBanner'); if (el) el.classList.remove('on'); } });
setTimeout(updCheck, 4000); setInterval(updCheck, 5 * 60000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) updCheck(); });
document.head.insertAdjacentHTML('beforeend', `<style>
  #updBanner { position: fixed; left: 50%; bottom: 14px; transform: translateX(-50%); z-index: 9999; display: none; gap: 8px; align-items: center; padding: 8px 12px;
    background: #0f2a1a; border: 1px solid #22c55e; border-radius: 12px; color: #dcfce7; font-size: 13px; box-shadow: 0 6px 24px #0008 }
  #updBanner.on { display: flex } #updBanner button { margin-left: 4px }
</style>`);
