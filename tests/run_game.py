"""Plays the start of the game (play/) in headless Chrome and checks the parts the scenarios can't: two copies of the app talking to each other.
Run after build.py:  python tests/run_game.py"""
import asyncio, json, os, subprocess, sys
from playwright.async_api import async_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); PORT = '8791'; bad = []
def check(name, ok, got=''):
    print(('ok   ' if ok else 'FAIL ') + name + ('' if ok else f'  got {got}')); ok or bad.append(name)
GROUPS = """E(`(() => { const keep = JSON.stringify(state), out = [], L = GM.L, had = state.map.gen; for (let k = 0; k < 30; k++) { state.tokens = gameCrew().slice(0, 1); for (let c = 1; c < CREW; c++) state.tokens.push({ ...state.tokens[0], id: 'x' + c });
  genPopulate({ ...L, seed: 'g' + k }, { rooms: 7, mobZone: GAME_ZONE, threat: gameThreat(gameCrew().length, FIRST), ...(FIRST ? { only: GAME_EASY } : {}), ...(FIRST ? {} : { must: { name: 'Scat Thug', rooms: 2 } }) }, []); const at = L.rooms.map(r => state.tokens.filter(t => t.genMob && t.x >= r.x && t.x < r.x + r.w && t.y >= r.y && t.y < r.y + r.h)).filter(q => q.length).map(q => [q[0].name, q.length]); out.push(at); if (state.tokens.filter(t => t.genMob && t.name === 'Scat Thug').length < 2 && !FIRST) out.push([99]); }
  state = normalize(JSON.parse(keep)); return out; })()`)"""
def groups(crew, first): return GROUPS.replace('CREW', str(crew)).replace('FIRST', 'true' if first else 'false')
async def main():
    srv = subprocess.Popen([sys.executable, '-m', 'http.server', PORT], cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        async with async_playwright() as p:
            b = await p.chromium.launch(channel='chrome', args=['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
            g = await b.new_page(viewport={'width': 1280, 'height': 760}); g.set_default_timeout(120000); errs = []; g.on('pageerror', lambda e: errs.append(str(e)[:200]))
            await g.goto(f'http://localhost:{PORT}/index.html'); await g.evaluate("localStorage.setItem('dccvtt.core.v2.state-mark', 'table')"); before = json.loads(await g.evaluate("JSON.stringify(Object.entries(localStorage).filter(([k]) => !k.startsWith('dccgame.')))"))
            async def start(cont):
                await g.goto(f'http://localhost:{PORT}/play/')
                try: await g.wait_for_selector('[data-game=make]:not([disabled])', timeout=45000)
                except Exception:
                    print('stuck at the title:', await g.evaluate("JSON.stringify([GP.ready, GP.view, GP.tries, state.game && state.game.status, performance.now(), document.querySelector('#gamePage').innerText.slice(0, 200)])"))
                    for f in g.frames: print(f.url, await f.evaluate("JSON.stringify([document.readyState, typeof state === 'undefined' ? 'no state' : [state.tokens.length, state.game && state.game.status, !!chan]])"))
                    raise
                if cont: await g.click('[data-game=continue]')
                else:
                    await g.click('[data-game=make]'); await g.wait_for_function("GP.doll && GP.doll.o"); await g.wait_for_timeout(500)
                    for b in ('[data-v="hair|1"]', '[data-v="top|1"]', '[data-v=caster]', '[data-v=male]', '[data-v=female]', '[data-game=dice]', '[data-v=melee]'):
                        await g.click(b); await g.wait_for_timeout(400)
                        if not await g.evaluate("(() => { const c = document.querySelector('#gameDoll'), r = c.width / c.height, s = c.clientWidth / c.clientHeight; return c.width >= c.clientWidth && Math.abs(r - s) < 0.02; })()"): check('the figure keeps its size after ' + b, False)
                    looks = {}; perk = await g.evaluate("gamePerk('armor')")
                    for f in ('melee', 'brawler', 'ranged', 'caster'):
                        await g.click(f'[data-v={f}]'); await g.click('[data-game=kit][data-v="1"]'); await g.wait_for_function("GP.doll.name === dollName(dollOf(gameModel(GP.make)))"); await g.wait_for_timeout(700); await g.screenshot(path=f'/tmp/make-{f}.png')
                        looks[f] = await g.evaluate("GP.doll.name")
                    if not (('+R' in looks['melee']) and all(('+A' in q) == bool(perk) for q in looks.values()) and ('+R' in looks['ranged'] or '+L' in looks['ranged']) and ('staff' in looks['caster'] and 'cape' in looks['caster'])): check('each build shows its gear', False, looks)
                    global picked; picked = await g.evaluate("[gameStart(GP.make), GP.doll.name]")
                    await g.fill('#gameName', 'Tess'); await g.click('[data-game=start]')
                await g.wait_for_function("GP.view === 'play' && state.game.status === 'play'"); await g.evaluate("window.E = s => document.querySelector('#gameMaster').contentWindow.eval(s)"); await g.wait_for_timeout(3000)
            await start(False)
            check('the crawler is there, with 10 slots and a light', await g.evaluate("dkMe().name === 'Tess' && dkMe().hbSlots === 10 && dkMe().buffs.some(q => q.light)"))
            check('the crawler that walks in is the one that was shown', await g.evaluate("dollName(dollOf(dkMe()))") == picked[1] and await g.evaluate(f"dkMe().spells.some(q => q.name === {json.dumps(picked[0])})"), picked)
            check('the player is not told where the exit is', await g.evaluate("!state.game.things.some(t => t.k === 'exit')"))
            check('Mobs out of sight stay unknown', await g.evaluate("E('state.tokens.filter(t => t.kind === \"mob\").length') > state.tokens.filter(t => t.kind === 'mob').length"))
            early = await g.evaluate("E(\"JSON.stringify([...new Set(state.tokens.filter(t => t.kind === 'mob').map(t => t.name))])\")"); check('the first area holds only the gentler Mobs', 0 < len(json.loads(early)) and set(json.loads(early)) <= {'Gobblin’ Gators', 'Scat Thug', 'Pack Rat'}, early)
            first = [n for q in await g.evaluate(groups(1, True)) for n in q]; check('solo, before the first saferoom: Pack Rats in pairs, others alone', len(first) > 60 and all(n == (2 if k == 'Pack Rat' else 1) for k, n in first), first)
            raw = await g.evaluate(groups(1, False)); later = [n for q in raw for n in q]; check('solo, after it: the hard ones alone, now and then two of the others, and the quest Mobs are there', [99] not in raw and all(n == 1 for k, n in later if k in ('Rayzer', 'Trash Princess', 'Riff Roughers')) and {n for k, n in later} == {1, 2}, later)
            print('pairs', round(sum(n == 2 for k, n in later) / len(later), 2), 'of', len(later), 'rooms')
            four = [n for q in await g.evaluate(groups(4, False)) for n in q]; check('four crawlers: 2 hard ones or 4-5 of the others', sum(n == 2 if k in ('Rayzer', 'Trash Princess', 'Riff Roughers') else n in (4, 5) for k, n in four) / len(four) > 0.85, four)
            await g.evaluate("E(\"mutate(() => { state.tokens = gameCrew(); })\")")
            was = await g.evaluate("[dkMe().x, dkMe().y]")
            for k in 'sadw':
                await g.keyboard.down(k); await g.wait_for_timeout(1500); await g.keyboard.up(k)
                if await g.evaluate("[dkMe().x, dkMe().y].join()") != ','.join(map(str, was)): break
            check('the keys walk', await g.evaluate("[dkMe().x, dkMe().y].join()") != ','.join(map(str, was)))
            await g.evaluate("E('gameArea(1)')"); await g.wait_for_function("state.game.area === 1 && state.game.status === 'play'"); await g.wait_for_timeout(3000)
            check('three people in the saferoom, and everybody is safe', await g.evaluate("state.game.things.filter(t => t.k === 'npc').length === 3 && inSaferoom(dkMe())"))
            await g.evaluate("E(\"mutate(() => { gameBox(gameCrew()[0], 'bronze', { armor: true }); gameCrew()[0].hb = 3; gameCrew()[0].gold = 99; })\")"); await g.wait_for_timeout(800)
            await g.evaluate("(() => { const t = state.game.things.find(q => q.npc === 'guide'); gameGoUse(t); })()"); await g.wait_for_selector('.gmTalk'); await g.click('[data-v=rest]'); await g.wait_for_timeout(1500); await g.click('[data-game=bye]')
            check('resting fills the Health Bar', await g.evaluate("dkMe().hb === dkMe().hbSlots"))
            await g.click('[data-deck=tab][data-id=inv]'); await g.click('[data-deck=openBox]:not([disabled])'); await g.wait_for_timeout(2500)
            check('the box opens and holds armor', await g.evaluate("!dkMe().inventory.some(i => i.lootBox) && dkMe().inventory.some(i => i.armor)"), await g.evaluate("JSON.stringify(dkMe().inventory.map(i => i.name))"))
            await g.screenshot(path=os.environ.get('SHOT', '/tmp/game.png'))
            await g.evaluate("E(\"mutate(() => { const t = gameCrew()[0]; for (const n of ['Dynamite Stick', 'Molotov Cocktail', 'Pipe Bomb', 'Hand Grenade']) { const i = normItem({ id: uid(), name: n, slot: 'none', consumable: true, qty: 2, notes: '1d6 Fire, Blast 5 ft.' }); t.inventory.push(i); t.hotbar.push({ type: 'item', ref: i.id }); } })\")"); await g.wait_for_timeout(700)
            await g.click('[data-deck=tab][data-id=combat]'); await g.wait_for_timeout(400); check('the Combat tab opens while carrying explosives', await g.evaluate("deckTab === 'combat' && document.querySelectorAll('#deckApp [data-ab]').length > 0 && document.querySelectorAll('#deckApp img[src*=explosive-]').length > 0"), await g.evaluate("JSON.stringify([deckTab, document.querySelectorAll('#deckApp [data-ab]').length, [...document.querySelectorAll('#deckApp img')].map(i => i.src.split('/').pop()).filter(s => /expl/.test(s))])"))
            n = await g.evaluate("dkMe().inventory.length"); await g.click('[data-deck=tab][data-id=shop]'); await g.click('[data-inv=buy]:not([disabled]) >> nth=2'); await g.wait_for_timeout(1200)
            check('buying works', await g.evaluate("dkMe().gold") < 99 and await g.evaluate("dkMe().inventory.length") >= n)
            await start(True)
            check('Continue comes back to the same crawler and area', await g.evaluate("dkMe().name === 'Tess' && state.game.area === 1"))
            kite = await g.evaluate('''E(`(() => { const t = gameCrew()[0], e = BESTIARY.find(x => x.zone === GAME_ZONE && x.name === 'Scat Thug'), keep = JSON.stringify(state), out = []; spawnFromBestiary(e, 1);
              const m = state.tokens[state.tokens.length - 1]; m.scene = 'combat'; m.unaware = false; state.combat.active = true; state.objects = []; state.walls = []; t.x = 6; t.y = 5; const plan = (r, x) => { state.combat.round = r; m.x = x; m.y = 5; state.decls = []; const p = aiPlanOne(m, []); out.push(p ? p.cost : 'none'); };
              plan(1, 10); plan(2, 7); plan(3, 7); plan(4, 7); state = normalize(JSON.parse(keep)); return out.join(); })()`)''')
            k = kite.split(','); check('a ranged Mob holds at 20 ft, backs off one Step when crowded, then stands', k[0] == '0' and 0 < float(k[1]) <= 10 and k[2] == '0' and 0 < float(k[3]) <= 10, kite)
            ret = await g.evaluate('''E(`(() => { const keep = JSON.stringify(state), t = gameCrew()[0], e = BESTIARY.find(x => x.zone === GAME_ZONE && x.name === 'Scat Thug'); state.objects = []; t.x = 5; t.y = 5; spawnFromBestiary(e, 2); const [a, b] = state.tokens.slice(-2); [a, b].forEach((m, i) => { m.scene = 'combat'; m.unaware = false; m.x = 6; m.y = 5 + i; }); a.dead = true;
              state.combat.active = true; state.combat.round = 1; state.combat.step = 3; state.game.status = 'play'; state.roll = { id: 'rr', crawlerId: t.id, label: 'Club vs ' + a.name, kind: 'attack', dc: 12, dice: [9], mode: 'normal', modText: '', hints: [], nat: 9, kept: 9, total: 12, mod: 3, intervene: [], ctx: { attack: { name: 'Club', range: 5, dmg: '1d6', onHit: [] }, targetId: a.id, retarget: a.name } }; gameTick(); const r = state.roll, ok = r && !r.ctx.retarget && r.ctx.targetId === b.id; state = normalize(JSON.parse(keep)); return ok; })()`)''')
            check('an attack on a Mob that just died goes to the next one', ret)
            await g.evaluate("E('gameArea(3)')"); await g.wait_for_function("state.game.area === 3 && state.game.status === 'play'"); await g.wait_for_timeout(1500)
            boss = await g.evaluate("E(\"JSON.stringify((() => { const b = tok(state.game.boss); return [b.hb, b.hbSlots, ...[1, 2, 3, 4, 6].map(n => gameBossSlots(n, 11))]; })())\")"); check('the Boss has 6 slots against one crawler, and his full 11 against four', json.loads(boss) == [6, 6, 6, 8, 10, 11, 11], boss)
            await g.evaluate("E('gameArea(1)')"); await g.wait_for_function("state.game.area === 1 && state.game.status === 'play'"); await g.wait_for_timeout(1500)
            await g.evaluate("E(\"mutate(() => { state.game.kills = 20; gameCrew()[0].dead = true; })\")"); await g.wait_for_selector('.gmFame'); await g.wait_for_timeout(500)
            check('death ends the run and pays Fame (20 Mobs, 1 area = 240)', await g.evaluate("gameMeta().fame === 240 && !localStorage.getItem('checkpoint')"), await g.evaluate("JSON.stringify(gameMeta())"))
            await g.click('[data-game=title]'); await g.click('[data-v=health]'); await g.wait_for_timeout(900); check('Fame buys a perk for 50; the rest then cost 100, the strong ones 200', await g.evaluate("gamePerk('health') === 1 && gameMeta().fame === 190 && Object.keys(GAME_PERKS).every(k => gamePerkCost(k) === (k === 'box' || k === 'armor' ? 200 : 100))")); await g.screenshot(path=os.environ.get('SHOT', '/tmp/game.png').replace('.png', '2.png'))
            await g.click('[data-game=reset]'); await g.wait_for_timeout(900); check('a reset gives all the Fame back', await g.evaluate("gamePerk('health') === 0 && gameMeta().fame === 240 && gamePerkPrice() === 50 && !document.querySelector('[data-game=reset]')"), await g.evaluate("JSON.stringify(gameMeta())"))
            await g.click('[data-v=health]'); await g.wait_for_timeout(900)
            await g.evaluate("localStorage.setItem('meta', JSON.stringify({ ...gameMeta(), perks: { ...gameMeta().perks, armor: 3 } }))")
            suits = await g.evaluate("JSON.stringify(Object.keys(GAME_ARMOR).map(f => { const t = gameCrawler({ focus: f, figure: dollNew('male') }); return [f, equippedIds(t).map(id => itemOf(t, id)).filter(i => i.armor).map(i => i.name), ['dr', 'evade', 'hbs', 'crit', 'mp'].map(k => gearMod(t, k))]; }))")
            want = {'melee': [3, -3, 0, 0, 0], 'brawler': [0, -1, 6, 0, 0], 'ranged': [0, 0, 0, 12, 0], 'caster': [0, 0, 0, 0, 3]}
            check('the Armored perk: three pieces, each build in its own material with its bonuses', all(len(q[1]) == 3 and q[2] == want[q[0]] for q in json.loads(suits)), suits)
            worn = await g.evaluate('''E(`(() => { const keep = JSON.stringify(state), t = gameCrawler({ focus: 'melee', figure: dollNew('male') }), o = {}; t.hbSlots = t.hb = 20; t.inventory.push(...['torso', 'legs'].map(k => normItem({ id: 'm' + k, ...gameArmorPiece('mail', k) }))); const bare = equippedItems(t).filter(i => i.armor).map(i => i.id); bare.forEach(id => unequip(t, id));
              t.hbGear = 0; t.hbSlots = 20; t.hb = 20; equipItem(t, 'mtorso'); equipItem(t, 'mlegs'); gameWorn(t); o.on = [t.hbSlots, t.hb]; t.equip.torso = t.equip.legs = ''; gameWorn(t); o.off = [t.hbSlots, t.hb];
              t.inventory.push(...ARMOR_SLOTS.map(k => normItem({ id: 'l' + k, ...gameArmorPiece('leather', k) }))); ARMOR_SLOTS.forEach(k => equipItem(t, 'l' + k)); state.tokens = [t]; o.pct = gearMod(t, 'crit'); let n = 0, miss = 0; for (let i = 0; i < 4000; i++) { state.roll = { id: 'r', crawlerId: t.id, label: 'x', kind: 'attack', dc: 12, nat: 10, kept: 10, total: 13, mod: 3, intervene: [], ctx: {} }; revealRoll(); if (state.roll.tier === 'Critical Hit') n++;
                if (i < 600) { state.roll = { ...state.roll, revealed: false, total: 5, nat: 2 }; revealRoll(); if (/Success|Hit/.test(state.roll.tier)) miss++; } } o.crit = Math.round(n / 40); o.miss = miss; state = normalize(JSON.parse(keep)); return JSON.stringify(o); })()`)'''); W = json.loads(worn)
            check('mail adds slots without healing and takes them away; full leather crits on about 24% of hits, never on a miss', W['on'] == [24, 20] and W['off'] == [20, 20] and W['pct'] == 24 and 20 <= W['crit'] <= 28 and W['miss'] == 0, worn); print(suits)
            order = await g.evaluate('''(() => { const keep = localStorage.getItem('meta'), all = Object.entries(GAME_PERKS).flatMap(([k, p]) => Array(p[3]).fill(k)), pay = l => { const perks = {}; let sum = 0; for (const k of l) { localStorage.setItem('meta', JSON.stringify({ v: 2, perks })); sum += gamePerkCost(k); perks[k] = (perks[k] || 0) + 1; localStorage.setItem('meta', JSON.stringify({ v: 2, perks })); if (gamePerkSpent() !== sum) return NaN; } return sum; };
              const out = [pay(['box', 'health']), pay(['health', 'box']), pay(all), pay(all.slice().reverse()), ...Array.from({ length: 20 }, () => pay(all.slice().sort(() => Math.random() - .5)))]; localStorage.setItem('meta', keep); return out; })()''')
            check('buying order never changes the total', order[0] == order[1] == 250 and len(set(order[2:])) == 1, order); print('everything costs', order[2])
            back = await g.evaluate("(() => { const keep = localStorage.getItem('meta'); localStorage.setItem('meta', JSON.stringify({ fame: 10, runs: 3, best: 2, perks: { health: 2, box: 1 } })); const m = gameMeta(); localStorage.setItem('meta', keep); return [m.fame, m.runs, Object.keys(m.perks).length, gameMeta().perks.armor].join(); })()")
            check('upgrades bought at the old prices are paid back (10 + 60 + 120 + 80)', back == '270,3,0,3', back)
            await g.click('[data-game=make]'); await g.wait_for_function("GP.doll && GP.doll.name.includes('+A')"); await g.wait_for_timeout(700); await g.screenshot(path='/tmp/make-armor.png'); await g.click('[data-game=title]')
            await start(False); check('the next crawler starts tougher', await g.evaluate("dkMe().hbSlots") == 11)
            await g.goto(f'http://localhost:{PORT}/index.html?x'); after = json.loads(await g.evaluate("JSON.stringify(Object.entries(localStorage).filter(([k]) => !k.startsWith('dccgame.')))")); A = dict(after)
            check("the table's own saves are untouched", all(A.get(k) == v for k, v in before), [k for k, v in before if A.get(k) != v])
            check('no page errors', not errs, errs); await b.close()
    finally: srv.kill()
    sys.exit(1 if bad else 0)
asyncio.run(main())
