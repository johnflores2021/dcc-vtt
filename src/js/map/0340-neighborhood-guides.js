/* ----- Neighborhood guides (campaign notes carried over from the first DCCVTT build) ----- */
const campText = x => { if (typeof x === 'string') return { t: '', b: x };
  const t = x.title || x.name || x.prompt || (x.roll ? 'Roll ' + x.roll : ''), b = [x.subtitle, x.summary, x.text, x.bio, x.description, x.desc, x.effect, x.notes, x.outcome, x.quote, x.reward ? 'Reward: ' + x.reward : '', x.duration ? 'Duration: ' + x.duration : ''].filter(Boolean).join(' · ');
  return { t: x.prompt && x.name ? x.name : t, b }; };
const campItem = x => { const c = campText(x); return `<div class="g-i">${c.t ? `<b>${esc(c.t)}</b>` : ''}${c.b ? `<div>${esc(c.b)}</div>` : ''}</div>`; };
let CAMPAIGN = []; try { CAMPAIGN = JSON.parse(document.getElementById('campaignData').textContent) || []; } catch (e) {}
const zoneName = z => String(z || '').replace(/^Neighborhood:\s*/i, '').replace(/^The\s+/i, '').trim().toLowerCase();
const guideFor = zone => CAMPAIGN.find(n => zoneName(n.name) === zoneName(zone));
function openModal(html) { const m = $('#modal'); m.innerHTML = `<div class="mdl-card" role="dialog" aria-modal="true"><button class="mdl-x" data-close="1" aria-label="Close">✕</button>${html}</div>`; m.classList.add('on'); }
function closeModal() { const m = $('#modal'); m.classList.remove('on'); m.innerHTML = ''; gmTool = null; }
function guideHTML(n) {
  const list = (arr, f) => (arr || []).length ? arr.map(f).join('') : '';
  const block = (title, arr, f) => { const b = list(arr, f); return b ? `<div class="g-sec"><div class="g-h">${title}</div>${b}</div>` : ''; };
  const item = campItem;
  return `<div class="g-k">🗺️ NEIGHBORHOOD GUIDE · FLOOR ${esc(n.floor ?? '')}</div><h2 class="g-t">${esc(n.name)}</h2><div class="g-tag">${esc(n.tagline || '')}</div>
    ${n.overview ? `<p>${esc(n.overview)}</p>` : ''}${n.environment ? `<div class="g-env"><b>Environment:</b> ${esc(n.environment)}</div>` : ''}
    ${block('⚡ Strong starts', n.strongStarts, item)}${block('📜 Story arcs', n.storyArcs, item)}${block('🏚️ Quarters', n.quarters, item)}${block('🧑 NPCs', n.npcs, item)}
    ${block('🕳️ Traps', n.traps, item)}${block('🎒 Items', n.items, item)}${block('🏆 Achievements', n.achievements, item)}${block('🎭 Moods', n.moods, item)}
    <div class="muted small" style="margin-top:10px">Notes from your first DCCVTT build. Check them against the Game Master's Toolkit.</div>`;
}
function deckAct(name, id, el) {
  if (objAct(name, id, el) || libAct(name, id)) return true;
  const t = tok(id);
  switch (name) {
    case 'rmBuff': if (t) mutate(() => { t.buffs.splice(num(el.dataset.k), 1); }); return true;
    case 'tokSize': if (t) mutate(() => { t.size = clamp(num(el.dataset.k, 1), 1, 4); }); return true;
    case 'tokHide': if (t) mutate(() => { t.hidden = !t.hidden; }); return true;
    case 'guide': { const n = guideFor(id); if (n) openModal(guideHTML(n)); else toast('No guide for that neighborhood yet.'); return true; }
  }
  return false;
}

document.addEventListener('click', e => { const m = $('#modal'); if (m && m.classList.contains('on') && (e.target === m || e.target.closest('[data-close]'))) closeModal(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('#modal').classList.contains('on')) closeModal(); });
