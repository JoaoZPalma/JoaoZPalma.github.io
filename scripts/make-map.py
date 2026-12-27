#!/usr/bin/env python3
"""Draws the quest map: Portugal on parchment, plus the landmark pins.

Run from the repo root:  python3 scripts/make-map.py [preview.png]   (needs Pillow)
Places and their order come from src/data/places.json (x, y = the pin's middle
on the 112x150 grid). Marinha Grande and Leiria are really 10 km apart, about
two pixels here, so the pins are nudged apart as on any hand-drawn map.
"""
import json
import math
import sys
from PIL import Image, ImageDraw

W, H = 112, 150
LINE, INK, INK_L = '#1d1a1f', '#5b3f22', '#9a7645'
LAND, LAND_L, LAND_D = '#e6cb93', '#f0dbab', '#cfae72'
SEA, SEA_L, SEA_D = '#8fa79a', '#a9bcab', '#748f86'
SPAIN, SPAIN_D = '#c9ac78', '#b89a66'
SNAKE, SNAKE_D = '#5d8263', '#2f473a'
RED, GOLD_D, GOLD, GOLD_L = '#a3302c', '#8f5517', '#d08a25', '#ffd98a'

project = lambda lat, lon: (round(33 + (lon + 9.5) * 19.3), round(10 + (42.15 - lat) * 25))
COAST = [(41.87, -8.87), (41.69, -8.84), (41.4, -8.78), (41.15, -8.68), (40.64, -8.75), (40.18, -8.9), (39.76, -9.03), (39.6, -9.08), (39.42, -9.24),
         (39.36, -9.4), (38.96, -9.42), (38.78, -9.5), (38.69, -9.42), (38.68, -9.2), (38.85, -8.97), (38.7, -9.0), (38.65, -9.24), (38.41, -9.22),
         (38.48, -8.92), (38.2, -8.78), (37.95, -8.88), (37.4, -8.87), (37.0, -8.97), (37.09, -8.67), (37.08, -8.25), (36.96, -7.9), (37.12, -7.6), (37.18, -7.4)]
BORDER = [(37.6, -7.5), (37.98, -7.25), (38.0, -6.95), (38.2, -7.1), (38.45, -7.3), (38.87, -7.05), (39.1, -7.1), (39.47, -7.3), (39.66, -7.53),
          (39.67, -7.0), (40.0, -6.87), (40.2, -7.0), (40.35, -6.8), (40.85, -6.8), (41.03, -6.93), (41.3, -6.45), (41.5, -6.25), (41.68, -6.5),
          (41.98, -6.6), (41.94, -7.15), (41.87, -7.2), (41.88, -7.9), (41.82, -8.17), (42.05, -8.1), (42.15, -8.2), (42.03, -8.64)]
RIVERS = [[(41.15, -8.68), (41.05, -8.3), (41.16, -7.8), (41.13, -7.2), (41.03, -6.93)],  # Douro
          [(38.85, -8.97), (39.2, -8.7), (39.46, -8.3), (39.5, -7.9), (39.66, -7.53)],  # Tejo
          [(40.18, -8.9), (40.2, -8.43), (40.35, -8.0), (40.45, -7.6)]]  # Mondego

img = Image.new('RGB', (W, H), SEA)
d = ImageDraw.Draw(img)
coast, border = [project(*p) for p in COAST], [project(*p) for p in BORDER]
d.polygon(coast[-1:] + border + coast[:1] + [(44, 0), (W, 0), (W, 137), (86, 140), (78, 137)], fill=SPAIN)
d.polygon(coast + border, fill=LAND)
land = {(x, y) for x in range(W) for y in range(H) if img.getpixel((x, y)) == tuple(bytes.fromhex(LAND[1:]))}
dry = land | {(x, y) for x in range(W) for y in range(H) if img.getpixel((x, y)) == tuple(bytes.fromhex(SPAIN[1:]))}
near = lambda x, y: [(x + a, y + b) for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1))]
inside = lambda p: 0 <= p[0] < W and 0 <= p[1] < H

# parchment grain, then the sea: a pale shelf along the coast and short waves
for x, y in dry:
    n = (x * 7 + y * 13 + x * y) % 53
    if n < 2:
        img.putpixel((x, y), tuple(bytes.fromhex(((LAND_L if n else LAND_D) if (x, y) in land else SPAIN_D)[1:])))
for y in range(H):
    for x in range(W):
        if (x, y) in dry:
            continue
        gap = min((abs(a) + abs(b) for a in range(-4, 5) for b in range(-4, 5) if (x + a, y + b) in dry), default=9)
        if gap <= 2 or gap == 4 and (x + y) % 2:
            d.point((x, y), SEA_L)
for x, y in [(6, 30), (18, 40), (8, 76), (24, 101), (8, 122), (30, 140), (54, 143), (20, 12), (94, 145), (14, 58), (28, 82)]:
    d.point([(x, y + 1), (x + 1, y), (x + 2, y), (x + 3, y + 1), (x + 4, y + 1), (x + 5, y), (x + 6, y), (x + 7, y + 1)], SEA_D)

for river in RIVERS:
    d.line([project(*p) for p in river], fill=SEA_D)
for x, y in dry:  # shoreline and border
    if any(inside(p) and p not in dry for p in near(x, y)):
        d.point((x, y), INK)
    elif (x, y) in land and any(p not in land for p in near(x, y)) and (x + y) % 3:
        d.point((x, y), INK_L)


def mountain(x, y, s):
    for r in range(s):
        for k in range(-r, r + 1):
            d.point((x + k, y + r), INK if abs(k) == r else LAND_L if k < 0 or r < 2 else LAND_D)


def tree(x, y):
    d.point([(x, y), (x - 1, y + 1), (x, y + 1), (x + 1, y + 1), (x - 1, y + 2), (x, y + 2), (x + 1, y + 2)], '#6d7a45')
    d.point([(x + 1, y + 1), (x + 1, y + 2)], '#515c34')
    d.point((x, y + 3), INK)


for m in [(68, 49, 5), (75, 46, 7), (81, 50, 4), (70, 17, 4), (76, 21, 5), (56, 22, 4), (62, 120, 3), (55, 122, 3)]:
    mountain(*m)
for t in [(53, 44), (57, 47), (52, 50), (64, 98), (70, 102), (60, 105), (74, 94), (66, 108), (80, 29), (64, 30), (68, 84), (57, 95)]:
    tree(*t)

cx, cy = 15, 20
d.line((cx - 2, cy - 15, cx - 2, cy - 11), fill=INK), d.line((cx + 2, cy - 15, cx + 2, cy - 11), fill=INK), d.line((cx - 1, cy - 14, cx + 1, cy - 12), fill=INK)
d.line((0, 117, 37, 117), fill=SEA_L)

# the road so far, in the order of places.json
places = json.load(open('src/data/places.json'))
for a, b in zip(places, places[1:]):
    ax, ay, bx, by = a['x'], a['y'], b['x'], b['y']
    bend = 7 if by > ay else -13
    n = round(math.dist((ax, ay), (bx, by)))
    for i in range(n + 1):
        t = i / n
        if i % 5 < 3:
            d.point((round(ax + (bx - ax) * t + bend * math.sin(math.pi * t)), round(ay + (by - ay) * t)), RED)
img.save('public/quest-map.webp', lossless=True)

# --- Secrets: things that move, so each is its own picture. Boxes (x, y, w, h)
# are shared with the page through src/data/secrets.json. ---
BOX = {s['id']: s['box'] for s in json.load(open('src/data/secrets.json'))}
layers = {}


def layer(name):
    """A see-through sheet in map coordinates, cut to the secret's box later."""
    layers[name] = Image.new('RGBA', (W, H))
    return ImageDraw.Draw(layers[name])


d = layer('compass')
for r in range(9):
    w = max(0, 2 - r // 3)
    for k in range(-w, w + 1):
        for x, y in ((cx + k, cy - r), (cx + k, cy + r), (cx - r, cy + k), (cx + r, cy + k)):
            d.point((x, y), GOLD_L if k < 0 else GOLD_D if k > 0 else INK if r > 6 else GOLD)

d = layer('ship')
d.rectangle((14, 92, 24, 93), fill=INK), d.rectangle((15, 94, 23, 94), fill=INK), d.line((19, 81, 19, 91), fill=INK)
for r in range(8):
    d.line((20, 83 + r, 20 + round(4 * math.sin((r + 1) / 9 * math.pi)), 83 + r), fill='#f4efe2' if r != 3 else RED)
    d.line((18 - r // 3, 83 + r, 18, 83 + r), fill='#d9d2c3')

d = layer('serpent')
for hx, r in ((14, 4), (24, 3), (32, 2)):
    d.pieslice((hx - r - 1, 116 - r - 1, hx + r + 1, 116 + r + 1), 180, 360, fill=SNAKE_D)
    d.pieslice((hx - r, 116 - r, hx + r, 116 + r), 180, 360, fill=SNAKE)
    if r > 2:
        d.pieslice((hx - r + 2, 119 - r, hx + r - 2, 113 + r), 180, 360, fill=SEA)
d.rectangle((4, 106, 8, 116), fill=SNAKE_D), d.rectangle((0, 105, 8, 109), fill=SNAKE_D)
d.rectangle((5, 107, 7, 116), fill=SNAKE), d.rectangle((1, 106, 7, 108), fill=SNAKE), d.point((3, 106), GOLD_L), d.point((1, 108), RED)

for name, im in layers.items():
    x, y, w, h = BOX[name]
    im.crop((x, y, x + w, y + h)).save(f'public/secret-{name}.webp', lossless=True)

# --- Pins: 16x16 landmarks, one per place, side by side in places.json order ---
KEY = {'#': LINE, 's': '#929ba4', 'S': '#707985', 'l': '#c9cfd0', 'r': '#c54a3b', 'R': '#952c2b', 'g': GOLD, 'G': GOLD_L, 'b': '#8a5a34', 'B': '#5e3b20',
       'o': '#f08a2c', 'y': '#ffe08a', 'w': '#f4efe2', 'W': '#d9d2c3', 'u': '#5f9bb0', 'k': '#30343c'}
PINS = {
    'leiria': '''
.......#........
.......#rr......
.......#rrr.....
.......#........
..#.#.###.#.#...
..###.#l#.###...
..#l####l####...
..#ls#lssS#lS#..
..#lS#lk#S#sS#..
.##ls#ls#S#sS##.
.#lssssssssssS#.
.#lsslssk#sssS#.
.#sslsskkk#ssS#.
.#lssssbBB#sSS#.
.#lsslsbBB#ssS#.
.##############.''',
    'tavira': '''
................
................
.....#....#.....
....#r#..#r#....
...#rrR##rrR#...
...#wwW##wwW#...
...#wkW##wkW#...
################
#WwWwwWwwWwWwwW#
#wWwwWwwWwwWwWS#
#ww###Ww###ww###
#w#kkk##kkk#wS#.
#w#uuu##uuu#wS#.
#w#uGu##uuu#wS#.
################
................''',
    'marinha-grande': '''
.........##.....
........#Ww#....
.........#W#....
..........##....
.........####...
.........#rR#...
....#....#rR#...
...#r#...#rR#...
..#rrR#.##rR##..
.#rrrrR#rrrrRR#.
################
#wwwwwwwwwwwwWW#
#wkkkw##ooo##wW#
#wkGkw#oyyyo#wW#
#wkkkw#oyGyo#wW#
################''',
}


def sprites(*frames):
    """Text drawings to one sheet, side by side."""
    rows = [f.strip('\n').split('\n') for f in frames]
    w, h = max(len(r) for f in rows for r in f), len(rows[0])
    sheet = Image.new('RGBA', (w * len(rows), h))
    for i, frame in enumerate(rows):
        for y, row in enumerate(frame):
            for x, c in enumerate(row):
                if c != '.':
                    sheet.putpixel((i * w + x, y), tuple(bytes.fromhex(KEY[c][1:])) + (255,))
    return sheet


sheet = sprites(*(PINS[p['id']] for p in places))
sheet.save('public/quest-pins.webp', lossless=True)

DRAGON = '''
............##..........
...........#rR#.........
...........#rrR#........
............#rrR#.......
..##........#rrrR#......
.#rr#......#rrrrR#......
#rGrr##.####rrrrR#....#.
#rrrrrr#rrrrrrrrrR#..#R#
.##ggrrrrrrrrrrrrrR##rR#
...##rrgggggrrrRRRRrrR#.
.....##########RR####...
.......#R#..#R#.........
........#....#..........
........................''', '''
........................
........................
........................
........................
..##....................
.#rr#...................
#rGrr##.#########.....#.
#rrrrrr#rrrrrrrrrR#..#R#
.##ggrrrrrrrrrrrrrR##rR#
...##rrgggg#rrrrR#Rrr R#
.....#######rrrR#####...
.......#R#.#rrR#........
........#..#rR#.........
............##..........'''.replace(' ', 'r')
sprites(*DRAGON).save('public/secret-dragon.webp', lossless=True)

# the mountain's other half, and the X with what's under it
sprites('''
...................
...................
...................
.........#.........
.......##G##.......
.....##yGGyy##.....
...##yyyyyyyyy##...
..#GGGGGGGGGGGGG#..
..#ygyyyggyyyyyg#..
..#yyyygggyygyyg#..
..#yygyyggyyyyyg#..
..###############..
...................''').save('public/secret-mountain.webp', lossless=True)
sprites('''
................
................
...RR......RR...
...rRR....RRr...
....rRR..RRr....
.....rRRRRr.....
......rRRr......
.....RRrrRR.....
....RRr..rRR....
...RRr....rRR...
...Rr......rR...
................
................
................''', '''
................
...G............
.......G....G...
....##########..
...#bbbbbbbbbb#.
...#bBBBBBBBBb#.
...############.
...#GyGGyGyGGG#.
..##yGgGyGGgyG##
..#b##########b#
..#bbbb#gg#bbbb#
..#bBBB#gg#BBBb#
..#BBBBB##BBBBB#
..##############''').save('public/secret-treasure.webp', lossless=True)

if len(sys.argv) > 1:
    out = img.convert('RGBA')
    for i, p in enumerate(places):
        out.alpha_composite(sheet.crop((i * 16, 0, i * 16 + 16, 16)), (p['x'] - 8, p['y'] - 8))
    for name, im in layers.items():
        out.alpha_composite(im)
    out.alpha_composite(Image.open('public/secret-mountain.webp'), tuple(BOX['mountain'][:2]))
    out.alpha_composite(Image.open('public/secret-treasure.webp').crop((0, 0, 16, 14)), (12, 126))
    out.alpha_composite(Image.open('public/secret-treasure.webp').crop((16, 0, 32, 14)), (30, 134))
    out.alpha_composite(Image.open('public/secret-dragon.webp').crop((0, 0, 24, 14)), (86, 80))
    out.alpha_composite(Image.open('public/secret-dragon.webp').crop((24, 0, 48, 14)), (86, 100))
    out.resize((W * 6, H * 6), Image.NEAREST).save(sys.argv[1])
