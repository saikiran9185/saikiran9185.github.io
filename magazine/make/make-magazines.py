"""Makes the PDFs people can download from the magazines, and the pages of the six simple magazines.

    python make-magazines.py [project ...]      needs PyMuPDF, Pillow and fontTools

- Every PDF shows the magazine as it lies open: the cover, then two pages side by side, then the back cover. So no picture is cut at the fold.
- RUBY, Real, Synesthesia, Pramaan, A Helvetica for Telugu and DielineForge are drawn here (real text, sharp at any size),
  and their pages for the 3D reader are saved from the same drawing, so both always match.
- Lota Spray and Euro Feast are made from their pages in media/magazines/. Salt & Pepper comes from the PDF in "My magazines".
Measures are in pixels of a 1200 x 1584 page (225 x 297 mm)."""
import io, json, os, re, sys, time
import fitz
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
from PIL import Image, ImageFilter, ImageEnhance

ROOT = os.environ.get('SITE') or os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
FONTS = os.environ.get('FONTS') or os.path.join(os.path.dirname(os.path.abspath(__file__)), 'fonts')
W, H, K, WIDE = 1200, 1584, 225 / 25.4 * 72 / 1200, 1400
SITE = json.load(open(ROOT + '/content/site.json', encoding='utf8'))
P = {p['id']: p for p in SITE['projects']}; X = {x['id']: x for x in SITE['issues']}
rgb = lambda h: tuple(int(h[i:i + 2], 16) for i in (1, 3, 5)); unit = lambda h: tuple(v / 255 for v in rgb(h))

# ---------- letters ----------
class Face:
    def __init__(self, file, **axes):
        f = instancer.instantiateVariableFont(TTFont(f'{FONTS}/{file}'), axes); self.cmap = f.getBestCmap(); self.hm = f['hmtx']; self.em = f['head'].unitsPerEm; self.up, self.dn = f['hhea'].ascent / self.em, -f['hhea'].descent / self.em
        self.pairs = []; g = f['GPOS'].table if 'GPOS' in f else None; use = {i for r in g.FeatureList.FeatureRecord if r.FeatureTag == 'kern' for i in r.Feature.LookupListIndex} if g else ()
        for i in sorted(use): self.pairs.append([s.ExtSubTable if s.LookupType == 9 else s for s in g.LookupList.Lookup[i].SubTable])
        name = '-'.join([file.split('.')[0]] + [f'{k}{v}' for k, v in axes.items()])
        for r in f['name'].names:
            if r.nameID in (1, 4, 6, 16): r.string = name
        b = io.BytesIO(); f.save(b); self.font = fitz.Font(fontbuffer=b.getvalue())
    def kern(self, a, b):
        n = 0
        for look in self.pairs:
            for s in look:
                if s.LookupType != 2 or a not in s.Coverage.glyphs: continue
                if s.Format == 1:
                    v = next((r.Value1 for r in s.PairSet[s.Coverage.glyphs.index(a)].PairValueRecord if r.SecondGlyph == b), None)
                    if v is None: continue
                else: v = s.Class1Record[s.ClassDef1.classDefs.get(a, 0)].Class2Record[s.ClassDef2.classDefs.get(b, 0)].Value1
                n += getattr(v, 'XAdvance', 0) or 0; break
        return n / self.em
    def line(self, t, size, ls=0):                         # where every letter goes, and how wide the line is
        out, x = [], 0
        for i, c in enumerate(t):
            out.append((c, x)); g = self.cmap[ord(c)]; x += (self.hm[g][0] / self.em + (self.kern(g, self.cmap[ord(t[i + 1])]) if i + 1 < len(t) else 0) + ls) * size
        return out, x
NAME, HEAD = Face('Anybody.ttf', wdth=100, wght=800), Face('Anybody.ttf', wdth=74, wght=800); TEXT, SEMI, BOLD = (Face('HankenGrotesk.ttf', wght=w) for w in (500, 600, 700))

# ---------- a sheet: one page, or two side by side ----------
class Sheet:
    def __init__(self, doc, n): self.n = n; self.pg = doc.new_page(width=W * n * K, height=H * K)
    def box(self, x, y, w, h, color): self.pg.draw_rect(fitz.Rect(x * K, y * K, (x + w) * K, (y + h) * K), color=None, fill=unit(color), width=0)
    def words(self, t, face, size, x, top, color, lh=1.2, ls=0, width=None, right=False, balance=False):
        lines = []
        for part in str(t).split('\n'):
            todo, now = part.split(' '), ''
            def wrap(limit):
                out, now = [], ''
                for w in todo:
                    if now and face.line(now + ' ' + w, size, ls)[1] > limit: out.append(now); now = w
                    else: now = (now + ' ' + w).strip()
                return out + [now]
            best = wrap(width or 1e9)
            if balance and len(best) > 1:
                lim = width
                while len(wrap(lim - 10)) == len(best) and all(face.line(l, size, ls)[1] <= lim - 10 for l in wrap(lim - 10)): lim -= 10
                best = wrap(lim)
            lines += best
        tw = fitz.TextWriter(self.pg.rect, color=unit(color)); base = top + (lh - face.up - face.dn) / 2 * size + face.up * size
        for i, l in enumerate(lines):
            pos, w = face.line(l, size, ls); x0 = x - w + ls * size if right else x
            for c, dx in pos: tw.append(((x0 + dx) * K, (base + i * lh * size) * K), c, font=face.font, fontsize=size * K)
        tw.write_text(self.pg); return top + len(lines) * lh * size
    def pic(self, im, x, y, w, h, q=92):
        if max(im.size) > 2.4 * max(w, h): im = im.resize((round(2.2 * w), round(2.2 * w * im.height / im.width)), Image.LANCZOS)
        b = io.BytesIO(); im.convert('RGB').save(b, 'JPEG', quality=q, subsampling=0, optimize=True); self.pg.insert_image(fitz.Rect(x * K, y * K, (x + w) * K, (y + h) * K), stream=b.getvalue(), keep_proportion=False)
    def fill(self, im, x, y, w, h, px=.5, py=.5, **k):       # fills the box; only what sticks out is left away
        r = w / h; a, b = im.size
        if a / b > r: c = b * r; im = im.crop((round((a - c) * px), 0, round((a - c) * px + c), b))
        else: c = a / r; im = im.crop((0, round((b - c) * py), a, round((b - c) * py + c)))
        self.pic(im, x, y, w, h, **k)
    def whole(self, im, x, y, w, h, **k):                    # the whole picture, in the middle of the box
        s = min(w / im.width, h / im.height); a, b = im.width * s, im.height * s; self.pic(im, x + (w - a) / 2, y + (h - b) / 2, a, b, **k)

    def svg(self, text, x, y, w, h, frame=None):             # a vector drawing; what lies outside the frame (x, y, w, h) is not shown
        d = fitz.open(stream=text.encode(), filetype='svg'); src = fitz.open('pdf', d.convert_to_pdf()); r = src[0].rect; fx, fy, fw, fh = frame or (0, 0, W * self.n, H)
        x0, y0, x1, y1 = max(x, fx), max(y, fy), min(x + w, fx + fw), min(y + h, fy + fh); u, v = r.width / w, r.height / h
        self.pg.show_pdf_page(fitz.Rect(x0 * K, y0 * K, x1 * K, y1 * K), src, 0, clip=fitz.Rect((x0 - x) * u, (y0 - y) * v, (x1 - x) * u, (y1 - y) * v), keep_proportion=False)

photo = lambda f: Image.open(f'{ROOT}/media/{f}').convert('RGB')
def grow(im, r, soft=24):                                    # makes a picture wider or higher by letting its edges run on; the picture itself stays whole
    a, b = im.size; side = a / b < r; n, full = (b, round(b * r)) if side else (a, round(a / r)); pad = full - (a if side else b); p = pad // 2; out = Image.new('RGB', (full, b) if side else (a, full)); out.paste(im, (p, 0) if side else (0, p))
    for end in (0, 1):
        t = p if end == 0 else pad - p
        if t <= 0: continue
        s = im.crop(((0, 0, 4, b) if end == 0 else (a - 4, 0, a, b)) if side else ((0, 0, a, 4) if end == 0 else (0, b - 4, a, b))).resize((1, max(2, n // soft)) if side else (max(2, n // soft), 1), Image.BOX).resize((t, b) if side else (a, t), Image.BICUBIC); out.paste(s, ((0 if end == 0 else full - t), 0) if side else (0, (0 if end == 0 else full - t)))
    return out
def levels(im, low, gain, colour=1): return ImageEnhance.Color(im.point([max(0, min(255, round((i - low) * gain))) for i in range(256)] * 3)).enhance(colour)

# ---------- the parts every simple magazine has ----------
def cover(d, id, no, bg, fg, art, title=None):
    p = P[id]; s = Sheet(d, 1); s.box(0, 0, W, H, bg); art(s)
    s.words('Saikiran', NAME, 234, 65.2, 59, fg, lh=.8, ls=-.03); s.box(72, 268.8, 1056, 4, fg); s.words(f'No. {no}', SEMI, 48, 72, 292, fg); s.words(p['year'], SEMI, 48, 1128, 292, fg, right=True)
    n = 1 if HEAD.line(p['title'], 156, -.02)[1] <= 1056 else 2; s.words(p['title'], HEAD, 156, 72, title or H - 72.9 - n * 156 * .94, fg, lh=.94, ls=-.02, width=1056, balance=True)
def opening(d, id, bg):                                       # the plain inside of the cover, and the title
    p = P[id]; s = Sheet(d, 2); s.box(0, 0, W, H, bg); s.box(W, 0, W, H, '#FFFFFF'); size = min(230, 230 * 1032 / max(HEAD.line(w, 230, -.02)[1] for w in p['title'].split(' ')))      # the longest word always fits
    s.words(p['title'], HEAD, size, W + 84, 84 - (230 - size) * .1, '#121315', lh=.88, ls=-.02, width=1040, balance=True)
    t = Sheet.words; probe = fitz.open(); h = t(Sheet(probe, 1), f"{p['one']}\n{p['role']}, {p['year']}", TEXT, 44, 0, 0, '#121315', lh=1.35, width=876); s.words(f"{p['one']}\n{p['role']}, {p['year']}", TEXT, 44, W + 84, H - 96 - h, '#121315', lh=1.35, width=876)
def back(d, bg, fg): s = Sheet(d, 1); s.box(0, 0, W, H, bg); s.words('Saikiran', NAME, 234, 65.2, H * .935 - 187, fg, lh=.8, ls=-.03)
def spread(d, im, **k): s = Sheet(d, 2); s.fill(im, 0, 0, 2 * W, H, **k); return s
def pair(d): return Sheet(d, 2)

def ruby(d):
    bg, fg = '#2A1410', '#F9D340'; r = 2 * W / H
    cover(d, 'ruby', 2, bg, fg, lambda s: s.whole(photo('ruby/lineup.jpg'), 0, 372, W, H - 372 - 252)); opening(d, 'ruby', bg)
    spread(d, photo('ruby/bars.jpg')); s = pair(d); s.fill(photo('ruby/box.jpg'), 0, 0, W, H, px=.46); s.fill(photo('ruby/roof.jpg'), W, 0, W, H, px=.49)
    spread(d, grow(photo('ruby/open.jpg'), r)); spread(d, grow(levels(photo('ruby/inside.jpg'), 34, 1.13, 1.12), r)); back(d, bg, fg)

def real(d):
    bg, fg = '#FFB3BF', '#2A1410'
    cover(d, 'real-juice', 3, bg, fg, lambda s: s.fill(photo('real-juice/hero.jpg'), 0, 0, W, H)); opening(d, 'real-juice', bg)
    spread(d, photo('real-juice/trio.jpg')); spread(d, photo('real-juice/row.jpg'))
    im = levels(photo('real-juice/steps.jpg'), 30, 1.47, 1.1); a, b = im.size                                # the small printed words are set again as real text
    for y0, y1, x0, x1 in ((92, 138, 130, 660), (396, 540, 0, a)):
        for x in range(x0, x1, 40):
            e = min(x + 40, x1); top, low = (im.crop((x, y, e, y + 4)).resize((1, 1), Image.BOX).getpixel((0, 0)) for y in (y0 - 6, y1 + 2)); g = Image.new('RGB', (1, 2)); g.putpixel((0, 0), top); g.putpixel((0, 1), low); im.paste(g.resize((e - x, y1 - y0), Image.BILINEAR), (x, y0))
    s = spread(d, grow(im, 2 * W / H, soft=120)); dy = (H - 1000.5) / 2; s.words('How the cap opens', HEAD, 150, 100, 130, '#16171A', lh=.94, ls=-.02)
    for n, (x, h, t) in enumerate(((100, 'Sealed', 'Lid sits flush.\nGreen tab locks it.\nTab intact =\nnobody opened it.'), (540, 'Pull tab', 'Lift ring, pull back.\nTab tears off at its\nbridges. It can\nnever be refitted.'), (960, 'Flip up', 'Thumb in the\nnotch, lid flips\nback. Foil seal\ncomes out too.'), (1482, 'Pour', 'Lid stays back,\nout of the stream.\nSharp front lip,\nno drips.'), (2010, 'Reclose', 'Press, it clicks flush.\nEmpty notch and\ngreen stubs =\nopened before.'))):
        s.words(str(n + 1), HEAD, 84, x, dy + 640, '#C4551A', lh=1); s.words(h, BOLD, 40, x + 62, dy + 672, '#16171A', lh=1); s.words(t, TEXT, 31, x, dy + 744, '#33363A', lh=1.38)
    back(d, bg, fg)

# ---------- Synesthesia: the tiles, the flowers and the letters of the fest itself ----------
INK, PAPER = '#121315', '#F5F3F0'
TILE = {'calm': ('#00C4B4', '#008676', 'Glass Workshop'), 'warmth': ('#FFB000', '#D36900', 'Designathon'), 'trust': ('#139AFF', '#0065C2', 'Kirigami'), 'passion': ('#FF5000', '#BD2900', 'Wall Carpet Art'), 'growth': ('#5DAF00', '#007A3E', 'Scrap to Sculpture'), 'care': ('#F698FF', '#B75BAB', 'Gear Carnage'), 'wonder': ('#8B5BFF', '#5A2DD6', 'Concept to Reality')}
SYN = 'synesthesia/'
def flower(s, name, cx, cy, size, frame=None, color=None):    # the size is the flower itself, not its tile
    if name == 'wonder':                                      # only this one is kept as a picture
        im = photo(SYN + 'flowers/wonder.webp'); im.paste(im.crop((0, 0, im.width // 2, im.height)).transpose(Image.FLIP_LEFT_RIGHT), (im.width - im.width // 2, 0)); fx, fy, fw, fh = frame or (cx - size / 2, cy - size / 2, size, size); m = size / .856; k = im.width / m; x, y = cx - m / 2, cy - m / 2
        x0, y0, x1, y1 = max(x, fx), max(y, fy), min(x + m, fx + fw), min(y + m, fy + fh); return s.pic(im.crop(tuple(round(v) for v in ((x0 - x) * k, (y0 - y) * k, (x1 - x) * k, (y1 - y) * k))).resize((round(x1 - x0), round(y1 - y0)), Image.LANCZOS), x0, y0, x1 - x0, y1 - y0, q=95)
    t = open(f'{ROOT}/media/{SYN}team/{name}.svg').read(); s.svg(re.sub(r'fill="#\w+"', f'fill="{color or TILE[name][1]}"', t).replace('<svg ', '<svg width="600" height="600" ', 1), cx - size / 2, cy - size / 2, size, size, frame)
def tile(s, name, x, y, w, h=None, size=.74):
    h = h or w; s.box(x, y, w, h, '#%02X%02X%02X' % photo(SYN + 'flowers/wonder.webp').getpixel((8, 8)) if name == 'wonder' else TILE[name][0]); flower(s, name, x + w / 2, y + h / 2, min(w, h) * size, frame=(x, y, w, h))
def glyph(parts):                                             # letters of the wordmark: their paths, and the size of their shape
    t = open(f'{ROOT}/media/{SYN}wordmark-colour.svg').read(); paths = [re.search(rf'data-i="{n}"[^>]*? d="([^"]+)"', t).group(1) for n in parts]; rs = []
    for q in paths:
        pg = fitz.open('pdf', fitz.open(stream=f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 -14 1040 192" width="1040" height="192"><path d="{q}"/></svg>'.encode(), filetype='svg').convert_to_pdf())[0]; m = pg.rect.width / 1040; r = pg.get_drawings()[0]['rect']; rs.append((r.x0 / m, r.y0 / m - 14, r.x1 / m, r.y1 / m - 14))
    x0, y0 = min(r[0] for r in rs), min(r[1] for r in rs); return x0, y0, max(r[2] for r in rs) - x0, max(r[3] for r in rs) - y0, paths
def letter(s, parts, cx, cy, scale, color):
    x, y, w, h, paths = glyph(parts); s.svg(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{x} {y} {w} {h}" width="{w * 4}" height="{h * 4}">' + ''.join(f'<path fill="{color}" d="{q}"/>' for q in paths) + '</svg>', cx - w * scale / 2, cy - h * scale / 2, w * scale, h * scale)
ROW = ('calm', 'warmth', 'trust', 'passion', 'growth', 'care', 'wonder')

def synesthesia(d):
    z = SYN
    # 1: the name of the fest in its own letters, one on each tile
    s = Sheet(d, 1); s.box(0, 0, W, H, INK); top, ch, edge = 132, 484, ([], [], [])
    s.words('Saikiran', NAME, 62, 40, 36, PAPER, lh=1, ls=-.03); s.words('No. 5', SEMI, 32, 560, 52, PAPER, lh=1); s.words('2026', SEMI, 32, 1160, 52, PAPER, lh=1, right=True)
    for r, row in enumerate(((((0,), 'warmth'), ((1,), 'trust'), ((2,), 'growth'), ((3,), 'care')), (((4,), 'passion'), ((5,), 'calm'), ((6,), 'wonder'), ((7,), 'warmth')), (((8,), 'trust'), ((9,), 'care'), ((10,), 'growth'), ((11, 12, 13), 'passion')))):
        wide = [glyph(i)[2] * 3.3 for i, _ in row]; air = (W - sum(wide)) / 4; x, y = 0, top + r * ch          # every letter has the same height, and its tile is as wide as it needs
        for (i, c), w in zip(row, wide): s.box(x, y, w + air + 1, ch + 1, TILE[c][0]); letter(s, i, x + (w + air) / 2, y + ch / 2, 3.3, INK); x += w + air; edge[r].append(x)
    for c, x, y in (('passion', edge[0][1], top + ch), ('growth', edge[1][2], top + ch), ('wonder', edge[1][0], top + 2 * ch), ('calm', edge[2][2], top + 2 * ch)): tile(s, c, x - 44, y - 44, 88)
    # 2-3: opening
    s = pair(d); s.box(0, 0, W, H, TILE['passion'][0]); flower(s, 'passion', 470, 900, 2050, frame=(0, 0, W, H)); s.box(W, 0, W, H, INK)
    for n in range(8): tile(s, ROW[n % 7], W + n * 150, 0, 150)
    s.words('A design\nfest in\nseven\ncolours', HEAD, 300, W + 78, 236, PAPER, lh=.86, ls=-.02)
    for n, (h, b) in enumerate((('When', '21 and 22 October\n2026'), ('Where', 'East Delhi Campus,\nNew Delhi'), ('My part', 'Visual Head. I led\na team of four.'))): s.box(W + 84 + n * 352, 1380, 328, 3, PAPER); s.words(h, BOLD, 34, W + 84 + n * 352, 1396, PAPER, lh=1.35); s.words(b, TEXT, 34, W + 84 + n * 352, 1442, '#C9C7C2', lh=1.3)
    spread(d, photo(z + 'wordmark-3.jpg'))                                                                # 4-5
    s = pair(d); s.box(0, 0, 600, 792, INK); s.words('Every tile\npairs a\ncolour with\na flower', HEAD, 106, 48, 44, PAPER, lh=.94, ls=-.02); s.words('No two tiles are the same, just\nas no two designers feel the\nsame way.', TEXT, 34, 48, 618, '#C9C7C2', lh=1.3)      # 6-7
    for n, c in enumerate(ROW, 1): x, y = n % 4 * 600, n // 4 * 792; tile(s, c, x, y, 600, 792, size=.68); s.words(c.capitalize(), HEAD, 84, x + 40, y + 28, INK, lh=1, ls=-.02); s.words(TILE[c][2], SEMI, 34, x + 40, y + 792 - 76, INK, lh=1.2)
    s = pair(d); s.box(0, 0, 2 * W, H, INK)                                                               # 8-9
    for i, n in enumerate(('designathon', 'glass', 'scrap', 'gear', 'kirigami', 'wallcarpet', 'concept')): s.pic(photo(f'{z}posters/{n}.webp'), i // 4 * W + 75 + i % 2 * 550, 60 + i % 4 // 2 * 757, 500, 707, q=88)
    s.words('Seven\nevents,\nseven\nposters', HEAD, 138, W + 75 + 550, 60 + 757 + 707 - 4 * 138 * .94 - 2, PAPER, lh=.94, ls=-.02)
    s = pair(d); s.box(0, 0, W, H, INK); s.whole(photo(z + 'works/main-poster.webp'), 60, 60, W - 120, H - 120); s.fill(photo(z + 'city-light.jpg'), W, 0, W, H, px=.435)      # 10-11
    spread(d, photo(z + 'photo-frame.jpg'), py=.35)                                                       # 12-13
    s = pair(d); s.box(0, 0, W, H, '#060607'); s.pic(photo(z + 'id-cards.jpg'), 0, H - 1026, W, 1026); s.words('Who is who', HEAD, 210, 60, 56, PAPER, lh=.94, ls=-.02); s.words('The colour of the ID card tells you who someone is.', TEXT, 40, 66, 290, '#C9C7C2', lh=1.35, width=760); s.fill(photo(z + 't-shirt.jpg'), W, 0, W, H)      # 14-15
    s = pair(d); s.box(0, 0, 2 * W, H, INK)                                                               # 16-17: every picture whole, one gap everywhere, nothing over the fold
    for x0, side in ((18, GRID[0]), (W + 18, GRID[1])):
        for n, x, y, w, h in side: s.pic(photo(f'{z}{"pieces" if os.path.exists(f"{ROOT}/media/{z}pieces/{n}.webp") else "works"}/{n}.webp'), x0 + x, 18 + y, w, h, q=90)
    s = pair(d); st = photo(z + 'works/stickers.webp'); s.box(0, 0, W, H, '#%02X%02X%02X' % st.getpixel((6, 6))); s.whole(st, 0, 0, W, H); s.box(W, 0, W, H, TILE['warmth'][0])      # 18-19
    s.words('118', HEAD, 800, W + 50, 30, INK, lh=.84, ls=-.03); s.words('pieces designed and tracked: posters, banners, ID cards, certificates, T-shirts, stickers, posts and films.', SEMI, 46, W + 84, 716, INK, lh=1.3, width=940)
    for x, n, l in ((84, '7', 'events'), (600, '2', 'days')): s.box(W + x, 1020, 516, 4, INK); s.words(n, HEAD, 460, W + x - 8, 1062, INK, lh=.9, ls=-.02); s.words(l, SEMI, 46, W + x + 250, 1386, INK, lh=1.2)
    s = Sheet(d, 1); s.box(0, 0, W, H, '#%02X%02X%02X' % photo(z + 'flowers/wonder.webp').getpixel((8, 8))); flower(s, 'wonder', 760, 620, 1780, frame=(0, 0, W, H))      # 20
    s.words('Feel the\nunseen', HEAD, 230, 60, 1060, PAPER, lh=.88, ls=-.02); s.words('Saikiran', NAME, 62, 66, 1490, PAPER, lh=1, ls=-.03); s.words('saikiran9185.github.io', SEMI, 32, 1136, 1506, PAPER, lh=1, right=True)
GRID = ([('tote-bag', 0, 815, 536.6, 491.1), ('way-designathon-right', 554.6, 1204.6, 609.4, 343.4), ('close-glass', 554.6, 494.6, 609.4, 692), ('title-gear-carnage', 0, 1324.1, 536.6, 223.9), ('postcard-front', 0, 0, 713.5, 476.6), ('close-designathon', 731.5, 0, 432.5, 476.6), ('web-kirigami-workshop', 0, 494.6, 536.6, 302.4)],
        [('banner-10', 0, 1209.7, 336.9, 338.3), ('card-dark-1', 0, 306.8, 540.5, 361.8), ('close-kirigami', 558.5, 0, 605.5, 668.6), ('title-concept-to-reality', 354.9, 1209.7, 809.1, 338.3), ('web-scrap-to-sculpture', 269.6, 686.6, 894.4, 505.1), ('standee', 0, 686.6, 251.6, 505.1), ('close-gear', 0, 0, 540.5, 288.8)])

def pramaan(d):
    bg, fg = '#433270', '#FFFFFF'
    def art(s): im = photo_rgba('pramaan/cover-phones.webp', bg); h = W * im.height / im.width; s.pic(im, 0, H - h, W, h)      # the phones stand on the lower edge
    cover(d, 'pramaan', 6, bg, fg, art, title=420); opening(d, 'pramaan', bg); spread(d, photo('pramaan/cover.jpg'))
    s = pair(d); s.box(0, 0, W, H, bg); s.box(W, 0, W, H, '#E6E2F0'); s.whole(photo('pramaan/b2-hi.jpg'), 96, 126.7, 1008, 1330.6); s.whole(photo('pramaan/b4-genuine.jpg'), W + 96, 126.7, 1008, 1330.6)
    spread(d, grow(photo('pramaan/s3-hi.jpg'), 2 * W / H, soft=1)); back(d, bg, fg)
def photo_rgba(f, bg): i = Image.open(f'{ROOT}/media/{f}').convert('RGBA'); o = Image.new('RGBA', i.size, rgb(bg) + (255,)); o.alpha_composite(i); return o.convert('RGB')

def old_page(id, n): return Image.open(f"{ROOT}/media/magazines/{id}/{n:02d}.{X[id].get('ext', 'jpg')}").convert('RGB')
def telugu(d):
    bg = '#C8006E'; s = Sheet(d, 1); s.pic(old_page('telugu-type', 1), 0, 0, W, H, q=95); opening(d, 'telugu-type', bg)
    for n in (4, 6): s = pair(d); s.pic(old_page('telugu-type', n), 0, 0, W, H, q=95); s.pic(old_page('telugu-type', n + 1), W, 0, W, H, q=95)
    back(d, bg, '#FFFFFF')

def dieline(d):
    bg, fg = '#FFFFFF', '#16171A'; f = lambda n: photo_rgba(f'dielineforge/{n}.png', bg)
    cover(d, 'dielineforge', 8, bg, fg, lambda s: s.whole(f('carton'), 60, 384, 1080, H - 384 - 252)); opening(d, 'dielineforge', '#E4E4E0'); spread(d, grow(photo('dielineforge/app.jpg'), 2 * W / H))
    s = pair(d); s.box(0, 0, 2 * W, H, bg); s.whole(f('carton'), 96, 126.7, 1008, 1330.6); s.whole(f('hex'), W + 96, 126.7, 1008, 1330.6); back(d, bg, fg)

DRAWN = {'ruby': ruby, 'real-juice': real, 'synesthesia': synesthesia, 'pramaan': pramaan, 'telugu-type': telugu, 'dielineforge': dieline}

# ---------- magazines that are already finished ----------
def from_pages(d, id):                                        # pictures of pages, two by two; a fold-out becomes one wide page
    x = X[id]; n = x['pages']; w, h = (v / 25.4 * 72 for v in x.get('size', (225, 297))); fold = x.get('fold'); m = h / (fold and x['size'][1] or 1)
    def put(ps):
        pg = d.new_page(width=sum(a for a, _ in ps), height=h); at = 0
        for a, f in ps: b = io.BytesIO(); Image.open(f"{ROOT}/media/magazines/{id}/{f}.{x['ext']}").convert('RGB').save(b, 'JPEG', quality=93, subsampling=0, optimize=True); pg.insert_image(fitz.Rect(at, 0, at + a, h), stream=b.getvalue(), keep_proportion=False); at += a
    put([(w, '01')])
    for k in range(2, n, 2): two = [(w, f'{k:02d}'), (w, f'{k + 1:02d}')]; put([(fold['flap'] * m, 'fold-left'), *two, (fold['flap'] * m, 'fold-right')] if fold and fold['at'] == k else two)
    if n % 2 == 0: put([(w, f'{n:02d}')])
def from_pdf(d, file):                                        # the designer's own PDF, two pages side by side, still with real text
    s = fitz.open(file); n = len(s); r = s[0].rect
    if any(p.rect.width > p.rect.height * 1.15 for p in s): return d.insert_pdf(s)      # it already has double pages
    for k in [(0,)] + [(i, i + 1) for i in range(1, n - 1, 2)] + [(n - 1,)]:
        pg = d.new_page(width=r.width * len(k), height=r.height)
        for j, i in enumerate(k): pg.show_pdf_page(fitz.Rect(r.width * j, 0, r.width * (j + 1), r.height), s, i)

def make(id, out):
    t = time.time(); d = fitz.open(); own = f"{os.environ.get('MINE', ROOT + '/My magazines')}/{id}.pdf"; folder = f'{out}/{id}'; os.makedirs(folder, exist_ok=True)
    mine = os.path.exists(own)                                # a PDF by the designer always comes first
    if mine: from_pdf(d, own)
    elif id in DRAWN: DRAWN[id](d)
    else: from_pages(d, id)
    if id in DRAWN and not mine and id != 'telugu-type':       # the same pages for the 3D reader
        n = 0
        for pg in d:
            px = pg.get_pixmap(matrix=fitz.Matrix(WIDE / (W * K), WIDE / (W * K)), alpha=False); im = Image.frombytes('RGB', (px.width, px.height), px.samples); k = 2 if px.width > 2000 else 1
            for i in range(k): n += 1; c = im.crop((round(im.width * i / k), 0, round(im.width * (i + 1) / k), im.height)).resize((WIDE, 1848), Image.LANCZOS) if (im.width // k, im.height) != (WIDE, 1848) else im.crop((WIDE * i, 0, WIDE * (i + 1), 1848)); c.save(f'{folder}/{n:02d}.webp', quality=86, method=5)
        assert n == X[id]['pages'], (id, n, X[id]['pages'])
    d.subset_fonts(); d.set_metadata({'title': f"{P[id]['title']}, a magazine by Saikiran Chepuri", 'author': 'Saikiran Chepuri'}); d.set_pagelayout('SinglePage'); d.save(f'{folder}/{id}.pdf', garbage=4, deflate=True)
    print(f"{id}: {len(d)} sheets, {os.path.getsize(f'{folder}/{id}.pdf') / 1e6:.1f} MB, {time.time() - t:.1f} s", flush=True)

if __name__ == '__main__':
    for id in sys.argv[1:] or [x['id'] for x in SITE['issues'] if x.get('pages')]: make(id, os.environ.get('OUT') or ROOT + '/media/magazines')
