#!/usr/bin/env python3
"""Runs every 🧪 Scenario in a headless browser against index.html. Exit code 1 if any fails.
Usage: python3 tests/run_scenarios.py [--only TEXT] [path/to/index.html]   (needs Playwright + Chrome)
--only TEXT runs just the scenarios with TEXT in their group or name, e.g. --only "Dungeon Diver"; without it, all of them"""
import asyncio, json, os, sys
from playwright.async_api import async_playwright
ARGS = sys.argv[1:]; ONLY = ''
if '--only' in ARGS: i = ARGS.index('--only'); ONLY = ARGS[i + 1]; del ARGS[i:i + 2]
HTML = os.path.abspath(ARGS[0] if ARGS else os.path.join(os.path.dirname(__file__), '..', 'index.html'))
async def main():
    async with async_playwright() as p:
        exe = next((x for x in ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'] if os.path.exists(x)), None)
        b = await p.chromium.launch(executable_path=exe, args=['--no-sandbox']) if exe else await p.chromium.launch()
        pg = await b.new_page(viewport={'width': 1400, 'height': 900}); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
        await pg.goto('file://' + HTML); await pg.wait_for_timeout(2500)
        await pg.evaluate("document.querySelector('#tourLayer') && document.querySelector('#tourLayer').remove()")
        res = await pg.evaluate("async q => { const all = SCN.list; if (q) SCN.list = all.filter(s => (s.group + ' ' + s.name).toLowerCase().includes(q)); try { return await scnCheckAll(); } finally { SCN.list = all; } }", ONLY.lower())
        await b.close()
    bad = 0
    for r in res:
        print(('PASS ' if r['ok'] else 'FAIL ') + f"[{r['group']}] {r['name']}")
        for c in r['checks']:
            if not c['ok']: print(f"     ✘ {c['label']}  ({c['detail']})")
        bad += 0 if r['ok'] else 1
    if errs: print('page errors:', errs[:5])
    print(f"\n{len(res) - bad}/{len(res)} scenarios passed.")
    if not res: print('No scenario matches:', ONLY)
    sys.exit(1 if bad or errs or not res else 0)
asyncio.run(main())
