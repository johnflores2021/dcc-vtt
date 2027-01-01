/* ---------- v.0652 (GM: "system ai announcements … lets do 1"; achievements were pinned: "absolutely fits what's going on"): 🤖 the System AI ----------
   A voice that watches the run. It hands out achievements (each once, kept between runs in gameMeta().ach) and has something to say now and then.
   • gDeed(kind, d) is the one place that hears what happens (a hit, a kill, a won fight, a potion, a box, a new area, the end). The rules call it when a thing has landed and been seen, never before, so nothing is given away.
     Anything else that wants to know what a player did in a run (the challenges the GM has in mind) listens here too: gDeedOn.push((kind, d, g) => …). What a run adds up to is g.deed.
   • An achievement is one row in GAME_ACH: [icon, name, what the AI says, what you get, when]. Get: { v: viewers } or { box: at least this grade }. Only four give a box: fights don't drop any (GM).
   • Lines are in AI_SAY, by moment. Not more than one every AI_REST ms, never the same twice in a run. All written for this game; nothing from the books.
   It shows top left, one at a time, and never stops the game. */
const GAME_ACH = {
  first: ['🩸', 'First Blood', 'You killed something. The viewers are thrilled. Its mother is not.', { box: 0 }, (k, d) => k === 'kill'],
  crit: ['🎯', 'Right in the Soft Bit', 'A Critical Hit. We’re going to pretend you were aiming.', { v: 60 }, (k, d) => k === 'hit' && d.h.crit],
  over: ['💥', 'Closed Casket', 'It was already dead. You kept going. That’s called commitment.', { v: 80 }, (k, d) => k === 'kill' && d.over >= 15],
  kick: ['🦶', 'Best Foot Forward', 'You kicked something to death. Please wash that foot.', { v: 100 }, (k, d) => k === 'kill' && d.A.kick],
  fist: ['👊', 'Bring a Fist to a Knife Fight', 'You were holding a perfectly good weapon. Just so you know.', { v: 100 }, (k, d) => k === 'kill' && d.A.fist && d.t.g.weapon !== 'Knuckles'],
  clod: ['🟤', 'Dirt Nap', 'Killed by dirt. Thrown dirt. Think about how that felt.', { v: 80 }, (k, d) => k === 'kill' && d.h.ab === 'clod'],
  two: ['✌️', 'Two for One', 'Two dead in one go. The accountants love you.', { v: 120 }, (k, d, g) => k === 'kill' && g.deed.both >= 2],
  sneak: ['🌑', 'Didn’t Even Knock', 'Killed from hiding. It died confused, which is how most of them live.', { v: 100 }, (k, d) => k === 'kill' && d.sneaky],
  pet: ['🦴', 'Delegation', 'Your minion did the killing. You supervised. Very executive.', { v: 80 }, k => k === 'pet'],
  show: ['🎪', 'Show-Off', 'Three Critical Hits in one fight. Leave some for the highlight reel.', { v: 120 }, (k, d) => k === 'hit' && d.h.crit && num((d.t.g.f || {}).crits) >= 2],
  whiff: ['🌬️', 'Fanning the Enemy', 'Four misses in a row. It looked refreshed.', { v: 60 }, (k, d) => k === 'swing' && num(d.t.g.miss) >= 4],
  clean: ['🧼', 'Untouched', 'Not a scratch. The medics are suing for lost income.', { v: 80 }, (k, d) => k === 'won' && !d.hurt],
  hot: ['🔥', 'Untouched, Three Times', 'Three fights, no damage. Are you cheating? We checked. You’re not. We’re disappointed.', { box: 2 }, (k, d, g) => k === 'won' && g.deed.clean >= 3],
  barely: ['🫀', 'Obituary on Hold', 'You won with almost nothing left. We’d already picked the photo.', { v: 150 }, (k, d) => k === 'won' && gUp().some(t => t.hb <= t.hbSlots * .1)],
  quick: ['⏱️', 'Places to Be', 'Over in two rounds. The ad break was longer.', { v: 80 }, (k, d) => k === 'won' && d.rounds <= 2],
  rats: ['🐀', 'Pest Control', 'Ten Pack Rats in one run. We’ll send the invoice to the landlord.', { v: 120 }, (k, d, g) => k === 'kill' && num(g.deed.of['Pack Rat']) >= 10],
  many: ['💀', 'Quota Met', 'Twenty-five kills in one run. Human Resources has been told to look away.', { box: 1 }, (k, d, g) => k === 'kill' && g.deed.kills >= 25],
  mini: ['👔', 'Middle Management', 'A mini boss, dead. There’s an opening, if you’d like to apply.', { v: 200 }, (k, d) => k === 'kill' && gDef(d.q).mini],
  boss: ['🎤', 'Creative Differences', 'The show is cancelled. You were the reason.', { v: 400 }, (k, d) => k === 'kill' && gDef(d.q).boss],
  lair: ['🚪', 'Bad Idea, Good Television', 'You walked through the glowing red doors. On purpose.', { v: 60 }, k => k === 'lair'],
  safe: ['🛋️', 'Indoor Voice', 'You reached a saferoom. Nothing in here wants to kill you. The chairs are neutral.', { v: 80 }, (k, d) => k === 'area' && d.A.k === 'safe'],
  sip: ['🧪', 'Not Even Hurt', 'You drank a Healing Potion at full Health. How was it?', { v: 40 }, (k, d) => k === 'potion' && d.full],
  rich: ['🪙', 'Disposable Income', 'A hundred gold. You’re still going to die, but in nicer shoes.', { v: 80 }, (k, d) => (k === 'won' || k === 'open') && gUp().some(t => num(t.gold) >= 100)],
  boxes: ['🎁', 'Unboxing Video', 'Three boxes at once. No patience, great content.', { v: 100 }, (k, d) => k === 'open' && d.L.length >= 3],
  shiny: ['✨', 'Shiny', 'Something Gold or better. Don’t get attached. To it, or to living.', { v: 120 }, (k, d) => k === 'open' && d.show.some(q => q.tier >= 3)],
  deeper: ['🪜', 'There’s More?', 'You took the stairs down. Nobody told you it gets worse. It gets worse.', { box: 2 }, (k, d, g) => k === 'area' && num(g.lap) >= 1],
  dead: ['⚰️', 'Participation Trophy', 'You died. Everybody does. You just did it on camera.', { v: 60 }, k => k === 'dead'],
  quit: ['🏳️', 'Alt-F4', 'You left in the middle. The Mobs would like to know if it was something they said.', { v: 20 }, k => k === 'quit'] };
const AI_REST = 38000, AI_SAY = {
  crit: ['Oh, that’s going in the trailer.', 'Somebody back home just stood up and clapped.', 'Medical has stopped taking notes.'],
  over: ['It heard you the first time.', 'There’s a mop in the closet. Use it.', 'We’ll need a smaller coffin.'],
  miss: ['The air had it coming.', 'Your target would like you to try again.', 'Statistically, one of these will land.', 'We’ve muted the laughter. Most of it.'],
  low: ['Your blood is supposed to stay inside.', 'This would be a good time for a plan.', 'Viewers love this part.', 'Health is running low. So are your odds.'],
  won: ['Nobody had money on you. Somebody does now.', 'Adequate. Moving on.', 'Clean that up. No, don’t. It’s atmosphere.', 'And they were just two days from retirement.'],
  potion: ['Tastes like cherries and regret.', 'Side effects include not dying.'],
  open: ['Something for everyone. Mostly for you.', 'No refunds.'],
  lair: ['The doors lock. It’s a feature.', 'Good luck. We mean that legally, not emotionally.'],
  a7: ['Welcome, Diver. Your lawyer said yes. You didn’t have a lawyer.', 'Welcome back. Your old body has been recycled.', 'Another run. The rats remember you.'],
  a0: ['Lantern Row. Lovely shops. All closed. All haunted by bad decisions.', 'Mind the open manholes. Nobody else did.'],
  'w2-fog': ['Mist on the water. Anything could be in it. Something is.', 'Lovely mist. The toads love it too.'], 'w2-rain': ['Rain on a swamp. Now it’s wet in both directions.'], 'w2-storm': ['A storm over deep water, and you’re wearing metal. Bold.'], 'w4-spores': ['Those glowing specks are spores. Breathe normally. Or don’t.', 'The jungle is flirting with you. It does that with pollen.'], 'w4-rain': ['Jungle shower. The plants needed it. They’ve been so thirsty.'], 'w4-fog': ['It’s steamy in here. No, I won’t say more than that.'],
  'w0-rain': ['It’s raining. We’re underground. Don’t think about it.', 'Rain on Lantern Row tonight. The gutters could use it. So could you.'], 'w0-storm': ['Storm warning. There’s no sky down here, which makes it more impressive.', 'Lightning tonight. Please hold your sword a little higher.'], 'w0-fog': ['Fog in the streets. Visibility is poor. So are your chances.', 'Fog tonight. It isn’t ours. We’re looking into it.'],
  a2: ['The Sunken Quarter. Don’t drink it. Don’t touch it. Don’t ask.', 'The Sunken Quarter. Somebody in here has a boat, a key and a grudge.'],
  a4: ['The Overgrowth. The walls are alive. They’ve seen your last run.', 'The Overgrowth. The plants aren’t looking at you. Probably.'],
  a6: ['The Encore. Tonight only: live music. Yours is the dead part.', 'The Encore. She takes requests. None of them are mercy.'],
  safe: ['A saferoom. Sit. Drink. Reconsider everything.', 'Saferoom. The next one is farther away than you’d like.'],
  dead: ['Thank you for watching. Condolences to nobody in particular.', 'Your run has been archived under Comedy.', 'It wasn’t the worst run today. It was close.', 'We’ve kept your weapon. You weren’t using it well.', 'Ratings were good. Your decisions weren’t.'],
  quit: ['Walking away is a strategy. A sad one.', 'We’ll tell everyone you died heroically.', 'The Mobs held a small party.'] };
const gDeedOn = []; // who else listens: (kind, d, g)
function gDeed(kind, d = {}) { // something happened; called inside a mutate
  const g = state.game; if (GAME !== 'engine' || !g || g.test) return;
  try {
    const D = g.deed = g.deed || { kills: 0, clean: 0, of: {}, both: 0, at: 0, said: [] }, now = Date.now();
    if (kind === 'hit') { const D2 = gDef(d.q); if (d.q.dead) g.hit = { id: uid(), k: D2.boss ? 'boss' : D2.mini ? 'mini' : d.h.crit ? 'crit' : 'kill' }; else if (d.h.crit) g.hit = { id: uid(), k: 'crit' }; }
    if (kind === 'hurt' && d.n >= gStatsOf(d.t).hpMax * .22) g.hit = { id: uid(), k: 'ouch' };
    if (kind === 'kill' || kind === 'pet') { d.q.deed = 1; const n = d.q.name.replace(/ \d+$/, ''); D.kills++; D.of[n] = num(D.of[n]) + 1; } if (kind === 'kill') { D.both = now - D.at < 60 ? D.both + 1 : 1; D.at = now; } if (kind === 'won') D.clean = d.hurt ? 0 : D.clean + 1;
    for (const f of gDeedOn) f(kind, d, g);
    const m = gameMeta(), got = []; for (const id in GAME_ACH) if (!(m.ach || {})[id] && GAME_ACH[id][4](kind, d, g)) got.push(id);
    for (const id of got) { const R = GAME_ACH[id][3], M = gameMeta(); (M.ach = M.ach || {})[id] = num(M.runs) + 1; gameSave(M); if (R.v) gView(R.v); if (R.box != null) for (const c of gUp()) gameBox(c, { name: 'Achievement Box', least: R.box }); gAiPush({ k: 'ach', a: id }); }
    if (kind === 'dead' || kind === 'quit') { g.last = gorePick(AI_SAY[kind]); return; }
    if (kind === 'hit' && d.q.dead) gDeed('kill', d); if (got.length) return;
    const say = kind === 'area' ? d.A.k === 'safe' ? 'safe' : Math.random() < .6 && AI_SAY['w' + g.area + '-' + gameWeather(g)] ? 'w' + g.area + '-' + gameWeather(g) /* v.0661 */ : 'a' + d.i : kind === 'swing' ? num(d.t.g.miss) >= 3 && 'miss' : kind === 'hurt' ? d.t.hb > 0 && d.t.hb <= gStatsOf(d.t).hpMax * .2 && 'low' : kind === 'kill' ? d.over >= 15 && 'over' : kind === 'hit' ? d.h.crit && !d.q.dead && 'crit' : AI_SAY[kind] && kind;
    if (say) gAiSay(say, kind === 'area' || kind === 'lair' ? 1 : .55);
  } catch (e) { console.warn('game system ai', e); }
}
const gAiPush = o => { const g = state.game; g.ai = [...(g.ai || []).slice(-5), { id: uid(), at: Date.now(), ...o }]; };
function gAiSay(say, odds) { const D = state.game.deed, now = Date.now(), L = (AI_SAY[say] || []).filter(q => !D.said.includes(q)); if (!L.length || (odds < 1 && (now - num(D.spoke) < AI_REST || Math.random() > odds))) return; const q = say === 'a7' && !num(gameMeta().runs) ? L[0] : gorePick(L); D.said.push(q); D.spoke = now; gAiPush({ k: 'say', x: q }); }
const gAchGet = R => R.box != null ? `🎁 ${GAME_TIERS[R.box].n} box or better` : '👁️ More viewers';
/* ----- on the player's screen ----- */
if (GAME === 'play') {
  { const d = document.createElement('div'); d.id = 'gameAI'; d.setAttribute('role', 'status'); $('#gameUI').insertBefore(d, $('#gamePage')); }
  const Q = [], seen = new Set(), born = Date.now(); let busy = 0;
  const next = () => {
    if (busy || !Q.length) return; const g = state.game; if (!gameLive() || !g || g.status !== 'play' || GP.view !== 'play' || gameCovered()) return; const o = Q.shift(), A = o.k === 'ach' && GAME_ACH[o.a]; if (o.k === 'ach' && !A) return next();
    busy = 1; const el = document.createElement('div'); el.className = A ? 'ach' : 'say'; el.innerHTML = A ? `<i aria-hidden="true">${A[0]}</i><div><small>Achievement!</small><b>${esc(A[1])}</b><p>${esc(A[2])}</p><em>${gAchGet(A[3])}</em></div>` : `<i aria-hidden="true">📢</i><div><p>${esc(o.x)}</p></div>`; $('#gameAI').replaceChildren(el);
    requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('on'))); gamePlay(A ? [['clang', .5, 1.25], ['coins', .7, 0, .12]] : [['page', .5]]); /* v.0655: real things, no beeps (1637) */
    setTimeout(() => { el.classList.remove('on'); setTimeout(() => { el.remove(); busy = 0; next(); }, 320); }, A ? 6200 : 2600 + 55 * o.x.length);
  };
  gameHud = (orig => function () { orig.apply(this, arguments); const g = state.game; for (const o of (g && g.ai) || []) if (!seen.has(o.id)) { seen.add(o.id); if (o.at > born - 4000) { if (o.k === 'say') for (let i = Q.length - 1; i >= 0; i--) if (Q[i].k === 'say') Q.splice(i, 1); Q.push(o); } } next(); })(gameHud); // only the newest remark waits its turn; achievements all do
  setInterval(next, 700);
}
const gameAchHTML = () => { const m = gameMeta(), got = m.ach || {}, K = Object.keys(GAME_ACH); return `<div class="gmAch"><header><h1>Achievements</h1><p>${K.filter(k => got[k]).length} of ${K.length}</p></header><div class="acList">${K.map(k => { const A = GAME_ACH[k]; return got[k] ? `<div class="on"><i aria-hidden="true">${A[0]}</i><div><b>${esc(A[1])}</b><p>${esc(A[2])}</p></div></div>` : `<div><i aria-hidden="true">🔒</i><div><b>${esc(A[1])}</b><p>${gAchGet(A[3])}</p></div></div>`; }).join('')}</div><footer><button class="big pri" data-game="title">Back</button></footer></div>`; };
