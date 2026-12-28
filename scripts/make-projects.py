#!/usr/bin/env python3
"""Draws the pictures used in the project pages (src/projects/).

Run from the repo root:  python3 scripts/make-projects.py   (needs Pillow)
"""
from PIL import Image, ImageDraw

PUB = 'public/'
INK = '#1d1a1f'


def new():
    im = Image.new('RGBA', (40, 32))
    return im, ImageDraw.Draw(im)


# UC4Me: a Raspberry Pi with its camera on a cable
im, d = new()
box = lambda x, y, w, h, c: d.rectangle((x, y, x + w - 1, y + h - 1), fill=c)
box(1, 11, 38, 20, INK)
box(2, 12, 36, 18, '#4f7a3a')
box(2, 12, 36, 1, '#7fa65a')
box(2, 29, 36, 1, '#38592c')
box(5, 14, 20, 4, INK)  # pin header
for x in range(6, 25, 2):
    box(x, 15, 1, 1, '#ffd98a')
    box(x, 16, 1, 1, '#e99929')
box(11, 20, 8, 8, INK)  # processor
box(12, 21, 6, 6, '#929ba4')
box(12, 21, 6, 1, '#c9cfd0')
box(5, 21, 4, 5, '#2b2730')  # memory
box(21, 22, 2, 2, '#e99929')
box(21, 26, 2, 1, '#c54a3b')
for y in (13, 19, 25):  # usb and network ports
    box(30, y, 9, 5, INK)
    box(31, y + 1, 8, 3, '#c9cfd0')
    box(33, y + 2, 5, 1, '#5b6470')
box(26, 6, 2, 8, '#d9c9a3')  # camera cable
box(20, 0, 14, 9, INK)
box(21, 1, 12, 7, '#5b6470')
box(21, 1, 12, 1, '#929ba4')
box(24, 2, 6, 5, INK)
box(25, 3, 4, 3, '#2f62ab')
box(25, 3, 2, 1, '#9cc4ea')
box(31, 3, 1, 1, '#c54a3b')
im.save(PUB + 'uc4me-pi.webp', lossless=True)

# UC4Me: the server that does the heavy thinking
im, d = new()
box = lambda x, y, w, h, c: d.rectangle((x, y, x + w - 1, y + h - 1), fill=c)
box(6, 0, 28, 31, INK)
box(7, 1, 26, 29, '#653f2e')
box(7, 1, 26, 1, '#8a5a3c')
for n, y in enumerate((3, 12, 21)):
    box(9, y, 22, 8, INK)
    box(10, y + 1, 20, 6, '#5b6470')
    box(10, y + 1, 20, 1, '#929ba4')
    for x in range(12, 21, 2):
        box(x, y + 3, 1, 3, INK)
    box(23, y + 3, 2, 2, ('#e99929', '#8fbf5a', '#8fbf5a')[n])
    box(26, y + 3, 2, 2, ('#8fbf5a', '#e99929', '#c54a3b')[n])
box(8, 31, 4, 1, INK)
box(28, 31, 4, 1, INK)
im.save(PUB + 'uc4me-server.webp', lossless=True)
