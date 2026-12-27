#!/usr/bin/env python3
"""Cuts the Japanese fonts down to the characters that the game really uses.

    pip install fonttools brotli
    python3 tools/fonts.py            # after adding Japanese text with a character that was never used before

Every character in src/ (js, css, html, without the comments) plus kana, Latin letters, digits and punctuation goes into src/fonts/*.woff2.
What is only written on the screen (SCREEN) is set in two families there: long lines need no brush, and none of it needs the letters of posters, neon signs and LED boards. So those fonts only get
what the world uses, and the brush gets the short strings (names, headings, what he says) on top. A character costs about 0.9 KB of the page less that way.
The full fonts (SIL OFL 1.1) are fetched once from npm into .cache/fonts. tools/build.mjs warns about characters that are missing.
"""
import fcntl, glob, os, re, subprocess, sys, tarfile, tempfile
from fontTools import subset

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CACHE, OUT = os.path.join(ROOT, '.cache/fonts'), os.path.join(ROOT, 'src/fonts')
FONTS = {  # output name: (cached file, npm package, path in the package)
    'fude': ('YujiBoku.ttf', 'yuji-boku', '400Regular/YujiBoku_400Regular.ttf'),
    'mincho': ('ShipporiMinchoB1-800.ttf', 'shippori-mincho-b1', '800ExtraBold/ShipporiMinchoB1_800ExtraBold.ttf'),
    'dela': ('DelaGothicOne.ttf', 'dela-gothic-one', '400Regular/DelaGothicOne_400Regular.ttf'),
    'gothic-500': ('ZenKaku-500.ttf', 'zen-kaku-gothic-new', '500Medium/ZenKakuGothicNew_500Medium.ttf'),
    'gothic-900': ('ZenKaku-900.ttf', 'zen-kaku-gothic-new', '900Black/ZenKakuGothicNew_900Black.ttf'),
    'dot': ('DotGothic16.ttf', 'dotgothic16', '400Regular/DotGothic16_400Regular.ttf'),
    'reggae': ('ReggaeOne.ttf', 'reggae-one', '400Regular/ReggaeOne_400Regular.ttf'),
}
BASE = ''.join(map(chr, [*range(0x20, 0x7f), *range(0x3041, 0x3097), *range(0x30a1, 0x30fd)])) + '、。・「」『』（）！？ー〜々〆〇…―×÷°→←↑↓○●◎△▲▽▼□■◇◆★☆♪※一二三四五六七八九十百千万億兆壱弐参零廿年月日時分秒春夏秋冬朝昼夕宵夜'

SCREEN = ('src/ui/text.js', 'src/ui/menu.js', 'src/game/goods.js', 'src/game/book.js')
BRUSH = 12  # strings of these files up to this length may stand in brush letters


def sources():
    """What the browser gets of every file in src/: esbuild takes the comments out first. They are full of Japanese names, and each character that stands only there cost 1.4 KB in the seven fonts."""
    files = sorted(f for ext in ('js', 'css') for f in glob.glob(os.path.join(ROOT, 'src/**/*.' + ext), recursive=True)); src = os.path.join(ROOT, 'src')
    with tempfile.TemporaryDirectory() as tmp:
        try: subprocess.run([os.path.join(ROOT, 'node_modules/.bin/esbuild'), *files, '--minify', '--charset=utf8', '--log-level=error', '--outbase=' + src, '--outdir=' + tmp], check=True)
        except (OSError, subprocess.CalledProcessError): tmp = src; print('without esbuild: comments count as well')
        for f in files: yield f, open(os.path.join(tmp, os.path.relpath(f, src)), encoding='utf8').read()
    for f in glob.glob(os.path.join(ROOT, 'src/**/*.html'), recursive=True): yield f, re.sub(r'<!--.*?-->', '', open(f, encoding='utf8').read(), flags=re.S)


def fetch(cached, package, inner):
    path = os.path.join(CACHE, cached)
    if os.path.exists(path): return path
    os.makedirs(CACHE, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        name = subprocess.run(['npm', 'pack', '--silent', '@expo-google-fonts/' + package], cwd=tmp, check=True, capture_output=True, text=True).stdout.strip().splitlines()[-1]
        with tarfile.open(os.path.join(tmp, name)) as t, open(path, 'wb') as f: f.write(t.extractfile('package/' + inner).read())
    return path


def main():
    os.makedirs(OUT, exist_ok=True); os.makedirs(CACHE, exist_ok=True)
    with open(os.path.join(CACHE, 'lock'), 'w') as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)  # several people may add text at the same time
        chars, screen, short = set(BASE), set(), set()
        for f, t in sources():
            own = {c for c in t if 0xa0 < ord(c) < 0xffff}
            if not f.endswith(SCREEN): chars |= own; continue
            screen |= own; short |= {c for a, b, d in re.findall(r"'((?:[^'\\]|\\.)*)'|"+r'"((?:[^"\\]|\\.)*)"|`([^`]*)`', t) for q in [re.sub(r'\$\{[^}]*\}', '', a or b or d)] if len(q) <= BRUSH for c in q if c in own}
        world, chars = chars, chars | screen; text = ''.join(sorted(chars)); seen = os.path.join(OUT, 'glyphs.txt')
        if os.path.exists(seen) and '--force' not in sys.argv and set(open(seen, encoding='utf8').read()) >= chars - {'\n'}: print('nothing new,', len(text), 'characters'); return
        opt = subset.Options(flavor='woff2', layout_features=['kern', 'palt', 'vert', 'vrt2'], notdef_outline=True, desubroutinize=True, hinting=False)
        for name, src in FONTS.items():
            font = subset.load_font(fetch(*src), opt); s = subset.Subsetter(opt); s.populate(text=''.join(sorted(world | short)) if name == 'fude' else ''.join(sorted(world)) if name in ('dela', 'dot', 'reggae') else text); s.subset(font)
            out = os.path.join(OUT, name + '.woff2'); subset.save_font(font, out + '.tmp', opt); os.replace(out + '.tmp', out); print(f'{name:12} {os.path.getsize(out) // 1024} KB')
        with open(seen, 'w', encoding='utf8') as f: f.write(text)
        print(len(text), 'characters')


if __name__ == '__main__': main()
