"""Plays the game for real, without a screen: whole runs on real generated maps with walls, distance and sight, by a stand-in player (gBot in 1602). Slower but truer than sim_game.js.
python tests/play_game.py [runs per class] [points spent in the tree, e.g. 0,7,15]   (after build.py)"""
import asyncio, json, os, subprocess, sys
from playwright.async_api import async_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); PORT = str(20000 + os.getpid() % 20000); N = int(sys.argv[1]) if len(sys.argv) > 1 else 10; PTS = [int(x) for x in (sys.argv[2] if len(sys.argv) > 2 else '0,7').split(',')]
SIM = json.loads(subprocess.run(['node', '-e', "const S=require('./tests/sim_game.js');const o={};for(const k in S.SPEC){o[k]={};for(const n of %s)o[k][n]=S.treeAt(k,n)}console.log(JSON.stringify(o))" % json.dumps(PTS)], cwd=ROOT, capture_output=True, text=True).stdout)
JS = r'''async ([cls, tree, runs]) => {
  GM.fast = true; renderBoard = renderSide = renderHud = () => {}; pushUndo = () => {}; broadcast = () => {}; saveMap = () => {}; mutate = fn => { if (fn() !== false) tidy(); }; const out = [], M = gameMeta(); M.cls[cls].tree = tree; gameSave(M);
  const best = t => { const v = i => { let n = 0; const S = gStatsOf(t); for (const k in i.gm || {}) n += ({ hp: 1, red: 5, dodge: 5, dmg: 4, wdmg: 4, spell: cls === 'wizard' ? 4 : 0, crit: 4, acc: 4, mana: S.manaMax ? 5 : 0, stealth: cls === 'rogue' ? 2 : 0, block: S.shield ? 2 : 0, rank: 10 })[k] * i.gm[k] || 0; return n; };
    for (const i of t.inventory.filter(q => q.gm && !equippedIds(t).includes(q.id))) { const cur = i.skill ? itemOf(t, t.equip.handR) : i.shield ? itemOf(t, t.equip.handL) : itemOf(t, t.equip[i.slot]); if (i.skill && i.skill !== GAME_CLASSES[cls].weapon) continue; if (!cur || v(i) > v(cur)) gameBag(t, { a: 'wear', id: i.id }); } };
  for (let r = 0; r < runs; r++) { const L = { at: '', fights: 0, rounds: 0, lost: [] }; await gameNew([{ name: 'Bot', cls, figure: null }], { dev: 'bot' }); const g = state.game; let guard = 0;
    while (state.game.status === 'play' && guard++ < 60) { const t = gameCrew()[0], G2 = state.game; if (!t || t.dead) { gameTick(); await new Promise(r => setTimeout(r, 5)); gameTick(); break; }
      if (G2.kind === 'safe') { if (G2.area === 5 || gRests(G2) > 1 || t.hb < gStatsOf(t).hpMax * .4) gameTalk(t, 'rest'); for (const b of t.inventory.filter(i => i.gbox)) gameBag(t, { a: 'open', id: b.id }); best(t); for (let k = 0; k < 4; k++) { const s = G2.shop.find(q => q.item.gk === 'potion'); if (s) gameBag(t, { a: 'buy', id: s.id }); } await gameArea(gNextArea(G2)); continue; }
      const live = state.tokens.filter(m => m.kind === 'mob' && !m.dead); if (!live.length) { if (G2.bosses) { L.at = 'won'; break; } await gameArea(gNextArea(G2)); continue; }
      { const w = (G2.things || []).find(q => q.k === 'spring' && !q.open); if (w && t.hb < gStatsOf(t).hpMax * .7) gameQuietUse(w, t); } /* v.0668 */ const m = live[0], W = GM.L, sp = []; if (L.map !== state.map.gen) { L.map = state.map.gen; const keep = state.walls, ts = state.tokens; state.walls = keep.map(w => w[4] === 'door' ? [...w.slice(0, 4), 'open', ...w.slice(5)] : w); state.tokens = [t]; L.can = new Set(findPath(t, t, null, 9999).keys()); state.tokens = ts; state.walls = keep; } for (let y = 0; y < W.rows; y++) for (let x = 0; x < W.cols; x++) { if (W.cell[y * W.cols + x] !== 1 || !L.can.has(CK(x, y)) || gDist({ x, y, size: 1 }, m) < 25 || gDist({ x, y, size: 1 }, m) > 45 || !losOK({ ...t, x, y }, m) || !findPath({ ...t, x, y }, { x, y }, null, 400).has(CK(m.x, m.y)) && ![...findPath({ ...t, x, y }, { x, y }, null, 90).keys()].some(k => { const [a, b] = k.split(',').map(Number); return gDist({ x: a, y: b, size: 1 }, m) <= 5; })) continue; const p = { x, y, size: 1 }, d = gDist(p, m); if (d >= 25 && d <= 45 && losOK({ ...t, x, y }, m) && !state.tokens.some(o => o !== t && !o.dead && o.x === x && o.y === y)) sp.push([x, y]); }
      const q = sp.length ? sp[Math.floor(Math.random() * sp.length)] : (() => { const s = gameSpot(m.x + 3, m.y); return [s.x, s.y]; })(); t.x = q[0]; t.y = q[1]; const h0 = t.hb, S0 = gStatsOf(t);
      if (cls === 'rogue' && Math.random() * 100 < 75) t.sneak = {}; if (S0.ranged || cls === 'wizard') await gDo(t, { a: 'use', ab: S0.ranged ? 'strike' : 'bolt', target: m.id }); else if (t.sneak) { const a = gameSpot(m.x, m.y); t.x = a.x; t.y = a.y; await gDo(t, { a: 'use', ab: 'strike', target: m.id }); } else gJoin([m]);
      if (!gFight() && !m.dead) gJoin([m]); for (let k = 0; k < 20000 && gFight(); k++) await new Promise(r => setTimeout(r, 0)); L.fights++; L.at = G2.kind === 'boss' ? 'boss' : G2.area > 2 ? 'third' : G2.area ? 'second' : 'first'; if (G2.kind === 'boss' && !t.dead) { L.at = 'won'; break; } }
    const t = gameCrew()[0]; out.push([L.at, L.fights, gameFavs(state.game), t.g.sk[GAME_CLASSES[cls].weapon] ? Math.max(...Object.entries(t.g.sk).filter(([k]) => /Longsword|Dagger|Bow|Dirt/.test(k)).map(([, v]) => v.r)) : 0]); state.game.status = 'dead'; }
  return out; }'''
async def main():
    srv = subprocess.Popen([sys.executable, '-m', 'http.server', PORT], cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        async with async_playwright() as p:
            b = await p.chromium.launch(channel='chrome', args=['--no-sandbox']); sem = asyncio.Semaphore(2)
            async def one(cls, n):
                async with sem:
                    c = await b.new_context(); g = await c.new_page(); await g.bring_to_front(); g.set_default_timeout(900000); errs = []; g.on('pageerror', lambda e: errs.append(str(e)[:300])); g.on('console', lambda m: errs.append(m.text[:300]) if m.type == 'warning' and 'fight' in m.text else None)
                    await g.goto(f'http://localhost:{PORT}/index.html#engine-bot'); await g.wait_for_function("typeof gBot === 'function' && document.readyState === 'complete'"); r = await g.evaluate(JS, [cls, SIM[cls][str(n)], N]); await c.close()
                    q = lambda *k: round(100 * sum(x[0] in k for x in r) / len(r)); print(f"{cls:8} {n:3} points: saferoom {100 - q('first'):3}%  Boss {q('boss', 'won'):3}%  beats him {q('won'):3}%  Favorites {sum(x[2] for x in r) // len(r):4}  fights {sum(x[1] for x in r) / len(r):.1f}  best Rank {sum(x[3] for x in r) / len(r):.1f}", errs[:2] or '', flush=True)
            await asyncio.gather(*[one(c, n) for c in (sys.argv[3].split(',') if len(sys.argv) > 3 else SIM) for n in PTS]); await b.close()
    finally: srv.kill()
asyncio.run(main())
