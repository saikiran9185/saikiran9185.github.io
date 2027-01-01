# Brings the pictures down to the size they are really shown at (2 pixels for each point of a large window), so they load and unpack faster.
# Run once on the full pictures (in git, commit cb40a2e): python3 stickers/source/smaller.py FULL_FOLDER
import json, sys, os
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image
full, here = sys.argv[1], os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); PER = 360   # pixels for one unit of the scene
def small(im, size):
    if im.mode != 'RGBA': return im.convert('RGB').resize(size, Image.LANCZOS)
    a = np.asarray(im.resize(size, Image.LANCZOS)).copy(); rgb, al = a[..., :3].astype(float), a[..., 3]; known = al > 24
    for _ in range(12):      # the colour goes on a little under the clear part, so no dark line shows at the edge
        s = np.zeros_like(rgb); n = np.zeros(al.shape)
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)):
            k = np.roll(known, (dy, dx), (0, 1)); s += np.roll(rgb, (dy, dx), (0, 1)) * k[..., None]; n += k
        new = ~known & (n > 0); rgb[new] = s[new] / n[new][:, None]; known |= new
    a[..., :3] = rgb.clip(0, 255).round(); return Image.fromarray(a)
def save(im, name, q, **k): p = os.path.join(here, name); was = os.path.getsize(os.path.join(full, name)); im.save(p, 'WEBP', quality=q, method=6, exact=True, **k); return was, os.path.getsize(p)
L = json.load(open(os.path.join(here, 'source/list.json'))); more = json.load(open(os.path.join(here, 'source/more.json'))); tot = [0, 0]
def count(r): tot[0] += r[0]; tot[1] += r[1]
looks = [(d['id'], d['w']) for d in L['stickers']] + [(d['id'], d['w']) for v in more.values() for d in v]
def sticker(l):
    i, w = l; im = Image.open(os.path.join(full, i + '.webp')); k = min(1, w * PER / im.size[0]); return save(small(im.convert('RGBA'), (round(im.size[0] * k), round(im.size[1] * k))), i + '.webp', 86, alpha_quality=100)
with ThreadPoolExecutor(4) as pool: [count(r) for r in pool.map(sticker, looks)]
print(len(looks), 'stickers', tot[0] // 1024, '->', tot[1] // 1024, 'KB')
for name, k, q in (('print.webp', .75, 86), ('roles.webp', .8, 72), ('seams.webp', .5, 90)):
    im = Image.open(os.path.join(full, name)); r = save(small(im, (round(im.size[0] * k), round(im.size[1] * k))), name, q); print(name, im.size, '->', Image.open(os.path.join(here, name)).size, r[0] // 1024, '->', r[1] // 1024, 'KB')
