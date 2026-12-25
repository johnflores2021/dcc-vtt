"""Plays the game (play/) in headless Chrome and checks the parts the scenarios can't: two copies of the app talking to each other.
Run after build.py:
  python tests/run_game.py fight          only the part that was changed (GM, Dec 2026: "limit game tests to the feature being tested"); several are fine: fight saferoom
  python tests/run_game.py                everything, in full 3D, for the occasional big sweep (one part alone uses 💡 Light 3D, which is quicker)
Parts: title, classes, world (rooms, walking), fight (turn, odds, moving, Guard), saferoom (rest, boxes, bag, shop, bug report), boss (the Boss, dying, Favorites, the tree), continue, table (its saves are left alone)"""
import asyncio, json, os, subprocess, sys
from playwright.async_api import async_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); PORT = str(20000 + os.getpid() % 20000); bad = []  # its own port, so a server left over from a stopped run can't serve an old build
def check(name, ok, got=''):
    print(('ok   ' if ok else 'FAIL ') + name + ('' if ok else f'  got {got}'), flush=True); ok or bad.append(name)
PARTS = ['title', 'classes', 'world', 'fight', 'saferoom', 'boss', 'continue', 'table']; WANT = sys.argv[1:]
if set(WANT) - set(PARTS): sys.exit('Parts: ' + ', '.join(PARTS))
on = lambda p: not WANT or p in WANT
async def main():
    srv = subprocess.Popen([sys.executable, '-m', 'http.server', PORT], cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        async with async_playwright() as p:
            b = await p.chromium.launch(channel='chrome', args=['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
            g = await b.new_page(viewport={'width': 1280, 'height': 760}); g.set_default_timeout(120000); errs = []; g.on('pageerror', lambda e: errs.append(str(e)[:300])); g.on('console', lambda m: errs.append(m.text[:300]) if m.type == 'warning' and ('fight' in m.text or 'game' in m.text) else None)
            E = lambda js: g.evaluate("js => document.getElementById('gameMaster').contentWindow.eval(js)", js); ev = g.evaluate; TABLE = "JSON.stringify(Object.entries(localStorage).filter(([k]) => !k.startsWith('dccgame.')))"
            await g.goto(f'http://localhost:{PORT}/index.html'); await ev("localStorage.setItem('dccvtt.core.v2.state-mark', 'table')"); before = json.loads(await ev(TABLE))
            await g.goto(f'http://localhost:{PORT}/play/'); await g.wait_for_url('**#play'); await g.wait_for_function('GP.ready'); WANT and await ev("localStorage.setItem('dccvtt.light25d', 'on')"); check('the title opens and the hidden game master answers', True)
            if on('title'):
                r = await ev("""(() => { const keep = localStorage.getItem('meta'), out = []; for (const m of [{ fame: 10, runs: 3, best: 2, perks: { health: 2, box: 1 } }, { v: 2, fame: 40, runs: 5, perks: { health: 2, armor: 1 } }]) { localStorage.setItem('meta', JSON.stringify(m)); out.push(gameMeta().pool); } keep ? localStorage.setItem('meta', keep) : localStorage.removeItem('meta'); return out; })()""")
                check('old Fame and what its upgrades cost come back as a shared pool', r == [270, 490], r)  # 10 + 60 + 120 + 80; 40 + 50 + 100 + 2 x 150
            async def start(cls):
                await ev("GP.view = 'title'; gameUI()"); await g.click('[data-game=make]'); await g.click(f'[data-game=cls][data-v={cls}]'); await g.wait_for_function("GP.doll && GP.doll.name"); kit = await ev("[gameModel(GP.make).hbSlots, gameModel(GP.make).g.mp, gameModel(GP.make).gold, equippedItems(gameModel(GP.make)).map(i => i.name).join()]"); await g.click('[data-game=start]')
                await g.wait_for_function("GP.view === 'play' && state.game.status === 'play' && !!dkMe() && V25.toks.size > 0"); got = await ev("[dkMe().hbSlots, dkMe().g.mp, dkMe().gold, equippedItems(dkMe()).map(i => i.name).join()]"); check(f'{cls}: what was shown is what you get', kit == got, [kit, got]); return got
            async def meet(): # stand 3 squares from the nearest group, in the open
                await E("""mutate(() => { const t = gameCrew()[0], ms = state.tokens.filter(m => m.kind === 'mob' && !m.dead); let best = null; for (const m of ms) for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) { const p = { x: m.x + x, y: m.y + y, size: 1 }; if (gDist(p, m) !== 15 || GM.L.cell[p.y * GM.L.cols + p.x] !== 1 || state.tokens.some(o => o.x === p.x && o.y === p.y) || !losOK({ ...t, ...p }, m) || !findPath({ ...t, ...p }, p, { x: m.x - 1, y: m.y })) continue; best = best || [p, m]; } if (best) { t.x = best[0].x; t.y = best[0].y; gJoin([best[1]], 'test', t); } })""")
                await g.wait_for_function('!!gFight()')
            ALL = [('rogue', [90, 0, 15]), ('ranger', [100, 0, 0]), ('wizard', [75, 12, 0]), ('fighter', [110, 0, 0])]
            for c, want in (ALL if on('classes') else ALL[-1:]) if set(WANT) != {'title'} else []:
                got = await start(c); check(f'{c}: Health, Mana, gold', got[:3] == want, got)
            if on('world'):
                m = await ev("({ mobs: 0, title: document.title, bar: document.querySelectorAll('#gameHud .ghRow button').length, deck: getComputedStyle(document.querySelector('#deckApp')).display })"); check('the bar has the Fighter’s buttons and the table’s panel is gone', m['bar'] == 6 and m['deck'] == 'none', m)
                n = await E("(() => { const by = {}; for (const t of state.tokens) if (t.kind === 'mob') (by[t.grp] = by[t.grp] || []).push(t.name); return Object.values(by).map(q => q.sort().join()); })()"); easy = [sorted(q) for q in await ev('GAME_GROUPS.easy')]; check('every room but the first has one of the easy groups', len(n) >= 3 and all(sorted(x.split(',')) in easy for x in n), n)
                x = await ev("dkMe().x + ',' + dkMe().y"); await g.keyboard.down('d'); await g.wait_for_timeout(1500); await g.keyboard.up('d'); await g.keyboard.down('a'); await g.wait_for_timeout(700); await g.keyboard.up('a'); await g.wait_for_timeout(300)
                check('walking about with the keys', await ev("!!gFight() || dkMe().x + ',' + dkMe().y") != x)
            if on('world') or on('fight'):
                check('a Fighter has no Sneak button', await ev("!document.querySelector('[data-game=sneak]')")); await start('rogue'); await g.wait_for_function("!!dkMe().sneak"); await g.wait_for_timeout(1500); check('a Rogue sneaks from the start, kneeling', await ev("!!document.querySelector('[data-game=sneak].on') && V25.toks.get(dkMe().id).body.low > .9")); await g.screenshot(path='/tmp/game-sneak.png')
                r = await E("(() => { const t = gameCrew()[0], m = state.tokens.find(q => q.kind === 'mob'), keep = [stealthVs, m.x, m.y], out = []; stealthVs = () => false; const q = [...findPath(t, t, null, 20)].map(([k]) => k.split(',').map(Number)).filter(([x, y]) => gDist(t, { x, y, size: 1 }) === 10 && losOK(t, { ...m, x, y })); [m.x, m.y] = q[0]; out.push(q.length > 0, t.g.at0 === CK(t.x, t.y), walkSneakCheck(t, t).length); const a0 = t.g.at0; t.g.at0 = '-1,-1'; out.push(walkSneakCheck(t, t).length); t.g.at0 = a0; [stealthVs, m.x, m.y] = keep; return out; })()"); check('a Mob in plain sight can’t spot you before your first step, and can after', r[:3] == [True, True, 0] and r[3] > 0, r)
                await g.keyboard.press('c'); await g.wait_for_function("!dkMe().sneak"); await g.keyboard.press('c'); await g.wait_for_function("!!dkMe().sneak"); await start('fighter')
            if on('fight'):
                await meet(); await g.wait_for_function('gameMyTurn()'); await g.wait_for_timeout(600)
                check('nothing of the table’s combat is on', await E('!state.combat.active && !state.roll')); mine = await ev("(() => { const m = gFoes()[0], O = gOdds(gStatsOf(dkMe()), 'strike', gCtx(dkMe(), m)); return [m.id, O.hit, O.lo, O.hi, O.crit]; })()"); check('the odds on screen are the ones the game master rolls', mine == await E(f"(() => {{ const m = tok('{mine[0]}'), t = gameCrew()[0], O = gOdds(gStatsOf(t), 'strike', gCtx(t, m)); return [m.id, O.hit, O.lo, O.hi, O.crit]; }})()"), mine)
                s0 = await ev("dkMe().g.f.step"); hidden = await ev("dkMe().inventory.length > 0 && !JSON.stringify(state).includes('\"items\"')"); check('a turn starts with an attack and a spare Action, no free steps', s0 == 0 and await ev("dkMe().g.f.atk === 1 && dkMe().g.f.spare === 1")); check('sealed boxes stay sealed on the player’s screen', hidden)
                await g.wait_for_timeout(2500); tip = ''
                for _ in range(3): # the camera may still be leaning in
                    at = await ev("(() => { const id = gFoes()[0].id; for (let y = 60; y < 560; y += 8) for (let x = 60; x < 1220; x += 8) if (v25PickAt({ clientX: x + 3, clientY: y + 3 }).id === id && document.elementFromPoint(x + 3, y + 3) === V25.r.domElement) return [x + 3, y + 3]; return null; })()")
                    if at: await g.mouse.move(at[0] - 1, at[1]); await g.mouse.move(*at); await g.wait_for_timeout(900); tip = await ev("document.querySelector('#gameTip').hidden ? '' : document.querySelector('#gameTip').innerText")
                    if '% to hit' in tip.replace('\n', ' '): break
                check('pointing at a Mob shows the odds', '% to hit' in tip.replace('\n', ' '), [at, tip]); await g.screenshot(path='/tmp/game-tip.png'); await g.mouse.move(5, 300)
                async def walk(lo, hi): return await ev(f"(() => {{ const me = dkMe(), f = me.g.f; for (const [k, c] of findPath(me, me, null, {hi})) {{ const [x, y] = k.split(',').map(Number); if (c > {lo} && !state.tokens.some(o => !o.dead && o.x === x && o.y === y)) {{ dkSend('gameDo', {{ a: 'move', x, y }}); return c; }} }} return 0; }})()")
                sq = await ev("dkMe().x + ',' + dkMe().y"); await g.keyboard.down('d'); await g.wait_for_timeout(700); await g.keyboard.up('d'); check('WASD does nothing in a fight', await ev("dkMe().x + ',' + dkMe().y") == sq); check('no outlines until Move is pressed', await ev('!GP.reach')); await g.click('[data-game=move]'); await g.wait_for_function('GP.moving && !!GP.reach'); await g.wait_for_timeout(500)
                await g.screenshot(path='/tmp/game-move.png'); await g.keyboard.press('m'); await g.wait_for_function('!GP.moving'); check('Move toggles with M', True); keep = await E("JSON.stringify(gameCrew()[0].g.f)"); back = "mutate(() => { const t = gameCrew()[0]; t.g.f = %s; })" % keep
                await E("mutate(() => { const t = gameCrew()[0], L = GM.L; let best = null; for (let y = 0; y < L.rows; y += 2) for (let x = 0; x < L.cols; x += 2) { if (L.cell[y * L.cols + x] !== 1 || state.tokens.some(o => !o.dead && o.x === x && o.y === y)) continue; const n = findPath(t, { x, y }, null, 30).size; if (!best || n > best.n) best = { x, y, n }; } t.x = best.x; t.y = best.y; })"); await g.wait_for_timeout(1200) # the roomiest spot: Mobs can box you in
                one = await walk(10, 15); check('there is somewhere to walk with one move', one > 0, one)
                if one: await g.wait_for_function('dkMe().g.f && !dkMe().g.f.spare'); check('one move is the spare Action; the attack is still there', await ev('dkMe().g.f.atk === 1'), await ev('JSON.stringify(dkMe().g.f)')); await E(back); await g.wait_for_function('dkMe().g.f.spare === 1')
                await E("GM.busyTest = 1; gTurnOver = (o => function () { if (!GM.busyTest) o(); })(gTurnOver)")
                two = await walk(15, 30); check('and with two', two > 0, two)
                if two: await g.wait_for_function('dkMe().g.f && !dkMe().g.f.atk'); check('two moves cost the attack as well', await ev('dkMe().g.f.spare === 0')); await E(back); await g.wait_for_function('dkMe().g.f.atk === 1')
                await E("GM.busyTest = 0")
                await g.click('[data-game=ab][data-v=guard]'); await g.wait_for_function('dkMe().g.f && dkMe().g.f.guard === 10'); check('Guard spends the spare Action, not the attack', await ev('dkMe().g.f.spare === 0 && dkMe().g.f.atk === 1')); await g.screenshot(path='/tmp/game-fight.png')
                await g.keyboard.press(' '); await g.wait_for_function("!gFight() || gFight().turn === 'mobs' || gFight().n > 1"); check('Space ends the turn', True)
                await E("GM.fast = true"); await g.wait_for_function('!gFight()'); r = await ev("[dkMe() ? dkMe().hb : 0, state.game.kills, state.game.views, state.game.status]"); check('a fight plays out to the end', r[1] > 0 or r[3] == 'dead', r); print('after one fight:', r)
            if on('saferoom'):
                await E("(async () => { GM.fast = false; const t = gameCrew()[0]; mutate(() => { t.dead = false; t.hb = 50; state.game.status = 'play'; gameBox(t, {}); }); await gameArea(1); })()"); await g.wait_for_function("state.game.kind === 'safe' && state.game.status === 'play'"); await g.wait_for_timeout(800)
                await E("mutate(() => { const t = gameCrew()[0], n = state.game.things.find(q => q.npc === 'shop'); const s = gameSpot(n.x, n.y); t.x = s.x; t.y = s.y; t.gold = 200; gameTalk(t, 'rest'); })"); await g.wait_for_function("dkMe().gold === 200"); check('resting fills Health', await ev('dkMe().hb === dkMe().hbSlots'))
                await g.keyboard.press('b'); await g.click('#gameWin [data-v^="open|"]'); await g.wait_for_function('!!state.game.opened'); await g.wait_for_selector('.gwBox'); await g.screenshot(path='/tmp/game-box.png'); await g.click('[data-game=shown]'); check('a box opens in the saferoom', True)
                i = await E("(() => { const t = gameCrew()[0], q = gameGear('heavy', 'legs', 2); mutate(() => t.inventory.push(q)); return q.id; })()"); await g.click(f'#gameWin [data-v="wear|{i}"]'); await g.wait_for_function(f"dkMe().equip.legs === '{i}'"); check('wearing it changes the numbers', await ev('gStatsOf(dkMe()).less >= 24')); await g.screenshot(path='/tmp/game-bag.png'); await g.keyboard.press('Escape')
                gold = await ev('dkMe().gold'); await ev("GP.win = 'shop'; gameUI()"); await g.click('#gameWin [data-v^="buy|"]'); await g.wait_for_function(f'dkMe().gold < {gold}'); await g.screenshot(path='/tmp/game-shop.png'); check('the shop sells', await ev('dkMe().gold') == gold - 12, await ev('dkMe().gold')); await g.keyboard.press('Escape')
                await g.context.grant_permissions(['clipboard-read', 'clipboard-write']); await g.click('#gameRight [data-v=bug]'); await g.fill('#gameBug', 'it broke'); await g.click('[data-game=bugcopy]'); await g.wait_for_function("GP.win === ''"); c = await ev('navigator.clipboard.readText()'); check('🐞 copies the report with the version and class', 'it broke' in c and 'Fighter' in c and 'v.0' in c, c)
            if on('boss'):
                await E("gameArea(3)"); await g.wait_for_function("state.game.kind === 'boss' && state.game.status === 'play'"); check('alone the Boss has 560 Health', await E('tok(state.game.boss).hbSlots') == 560); await E("mutate(() => { const b = tok(state.game.boss); b.hb = 1; const t = gameCrew()[0], s = gameSpot(b.x, b.y); t.x = s.x; t.y = s.y; gJoin([b], 'x', t); gHurt(b, 5); })"); await g.wait_for_function("(state.game.things || []).some(t => t.k === 'exit') && !gFight()")
                check('beating him opens the stairs, gives a Level and 2,000 viewers', await ev('dkMe().g.level === 2 && state.game.views >= 2000'), await ev('[dkMe().g.level, state.game.views]')); v = await ev('state.game.views')
                await E("mutate(() => gHurt(gameCrew()[0], 9999))"); await g.wait_for_function("state.game.status === 'dead'"); await g.wait_for_timeout(300); await g.screenshot(path='/tmp/game-dead.png'); check('dying pays the class 1 Favorite for 10 viewers', await ev('gameMeta().cls.fighter.fav') == v // 10 and await ev('gameMeta().cls.rogue.fav') == 0, await ev('gameMeta()'))
                await g.click('[data-game=tree]'); await g.click('.gtN[data-v="health"]'); f0 = await ev('gameMeta().cls.fighter.fav'); await g.click('[data-game=buy]'); await g.wait_for_function('gameMeta().cls.fighter.tree.health === 1'); check('the first point costs 50', await ev('gameMeta().cls.fighter.fav') == f0 - 50)
                check('a locked node can’t be bought', await ev("gameNode('fighter', 'melee.f')") is False); got = await start('fighter'); check('the next Fighter is tougher', got[0] == 120, got); await ev("GP.view = 'tree'; GP.treeCls = 'fighter'; gameUI()"); await g.click('[data-game=unspend]'); await g.wait_for_function('!gameMeta().cls.fighter.tree.health'); check('taking it back returns everything', await ev('gameMeta().cls.fighter.fav') == f0)
            if on('continue'):
                hp = await ev('dkMe().hbSlots')
                await g.goto(f'http://localhost:{PORT}/play/?again'); await g.wait_for_url('**#play'); await g.wait_for_function('GP.ready'); await g.click('[data-game=continue]'); await g.wait_for_function("GP.view === 'play' && state.game.status === 'play' && !!dkMe()"); check('Continue picks the run up', await ev('dkMe().hbSlots') == hp)
            if on('table'):
                await g.goto(f'http://localhost:{PORT}/index.html?x'); A = dict(json.loads(await ev(TABLE))); check("the table's own saves are untouched", all(A.get(k) == v for k, v in before), [k for k, v in before if A.get(k) != v]); check('the table keeps its own combat', await ev("typeof startCombat === 'function' && GAME === ''"))
            check('no page errors', not errs, errs); await b.close()
    finally: srv.kill()
    sys.exit(1 if bad else 0)
asyncio.run(main())
