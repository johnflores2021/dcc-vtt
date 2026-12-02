/* ---------- Persistence ---------- */
function save() { if (IS_PLAYER || save.off) return; clearTimeout(save.t); save.t = 0; try { localStorage.setItem(KEY_STATE, JSON.stringify(state)); } catch (e) {} }
// v.0086: commits write to browser storage at most every 400 ms (a drag or a burst of clicks is one write); closing or hiding the tab writes at once
function saveSoon() { if (IS_PLAYER || save.off || save.t) return; save.t = setTimeout(save, 400); }
['pagehide', 'beforeunload'].forEach(ev => addEventListener(ev, () => { if (save.t) save(); }));
document.addEventListener('visibilitychange', () => { if (document.hidden && save.t) save(); });
function saveMap() {
  if (IS_PLAYER) return;
  mapImages[state.mode] = mapImage;
  try { mapImage ? localStorage.setItem(mapKey(state.mode), mapImage) : localStorage.removeItem(mapKey(state.mode)); }
  catch (e) { toast('Map image is too big to auto-save. Use Export to keep it.'); }
}
function load() {
  try { const s = localStorage.getItem(KEY_STATE); if (s) state = normalize(JSON.parse(s)); } catch (e) {}
  mapImage = loadMapFor(state.mode);
  loadArt();
  loadPropArt();
}

