#!/usr/bin/env python3
"""Draws the hover-animation sprite sheets from the site's own icons.

Run from the repo root:  python3 scripts/make-sprites.py   (needs Pillow)
Frames are laid out left to right. The CSS that plays them is in global.css.
"""
import math
import re
from itertools import combinations
from PIL import Image

PUB = 'public/'
A, B, C, D = '#2a1b14', '#653f2e', '#4f3127', '#8a5a3c'  # outline, leather, dark, light
E, F, G, H = '#e99929', '#b26f1b', '#e8c893', '#c9a05e'  # gold, dark gold, page, page shade
GLOW, INK = '#ffd98a', '#a87c48'

rgba = lambda h, a=255: tuple(int(h[i:i + 2], 16) for i in (1, 3, 5)) + (a,)
load = lambda n: Image.open(PUB + n).convert('RGBA')


def sheet(frames, name):
    w, h = frames[0].size
    out = Image.new('RGBA', (w * len(frames), h))
    for i, f in enumerate(frames):
        out.paste(f, (i * w, 0))
    out.save(PUB + name, lossless=True)


def rect(im, x0, y0, x1, y1, color):
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1):
            if 0 <= x < im.width and 0 <= y < im.height:
                im.putpixel((x, y), rgba(color))


# --- Grimoire: drawn on 48x32, book in the right 32px, cover swings out left.
# PAD px are added on the left at the end, for the clasp at the cover's edge. ---
PAD = 2


def closed_book():
    """32x32, drawn whole: a clean outline, with the wear kept inside it."""
    im = Image.new('RGBA', (32, 32))
    rect(im, 2, 2, 27, 30, A)
    rect(im, 3, 3, 4, 29, C)                                  # spine
    rect(im, 6, 3, 26, 23, B)                                 # front cover
    rect(im, 6, 25, 25, 27, G), rect(im, 6, 26, 25, 26, H)    # pages, set back a little
    rect(im, 5, 28, 26, 28, B), rect(im, 5, 29, 26, 29, C)    # back cover
    for y in (7, 15, 23):                                     # raised cords round the spine
        rect(im, 1, y - 1, 1, y + 2, A), rect(im, 2, y, 4, y, D), rect(im, 2, y + 1, 4, y + 1, B)
    for x, y in ((2, 2), (27, 2), (2, 30), (27, 30)):         # rounded corners
        im.putpixel((x, y), (0, 0, 0, 0))
    rect(im, 6, 3, 25, 3, D)                                  # light along the top edge
    rect(im, 6, 23, 26, 23, C), rect(im, 26, 4, 26, 22, C)    # shade along the others
    for x, y, c in ((23, 6, D), (24, 7, D), (8, 19, C), (9, 20, C), (22, 20, C)):
        im.putpixel((x, y), rgba(c))                          # scuffs
    for x, y in ((25, 3), (26, 3), (26, 4)):                  # brass corners
        im.putpixel((x, y), rgba(E))
    for x, y in ((25, 23), (26, 23), (26, 22)):
        im.putpixel((x, y), rgba(F))
    rect(im, 15, 6, 16, 13, E), rect(im, 15, 14, 16, 19, F)   # gold cross
    rect(im, 12, 10, 19, 10, E), rect(im, 12, 11, 14, 11, F), rect(im, 17, 11, 19, 11, F)
    rect(im, 24, 13, 30, 17, A), rect(im, 25, 14, 28, 15, E)  # clasp
    rect(im, 25, 16, 29, 16, F), rect(im, 29, 14, 29, 15, F), rect(im, 27, 15, 27, 15, C)
    return im


book = closed_book()
book.save(PUB + 'grimoire.webp', lossless=True)
HINGE = 21   # x where the front cover meets the spine
GUTTER = 22  # x of the fold once it is open


def put(im, x, y, color):
    if 0 <= x < im.width and 0 <= y < im.height:
        im.putpixel((x, y), rgba(color) if color else (0, 0, 0, 0))


def glow(im):
    im = im.copy()
    swap = {rgba(E): rgba(GLOW), rgba(F): rgba(E)}
    for y in range(im.height):
        for x in range(im.width):
            p = im.getpixel((x, y))
            im.putpixel((x, y), swap.get(p, p))
    return im


def closed(src):
    im = Image.new('RGBA', (48, 32))
    im.paste(src, (16, 0))
    return im


def sag(x):
    """Pages dive into the fold, crest beside it, then droop to the edge."""
    d = abs(x - GUTTER)
    return (5, 3, 2, 1)[d] if d < 4 else 0 if d < 10 else 1 if d < 16 else 2


def opened():
    im = Image.new('RGBA', (48, 32))
    # leather boards
    for y in range(3, 31):
        for x in range(2, 45):
            edge = x in (2, 44) or y in (3, 30)
            put(im, x, y, A if edge else C if y > 26 or x < 4 else B)
    for x, y in ((2, 3), (44, 3), (2, 30), (44, 30)):  # rounded corners
        put(im, x, y, None)
    put(im, 4, 5, D), put(im, 42, 5, D), put(im, 42, 6, D)
    # page block, curved top and bottom, with the stack showing underneath
    for x in range(5, 42):
        if x == GUTTER:
            continue
        o, d = sag(x), abs(x - GUTTER)
        put(im, x, 4 + o, A)
        for y in range(5 + o, 24 + o):
            put(im, x, y, H if d < 3 else G)
        put(im, x, 24 + o, H), put(im, x, 25 + o, G), put(im, x, 26 + o, A)
    for y in range(8, 29):
        put(im, GUTTER, y, A)
    for x, y in ((5, 7), (41, 7), (41, 8), (5, 27), (41, 27), (41, 26)):  # soft page corners
        put(im, x, y, C)
    put(im, 40, 7, H), put(im, 40, 8, H), put(im, 39, 7, H)               # dog-ear
    # writing follows the curve; each row bends at its own spot so the steps
    # never line up into a crease
    rows = ((8, 37, (30,), 1), (11, 39, (28, 35), -2), (14, 36, (33,), 0), (17, 38, (27, 31), 2), (20, 33, (30,), -1))
    for y, end, gaps, shift in rows:
        for x in range(26, end + 1):
            if x not in gaps:
                put(im, x, y + (x + shift >= 32) + (x + shift >= 38), INK)
    put(im, 26, 8, F), put(im, 27, 8, F), put(im, 26, 9, F)                  # drop cap
    # illuminated page: a big initial P with a painted border, then its text
    art = ('ggggggggg..', 'gbbbbbbbg.x', 'gbGGGGbbg..', 'gbGbbGbbg.x', 'gbGbbGbbg..', 'gbGGGGbbg.x', 'gbGbbbbbg..',
           'gbGbbrrbg.x', 'gbGbbrrbg..', 'gbbbbbbbg..', 'ggggggggg..', '...........', 'xxxx.xxxxxx', '...........', 'xxxxxxx.xxx')
    for ry, line in enumerate(art):
        for rx, c in enumerate(line):
            if c != '.':
                put(im, 7 + rx, 7 + ry, {'x': INK, 'g': F, 'b': '#2f62ab', 'G': GLOW, 'r': '#c0392f'}[c])
    # ribbon marker, hanging out of the fold
    for y, c in ((28, F), (29, E), (30, E), (31, F)):
        put(im, 23, y, c)
    return im


def outline(im):
    """Close any gap where leather or paper touches the background."""
    src, gold = im.copy(), {rgba(E), rgba(F)}
    clear = lambda x, y: not (0 <= x < im.width and 0 <= y < im.height) or not src.getpixel((x, y))[3]
    for y in range(im.height):
        for x in range(im.width):
            p = src.getpixel((x, y))
            if p[3] and p not in gold and any(clear(x + a, y + b) for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                im.putpixel((x, y), rgba(A))
    return im


OPEN = outline(opened())


def clasp(im, x, up, cols, lit=False):
    """The clasp, riveted to the front cover, so it travels with its free edge.
    cols: a outline, e gold, f dark gold, o gold with the keyhole."""
    hi, lo = (GLOW, E) if lit else (E, F)
    for i, c in enumerate(cols):
        top, mid = {'a': (A, A), 'e': (hi, hi), 'f': (lo, lo), 'o': (hi, C)}[c]
        for y, color in enumerate((A, top, mid, A if c == 'a' else lo, A), 13 - up):
            put(im, x + i, y, color)
    return im


def pad(im):
    out = Image.new('RGBA', (48 + PAD, 32))
    out.paste(im, (PAD, 0))
    return out


def right_page(im):
    im.paste(OPEN.crop((GUTTER, 0, 48, 32)), (GUTTER, 0))
    return im


def cover_right(width, lift):
    """Front cover, foreshortened to `width` px, free edge swinging up."""
    im = right_page(closed(book))
    lit = glow(book)
    for dx in range(width):
        t = dx / (width - 1)
        sx, up = 5 + round(t * 22), round(lift * t * t)
        for y in range(2, 25):
            # columns 24+ hold the clasp, drawn separately: use plain cover
            p = lit.getpixel((sx, y if sx < 24 or not 13 <= y <= 17 else 20))
            if p[3]:
                im.putpixel((HINGE + dx, max(0, y - up)), p)
    return outline(im)


def cover_left(width, lift, spine=0):
    """Past vertical: the open left half, foreshortened, still settling."""
    im = right_page(Image.new('RGBA', (48, 32)))
    for dx in range(width):
        t = dx / (width - 1)
        sx, up = GUTTER - round(t * 20), round(lift * t * t)
        for y in range(32):
            p = OPEN.getpixel((sx, y))
            if p[3] and y - up >= 0:
                im.putpixel((GUTTER - dx, y - up), rgba(C) if 1 <= dx <= spine and p != rgba(A) else p)
    return outline(im)


# The clasp narrows as the cover rises, then shows its inner face, only the part
# past the cover's edge, once the cover has gone over.
last = pad(OPEN)
clasp(last, 0, 0, 'afoe')
sheet([
    pad(closed(book)),
    pad(closed(glow(book))),
    pad(clasp(cover_right(17, 2), 35, 2, 'aeofa', lit=True)),
    pad(clasp(cover_right(7, 3), 26, 3, 'aea', lit=True)),
    pad(clasp(cover_left(6, 3, spine=2), 15, 3, 'ae')),
    pad(clasp(cover_left(14, 2, spine=1), 6, 2, 'aoe')),
    last,
], 'grimoire-open.webp')

# --- Lantern: 32x32 frames. The metal never changes, only the fire inside
# the glass (x 13-18, y 15-21). Frame 0 is the resting icon itself. ---
lit, dark, spark = load('light_mode.webp'), load('dark_mode.webp'), load('transition_mode.webp')
HEAT = {'o': '#f2b248', 'i': '#ffda75', 'w': '#fff0b8'}


def flame(*rows):
    """A drawn flame over the icon's own amber glow (original core removed)."""
    im = lit.copy()
    for y, row in enumerate(rows, 15):
        amber = [lit.getpixel((x, y)) for x in (13, 14, 17, 18)]
        for x, c in enumerate(row, 13):
            p = lit.getpixel((x, y))
            if c != '.':
                p = rgba(HEAT[c])
            elif p[1] > 165:  # part of the old core: fall back to the glow
                p = min(amber, key=lambda q: q[1])
            im.putpixel((x, y), p)
    return im


sheet([
    lit,
    flame('....o.', '...oo.', '...oo.', '..oio.', '..oio.', '.oiwo.', '.oiwi.'),
    flame('......', '......', '..o...', '..oo..', '.oiio.', '.oiwo.', '.iwwo.'),
    flame('.o....', '.oo...', '.oo...', '.oio..', '.oio..', '.owio.', '.iwio.'),
], 'lantern-lit.webp')


def ember(level):
    """A wick trying to catch: 0 faint, 1 smouldering, 2 a brief flame."""
    im = dark.copy()
    for y in range(14, 23):
        for x in range(12, 20):
            a, b = dark.getpixel((x, y)), spark.getpixel((x, y))
            k = 1 if level else 0.6
            im.putpixel((x, y), tuple(round(m + (n - m) * k) for m, n in zip(a, b)))
    if level == 2:
        for x, y, c in ((15, 18, '#8a4a1c'), (15, 19, '#d8842a'), (14, 20, '#a85c20'), (15, 20, '#f6b655'), (16, 20, '#b8681f'),
                        (14, 21, '#c9762a'), (15, 21, '#ffda75'), (16, 21, '#e8b34a'), (15, 22, '#c97a34'), (16, 22, '#d9b48a')):
            put(im, x, y, c)
    return im


sheet([ember(0), ember(1), ember(2), ember(1)], 'lantern-dark.webp')


# --- Speaker: redrawn at 2px per cell so both SVGs keep their centering ---
def cells(name):
    svg = open(PUB + name).read()
    w = int(re.search(r'width="(\d+)"', svg)[1])
    found = re.findall(r'<rect x="(\d+)" y="(\d+)" width="4" height="4" fill="(#\w+)"', svg)
    return (14 - w // 4), [(int(x) // 4, int(y) // 4, c) for x, y, c in found]


def draw(offset, items):
    im = Image.new('RGBA', (28, 28))
    for x, y, c in items:
        rect(im, x * 2 + offset, y * 2, x * 2 + 1 + offset, y * 2 + 1, c)
    return im


off, on = cells('Speaker-0.svg')
inner = [c for c in on if c[0] < 12]                 # speaker + near wave
outer = [c for c in on if c[0] < 10 or c[0] >= 12]  # speaker + far wave
sheet([draw(off, on), draw(off, inner), draw(off, on), draw(off, outer)], 'speaker-on.webp')

off, muted = cells('Speaker-Crossed.svg')  # shakes its head: there is 1px to spare each side
sheet([draw(off, muted), draw(off - 1, muted), draw(off, muted), draw(off + 1, muted)], 'speaker-off.webp')


# --- d20: a real icosahedron, flat-shaded onto 48x48 pixels. Frame 0 is the
# resting pose (one face to the viewer, for the number); 0-7 loop as a tumble. ---
def icosahedron():
    g = (1 + math.sqrt(5)) / 2
    v = [p for a in (-1, 1) for b in (-g, g) for p in ((0, a, b), (a, b, 0), (b, 0, a))]
    faces = [t for t in combinations(range(12), 3) if all(abs(math.dist(v[i], v[j]) - 2) < 1e-6 for i, j in combinations(t, 2))]
    return v, faces


def turn(p, axis, a):
    """Rodrigues' rotation of p around a unit axis."""
    c, s = math.cos(a), math.sin(a)
    d = sum(x * y for x, y in zip(p, axis)) * (1 - c)
    cross = (axis[1] * p[2] - axis[2] * p[1], axis[2] * p[0] - axis[0] * p[2], axis[0] * p[1] - axis[1] * p[0])
    return tuple(x * c + k * s + n * d for x, k, n in zip(p, cross, axis))


def unit(p):
    n = math.sqrt(sum(x * x for x in p))
    return tuple(x / n for x in p)


def d20():
    v, faces = icosahedron()
    # bring the first face to the front, one corner straight up
    n = unit([sum(v[i][k] for i in faces[0]) for k in range(3)])
    axis, ang = unit((n[1], -n[0], 0)), math.acos(n[2])
    v = [turn(p, axis, ang) for p in v]
    top = v[faces[0][0]]
    v = [turn(p, (0, 0, 1), math.pi / 2 - math.atan2(top[1], top[0])) for p in v]
    tones, light = ('#3d1c3a', '#4f2549', '#67305e', '#7f3f74', '#9a5389'), unit((-0.5, 0.75, 0.9))
    frames = []
    for f in range(8):
        w = [turn(p, unit((0.8, 0.45, 0.4)), f * math.pi / 4) for p in v]
        im, ids = Image.new('RGBA', (48, 48)), {}
        for t in faces:
            a, b, c = (w[i] for i in t)
            m = unit([a[k] + b[k] + c[k] for k in range(3)])
            if m[2] <= 0:
                continue
            tone = tones[min(4, max(0, int((sum(x * y for x, y in zip(m, light)) + 0.35) * 3.7)))]
            for y in range(48):
                for x in range(48):
                    px, py = (x - 23.5) / 12, (23.5 - y) / 12
                    s = [(q[0] - p[0]) * (py - p[1]) - (q[1] - p[1]) * (px - p[0]) for p, q in ((a, b), (b, c), (c, a))]
                    if min(s) >= 0 or max(s) <= 0:
                        ids[x, y] = t
                        put(im, x, y, tone)
        for (x, y), t in ids.items():
            near = [ids.get((x + a, y + b)) for a, b in ((1, 0), (0, 1), (-1, 0), (0, -1))]
            if None in near:
                put(im, x, y, '#1d1314')
            elif near[0] != t or near[1] != t:
                put(im, x, y, F if t != faces[0] and faces[0] not in near else E)
        frames.append(im)
    return frames


sheet(d20(), 'd20.webp')
