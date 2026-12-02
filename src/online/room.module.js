/* ---------- v.0046: online play over Firebase Realtime Database ----------
   The GM's browser stays the authority. It uploads only playerState() (the filtered view) and the map/art, and reads
   player requests. Players read the view and push requests. Firebase loads only when a room is opened or joined,
   so the app still works offline. Layout: rooms/{CODE}/{gm, created, view, assets/{map,art,propart}, members/{uid}, intents/{id}} */
const FB = 'https://www.gstatic.com/firebasejs/12.0.0/';
const firebaseConfig = {
  apiKey: 'AIzaSyB1upEjxXgUWH6TgsTahmqv9yCW8GNnOSQ',
  authDomain: 'dccvtt-60fee.firebaseapp.com',
  databaseURL: 'https://dccvtt-60fee-default-rtdb.firebaseio.com',
  projectId: 'dccvtt-60fee',
  storageBucket: 'dccvtt-60fee.firebasestorage.app',
  messagingSenderId: '1060319120542',
  appId: '1:1060319120542:web:abdf16ca2d726c6ae6ff8f'
};
const ROOM_KEY = 'dccvtt.net.room', CHUNK = 900000, CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const ASSET_MSG = { map: m => m.img, art: m => m.art, propart: m => m.art };
let D = null, db = null, me = null, offs = [], viewTimer = 0, pendingView = null, lastView = '';
const sentAsset = {};
const NET = window.NET = { status: 'off', code: '', err: '', players: 0, host, stop, send, out };

const R = p => D.ref(db, `rooms/${NET.code}/${p}`);
function setStatus(status, err = '') {
  Object.assign(NET, { status, err });
  if (IS_PLAYER) badge(); else try { renderSide(); } catch (e) {}
}
function friendly(e) {
  const s = String(e && (e.code || e.message) || e);
  if (/PERMISSION_DENIED|permission/i.test(s)) return 'The database refused access. Check that the security rules from firebase.rules.json are published.';
  if (/configuration-not-found/i.test(s)) return 'Firebase Authentication isn\'t set up yet. In the console: Authentication → Get started → Anonymous → Enable.';
  if (/admin-restricted|operation-not-allowed/i.test(s)) return 'Anonymous sign-in is turned off. Enable it under Authentication → Sign-in method.';
  if (/network|Failed to fetch|import/i.test(s)) return 'Couldn\'t reach Firebase. Check the internet connection.';
  return s;
}
async function boot() {
  if (D) return;
  const [A, U, DB] = await Promise.all([import(FB + 'firebase-app.js'), import(FB + 'firebase-auth.js'), import(FB + 'firebase-database.js')]);
  const app = A.initializeApp(firebaseConfig);
  me = (await U.signInAnonymously(U.getAuth(app))).user.uid; // the same browser keeps the same id, so a GM can reload and keep the room
  db = DB.getDatabase(app); D = DB;
}
function newCode() { const a = crypto.getRandomValues(new Uint32Array(6)); return Array.from(a, n => CODE_CHARS[n % CODE_CHARS.length]).join(''); }
function clearListeners() { offs.forEach(f => { try { f(); } catch (e) {} }); offs = []; }

/* ----- GM ----- */
async function host(resume) {
  if (IS_PLAYER || NET.status === 'on' || NET.status === 'connecting') return;
  setStatus('connecting');
  try {
    await boot();
    let code = '';
    if (resume) { NET.code = resume; try { if ((await D.get(R('gm'))).val() === me) code = resume; } catch (e) {} }
    for (let i = 0; i < 5 && !code; i++) { NET.code = newCode(); try { await D.set(R('gm'), me); code = NET.code; } catch (e) { if (i === 4) throw e; } }
    NET.code = code;
    await D.update(D.ref(db, `rooms/${code}`), { created: D.serverTimestamp(), intents: null });
    try { localStorage.setItem(ROOM_KEY, code); } catch (e) {}
    offs.push(D.onChildAdded(R('intents'), snap => { // player requests: the GM's own rules decide, as with local decks
      const v = snap.val(); D.remove(snap.ref).catch(() => {});
      try { const m = JSON.parse(v.msg); if (m && m.t === 'req') { m.fbUid = v.uid; handleRequest(m); } } catch (e) {} // v.0052: the rules guarantee uid is the sender's own account
    }));
    offs.push(D.onValue(R('members'), snap => { NET.players = snap.size; try { renderSide(); } catch (e) {} }));
    for (const k in sentAsset) delete sentAsset[k];
    lastView = ''; lastOwners = ''; for (const k in lastBag) delete lastBag[k]; setStatus('on'); sendAll();
    toast(`Online room ${code} is open`);
  } catch (e) { clearListeners(); NET.code = ''; setStatus('error', friendly(e)); }
}
async function stop() {
  clearListeners(); clearTimeout(viewTimer);
  const code = NET.code; NET.code = ''; NET.players = 0;
  try { localStorage.removeItem(ROOM_KEY); } catch (e) {}
  if (code && D) try { await D.remove(D.ref(db, `rooms/${code}`)); } catch (e) {}
  setStatus('off'); toast('Online room closed');
}
function out(msg) { // called by broadcast() with what local player windows get
  if (NET.status !== 'on' || !msg) return;
  if (msg.t === 'state') { pendingView = msg.state; if (!viewTimer) viewTimer = setTimeout(flushView, 120); return; }
  if (ASSET_MSG[msg.t]) putAsset(msg.t, ASSET_MSG[msg.t](msg));
}
function flushView() { // coalesce bursts of commits into one upload; skip if nothing changed
  viewTimer = 0; if (NET.status !== 'on' || !pendingView) return;
  const view = pendingView; pendingView = null;
  /* v.0052: private inventories. The shared view keeps only equipped items; each crawler's full bag goes to bags/{id},
     which only the account that claimed that crawler can read (owners/{id}, written from state.claims). */
  const bags = {};
  for (const t of view.tokens || []) if (t.kind === 'crawler' && Array.isArray(t.inventory)) {
    const eq = new Set(equippedIds(t)); bags[t.id] = JSON.stringify({ inventory: t.inventory, potions: t.potions || null });
    t.inventory = t.inventory.filter(i => eq.has(i.id)); delete t.potions;
  }
  for (const k in view.claims || {}) view.claims[k] = { dev: view.claims[k].dev, at: view.claims[k].at };
  const json = JSON.stringify(view);
  if (json !== lastView) { lastView = json; D.set(R('view'), { json, at: D.serverTimestamp() }).catch(e => setStatus('error', friendly(e))); }
  const owners = {}; for (const [id, c] of Object.entries(state.claims || {})) if (c && c.fbUid) owners[id] = c.fbUid;
  const oj = JSON.stringify(owners); if (oj !== lastOwners) { lastOwners = oj; D.set(R('owners'), owners).catch(() => { lastOwners = ''; }); }
  for (const [id, b] of Object.entries(bags)) if (lastBag[id] !== b) { lastBag[id] = b; D.set(R(`bags/${id}`), { json: b }).catch(() => { delete lastBag[id]; }); }
}
let lastOwners = '';
const lastBag = {};
function putAsset(name, val) { // maps and art are big: sent only when they change, in pieces under the database's string limit
  const json = JSON.stringify(val ?? null), sig = json.length + ':' + json.slice(0, 64) + json.slice(-64);
  if (sentAsset[name] === sig) return; sentAsset[name] = sig;
  const parts = []; for (let i = 0; i < json.length; i += CHUNK) parts.push(json.slice(i, i + CHUNK));
  D.set(R(`assets/${name}`), { sig, parts: parts.length ? parts : ['null'] }).catch(e => { delete sentAsset[name]; setStatus('error', friendly(e)); });
}

/* ----- Players (deck or TV) ----- */
async function join(code) {
  NET.code = code; setStatus('connecting');
  try {
    await boot();
    await D.set(R(`members/${me}`), true);
    D.onDisconnect(R(`members/${me}`)).remove();
    offs.push(D.onValue(R('view'), snap => { const v = snap.val(); if (v && v.json) { handleMsg({ t: 'state', state: JSON.parse(v.json) }); bagSync(); } }));
    for (const name of Object.keys(ASSET_MSG)) offs.push(D.onValue(R(`assets/${name}`), snap => {
      const v = snap.val(); if (!v || !v.parts) return;
      const val = JSON.parse(v.parts.join(''));
      handleMsg(name === 'map' ? { t: 'map', img: val } : { t: name, art: val || {} });
    }));
    const closed = () => { clearListeners(); setStatus('error', 'The GM closed this room.'); };
    offs.push(D.onValue(R('gm'), snap => { if (!snap.exists()) closed(); }, closed)); // a deleted room also cancels our read access
    setStatus('on');
  } catch (e) { clearListeners(); setStatus('error', /PERMISSION_DENIED|permission/i.test(String(e && (e.code || e.message))) ? `Room ${code} doesn't exist. Check the code with your GM.` : friendly(e)); }
}
/* v.0052: a player deck reads its own crawler's private bag (Inventory) and lays it over the shared view */
let bagId = '', bagOff = null, bagData = null, bagRetry = 0;
function applyBag() {
  if (!bagData || !bagId) return; const t = tok(bagId); if (!t) return;
  t.inventory = (bagData.inventory || []).map(normItem); t.potions = bagData.potions || undefined;
}
function bagSync() {
  if (!IS_DECK || NET.status !== 'on') return;
  const c = deckClaim(), mine = c && (state.claims || {})[c] && state.claims[c].dev === DEV ? c : '';
  if (mine !== bagId) { if (bagOff) { try { bagOff(); } catch (e) {} } bagOff = null; bagData = null; bagId = mine;
    if (mine) bagOff = D.onValue(R(`bags/${mine}`), snap => { const v = snap.val(); bagData = v && v.json ? JSON.parse(v.json) : null; applyBag(); renderHud(); renderDeck(); },
      () => { bagOff = null; bagId = ''; clearTimeout(bagRetry); bagRetry = setTimeout(() => { playerRequest('claim', mine, { dev: DEV }); bagSync(); }, 3000); }); } // not readable yet: remind the GM of the claim, then try again
  else applyBag(), renderDeck();
}
function send(msg) {
  if (NET.status !== 'on') return;
  D.push(R('intents'), { uid: me, msg: JSON.stringify(msg), at: D.serverTimestamp() }).catch(e => { // a refused request almost always means the room was just closed
    clearListeners(); setStatus('error', /PERMISSION_DENIED|permission/i.test(String(e && (e.code || e.message))) ? 'The GM closed this room.' : friendly(e)); });
}
function badge() {
  let el = document.getElementById('netBadge');
  if (!el) { el = document.createElement('div'); el.id = 'netBadge'; el.style.cssText = 'position:fixed;left:10px;bottom:10px;z-index:9999;padding:5px 10px;border-radius:8px;font:600 12px Inter,sans-serif;background:#1c1b2bE6;border:1px solid #37355a;color:#ece9f5;pointer-events:none'; document.body.appendChild(el); }
  const s = NET.status; el.style.borderColor = s === 'on' ? '#22c55e' : s === 'error' ? '#f87171' : '#37355a';
  const narrow = innerWidth < 600; // on phones the badge stays small so it doesn't cover the deck's buttons
  el.textContent = s === 'on' ? (narrow ? `🌐 ${NET.code}` : `🌐 Online · room ${NET.code}`) : s === 'connecting' ? `🌐 Joining room ${NET.code}…` : s === 'error' ? `⚠ ${NET.err}` : '';
  el.style.display = el.textContent ? '' : 'none';
  el.style.maxWidth = narrow ? 'calc(100vw - 20px)' : '';
  document.body.style.paddingBottom = el.textContent && IS_DECK ? '44px' : ''; // room to scroll the last row clear of the badge
}

const urlRoom = (new URLSearchParams(location.search).get('room') || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
if (IS_PLAYER) { if (urlRoom) join(urlRoom); }
else { let saved = ''; try { saved = localStorage.getItem(ROOM_KEY) || ''; } catch (e) {} if (saved) host(saved); else setStatus('off'); }
