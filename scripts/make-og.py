#!/usr/bin/env python3
"""Draws public/og.png, the 1200x630 card shown when the site is shared.

Run from the repo root:  python3 scripts/make-og.py   (needs Pillow)
"""
from PIL import Image, ImageDraw, ImageFont

PUB = 'public/'
BG, INK, PAPER, SHADE, WOOD = '#3c2d1e', '#251d13', '#cbaf7c', '#af9669', '#3c2d1e'
font = lambda name, size: ImageFont.truetype(f'scripts/fonts/{name}.ttf', size)
load = lambda name: Image.open(PUB + name).convert('RGBA')

card = Image.new('RGBA', (1200, 630), BG)
d = ImageDraw.Draw(card)
d.rectangle((28, 28, 1171, 601), fill=INK)
d.rectangle((44, 44, 1155, 585), fill=PAPER)


def text(x, y, s, f, shadow=0):
    if shadow:
        d.text((x + shadow, y + shadow), s, font=f, fill=SHADE)
    d.text((x, y), s, font=f, fill=INK)


def sprite(name, box, scale, x, bottom):
    im = load(name).crop(box)
    im = im.crop(im.getbbox())
    im = im.resize((im.width * scale, im.height * scale), Image.NEAREST)
    card.alpha_composite(im, (x - im.width // 2, bottom - im.height))


title = font('AtlantisHeadline-Bold', 78)
text(84, 78, "PALMA'S", title, 5)
text(84, 168, 'ILLUMINATED', font('AtlantisHeadline-Bold', 64), 5)
text(84, 242, 'CODEX', title, 5)
text(86, 344, 'João Palma, Code Paladin', font('AtlantisText-Bold', 38))
text(86, 392, 'Full-Stack · Laravel · Vue · Kubernetes', font('AtlantisText-Regular', 28))

for x in range(86, 700, 22):
    d.rectangle((x, 444, x + 13, 448), fill=INK)
sprite('chest.webp', (0, 0, 48, 32), 3, 150, 562)
sprite('grimoire.webp', (0, 0, 32, 32), 3, 308, 562)
sprite('d20.webp', (0, 0, 48, 48), 2, 460, 562)
sprite('CrowIdle.webp', (0, 0, 48, 27), 4, 610, 562)

# portrait and frame, placed as in Profile.astro (300px box, here x1.2), with
# the helmet off and resting under the arm as in helmet.ts
k, px, py = 1.2, 752, 150
fit = lambda name, size: load(name).resize((round(size * k),) * 2, Image.NEAREST)
card.alpha_composite(fit('paladin.webp', 272), (px + round(14 * k), py + round(14 * k)))
card.alpha_composite(fit('frame250.webp', 300), (px, py))
helmet = load('helmet.webp').crop((48, 0, 96, 62))
helmet = helmet.resize((48 * 4, 62 * 4), Image.NEAREST).rotate(14, Image.NEAREST, expand=True)
card.alpha_composite(helmet, (px - 78, py + 170))

card.convert('RGB').save(PUB + 'og.png', optimize=True)
