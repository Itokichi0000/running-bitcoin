#!/usr/bin/env python3
"""Cuts the Japanese fonts down to the characters that the game really uses.

    pip install fonttools brotli
    python3 tools/fonts.py            # after adding Japanese text with a character that was never used before

Every character in src/ (js, css, html) plus kana, Latin letters, digits and punctuation goes into src/fonts/*.woff2.
The full fonts (SIL OFL 1.1) are fetched once from npm into .cache/fonts. tools/build.mjs warns about characters that are missing.
"""
import fcntl, glob, os, subprocess, sys, tarfile, tempfile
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
        chars = set(BASE)
        for ext in ('js', 'css', 'html'):
            for f in glob.glob(os.path.join(ROOT, 'src/**/*.' + ext), recursive=True): chars |= {c for c in open(f, encoding='utf8').read() if ord(c) > 0x2000 and ord(c) < 0xffff}
        text = ''.join(sorted(chars)); seen = os.path.join(OUT, 'glyphs.txt')
        if os.path.exists(seen) and '--force' not in sys.argv and set(open(seen, encoding='utf8').read()) >= chars - {'\n'}: print('nothing new,', len(text), 'characters'); return
        opt = subset.Options(flavor='woff2', layout_features=['kern', 'palt', 'vert', 'vrt2'], notdef_outline=True, desubroutinize=True, hinting=False)
        for name, src in FONTS.items():
            font = subset.load_font(fetch(*src), opt); s = subset.Subsetter(opt); s.populate(text=text); s.subset(font)
            out = os.path.join(OUT, name + '.woff2'); subset.save_font(font, out + '.tmp', opt); os.replace(out + '.tmp', out); print(f'{name:12} {os.path.getsize(out) // 1024} KB')
        with open(seen, 'w', encoding='utf8') as f: f.write(text)
        print(len(text), 'characters')


if __name__ == '__main__': main()
