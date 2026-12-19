/* ---------- v.0331: emoji in any text become painted pictures (menus pass, phase 2) ----------
   One swap engine for the whole screen: every emoji listed in EMOJI_ART that shows up in visible text (menus, buttons, logs,
   toasts, pop-ups, tours, the deck, the TV) is replaced by its picture, sized to the text around it. Each picture covers every
   use of that emoji at once, so new art sheets only add lines here.
   • Runs after the icon art passes in 1500 / 1510, so a door's 🛡 still shows the door picture, a Skill button keeps its own art.
   • Leaves alone: form fields, drop-down options (they can't hold pictures), SVG text, anything inside [data-noemo].
   • Hover tooltips can't hold pictures, so they keep their emoji for now (phase 2 step 2 removes them).
   Art lives in assets/icons/<slug>.png. */
const EMOJI_ART = {
  // reused from earlier art (same meaning)
  '🏹': 'bow', '🔫': 'handgun', '🥷': 'stealth', '🗡': 'dagger', '🛡': 'shield-block', '⚡': 'lightning-bolt', '🌑': 'hide-in-shadows',
  '⚓': 'leyline-anchor', '🩹': 'first-aid', '🚪': 'ui-door-closed', '🔒': 'ui-door-locked', '🪑': 'ui-door-barricade', '👂': 'ui-heard-noise',
  '🔮': 'ui-heal-spell', '💣': 'ui-explosive', '🎒': 'ui-backpack', '🤝': 'ui-trade', '📣': 'ui-call-a-play', '🐾': 'ui-pet-command',
  '⚠': 'ui-debuff', '💰': 'ui-loot-pile', '🧭': 'ui-around-you', '🔎': 'ui-look-for-clues', '🔍': 'ui-look-for-clues', '★': 'ui-ai-favor',
  '✅': 'ui-end-turn', '💡': 'ui-torch-orb',
  // v.0332: emoji sheet 7 (the 20 most-used)
  '🎲': 'emo-dice', '💥': 'emo-burst', '🤖': 'emo-robot', '👀': 'emo-eyes', '💾': 'emo-save', '🛠': 'emo-tools', '🎯': 'emo-target',
  '🗺': 'emo-map', '📜': 'emo-scroll', '🧩': 'emo-puzzle', '🎭': 'emo-masks', '🐞': 'emo-bug', '☁': 'emo-cloud', '🛒': 'emo-cart',
  '🙈': 'emo-hide', '🧰': 'emo-toolbox', '✏': 'emo-pencil', '💢': 'emo-anger', '❓': 'emo-help', '🏘': 'emo-houses',
  // v.0335: emoji sheet 8, plus six more that reuse art we have
  '⚔': 'emo-swords', '👁': 'emo-eye', '🌀': 'emo-vortex', '📺': 'emo-tv', '🚩': 'emo-flag', '🩸': 'emo-blood', '🪙': 'emo-coin',
  '🗑': 'emo-trash', '👑': 'emo-crown', '🔄': 'emo-refresh', '💀': 'emo-skull', '🔊': 'emo-loudspeaker', '⛺': 'emo-tent',
  '💚': 'emo-heal-heart', '🎁': 'emo-loot-box', '🌫': 'emo-fog', '🔥': 'emo-fire', '✍': 'emo-quill', '🚧': 'emo-barrier', '📦': 'emo-crate',
  '🧪': 'ui-heal-item', '✨': 'ui-buff', '✊': 'ui-door-knock', '🤫': 'ui-door-quiet', '🔨': 'emo-tools', '🔧': 'emo-tools',
  // v.0336: emoji sheet 9
  '🧱': 'emo-bricks', '📈': 'emo-chart', '🔩': 'emo-bolt', '🔑': 'emo-key', '🧥': 'emo-jacket', '💤': 'emo-sleep', '🧬': 'emo-dna',
  '💨': 'emo-wind', '🧙': 'emo-wizard-hat', '📋': 'emo-clipboard', '📖': 'emo-book', '🌎': 'emo-globe', '📚': 'emo-books', '💧': 'emo-water',
  '⏳': 'emo-hourglass', '🪜': 'emo-ladder', '🧑': 'emo-person', '🌙': 'emo-moon', '✉': 'emo-letter', '📌': 'emo-pin',
  // v.0337: emoji sheet 10, plus nine more that reuse art we have
  '🏆': 'emo-trophy', '🦶': 'emo-foot', '🧤': 'emo-glove', '😱': 'emo-scream', '🔦': 'emo-flashlight', '🏚': 'emo-ruin', '🪨': 'emo-rock',
  '🤢': 'emo-sick', '♻': 'emo-recycle', '❗': 'emo-alert', '🌋': 'emo-volcano', '⛏': 'emo-pickaxe', '🧠': 'emo-brain', '📂': 'emo-folder',
  '👊': 'emo-punch', '✋': 'emo-stop-hand', '🕳': 'emo-pit', '🎉': 'emo-party', '👹': 'emo-demon', '🖌': 'emo-brush',
  '📢': 'ui-call-a-play', '🧨': 'ui-explosive', '☠': 'emo-skull', '🌍': 'emo-globe', '🌐': 'emo-globe', '🔉': 'emo-loudspeaker', '🔈': 'emo-loudspeaker', '🔱': 'polearm',
  // v.0338: emoji sheet 11, plus axe and star reuses
  '😒': 'emo-unamused', '😵': 'emo-dizzy', '🦷': 'emo-tooth', '📏': 'emo-ruler', '🌟': 'emo-star', '🔷': 'emo-mana-gem', '🌊': 'emo-wave',
  '📐': 'emo-triangle', '💎': 'emo-diamond', '🏷': 'emo-tag', '🗄': 'emo-cabinet', '⛰': 'emo-mountain', '🧗': 'emo-climb', '🧺': 'emo-basket',
  '🌘': 'emo-dim-moon', '☀': 'emo-sun', '❤': 'emo-heart', '🎥': 'emo-camera', '🎬': 'emo-clapper', '🧲': 'emo-magnet',
  '🪓': 'axe', '⭐': 'ui-ai-favor',
  // v.0339: emoji sheet 12, plus four reuses
  '🫗': 'emo-pour', '🚫': 'emo-no', '🌱': 'emo-sprout', '🐊': 'emo-croc', '🌿': 'emo-herb', '📄': 'emo-page', '🧹': 'emo-broom',
  '📱': 'emo-phone', '🔇': 'emo-mute', '🕸': 'emo-web', '🍀': 'emo-clover', '🛢': 'emo-barrel', '⏱': 'emo-stopwatch', '🪟': 'emo-window',
  '🖼': 'emo-frame', '🧟': 'emo-zombie', '🗿': 'emo-statue', '🐀': 'emo-rat', '🐺': 'emo-wolf', '🪦': 'emo-grave',
  '🌩': 'emo-cloud', '📕': 'emo-book', '📘': 'emo-book', '🖕': 'emo-anger',
  // v.0340: sheet 13
  '🔓': 'emo-unlock', '💬': 'emo-speech', '⚙': 'emo-gear', '🎰': 'emo-slots', '⚗': 'emo-flask', '🛑': 'emo-stop', '📍': 'emo-location',
  '🔗': 'emo-chain', '🤺': 'emo-fencer', '💍': 'emo-ring', '☄': 'emo-comet', '😤': 'emo-huff', '⚰': 'emo-coffin', '🧵': 'emo-thread',
  '🤲': 'emo-hands', '👽': 'emo-alien', '🏁': 'emo-race-flag', '🔰': 'emo-badge', '↺': 'emo-undo', '⇄': 'emo-swap',
  // v.0341: control marks become painted metal pieces (× stays text: it's the multiplication sign in "2× damage")
  '✓': 'mark-check', '✔': 'mark-check-green', '✕': 'mark-x', '✖': 'mark-x', '✗': 'mark-x', '➕': 'mark-plus', '＋': 'mark-plus', '➖': 'mark-minus',
  '▶': 'mark-play', '▸': 'mark-play', '◂': 'mark-play', '▾': 'mark-down', '▼': 'mark-down', '▴': 'mark-down', '▲': 'mark-down',
  // v.0342: the Skill / Spell / Debuff icon tables' emoji point at the painted art those Skills, Spells and Debuffs already have
  '😡': 'debuff-enraged', '😩': 'debuff-fatigued', '🦴': 'bone-lance', '🩼': 'debuff-long-term-minor-injury', '🦽': 'debuff-long-term-major-injury', '🤐': 'debuff-muted', '🧊': 'debuff-paralyzed',
  '🦠': 'debuff-sepsis', '🍺': 'debuff-shit-faced', '😖': 'debuff-sore-as-shit', '🦵': 'debuff-stiff-legs', '💫': 'debuff-stunned', '⤵': 'debuff-take-down', '🥴': 'debuff-woozy',
  '😨': 'debuff-intimidated', '🐌': 'debuff-slowed', '🔪': 'slice', '🏏': 'club', '🥾': 'foot-soldier', '🤕': 'noggin-nocker', '🥊': 'pugilism',
  '🤼': 'wrasslin', '🤜': 'iron-punch', '🫓': 'smush', '🤾': 'toss', '✴': 'shuriken', '🪃': 'slingshot', '🐑': 'herding-weapons',
  '🏇': 'lance', '🎏': 'polearm', '🦯': 'quarterstaff', '🍢': 'skewer', '🌪': 'thrash', '🐂': 'charge', '🎇': 'big-boy-shot',
  '⚒': 'hammer-smush', '🔀': 'dual-blade', '🦾': 'titan-grip', '🥏': 'shield-throw', '🐉': 'wyvern-shot', '🎩': 'duelest', '🪄': 'spell-strike',
  '↩': 'emo-undo', '🪽': 'valkyrie-charge', '🔭': 'aiming', '🌾': 'ambush', '🐕': 'animal-handling', '🔯': 'arcane', '🔙': 'backfire',
  '🤸': 'balance', '🔬': 'basic-science', '🖋': 'calligraphy', '🐈': 'cat-like-reflexes', '🥎': 'cesta-punta', '🚁': 'chopper-pilot', '🪳': 'cockroach',
  '🍳': 'cooking', '🃏': 'deception', '🤥': 'detect-lies', '✌': 'double-tap', '🚗': 'driving', '🏃': 'endurance', '🪤': 'find-trap',
  '👺': 'goblin-explosives', '😁': 'good-first-impression', '🍾': 'incendiary-device-handling', '💉': 'infusion', '😠': 'intimidate', '🕵': 'investigation', '🍖': 'iron-stomach',
  '🦘': 'jumping', '🩰': 'light-on-your-feet', '🎤': 'performance', '🗣': 'persuasion', '🙏': 'religion', '🪛': 'repair', '🐎': 'riding',
  '🪢': 'ropework', '👟': 'running', '🏅': 'scutelliphily', '🫳': 'sleight-of-hand', '🏙': 'streetwise', '🏊': 'swimming', '🖊': 'tattoo-artistry',
  '🎳': 'throwing', '👣': 'tracking', '🏗': 'trap-engineer', '⭕': 'zone-of-control', '🪝': 'hook-slinger', '🥩': 'beef-master', '🏰': 'bulwark-stance',
  '🎈': 'air-buddy', '😈': 'bad-faith', '🎆': 'bang-bro', '🕰': 'clockwork-triplicate', '🧛': 'drain-life', '🎵': 'earworm', '🥶': 'frost-scar',
  '🪞': 'grand-illusion', '🐹': 'heal-critter', '💞': 'heal-others', '❤‍🩹': 'heal-self', '😇': 'holy-aura', '🌶': 'hot-stuff-aura', '❄': 'ice-blast',
  '💋': 'intimate-touches', '🪶': 'mind-tickle', '👥': 'minion-army', '🍃': 'natures-breath', '🌳': 'oakhide', '⚜': 'paladins-smite', '🩲': 'panty-dropper',
  '📡': 'ping', '🐚': 'protective-shell', '🔁': 'second-chance', '🔌': 'shock-treatment', '🌞': 'solsplash', '👻': 'soul-collector', '🍄': 'tripper',
  '✝': 'turn-undead', '💃': 'twinkle-toes', '🏋': 'unnecessary-force', '🏮': 'wall-of-fire', '🫧': 'water-breathing', '🌬': 'wisp-armor', '🌡': 'scorching-lance',
  '🏔': 'glacial-spike', '🔋': 'voltaic-arc', '🎶': 'ballad-of-momentum', '🎙': 'satirical-roast', '🎻': 'encore-harmony', '🌅': 'dawns-rebuke', '🕯': 'aegis-of-the-martyr',
  '🚿': 'sacred-cleansing', '⚖': 'ward-of-retribution', '⛪': 'ward-of-sanctuary', '🧴': 'ward-of-preservation', '🦁': 'aura-of-valor', '📿': 'bulwark-of-faith', '🫵': 'compel-duel',
  '🌸': 'verdant-bloom', '🌵': 'entangling-brambles', '🪵': 'barkcarapace', '🍄‍🟫': 'spore-burst', '🐻': 'primal-roar', '⛈': 'call-lightning-storm', '🥀': 'malediction-of-frailty',
  '🫥': 'soul-siphon', '☣': 'corrupting-miasma', '🪡': 'arcane-dart', '⏩': 'flash-step', '♨': 'flame-jet', '💠': 'frost-shards', '🦇': 'shadow-cloak',
  '🐱': 'astral-paw', '⏮': 'emo-undo', '⏸': 'emo-stop-hand'
};
// v.0341: marks draw a little smaller than pictures; up and left arrows are the down and play pieces turned around
const EMO_MARK = { '✓': '', '✔': '', '✕': '', '✖': '', '✗': '', '➕': '', '＋': '', '➖': '', '▶': '', '▸': '', '▾': '', '▼': '', '◂': ' emoTurn', '▴': ' emoTurn', '▲': ' emoTurn' };
const emoKeys = Object.keys(EMOJI_ART).sort((a, b) => b.length - a.length);
const EMO_RX = new RegExp('(' + emoKeys.map(k => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')\\uFE0F?', 'gu');
const EMO_TEST = new RegExp(EMO_RX.source, 'u');
const EMO_SKIP = 'script,style,textarea,input,select,option,[contenteditable],[data-noemo],svg';
/* v.0342: the sweep. Any emoji with no painted picture is taken out of the text (the words beside it say the same thing),
   and emoji come out of hover tooltips and dropdown options, where pictures can't go. Kept as they are: coloured dots and
   squares (colour markers), ™ © ®, plain arrows, and anything on the battle map (tokens and props show their glyph). */
const EMO_LEFT_RX = /(?:\p{Extended_Pictographic}|\p{Regional_Indicator})(?:️|⃣|[\u{1F3FB}-\u{1F3FF}]|‍\p{Extended_Pictographic}️?)*\s?/gu;
const EMO_LEFT_TEST = new RegExp(EMO_LEFT_RX.source, 'u');
const EMO_KEEP = /^[™©®↔↕↖↗↘↙⬆⬇⬅➡🔴🟠🟡🟢🔵🟣🟤⚫⚪🟥🟧🟨🟩🟦🟪🟫⬛⬜]/u;
const emoStrip = s => s.replace(EMO_LEFT_RX, m => EMO_KEEP.test(m) ? m : '');
function emoTidyAttrs(root) {
  const els = root.nodeType === 1 ? [root, ...root.querySelectorAll('[title],option')] : [...root.querySelectorAll('[title],option')];
  for (const el of els) {
    if (el.closest('#board')) continue;
    const t = el.getAttribute && el.getAttribute('title');
    if (t && EMO_LEFT_TEST.test(t)) { const v = emoStrip(t).replace(/\s{2,}/g, ' ').trim(); if (v && v !== t) el.setAttribute('title', v); }
    if (el.tagName === 'OPTION' && EMO_LEFT_TEST.test(el.text)) { const v = emoStrip(el.text).replace(/\s{2,}/g, ' ').trim(); if (v && v !== el.text) el.text = v; }
  }
}
function emojiArtNode(n) {
  const p = n.parentNode; if (!p || p.nodeType !== 1 || p.closest(EMO_SKIP)) return;
  const v = n.nodeValue; if (!v) return;
  const mapped = EMO_TEST.test(v), strip = !p.closest('#board') && EMO_LEFT_TEST.test(v);
  if (!mapped && !strip) return;
  // pieces of text between pictures lose their unpainted emoji, unless that would leave the element with no words at all
  const tidy = s => { if (!strip) return s; const t = emoStrip(s); return t.trim() || !(p.textContent.trim() === v.trim()) ? t : s; };
  if (!mapped) { const t = tidy(v); if (t !== v) n.nodeValue = t; return; }
  const frag = document.createDocumentFragment(); let last = 0; EMO_RX.lastIndex = 0; let m;
  while ((m = EMO_RX.exec(v))) {
    if (m.index > last) frag.appendChild(document.createTextNode(tidy(v.slice(last, m.index))));
    const img = document.createElement('img'); img.className = 'emo' + (m[1] in EMO_MARK ? ' emoMark' + EMO_MARK[m[1]] : ''); img.src = `assets/icons/${EMOJI_ART[m[1]]}.png`; img.alt = m[1]; img.draggable = false;
    frag.appendChild(img); last = m.index + m[0].length;
  }
  if (last < v.length) frag.appendChild(document.createTextNode(tidy(v.slice(last))));
  // v.0333: inside a flex/grid row the picture and its words would become separate items (a menu row's label slid to the middle), so keep them in one span
  // v.0473: always kept in one inline span (looks the same in ordinary text). Asking the browser whether the row is flex/grid
  // forced a style recalculation per emoji, and the span is what lets the art be prepared before it reaches the screen.
  const w = document.createElement('span'); w.className = 'emoWrap'; w.appendChild(frag); n.replaceWith(w);
}
function emojiArtIn(root) {
  if (!root) return;
  if (root.nodeType === 3) return emojiArtNode(root);
  if (root.nodeType !== 1 && root.nodeType !== 9 && root.nodeType !== 11) return;
  const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), hits = [];
  while (walk.nextNode()) { const t = walk.currentNode.nodeValue; if (EMO_TEST.test(t) || EMO_LEFT_TEST.test(t)) hits.push(walk.currentNode); }
  hits.forEach(emojiArtNode);
  emoTidyAttrs(root); // v.0342
}
// collect what changed; the swap runs in the same frame as the icon art passes (after them)
const emoPending = new Set(); let emoAll = true;
new MutationObserver(recs => {
  for (const r of recs) { if (r.type === 'characterData' || r.type === 'attributes') emoPending.add(r.target); else r.addedNodes.forEach(n => emoPending.add(n)); }
  if (emoPending.size > 400) { emoPending.clear(); emoAll = true; }
}).observe(document.documentElement, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['title'] }); // v.0342: + title changes
artButtons = (orig => function (root) {
  orig.apply(this, arguments);
  try {
    if (emoAll) { emoAll = false; emoPending.clear(); emojiArtIn(document.body); return; }
    const list = [...emoPending]; emoPending.clear();
    for (const n of list) if (n.isConnected) emojiArtIn(n);
  } catch (e) { console.warn('emoji art', e); }
})(artButtons);
document.head.insertAdjacentHTML('beforeend', `<style>
  img.emo { width: 1.25em; height: 1.25em; object-fit: contain; vertical-align: -.28em; margin: 0 .08em; pointer-events: none; filter: drop-shadow(0 1px 1px rgba(0,0,0,.75)) }
  img.emo.emoMark { width: 1em; height: 1em; vertical-align: -.14em; margin: 0 .05em }
  img.emo.emoTurn { transform: rotate(180deg) }
</style>`);
