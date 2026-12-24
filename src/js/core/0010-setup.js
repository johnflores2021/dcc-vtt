/* =====================================================================
   DCC VTT — Combat Core (rules: DCC RPG Core Rulebook)
   Open normally = GM window. Same file with #player = Player window.
   Rule references (p. N) point to the Core Rulebook's printed pages.
   ===================================================================== */
'use strict';

/* ---------- v.0564 (GM: "a huge pivot … a fully playable experience that could be done by 1 person"): 🎮 the game ----------
   play/ (index.html#play) is the game: a player's screen with a hidden game master behind it, a second copy of this app in an
   unseen frame (#engine-ID) that holds the real state, enforces the rules and runs the Mobs, exactly as the GM screen does for a
   deck. So everything that works at the table works in the game, and players still only ever get playerState().
   The game keeps its own saves (every key starts with "dccgame.") and its own channel, so it can never touch a table's campaign. */
const GAME_AT = /^#(play|engine)(?:-(\w+))?$/.exec(location.hash), GAME = GAME_AT ? GAME_AT[1] : ''; // '' = the tabletop app, 'play' = the player's screen, 'engine' = the hidden game master
const GAME_ID = !GAME ? '' : GAME_AT[2] || (() => { let i = ''; try { i = sessionStorage.getItem('dccgame.id') || ''; if (!i) sessionStorage.setItem('dccgame.id', i = Math.random().toString(36).slice(2, 10)); } catch (e) { i = 'solo'; } return i; })();
const localStorage = !GAME ? window.localStorage : { getItem: k => window.localStorage.getItem('dccgame.' + k), setItem: (k, v) => window.localStorage.setItem('dccgame.' + k, v), removeItem: k => window.localStorage.removeItem('dccgame.' + k), key: i => { const k = Object.keys(window.localStorage).filter(x => x.startsWith('dccgame.'))[i]; return k ? k.slice(8) : null; }, get length() { return Object.keys(window.localStorage).filter(x => x.startsWith('dccgame.')).length; } };
if (GAME) try { localStorage.setItem('dccTourSeen_deck', '1'); localStorage.setItem('dccTourSeen_gm', '1'); } catch (e) {} // no tabletop tours in the game
const IS_DECK = location.hash === '#deck' || GAME === 'play';
const IS_PLAYER = location.hash === '#player' || IS_DECK; // the TV window and player decks only ever see what players may see
const $ = s => document.querySelector(s);
const uid = () => Math.random().toString(36).slice(2, 9);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num = (v, d = 0) => { const n = Number(v); return isFinite(n) ? n : d; };
const KEY_STATE = 'dccvtt.core.v2.state', KEY_MAP = 'dccvtt.core.v2.map', KEY_ART = 'dccvtt.core.v2.art';
let tokenArt = {};   // { slug: dataURL } — token pictures, matched to tokens by name
// Built-in art (Floor 1 creatures) ships inside this file. Those pictures keep their painted frame: the frame shows in portraits, and map discs zoom past it.
let DEFAULT_ART = {}; try { DEFAULT_ART = JSON.parse(document.getElementById('defaultArt').textContent) || {}; } catch (e) {}
let artCrop = {};    // slug -> share of the picture inside its frame (built-in art only)
let artOwn = new Set(), artRemoved = new Set(); // built-in names the GM replaced with their own picture / removed
const artSlug = n => String(n || '').toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
const artCompact = k => String(k).replace(/_/g, '').replace(/s$/, '');
function recomputeArtCrop() { artCrop = {}; for (const [k, d] of Object.entries(DEFAULT_ART)) if (tokenArt[k] === d.u) artCrop[k] = d.c; }
function artKeyFor(t) { // explicit pick, else the token's name, else its name without a trailing number, plural s or title after a comma
  if (!t || t.art === 'none') return null;
  if (t.art && tokenArt[t.art]) return t.art;
  const base = artSlug(t.name), bare = base.replace(/_\d+$/, ''), head = artSlug(String(t.name || '').split(',')[0]).replace(/_\d+$/, '');
  for (const k of [base, bare, bare.replace(/s$/, ''), 'the_' + bare, head, head.replace(/s$/, '')]) if (k && tokenArt[k]) return k;
  if (t.kind === 'crawler') { const first = artSlug(String(t.name || '').split(/\s+/)[0]); if (first && tokenArt[first] && !/^rc_/.test(first)) return first; }
  const want = new Set([artCompact(bare), artCompact(head)]);
  return Object.keys(tokenArt).find(k => want.has(artCompact(k))) || null;
}
// v.0086: the art match is remembered per token name until the set of pictures changes (it was searched on every redraw)
let artKeyMemo = { src: null, n: -1, m: new Map() };
artKeyFor = (orig => function (t) {
  if (!t) return orig(t);
  const n = Object.keys(tokenArt).length; if (artKeyMemo.src !== tokenArt || artKeyMemo.n !== n) artKeyMemo = { src: tokenArt, n, m: new Map() };
  const k = `${t.art || ''}|${t.kind}|${t.name}`; if (artKeyMemo.m.has(k)) return artKeyMemo.m.get(k);
  const r = orig(t); artKeyMemo.m.set(k, r); return r;
})(artKeyFor);
const artBlobs = new Map(); // big data: URLs → short blob: URLs, made once per picture (rebuilding/comparing 100 KB strings on every redraw was the main cost)
function artURL(u) {
  if (!u || typeof u !== 'string' || !u.startsWith('data:')) return u;
  let b = artBlobs.get(u); if (b) return b;
  try { const i = u.indexOf(','), head = u.slice(5, i), mime = head.split(';')[0] || 'image/png', bin = /;base64/.test(head) ? atob(u.slice(i + 1)) : decodeURIComponent(u.slice(i + 1)), n = bin.length, a = new Uint8Array(n);
    for (let j = 0; j < n; j++) a[j] = bin.charCodeAt(j); b = URL.createObjectURL(new Blob([a], { type: mime })); } catch (e) { b = u; }
  artBlobs.set(u, b); return b;
}
function artFor(t) { const k = artKeyFor(t); return k ? artURL(tokenArt[k]) : null; }
const artZoomKey = k => k && artCrop[k] ? Math.round(100 / artCrop[k]) : 100;
const artZoom = t => artZoomKey(artKeyFor(t));
function loadArt() {
  let saved = {}; try { saved = JSON.parse(localStorage.getItem(KEY_ART) || '{}') || {}; } catch (e) {}
  try { artOwn = new Set(JSON.parse(localStorage.getItem(KEY_ART + '.own') || '[]')); artRemoved = new Set(JSON.parse(localStorage.getItem(KEY_ART + '.removed') || '[]')); } catch (e) {}
  tokenArt = {};
  for (const [k, v] of Object.entries(saved)) if (!DEFAULT_ART[k] || artOwn.has(k)) tokenArt[k] = v; // older copies of built-in art give way to the new built-in pictures
  for (const [k, d] of Object.entries(DEFAULT_ART)) if (!artRemoved.has(k) && !artOwn.has(k)) tokenArt[k] = d.u;
  recomputeArtCrop();
}
function saveArt() {
  recomputeArtCrop();
  const mine = Object.fromEntries(Object.entries(tokenArt).filter(([k, v]) => !(DEFAULT_ART[k] && DEFAULT_ART[k].u === v)));
  try { localStorage.setItem(KEY_ART, JSON.stringify(mine)); localStorage.setItem(KEY_ART + '.own', JSON.stringify([...artOwn])); localStorage.setItem(KEY_ART + '.removed', JSON.stringify([...artRemoved])); }
  catch (e) { toast('Token art is too big to save in this browser.'); }
  broadcast({ t: 'art', art: tokenArt });
}
function portraitHTML(t) { // big picture at the top of the Inspect panel
  const k = artKeyFor(t); if (!k) return '';
  return `<div class="portrait ${artCrop[k] ? 'framed' : ''}" style="background-image:url(${artURL(tokenArt[k])})" role="img" aria-label="${esc(t.name)}"></div>`;
}

