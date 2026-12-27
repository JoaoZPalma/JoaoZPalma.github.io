#!/usr/bin/env python3
"""Draws the portrait in armour and its removable helmet.

Run from the repo root:  python3 scripts/make-paladin.py   (needs Pillow)
joao.webp is a 48x48 drawing blown up to 1024px. The armour is drawn on that
grid and laid over the original, so the face is untouched (paladin.webp). helmet.webp holds two 48x62 frames on the same
grid, PLUME rows taller: worn (face showing in the opening) and empty (dark inside).
"""
from PIL import Image

PUB = 'public/'
N, PLUME = 48, 14
LINE, SHADOW = '#1d1a1f', '#30343c'
STEEL = ['#3c424c', '#535b67', '#707985', '#929ba4', '#b6bdc1', '#dcdfda']
GOLD_D, GOLD, GOLD_L = '#8f5517', '#d08a25', '#ffd98a'
RED_D, RED, RED_L = '#5e1a1f', '#952c2b', '#c54a3b'

rgba = lambda h: tuple(int(h[i:i + 2], 16) for i in (1, 3, 5)) + (255,)
steel = lambda t: STEEL[max(0, min(5, int(t)))]


def put(im, x, y, c):
    if 0 <= x < im.width and 0 <= y < im.height:
        im.putpixel((x, y), rgba(c) if c else (0, 0, 0, 0))


src = Image.open(PUB + 'joao.webp').convert('RGBA')
cell = src.width / N


# --- Armour. The light comes from the right, as on the face. ---
def collar(x):
    d = (x - 23.5) / 10
    return 32 + round(4.4 * (1 - d * d))


def breastplate(im):
    for x in range(8, 40):
        for y in range(collar(x) + 2 if 14 <= x < 34 else 38, N):
            d = (x - 23.5) / 16
            put(im, x, y, steel(3.1 + d * 1.6 - abs(d) * 1.8 - (y - 36) * 0.05 + (x == 24) * 1))


def pauldron(im, cx, tone):
    rx, ry, cy = 11.5, 12.5, 47
    inside = lambda x, y: ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1
    for y in range(30, N):
        for x in range(N):
            if not inside(x, y):
                continue
            rim = not all(inside(x + a, y + b) or y + b >= N for a, b in ((1, 0), (-1, 0), (0, -1)))
            r = (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2) ** .5
            lame = y in (40, 45)  # overlapping plates
            t = tone + (x - cx) / rx * 1.3 - (y - 38) * 0.12 + (1 if y in (41, 46) else 0)
            put(im, x, y, LINE if rim else GOLD if r > .82 and tone > 2.5 else GOLD_D if r > .82 else SHADOW if lame else steel(t))


def gorget(im):
    for x in range(14, 34):
        top = collar(x)
        for y in range(top, top + 5):
            d = (x - 23.5) / 10
            k = y - top
            put(im, x, y, LINE if k in (0, 4) or x in (14, 33) else (GOLD_L if d > .2 else GOLD) if k == 1 else steel(3 + d * 1.5 - (k - 2)))


def cross(im):
    for x, y in [(x, y) for x in (23, 24) for y in range(42, N)] + [(x, y) for x in range(21, 27) for y in (43, 44)]:
        put(im, x, y, GOLD_L if x == 24 or (y == 43 and x > 24) else GOLD)


armour = Image.new('RGBA', (N, N))
breastplate(armour)
pauldron(armour, 5, 2.1)
pauldron(armour, 42, 3.3)
gorget(armour)
cross(armour)
portrait = src.copy()
backdrop = src.getpixel((40, 420))
edge = lambda v: round(v * cell)  # take the shirt away, keep the neck
portrait.paste(backdrop, (0, edge(32.8), edge(16.7), src.height))
portrait.paste(backdrop, (edge(32), edge(31.8), src.width, src.height))
portrait.alpha_composite(armour.resize(src.size, Image.NEAREST))
portrait.convert('RGB').save(PUB + 'paladin.webp', quality=88, method=6)


# --- Helmets. Each design is a class of small rules on the portrait's grid:
# shell (solid), opening (shows the face while worn), detail (colour or None for
# plain steel) and crest (drawn behind the shell). CHOSEN goes on the site. ---
PLUME_ROWS = {-12: (15, 22), -11: (12, 25), -10: (10, 27), -9: (8, 28), -8: (7, 28), -7: (6, 28), -6: (5, 28), -5: (5, 27),
              -4: (4, 27), -3: (4, 26), -2: (4, 26), -1: (3, 25), 0: (3, 14), 1: (3, 12), 2: (4, 11), 3: (4, 9), 4: (5, 9), 5: (6, 8)}
off_axis = lambda x: abs(x - 23.5)


def dome(y, top=-1, half=13.5, shoulder=9):
    if y < top:
        return -1
    return half * (1 - ((shoulder - y) / (shoulder - top + 1)) ** 2) ** .5 if y < shoulder else half


def plume(at, dark, mid, light):
    rows = PLUME_ROWS
    for y, (a, b) in rows.items():
        for x in range(a, b + 1):
            edge = x in (a, b) or y in (-12, 5) or not (rows[y - 1][0] <= x <= rows[y - 1][1])
            strand = (x + y * 2) % 7 == 0
            at(x, y, LINE if edge else dark if strand or x < a + 3 else light if y < -7 and x > 14 and (x + y) % 5 < 3 else mid)


class Barbute:
    """T-shaped opening, gold crest, red plume."""
    def shell(self, x, y):
        return y <= 35 and off_axis(x) <= (dome(y) if y < 26 else 13.5 - (y - 25) * .28)

    def opening(self, x, y):
        d = off_axis(x)
        return (17 <= y <= 21 and d <= 8.5 - (y == 17) - (y == 21)) or (21 <= y <= 35 and d <= 2.5 + (y > 31))

    def detail(self, x, y):
        if y < 15 and x in (22, 23, 24, 25):
            return {23: GOLD, 24: GOLD_L}.get(x, SHADOW)
        if y == 13:
            return SHADOW
        if y in (32, 33):
            return GOLD_D if y == 33 else GOLD
        return GOLD_L if y == 24 and off_axis(x) == 10.5 else None

    def crest(self, at):
        plume(at, RED_D, RED, RED_L)


class GreatHelm:
    """The crusader's bucket: flat top, narrow slits, a gold cross on the face."""
    def shell(self, x, y):
        return 1 <= y <= 36 and off_axis(x) <= (11.5 if y == 1 else 12.5 if y < 4 else 13.5 if y < 28 else 13.5 - (y - 27) * .25)

    def opening(self, x, y):
        return 18 <= y <= 21 and 1.5 < off_axis(x) <= 9.5

    def detail(self, x, y):
        d = off_axis(x)
        if d < 1:
            return GOLD_L if x == 24 else GOLD
        if d < 2 and not 16 <= y <= 23:
            return GOLD_D if x < 23 else GOLD
        if y in (15, 16) or y == 23:
            return GOLD_L if y == 15 and x > 23 else GOLD_D if y == 23 else GOLD
        if y == 4:
            return SHADOW
        if y in (26, 29, 32) and d in (4.5, 7.5, 10.5):
            return LINE  # breathing holes
        return GOLD_D if y == 35 else None

    def crest(self, at):
        pass


class Winged:
    """Open face with a nose guard and a white wing on each side."""
    WING = {-12: (5, 6), -11: (4, 8), -10: (3, 9), -9: (3, 10), -8: (2, 10), -7: (2, 10), -6: (3, 11), -5: (1, 11), -4: (1, 11), -3: (1, 11),
            -2: (2, 11), -1: (3, 12), 0: (1, 12), 1: (1, 12), 2: (2, 12), 3: (3, 12), 4: (4, 12), 5: (3, 12), 6: (3, 12), 7: (4, 12),
            8: (5, 12), 9: (6, 12), 10: (7, 12), 11: (8, 12), 12: (9, 12)}

    def shell(self, x, y):
        return y <= 34 and off_axis(x) <= (dome(y) if y < 24 else 13.5 - (y - 23) * .22)

    def opening(self, x, y):
        d = off_axis(x)
        return y >= 15 and d <= (6.5 if y == 15 else 7.5 if y < 25 else 6.5) and not (y <= 23 and d < (1 if y > 21 else 2))

    def detail(self, x, y):
        d = off_axis(x)
        if d < 1 and y < 22:
            return GOLD_L if x == 24 else GOLD
        if y in (12, 13):
            return GOLD_L if y == 12 and x > 23 else GOLD if y == 12 else GOLD_D
        if d < 2 and y < 12:
            return SHADOW
        return GOLD_L if y == 17 and d == 10.5 else None

    def crest(self, at):
        rows = self.WING
        for y, (a, b) in rows.items():
            for x in range(a, b + 1):
                up, down = rows.get(y - 1), rows.get(y + 1)
                edge = x == a or not up or not down or not up[0] <= x <= max(up[1], b) or not down[0] <= x
                quill = (y - round((10 - x) * .5)) % 5 == 0 and x > a + 1  # shadow between feathers
                tone = '#a89f92' if quill else '#d9d2c3' if x < a + 3 or y > 5 else '#f4efe2'
                at(x, y, LINE if edge else tone)
                at(47 - x, y, LINE if edge else tone)


class Visored:
    """Tournament armet: a pointed visor with one slit, blue plume."""
    def shell(self, x, y):
        return y <= 35 and off_axis(x) <= (dome(y) if y < 24 else 13.5 - (y - 23) * .3)

    def opening(self, x, y):
        return 18 <= y <= 20 and off_axis(x) <= 9.5 - (y == 18)

    def visor(self, x, y):
        return 14 <= y <= 31 and off_axis(x) <= 12.5 - max(0, y - 21) * .95

    def detail(self, x, y):
        d = off_axis(x)
        if y < 13 and d < 2:
            return {23: GOLD, 24: GOLD_L}.get(x, SHADOW)
        if y in (15, 16) and 10 < d < 12.5:
            return GOLD_L if y == 15 else GOLD  # hinge
        if self.visor(x, y):
            if not self.visor(x - 1, y) or not self.visor(x + 1, y) or not self.visor(x, y + 1) or y == 14:
                return SHADOW
            if y in (24, 26, 28) and 1.5 < d <= 8.5 - (y - 24) * .9 and x % 3 != 1:
                return LINE  # breaths
            if d < 1:
                return STEEL[5] if x == 24 else STEEL[4]  # sharp ridge
            return steel((3.9 if x > 23 else 1.9) - (y > 23) * .5 + (y == 15))
        return GOLD if y == 33 else GOLD_D if y == 34 else None

    def crest(self, at):
        plume(at, '#1b2f5c', '#2f62ab', '#5f9bdc')


class Norman:
    """Pointed iron cap and nose guard over a chainmail hood; most face shown."""
    def shell(self, x, y):
        if y < 13:
            return y >= -6 and off_axis(x) <= .5 + 13 * ((y + 6) / 19) ** .62
        return y <= 35 and off_axis(x) <= (13.5 if y < 30 else 13.5 + (y - 29) * .3)

    def opening(self, x, y):
        d = off_axis(x)
        return 15 <= y <= 33 and d <= (7.5 if y < 26 else 7.5 - (y - 25) * .55) and not (y <= 24 and d < 1.6)

    def detail(self, x, y):
        d = off_axis(x)
        if y in (12, 13, 14):
            return GOLD_D if y == 14 else GOLD_L if d in (4.5, 9.5) and y == 13 else GOLD
        if d < 1.6 and y < 25:
            return GOLD if y < 12 and d < 1 else STEEL[5] if x == 24 else STEEL[3] if x < 24 else STEEL[2]
        if y > 14:  # rings of mail, darker on the shaded side
            ring = (x + (y % 2)) % 2
            return STEEL[(3 if ring else 1) - (x < 14 and ring) * 1] if x > 11 else STEEL[ring]
        return None

    def crest(self, at):
        pass


DESIGNS = {c.__name__.lower(): c() for c in (Barbute, GreatHelm, Winged, Visored, Norman)}
CHOSEN = 'greathelm'


def face(x, y):
    """The face behind the opening is painted on, so the eyes stay in the slits
    while the helmet wiggles or lifts."""
    return '#%02x%02x%02x' % src.getpixel((int((x + .5) * cell), int((y + .5) * cell)))[:3]


def helmet(design, empty):
    im = Image.new('RGBA', (N, N + PLUME))
    at = lambda x, y, c: put(im, x, y + PLUME, c)
    design.crest(at)
    for y in range(-PLUME, 37):
        for x in range(N):
            if not design.shell(x, y):
                continue
            if design.opening(x, y):
                at(x, y, face(x, y) if not empty else '#120f12' if y < 30 else SHADOW)
                continue
            near = [(x + a, y + b) for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1))]
            d = (x - 23.5) / 13.5
            if any(not design.shell(*p) for p in near):
                c = LINE
            elif any(design.opening(*p) for p in near):
                c = GOLD_L if d > .1 and y > 17 else GOLD if y < 30 else GOLD_D
            else:
                c = design.detail(x, y) or steel(
                    3 + d * 1.7 - max(0, abs(d) - .55) * 4.5 - (y > 24) * .5 + (y < 6) * .4 + (y == 14) * 1)
            at(x, y, c)
    return im


worn, empty = (helmet(DESIGNS[CHOSEN], e) for e in (False, True))
sheet = Image.new('RGBA', (N * 2, N + PLUME))
sheet.paste(worn, (0, 0)), sheet.paste(empty, (N, 0))
sheet.save(PUB + 'helmet.webp', lossless=True)

if __name__ == '__main__':
    import sys
    if len(sys.argv) > 1:  # preview: every design, worn (top) and empty (bottom)
        k, row = 7, (N + PLUME) * 7
        big = lambda im: im.resize((im.width * k, im.height * k), Image.NEAREST)
        out = Image.new('RGBA', ((N * k + 14) * len(DESIGNS) + 14, row * 2 + 28), rgba('#cbaf7c'))
        for i, design in enumerate(DESIGNS.values()):
            x = 14 + i * (N * k + 14)
            out.paste(portrait.resize((N * k, N * k)), (x, 14 + PLUME * k))
            out.alpha_composite(big(helmet(design, False)), (x, 14))
            out.alpha_composite(big(helmet(design, True)), (x, 14 + row))
        out.save(sys.argv[1])
