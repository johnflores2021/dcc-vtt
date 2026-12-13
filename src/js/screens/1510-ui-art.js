/* ---------- v.0330: painted art for the last standalone emoji icons (art sheets 2–6) ----------
   • Debuffs: the other 26 book Debuffs (sheets 2 and 3), so every Debuff in the book has art.
   • Potion belt: painted bottles in place of the drawn ones (sheet 6).
   • Statuses: Intimidated, Prone, Wet, Debris Cloud get their own art; any Buff or Debuff still without art shows the
     generic Buff (green arrow) or Debuff (warning sign) picture instead of ✨ / ⚠️ / a keyword emoji.
   • Action bar: Call a Play, Look for Clues, Intervene, pet Command, and heal sources (a heal Spell shows its Spell's art,
     otherwise the crystal ball; a healing item shows the red vial). The same art goes in front of those box titles.
   • Buttons and headings: 🤝 Trade, 🌍 Around you, ✅ End turn, ★ AI Favor tile, 🎒 "still in the pack" on the potion belt.
   • Doors: map markers (closed / open / smashed), their badges (locked, barricaded, held), and the door pop-ups
     (actions, settings, status line), plus the deck's Around you list.
   • Map: items on the ground reuse the weapon Skill art; a loot pile has its own; a heard noise is a cupped ear.
   Art lives in assets/icons/<slug>.png like the Skill icons (1500-icon-art.js). */
const UI_ART = new Set(['ui-buff', 'ui-debuff', 'ui-call-a-play', 'ui-look-for-clues', 'ui-intervene', 'ui-pet-command', 'ui-heal-spell', 'ui-heal-item',
  'ui-ai-favor', 'ui-trade', 'ui-around-you', 'ui-end-turn', 'ui-loot-pile', 'ui-heard-noise', 'ui-door-locked', 'ui-door-thick', 'ui-backpack',
  // sheet 5: doors
  'ui-door-closed', 'ui-door-open', 'ui-door-smashed', 'ui-door-listen', 'ui-door-peek', 'ui-door-quiet', 'ui-door-knock', 'ui-door-hold',
  'ui-door-barricade', 'ui-door-unbar', 'ui-door-breach', 'ui-door-brace']);
['intimidated', 'prone', 'wet', 'debris-cloud',
  // Debuff art sheets 2 and 3 (the rest of the book's Debuffs)
  'sore-as-shit', 'staggered', 'stiff-legs', 'stunned', 'take-down', 'terrified', 'the-taint', 'woozy', 'scorched', 'chilled', 'immobilized-frozen-solid',
  'slowed', 'anchored-rooted', 'frozen-incapacitated', 'concentration-spell-disadvantage', 'forced-knockback-push', 'drenched', 'sprint-dash-suppressed',
  'dazed', 'physical-dr-shred', 'flustered', 'mana-sick', 'mana-leech', 'deafened', 'ringing-ears', 'befuddled'].forEach(s => DEBUFF_ART.add(s));

// ----- potion belt: painted bottles (kind = colour, size = Standard / Good / Supreme) instead of the drawn ones -----
bottleSVG = (orig => function (look) {
  if (!look || !['heal', 'mana', 'cure', 'stat', 'skill', 'other'].includes(look.kind)) return orig.apply(this, arguments);
  const h = look.size === 1 ? 40 : look.size === 2 ? 50 : 60;
  return `<img class="bottle s${look.size} potArt" src="${uiArtSrc(`potion-${look.kind}-${'sml'[look.size - 1] || 's'}`)}" alt="" draggable="false" style="height:${h}px;width:${h}px">`;
})(bottleSVG);
const uiArtSrc = slug => `assets/icons/${slug}.png`;
const uiArtTag = (slug, cls = 'inArt') => `<img class="${cls}" src="${uiArtSrc(slug)}" alt="" draggable="false">`;
const uiArtCache = {};
function uiArtImg(slug) { // a loaded Image for drawing on a canvas, or null until it's ready
  if (!UI_ART.has(slug)) return null;
  let i = uiArtCache[slug]; if (!i) { i = uiArtCache[slug] = new Image(); i.src = uiArtSrc(slug); }
  return i.complete && i.naturalWidth ? i : null;
}
uiArtImg('ui-heard-noise');

// ----- statuses: anything still without art gets the generic Buff / Debuff picture -----
statusGlyph = (orig => function (name, buff) {
  const g = orig.apply(this, arguments);
  return /^<img/.test(g) ? g : `<img class="stArt" src="${uiArtSrc(buff ? 'ui-buff' : 'ui-debuff')}" alt="" draggable="false">`;
})(statusGlyph);

// ----- doors: which picture goes with a door emoji (and the word after it) -----
function doorArtFor(emo, next) {
  const w = String(next || '').toLowerCase();
  switch (emo.replace(/️/g, '')) {
    case '🚪': return /^open/.test(w) ? 'ui-door-open' : 'ui-door-closed';
    case '🪑': return /^clear/.test(w) ? 'ui-door-unbar' : 'ui-door-barricade';
    case '🔒': return 'ui-door-locked';
    case '🧱': return 'ui-door-thick';
    case '🛡': return 'ui-door-hold';
    case '🤫': return 'ui-door-quiet';
    case '👁': return 'ui-door-peek';
    case '👂': return 'ui-door-listen';
    case '✊': return 'ui-door-knock';
    case '💥': return 'ui-door-breach';
    case '🔩': return 'ui-door-brace';
  }
  return null;
}
const DOOR_EMO_RX = /(🚪|🪑|🔒|🧱|🛡️?|🤫|👁️?|👂|✊|💥|🔩)(\s*)(\S*)/g;
// swap door emoji inside an element's text for their pictures (text nodes only, so buttons keep their handlers)
function doorArtText(root) {
  const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), nodes = [];
  while (walk.nextNode()) if (/[🚪🪑🔒🧱🛡🤫👁👂✊💥🔩]/u.test(walk.currentNode.nodeValue)) nodes.push(walk.currentNode);
  for (const n of nodes) {
    const html = esc(n.nodeValue).replace(DOOR_EMO_RX, (m, emo, sp, next) => { const s = doorArtFor(emo, next); return s && UI_ART.has(s) ? uiArtTag(s) + ' ' + next : m; });
    if (html === esc(n.nodeValue)) continue;
    const span = document.createElement('span'); span.className = 'uiArtTxt'; span.innerHTML = html; n.replaceWith(span);
  }
}
doorMarksHTML = (orig => function () {
  return orig.apply(this, arguments).replace(/(<div class="doorMk[^"]*"[^>]*>)([\s\S]*?)<\/div>/g, (all, open, inner) => {
    const big = s => UI_ART.has(s) ? uiArtTag(s, 'doorArt') : null;
    inner = inner.replace(/<span class="doorBadge">([^<]*)<\/span>/, (m, b) => `<span class="doorBadge">${b.replace(/🔒|🪑|🛡️?/g, e => { const s = doorArtFor(e); return UI_ART.has(s) ? uiArtTag(s) : e; })}</span>`);
    inner = inner.replace(/🚪/, () => big('ui-door-closed') || '🚪').replace(/◫/, () => big('ui-door-open') || '◫').replace(/💥/, () => big('ui-door-smashed') || '💥');
    return open + inner + '</div>';
  });
})(doorMarksHTML);

// ----- buttons and headings whose first word is an emoji -----
const LEAD_ART = [
  ['.rxH b', /^\s*🤝\s*(?=Intervene)/u, 'ui-intervene'], ['.rxH b', /^\s*📣\s*/u, 'ui-call-a-play'], ['.rxH b', /^\s*🔎\s*/u, 'ui-look-for-clues'],
  ['.rxH b', /^\s*🐾\s*/u, 'ui-pet-command'], ['button', /^\s*🤝\s*(?=Trade)/u, 'ui-trade'], ['.tradePanel b, .deckCall.trade b', /^\s*🤝\s*/u, 'ui-trade'],
  ['.envMenu .g-h', /^\s*🌍\s*/u, 'ui-around-you'], ['button', /^\s*✅\s*(?=End)/u, 'ui-end-turn'], ['.tile.favTile b', /^\s*★\s*/u, 'ui-ai-favor']
];
function leadArt(el, rx, slug) {
  const n = [...el.childNodes].find(x => x.nodeType === 3 && x.nodeValue.trim()); if (!n || !rx.test(n.nodeValue)) return;
  n.nodeValue = n.nodeValue.replace(rx, ' '); n.before(document.createRange().createContextualFragment(uiArtTag(slug))); el.dataset.art = slug;
}
// the action bar's icon buttons that aren't Skills or Spells
const AB_ART = [[/^call a play$/i, 'ui-call-a-play'], [/^look for clues$/i, 'ui-look-for-clues'], [/^intervene$/i, 'ui-intervene'], [/^command\b/i, 'ui-pet-command']];
const AB_GLYPH = { '🔮': 'ui-heal-spell', '🧪': 'ui-heal-item' };
// items on the ground: the weapon Skill art (same groups as DROP_ICON), a loot pile, anything else stays
const DROP_ART = { '💰': 'ui-loot-pile', '🏹': 'bow', '🔫': 'handgun', '🔨': 'club', '🔱': 'polearm', '🛡️': 'shield-block', '🗡️': 'longsword' };
function uiArtPass(root) {
  root = root || document;
  for (const [sel, rx, slug] of LEAD_ART) root.querySelectorAll(sel + ':not([data-art])').forEach(el => leadArt(el, rx, slug));
  root.querySelectorAll('.abBtn:not(.hasArt)').forEach(b => {
    const ic = b.querySelector('.abI'); if (!ic) return;
    const lab = (b.querySelector('.abL')?.textContent || b.getAttribute('aria-label') || '').trim(), g = ic.textContent.trim();
    const slug = (AB_ART.find(([rx]) => rx.test(lab)) || [])[1] || (AB_GLYPH[g] ? iconArtSlug(lab) || AB_GLYPH[g] : null);
    if (slug) { ic.outerHTML = iconArtImg(slug); b.classList.add('hasArt'); }
  });
  root.querySelectorAll('.beltPack:not([data-art])').forEach(el => { el.dataset.art = 1; el.innerHTML = uiArtTag('ui-backpack'); });
  root.querySelectorAll('.drop:not([data-art])').forEach(el => { const s = DROP_ART[el.textContent.trim()]; el.dataset.art = 1; if (s) el.innerHTML = uiArtTag(s, 'dropArt'); });
  root.querySelectorAll('.sec').forEach(sec => { if ((sec.querySelector('h3') || {}).textContent !== 'On the ground nearby') return;
    sec.querySelectorAll('.row .grow:not([data-art])').forEach(el => { const n = el.firstChild, m = n && n.nodeType === 3 && n.nodeValue.match(/^(\p{Extended_Pictographic}️?)\s*/u);
      el.dataset.art = 1; if (m && DROP_ART[m[1]]) { n.nodeValue = n.nodeValue.slice(m[0].length); el.insertAdjacentHTML('afterbegin', uiArtTag(DROP_ART[m[1]]) + ' '); } }); });
  // door pop-ups (actions, settings, status) and the deck's Around you list
  const md = document.getElementById('modal');
  if (md && md.classList.contains('on') && md.querySelector('[data-dooract], [data-doorset]') && !md.dataset.doorArt) { md.dataset.doorArt = 1; doorArtText(md.querySelector('.mdl-card') || md); }
  if (md && !md.classList.contains('on')) delete md.dataset.doorArt;
  root.querySelectorAll('.envMenu:not([data-door-art])').forEach(el => { el.dataset.doorArt = 1; doorArtText(el); });
}
artButtons = (orig => function (root) { orig.apply(this, arguments); try { uiArtPass(root); } catch (e) { console.warn('ui art', e); } })(artButtons);
document.head.insertAdjacentHTML('beforeend', `<style>
  .doorMk img.doorArt { width: 100%; height: 100%; object-fit: contain; pointer-events: none; filter: drop-shadow(0 1px 2px rgba(0,0,0,.9)) }
  .doorBadge img.inArt { width: 1.1em; height: 1.1em; vertical-align: middle; margin: 0 }
  .drop img.dropArt { width: 100%; height: 100%; object-fit: contain; pointer-events: none; filter: drop-shadow(0 1px 2px rgba(0,0,0,.9)) }
  .beltPack img.inArt { width: 14px; height: 14px; margin: 0; vertical-align: middle }
  .tile.favTile b img.inArt { width: 1.2em; height: 1.2em; vertical-align: -.25em }
  .doorActs img.inArt { width: 1.9em; height: 1.9em; vertical-align: -.65em; margin-right: 3px }
  .beltSlot img.potArt { object-fit: contain; pointer-events: none; filter: drop-shadow(0 2px 2px rgba(0,0,0,.7)) }
</style>`);
