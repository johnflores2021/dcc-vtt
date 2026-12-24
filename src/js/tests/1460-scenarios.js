/* ---------- v.0256: 🧪 Scenarios — the rules, played out and checked ----------
   GM Tools → 🧪 Scenarios. Each scenario builds a small test board, plays something out and checks that it came out right.
   • ▶ Watch: plays it on your screen with every animation, a caption saying what's happening, and ✔ / ✘ for each check.
   • ✔ Check all: runs every scenario quickly (animations off) and lists what passed and what failed.
   Everything runs inside the 🧪 Playground, so nothing is saved, nothing goes to the TV or decks, GitHub isn't touched, and
   a saved 📌 start state isn't overwritten. 🚪 Back to my game puts your real board back exactly as it was.
   Before every update is published, the same scenarios are run automatically; an update that fails one isn't published.
   Dice in a scenario are fixed (same rolls every time), so a scenario that passed once keeps passing unless the rules change. */
const SCN = { list: [], running: false, entered: false, memIdb: null, watch: false, cancel: false };
function scenario(group, name, about, run) { SCN.list.push({ id: 's' + SCN.list.length, group, name, about, run }); }
function scnRng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const scnSleep = ms => new Promise(r => setTimeout(r, ms));
function scnCaption(text) {
  let el = $('#scnCap'); if (!text) { if (el) el.remove(); return; }
  if (!el) { el = document.createElement('div'); el.id = 'scnCap'; document.body.appendChild(el); } el.innerHTML = text;
}
function scnKit(s, watch) { // what a scenario script gets
  const checks = [], queue = []; let rng = scnRng(1234 + s.name.length * 7);
  const T = {
    watch, checks,
    rand: () => queue.length ? queue.shift() : rng(),
    roll(...faces) { faces.forEach(f => queue.push((f - 1) / 20 + .01)); }, // the next d20s come up as these
    async say(text, ms = 1400) { if (!watch) return; scnCaption(`<b>🧪 ${esc(s.name)}</b><span>${esc(text)}</span>`); await scnSleep(ms); },
    async wait(ms) { if (watch) await scnSleep(ms); else await scnSleep(Math.min(ms, 30)); },
    check(label, ok, detail) { checks.push({ label, ok: !!ok, detail: detail == null ? '' : String(detail) }); if (watch) scnCaption(`<b>🧪 ${esc(s.name)}</b><span>${ok ? '✔' : '✘'} ${esc(label)}${detail != null && !ok ? ` <i>(${esc(String(detail))})</i>` : ''}</span>`); },
    board({ cols = 24, rows = 12, walls = [], fog = false, ambient = 'bright' } = {}) {
      if (state.mode !== 'combat') swapScene('combat');
      try { if (typeof resolveFlush === 'function') resolveFlush(); } catch (e) {}
      Object.assign(state.combat, { active: false, round: 0, step: 0 }); delete state.combat.setup; delete state.combat.quiet; delete state.combat.paused;
      if (state.edit && state.edit.on) state.edit = { on: false };
      Object.assign(state, { blood: [], bleedq: [], tokens: [], decls: [], objects: [], drops: [], lights: [], props: [], zones: [], trades: [], doorInfo: {}, doorfx: [], bashq: [], listenHeard: {}, evades: {}, pending: [], roll: null, safe: [], holds: [], floats: [] }); // v.0551: nor the last scenario's hits still on their way
      state.walls = walls.map(w => w.slice()); state.startSpots = { combat: [] };
      state.fog = { ...(state.fog || {}), on: fog, explored: [], ambient, radius: 8, difficult: [] };
      Object.assign(state.map, { cols, rows, offX: 0, offY: 0, cell: state.map.cell || 50 });
      mapImage = null; sceneSwitched = true; commit(); try { fitView(); } catch (e) {}
    },
    crawler(o) { const t = tokenDefaults('crawler'); Object.assign(t, { scene: 'combat', ...o }); state.tokens.push(t); return t; },
    mob(o) { const t = tokenDefaults('mob'); Object.assign(t, { scene: 'combat', rnum: true, move: 30, moveText: '30', attacks: [{ name: 'Claw', hit: 3, dmg: '1d6', type: 'Slashing', range: 5 }], ...o }); state.tokens.push(t); return t; },
    swarm(o, n) { const t = T.mob({ sizeClass: 2, hbSlots: 2, hb: 2, size: 1, type: 'Swarm', attacks: [{ name: 'Bite', hit: 3, dmg: '1d4', type: 'Piercing', range: 5 }], ...o }); setSwarm(t, n); return t; },
    show() { mutate(() => {}); },
    async fight(...aware) { // combat starts; these Mobs know the crawlers are there; the Mob AI plans
      startCombat(false); aware.forEach(m => { delete m.unaware; }); if (state.combat.setup) nextStep(); aware.forEach(m => { delete m.unaware; });
      if (aware.length && !state.decls.some(d => !d.resolved)) mobAiPlanAll();
      commit(); await T.wait(900);
    },
    async next(n = 1) { for (let i = 0; i < n; i++) { mutate(() => nextStep()); await T.settle(); } },
    async settle() { // let Step 3's walking, bashes and animations finish
      const t0 = Date.now();
      while (Date.now() - t0 < 20000) {
        const busy = state.resolveQ || (state.combat.active && state.combat.step >= 2 && (state.decls || []).some(d => d.bashDoor && !d.bashDone && (doorByKey(d.bashDoor) || [])[4] === 'door'));
        if (!busy) break; await scnSleep(watch ? 150 : 60);
      }
      await T.wait(watch ? 1200 : 0);
    },
    mine(m) { return state.decls.filter(d => d.mobId === m.id && !d.resolved); }
  };
  return T;
}
async function scnRun(s, watch) {
  const R = Math.random, T = scnKit(s, watch), fx = state.fxOff, C = window.confirm, P = window.prompt;
  Math.random = () => T.rand(); window.confirm = () => true; window.prompt = () => '';
  SCN.running = true; let err = null;
  try { state.fxOff = !watch; await s.run(T); } catch (e) { err = e; console.error(e); T.check('ran without an error', false, e && e.message); }
  finally { Math.random = R; window.confirm = C; window.prompt = P; SCN.running = false; state.fxOff = fx; }
  return { s, checks: T.checks, ok: !err && T.checks.length > 0 && T.checks.every(c => c.ok) };
}
function scnEnter() { if (!PG.on) { pgEnter(); SCN.entered = true; } }
function scnLeave() { scnCaption(''); if (PG.on && SCN.entered) { SCN.entered = false; pgLeave(); } }
// a saved 📌 start state lives in the browser: while scenarios run it goes to a scratch copy instead
idbSet = (orig => async function (k, v) { if (PG.on && SCN.memIdb) { SCN.memIdb.set(k, JSON.parse(JSON.stringify(v))); return; } return orig.apply(this, arguments); })(idbSet);
idbGet = (orig => async function (k) { if (PG.on && SCN.memIdb) return SCN.memIdb.get(k); return orig.apply(this, arguments); })(idbGet);
async function scnRunAll(watch = false) {
  scnEnter(); SCN.memIdb = new Map(); const out = [];
  for (const s of SCN.list) { out.push(await scnRun(s, watch)); }
  SCN.memIdb = null; return out;
}
// headless runner hook (used before publishing): returns plain results
window.scnCheckAll = async () => { const res = await scnRunAll(false); scnLeave(); return res.map(r => ({ group: r.s.group, name: r.s.name, ok: r.ok, checks: r.checks })); };
// ===== the GM's window =====
let scnLast = {};
function scnOpen() {
  const groups = [...new Set(SCN.list.map(s => s.group))];
  openModal(`<div class="g-k">🧪 SCENARIOS · ${SCN.list.length}</div><h2 class="g-t">Watch the rules play out</h2>
    <div class="muted small">Each one builds a small test board in the Playground, plays it out and checks the result. Nothing is saved; your game comes back when you're done.</div>
    <div class="row" style="margin:8px 0;gap:6px"><button class="pri" data-act="scnAll">✔ Check all</button>${PG.on ? '<button class="sm" data-act="scnBack">🚪 Back to my game</button>' : ''}</div>
    ${groups.map(g => `<div class="scnG"><div class="g-h">${esc(g)}</div>${SCN.list.filter(s => s.group === g).map(s => { const r = scnLast[s.id];
      return `<div class="scnRow"><span class="scnDot ${r ? (r.ok ? 'ok' : 'bad') : ''}">${r ? (r.ok ? '✔' : '✘') : '·'}</span><div class="grow"><b>${esc(s.name)}</b><div class="muted small">${esc(s.about)}</div>
        ${r && !r.ok ? `<div class="small bad">${r.checks.filter(c => !c.ok).map(c => `✘ ${esc(c.label)}${c.detail ? ` (${esc(c.detail)})` : ''}`).join('<br>')}</div>` : ''}</div><button class="sm" data-act="scnWatch" data-id="${s.id}">▶ Watch</button></div>`; }).join('')}</div>`).join('')}`);
  $('#modal .mdl-card').classList.add('scnCard');
}
async function scnWatch(id) {
  const s = SCN.list.find(x => x.id === id); if (!s || SCN.running) return;
  closeModal(); scnEnter(); SCN.memIdb = SCN.memIdb || new Map();
  const r = await scnRun(s, true); scnLast[s.id] = r;
  scnCaption(`<b>🧪 ${esc(s.name)}: ${r.ok ? '✔ all good' : '✘ something is off'}</b>${r.checks.map(c => `<span class="${c.ok ? 'ok' : 'bad'}">${c.ok ? '✔' : '✘'} ${esc(c.label)}${c.detail && !c.ok ? ` (${esc(c.detail)})` : ''}</span>`).join('')}
    <div class="row" style="gap:6px;margin-top:6px"><button class="sm" data-scn="again" data-id="${s.id}">▶ Watch again</button><button class="sm" data-scn="list">🧪 Scenarios</button><button class="sm warn" data-scn="back">🚪 Back to my game</button></div>`);
}
async function scnAllUI() {
  if (SCN.running) return; closeModal(); scnCaption('<b>🧪 Checking every scenario…</b><span>Animations are off for this; it takes a few seconds.</span>');
  const res = await scnRunAll(false); res.forEach(r => { scnLast[r.s.id] = r; });
  const bad = res.filter(r => !r.ok); scnLeave();
  toast(bad.length ? `🧪 ${bad.length} of ${res.length} scenarios failed. See the list.` : `🧪 All ${res.length} scenarios passed.`); scnOpen();
}
act = (orig => function (name, id) {
  if (name === 'scnOpen') return scnOpen();
  if (name === 'scnWatch') { scnWatch(id); return; }
  if (name === 'scnAll') { scnAllUI(); return; }
  if (name === 'scnBack') { closeModal(); scnLeave(); return; }
  return orig.apply(this, arguments);
})(act);
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-scn]'); if (!b || SCN.running) return;
  if (b.dataset.scn === 'again') scnWatch(b.dataset.id);
  if (b.dataset.scn === 'list') { scnCaption(''); scnOpen(); }
  if (b.dataset.scn === 'back') scnLeave();
});
renderTopbar = (orig => function () {
  const r = orig.apply(this, arguments); if (IS_PLAYER) return r;
  const drop = document.querySelector('#topbar details[data-menu="tools"] .tb-drop'); if (drop && !drop.querySelector('[data-act="scnOpen"]')) drop.insertAdjacentHTML('beforeend', tbItem('scnOpen', '🧪 Scenarios (watch the rules play out)'));
  return r;
})(renderTopbar);
document.head.insertAdjacentHTML('beforeend', `<style>
  #scnCap { position: fixed; right: 18px; top: 140px; z-index: 130; width: 380px; padding: 10px 14px; border-radius: 12px;
    background: rgba(10,14,24,.96); border: 1px solid #a78bfa; box-shadow: 0 12px 36px rgba(0,0,0,.55); display: flex; flex-direction: column; gap: 3px }
  #scnCap b { color: #c4b5fd } #scnCap span.ok { color: #86efac } #scnCap span.bad { color: #fca5a5 } #scnCap i { color: #fca5a5; font-style: normal }
  .mdl-card.scnCard { width: min(820px, 94vw) } .scnRow { display: flex; gap: 8px; align-items: flex-start; padding: 6px 0; border-top: 1px solid rgba(148,163,184,.15) }
  .scnDot { width: 20px; text-align: center; font-weight: 700; color: #64748b } .scnDot.ok { color: #22c55e } .scnDot.bad { color: #ef4444 }
</style>`);
