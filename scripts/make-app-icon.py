#!/usr/bin/env python3
"""Draws the small icons of the site itself:

  public/apple-touch-icon.png  the helmet, for a phone's home screen (180x180)
  public/favicon.ico           the closed codex, for the browser tab (32x32)

Run from the repo root:  python3 scripts/make-app-icon.py   (needs Pillow)
Run it again after make-paladin.py or make-sprites.py.
"""
import math
from PIL import Image

PUB = 'public/'
load = lambda name: Image.open(PUB + name).convert('RGBA')
trim = lambda im: im.crop(im.getbbox())

# 45x45 pixels, drawn 4x. Phones round the corners themselves and paint any
# transparency black, so it fills the square.
N = 45
C = (N - 1) / 2
icon = Image.new('RGBA', (N, N))
for y in range(N):
    for x in range(N):
        turn = math.atan2(x - C, C - y) / (2 * math.pi) * 12  # the rose window's 12 petals
        on_ray = abs(turn - round(turn)) < 0.25
        icon.putpixel((x, y), (233, 153, 41, 255) if on_ray else (178, 111, 27, 255))
helmet = trim(load('helmet.webp').crop((0, 0, 48, 62)))
icon.alpha_composite(helmet, ((N - helmet.width) // 2, (N - helmet.height + 1) // 2))
icon.convert('RGB').resize((180, 180), Image.NEAREST).save(PUB + 'apple-touch-icon.png', optimize=True)

codex = trim(load('grimoire.webp').crop((0, 0, 32, 32)))
tab = Image.new('RGBA', (32, 32))
tab.alpha_composite(codex, ((32 - codex.width) // 2, (32 - codex.height) // 2))
tab.save(PUB + 'favicon.ico', sizes=[(32, 32)])
