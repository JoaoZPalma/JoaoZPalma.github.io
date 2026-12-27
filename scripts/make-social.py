#!/usr/bin/env python3
"""Draws the two contact icons on the same coarse grid as the other sprites:
public/linkedinIcone.webp (a letter sealed with "in") and public/githubIcone.webp
(the cat in a cog), 25x25, shown at 3x in Contacts.astro.

Run from the repo root:  python3 scripts/make-social.py [preview.png]   (needs Pillow)
"""
import sys
from math import hypot
from PIL import Image

N = 25
INK = '#1d1a1f'


def canvas():
    return {}


def save(px, name):
    img = Image.new('RGBA', (N, N))
    for (x, y), c in px.items():
        if 0 <= x < N and 0 <= y < N:
            img.putpixel((x, y), tuple(bytes.fromhex(c[1:])) + (255,))
    img.save(f'public/{name}.webp', lossless=True)
    return img


def stamp(px, rows, x0, y0, key):
    for y, row in enumerate(rows):
        for x, c in enumerate(row):
            if c in key:
                px[x0 + x, y0 + y] = key[c]


# --- LinkedIn: a letter, its flap folded down to a wax seal
px = canvas()
for y in range(1, 23):
    for x in range(N):
        edge = x in (0, N - 1) or y in (1, 22)
        if edge and (x in (0, N - 1)) and y in (1, 22):
            continue  # clipped corners
        px[x, y] = INK if edge else '#e8c893' if y < 19 else '#c9a05e'
for x in range(1, N - 1):
    px[x, 2] = '#f4dfb4'
for i in range(11):  # the flap
    for x in (1 + i, N - 2 - i):
        px[x, 2 + i * 2 // 3] = '#8a6238'
        px[x, 3 + i * 2 // 3] = '#c9a05e'
for x0 in (6, 15):  # ribbon ends
    stamp(px, ['#rrr#', '#rRr#', '#r#r#', '.#.#.'], x0 - 0, 20, {'#': INK, 'r': '#c54a3b', 'R': '#8e2a2b'})
cx, cy = 12, 13
for y in range(N):
    for x in range(N):
        d = hypot(x - cx, y - cy)
        if d < 8.6:
            px[x, y] = INK if d >= 7.6 else ('#c54a3b' if (x - cx) + (y - cy) < 3 else '#8e2a2b') if d >= 6.3 else '#8e2a2b' if d >= 5.4 and (x - cx) + (y - cy) < 0 else '#a83a33'
stamp(px, ['##......',
           '##......',
           '........',
           '##.####.',
           '##.##.##',
           '##.##.##',
           '##.##.##',
           '##.##.##'], 8, 9, {'#': '#f4efe2'})
linkedin = save(px, 'linkedinIcone')

# --- GitHub: the cat looking out of a cog
px = canvas()
c = 12
body = {(x, y) for y in range(N) for x in range(N) if hypot(x - c, y - c) < 9.8}
for y in range(N):
    for x in range(N):
        a, b = abs(x - c), abs(y - c)
        if (min(a, b) <= 3 and max(a, b) <= 12) or (5 <= min(a, b) and max(a, b) <= 9 and a + b <= 17):
            body.add((x, y))  # four straight teeth, four in the corners
for x, y in body:
    rim = any((x + a, y + b) not in body for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1)))
    px[x, y] = INK if rim else '#6d7681' if (x - c) + (y - c) < -9 else '#3f464f' if (x - c) + (y - c) > 9 else '#525b66'
stamp(px, ['##.........##',
           '###.......###',
           '#############',
           '#############',
           '#############',
           '##ffff#ffff##',
           '#fffffffffff#',
           '#ff#fffff#ff#',
           '#ff#fffff#ff#',
           '#fffff#fffff#',
           '##fffffffff##',
           '.##fffffff##.',
           '...#######...'], 6, 6, {'#': INK, 'f': '#e8c893'})
github = save(px, 'githubIcone')

if len(sys.argv) > 1:
    big = Image.new('RGBA', (N * 26, N * 13), '#cbaf7c')
    for i, img in enumerate((linkedin, github)):
        big.alpha_composite(img.resize((N * 9, N * 9), Image.NEAREST), (10 + i * 240, 10))
        big.alpha_composite(img.resize((N * 3, N * 3), Image.NEAREST), (500 + i * 80 - 10, 10))
    big.save(sys.argv[1])
