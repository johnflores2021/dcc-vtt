/* ----- shared modal plumbing ----- */
let gmTool = null;
const toolUI = { loot: { who: '', tier: 'silver', theme: '', box: null, custom: '' }, adv: { who: '', killer: '', victim: 1, hours: 5, map: 'none', alloc: {}, last: null },
  craft: { who: '', mode: 'common', name: '', size: 0, moving: false, item: '', ench: 'stat', stat: 'str', skillName: '', other: '', bonus: 1, cskill: 'Smithing', table: 1, last: null }, camp: { hood: '', sub: 'overview', last: '' }, rand: { level: 1, focus: 'auto', count: 1 }, entry: null };
function openTool(name) { gmTool = name; renderTool(); }
function renderTool() {
  if (!gmTool) return; const html = ({ loot: lootHTML, adv: advHTML, craft: craftHTML, camp: campHTML, wiz: wizHTML, rand: randHTML, entry: entryHTML, rc: rcHTML, mb: mbHTML, shop: shopHTML })[gmTool]();
  const m = $('#modal'), card = m.querySelector('.mdl-card');
  if (m.classList.contains('on') && card && card.dataset.tool === gmTool) { const s = card.scrollTop; card.innerHTML = `<button class="mdl-x" data-close="1" aria-label="Close">✕</button>${html}`; card.scrollTop = s; }
  else { openModal(html); m.querySelector('.mdl-card').dataset.tool = gmTool; }
}
function toolField(el) {
  const path = el.dataset.mf; if (!path) return false;
  const [tool, key, sub] = path.split('.'), v = el.type === 'checkbox' ? el.checked : el.value, U = toolUI[tool];
  if (tool === 'wiz') { if (!wiz) return true;
    if (key === 'stat') wiz.stats[sub] = num(v); else if (key === 'bgrow') { const tb = BG_STEPS[num(sub)][1], row = num(v); wiz.bg[num(sub)] = { row, picks: tb[row][1].slice(0, 2) }; }
    else if (key === 'combatChoice') wiz.combat.choice = v; else wiz[key] = v;
    if (el.type === 'checkbox' || el.tagName === 'SELECT') renderTool(); return true; }
  if (key === 'alloc') { U.alloc = U.alloc || {}; U.alloc[path.slice('adv.alloc.'.length)] = num(v); return true; }
  U[key] = v; if (tool === 'loot' && (key === 'who' || key === 'theme')) U.box = null;
  if (el.type === 'checkbox' || el.tagName === 'SELECT') renderTool();
  return true;
}
function toolsAct(name, id, el) {
  if (wizAct(name, id)) return true;
  if (crawlerAct(name, id)) return true;
  if (rcAct(name, id)) return true;
  if (name === 'rcOpenSel') { const c = tok(state.sel.attacker) && tok(state.sel.attacker).kind === 'crawler' ? tok(state.sel.attacker) : (tok(sUI.id) && tok(sUI.id).kind === 'crawler' ? tok(sUI.id) : state.tokens.find(x => x.kind === 'crawler')); if (!c) { toast('Add a crawler first.'); return true; } return rcAct('rcOpen', c.id); }
  if (name === 'openDeck') { window.open(location.pathname + location.search + '#deck', '_blank'); return true; }
  if (name === 'openTool') { openTool(id); return true; }
  if (name === 'sheetOpenBox') { const t = tok(sUI.id); if (t) mutate(() => openLootBox(t, id)); return true; }
  return lootAct(name, id) || advAct(name, id) || craftAct(name, id) || campAct(name, id) || shopAct(name, id);
}

document.addEventListener('input', e => { const el = e.target; if (el.closest && el.closest('#modal') && el.dataset.mf && el.type !== 'checkbox' && el.tagName !== 'SELECT') toolField(el); });
document.addEventListener('change', e => { const el = e.target; if (el.closest && el.closest('#modal') && el.dataset.mf) toolField(el); });
