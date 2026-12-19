/* ---------- v.0473 (GM request: "only redraw what changed", make the game feel buttery smooth) ----------
   patchHTML(el, html) puts new markup on screen by changing only what differs from what's already there: an element whose
   tag (and id / data-id) still matches is kept and only its changed attributes and text are updated; new elements are added,
   gone ones removed. Before, the deck, the GM side panel and the toolbars threw their whole contents away and rebuilt them
   on every change, which made the browser restyle, lay out and repaint everything (the main cause of the stutters).
   Kept elements also keep their scroll position, focus, running animations and loaded pictures.
   The icon / emoji art passes run on the new markup *before* it is compared (artPrep), so the screen never flips between
   the emoji and its picture, and unchanged art isn't redone. */
function artPrep(root) {
  try { if (typeof artButtons === 'function') artButtons(root); } catch (e) { console.warn('art prep', e); }
  try { if (typeof emojiArtIn === 'function') emojiArtIn(root); } catch (e) { console.warn('emoji prep', e); }
}
const patchKey = n => n.nodeType === 1 ? (n.id || n.getAttribute('data-id') || n.getAttribute('data-ab') || n.getAttribute('data-k') || '') : '';
function patchSame(a, b) { return a.nodeType === b.nodeType && (a.nodeType !== 1 || (a.tagName === b.tagName && patchKey(a) === patchKey(b))); }
let patchForce = false; // a rebuild that must snap typed values back (the GM panel after an input) patches focused fields too
function patchAttrs(a, b) {
  const focused = a === document.activeElement && !patchForce;
  for (const { name } of [...a.attributes]) if (!b.hasAttribute(name)) a.removeAttribute(name);
  for (const { name, value } of [...b.attributes]) if (a.getAttribute(name) !== value) { if (focused && name === 'value') continue; a.setAttribute(name, value); }
  const t = a.tagName;
  if (t === 'INPUT') {
    if (a.type === 'checkbox' || a.type === 'radio') { if (a.checked !== b.checked) a.checked = b.checked; }
    else if (!focused && a.value !== b.value) a.value = b.value;
  } else if (t === 'TEXTAREA') { if (!focused && a.value !== b.value) a.value = b.value; }
  else if (t === 'OPTION') { if (a.selected !== b.selected) a.selected = b.selected; }
}
function patchNode(a, b) {
  if (a.nodeType === 3 || a.nodeType === 8) { if (a.nodeValue !== b.nodeValue) a.nodeValue = b.nodeValue; return; }
  patchAttrs(a, b);
  if (a.tagName === 'CANVAS') return; // drawn by code, never from markup
  patchChildren(a, b);
  if (a.tagName === 'SELECT' && (patchForce || a !== document.activeElement)) { const v = b.value; if (a.value !== v) a.value = v; }
}
function patchChildren(a, b) {
  const want = [...b.childNodes];
  let cur = a.firstChild;
  for (const nb of want) {
    if (cur && patchSame(cur, nb)) { patchNode(cur, nb); cur = cur.nextSibling; continue; }
    // a keyed element further along (moved): bring it here
    const k = patchKey(nb); let found = null;
    if (k) for (let x = cur; x; x = x.nextSibling) if (patchSame(x, nb)) { found = x; break; }
    if (found) { a.insertBefore(found, cur); patchNode(found, nb); cur = found.nextSibling; continue; }
    a.insertBefore(nb, cur); // nothing to reuse: the new node goes in as it is (it's ours now: `want` holds it)
  }
  while (cur) { const nx = cur.nextSibling; a.removeChild(cur); cur = nx; }
}
function patchHTML(el, html, force) {
  if (!el) return; patchForce = !!force;
  const stage = el.cloneNode(false); stage.innerHTML = html; artPrep(stage);
  try { patchChildren(el, stage); } finally { patchForce = false; }
}
