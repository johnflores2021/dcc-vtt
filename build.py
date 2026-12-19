#!/usr/bin/env python3
"""Build index.html (the whole app, one file) from the pieces in src/.

    python build.py           write index.html (and version.json, which open copies of the app check for updates)
    python build.py --check   build in memory and report whether index.html matches (changes nothing)

Needs only Python 3 — no packages. The output is the same single file as always: copy index.html to
C:\\DCC (or publish it to GitHub Pages) exactly as before.

How src/ is laid out
  page.html              the page shell; lines starting with @@ are filled in by this script:
                           @@include <path>            a file's text, as is
                           @@js                        every src/js/**/NNNN-name.js, in number order (folders don't matter)
                           @@json <id> <path> <style>  a data file, packed onto one line (style: compact | spaced)
                           @@art <id> <path>           the built-in token art: art.json + one picture per entry (slug.webp, or .jpg / .png)
  css/app.css            all styles
  js/<area>/NNNN-*.js    the app code. All files run as ONE script, in number order, so later files can use
                         (and wrap) anything defined in earlier ones. To add code, add a file with a number
                         between its neighbours (e.g. 1195-my-feature.js) — the gaps of 10 are there for that.
  online/room.module.js  the online-room (Firebase) module
  data/*.json            bestiary, catalog (skills/spells/debuffs), races & classes, neighborhood guides
  data/art/              built-in token pictures (slug.webp; .jpg/.png also work) and their crop/group info (art.json)
"""
import base64, hashlib, json, os, re, sys

ROOT = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(ROOT, 'src')
OUT = os.path.join(ROOT, 'index.html')
VER_OUT = os.path.join(ROOT, 'version.json')
MAN_OUT = os.path.join(ROOT, 'manifest.json')
# v.0478: every file the desktop app needs, with its size and fingerprint, so an installed app can download just what changed
MAN_DIRS = ['assets', 'maps', 'crawlers', 'boards']
MAN_SKIP = ('assets/skin/source/',)  # the GM's original Gemini sheets: never used by the game


def manifest_json():
    files = []
    for rel in ['index.html', 'version.json']:
        files.append(rel)
    for d in MAN_DIRS:
        for base, _dirs, names in os.walk(os.path.join(ROOT, d)):
            for n in names:
                rel = os.path.relpath(os.path.join(base, n), ROOT).replace(os.sep, '/')
                if not rel.startswith(MAN_SKIP):
                    files.append(rel)
    out = []
    for rel in sorted(files):
        with open(os.path.join(ROOT, rel), 'rb') as f:
            b = f.read()
        out.append({'path': rel, 'size': len(b), 'sha256': hashlib.sha256(b).hexdigest()})
    return json.dumps({'files': out}, separators=(',', ':')) + '\n'


def read(rel):
    with open(os.path.join(SRC, rel), encoding='utf-8', newline='') as f:
        return f.read().replace('\r\n', '\n')


def one_line_json(obj, style):
    sep = (', ', ': ') if style == 'spaced' else (',', ':')
    return json.dumps(obj, separators=sep, ensure_ascii=False)


def js_files():
    found = []
    for d, _, files in os.walk(os.path.join(SRC, 'js')):
        for f in files:
            m = re.match(r'^(\d{4})-.+\.js$', f)
            if not m:
                sys.exit(f'build: {os.path.join(d, f)} needs a 4-digit number in front, like 1195-name.js')
            found.append((int(m.group(1)), f, os.path.join(d, f)))
    found.sort()
    for a, b in zip(found, found[1:]):
        if a[0] == b[0]:
            sys.exit(f'build: two files share the number {a[0]:04d}: {a[2]} and {b[2]}')
    return found


def build():
    out = []
    for line in read('page.html').split('\n'):
        if not line.startswith('@@'):
            out.append(line)
            continue
        cmd, *args = line[2:].split(' ')
        if cmd == 'include':
            out.append(read(args[0]).removesuffix('\n'))
        elif cmd == 'js':
            parts = []
            for _, _, path in js_files():
                t = read(os.path.relpath(path, SRC))
                parts.append(t if t.endswith('\n') else t + '\n')
            out.append(''.join(parts).removesuffix('\n'))
        elif cmd == 'json':
            sid, rel, style = args
            obj = json.loads(read(rel))
            out.append(f'<script id="{sid}" type="application/json">{one_line_json(obj, style)}</script>')
        elif cmd == 'art':
            sid, rel = args
            meta, base = json.loads(read(rel)), os.path.dirname(rel)
            art = {}
            for slug, info in meta.items():
                for ext, mime in (('.webp', 'image/webp'), ('.jpg', 'image/jpeg'), ('.png', 'image/png')):
                    path = os.path.join(SRC, base, slug + ext)
                    if os.path.exists(path):
                        with open(path, 'rb') as f:
                            art[slug] = {'u': f'data:{mime};base64,' + base64.b64encode(f.read()).decode(), **info}
                        break
                else:
                    sys.exit(f'build: no picture for {slug} in {base} (.webp, .jpg or .png)')
            out.append(f'<script id="{sid}" type="application/json">{one_line_json(art, "compact")}</script>')
        else:
            sys.exit(f'build: unknown directive in page.html: {line[:60]}')
    return '\n'.join(out)


def main():
    html = build()
    ver = (re.search(r"const APP_VERSION = '([^']+)'", html) or [None, '?'])[1]
    if '--check' in sys.argv:
        cur = open(OUT, encoding='utf-8', newline='').read() if os.path.exists(OUT) else ''
        vj = json.dumps({'version': ver}) + '\n'
        vcur = open(VER_OUT, encoding='utf-8').read() if os.path.exists(VER_OUT) else ''
        mcur = open(MAN_OUT, encoding='utf-8').read() if os.path.exists(MAN_OUT) else ''
        if cur == html and vcur == vj and mcur == manifest_json():
            print(f'index.html is up to date ({ver}).')
            return
        sys.exit('index.html differs from src/ — run: python build.py')
    with open(OUT, 'w', encoding='utf-8', newline='\n') as f:
        f.write(html)
    with open(VER_OUT, 'w', encoding='utf-8', newline='\n') as f:  # tiny file the app checks to know a newer version is out
        f.write(json.dumps({'version': ver}) + '\n')
    with open(MAN_OUT, 'w', encoding='utf-8', newline='\n') as f:  # v.0478: what the desktop app's updater compares against
        f.write(manifest_json())
    print(f'Built index.html — {ver}, {len(html) / 1e6:.2f} MB, {len(js_files())} code files.')


if __name__ == '__main__':
    main()
