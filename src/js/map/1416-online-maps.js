/* ---------- v.0203 (GM request): 🗺 Map library — read-only maps from the app's GitHub repo, folder maps/ ----------
   The repo's maps/<Folder>/ files are a library to pull from, not saves: nothing in the app adds, changes or deletes them
   (they're managed in the repo). 🗺 Map library (top bar / Map tab) shows a thumbnail of every map; Import puts that map
   (art, grid, walls, doors, lights, props, fog…) onto the board you're editing (Explore or Battle). Your tokens and mobs
   stay, and Undo puts the old board back. Boards keep saving in this browser as they always have.
   Layout per folder: neighborhood.json lists the maps ({ maps: [{ name, file, slot }] }); one JSON per map (map setup format). */
const MAPS_REPO_KEY = 'dccvtt.maps.repo';
const mapsRepo = () => { try { return localStorage.getItem(MAPS_REPO_KEY) || 'johnflores2021/dcc-vtt'; } catch (e) { return 'johnflores2021/dcc-vtt'; } };
const ghPathEnc = p => p.split('/').map(encodeURIComponent).join('/');
const mapLibrary = { // read-only
  ref: 'main',
  async folders() {
    try { const c = await fetch(`https://api.github.com/repos/${mapsRepo()}/commits/main?t=${Date.now()}`, { headers: { Accept: 'application/vnd.github.sha' }, cache: 'no-store' }); if (c.ok) this.ref = (await c.text()).trim() || 'main'; } catch (e) {} // newest commit: no stale cached copies
    const r = await fetch(`https://api.github.com/repos/${mapsRepo()}/git/trees/main?recursive=1&t=${Date.now()}`, { headers: { Accept: 'application/vnd.github+json' }, cache: 'no-store' });
    if (!r.ok) throw new Error(r.status === 403 ? 'GitHub says too many requests; try again in a few minutes.' : `GitHub answered ${r.status}.`);
    const out = []; for (const n of (await r.json()).tree || []) { const m = /^maps\/([^/]+)\/neighborhood\.json$/.exec(n.path); if (n.type === 'blob' && m) out.push(m[1]); }
    return out.sort();
  },
  async read(folder, file) {
    const r = await fetch(`https://raw.githubusercontent.com/${mapsRepo()}/${this.ref}/${ghPathEnc(`maps/${folder}/${file}`)}`, { cache: 'no-store' });
    if (!r.ok) throw new Error(`Couldn't load ${folder}/${file} (${r.status}).`); return r.json();
  }
};
// the old saving-to-repo / folder neighborhoods are off: no library binding, no autosave to files
mapLib = null; mapLibState = 'none';
restoreMapLib = async function () {};
hoodChip = function () { return IS_PLAYER ? '' : `<div class="pchip tools gm"><button class="sm pri" data-act="galBrowse" title="Import a ready-made map onto this board">🗺 Map library</button></div>`; };
hoodSection = function () {
  return `<div class="sec"><h3>🗺 Map library</h3><div class="muted small">Ready-made maps from the repo (${esc(mapsRepo())}, maps/). Import one onto the ${state.mode === 'explore' ? 'Explore' : 'Battle'} board: art, grid, walls, doors, lights and props come with it. Your tokens stay, and Undo puts the old board back.</div>
    <div class="row" style="margin-top:6px"><button class="sm pri" data-act="galBrowse">🗺 Browse &amp; import</button></div></div>`;
};
