#!/usr/bin/env python3
"""Runs every 🧪 Scenario in a headless browser against index.html. Exit code 1 if any fails.
Usage: python3 tests/run_scenarios.py [path/to/index.html]   (needs Playwright + Chrome)"""
import asyncio, json, os, sys
from playwright.async_api import async_playwright
HTML = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(__file__), '..', 'index.html'))
async def main():
    async with async_playwright() as p:
        exe = next((x for x in ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'] if os.path.exists(x)), None)
        b = await p.chromium.launch(executable_path=exe, args=['--no-sandbox']) if exe else await p.chromium.launch()
        pg = await b.new_page(viewport={'width': 1400, 'height': 900}); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
        await pg.goto('file://' + HTML); await pg.wait_for_timeout(2500)
        await pg.evaluate("document.querySelector('#tourLayer') && document.querySelector('#tourLayer').remove()")
        res = await pg.evaluate('scnCheckAll()')
        await b.close()
    bad = 0
    for r in res:
        print(('PASS ' if r['ok'] else 'FAIL ') + f"[{r['group']}] {r['name']}")
        for c in r['checks']:
            if not c['ok']: print(f"     ✘ {c['label']}  ({c['detail']})")
        bad += 0 if r['ok'] else 1
    if errs: print('page errors:', errs[:5])
    print(f"\n{len(res) - bad}/{len(res)} scenarios passed.")
    sys.exit(1 if bad or errs else 0)
asyncio.run(main())
