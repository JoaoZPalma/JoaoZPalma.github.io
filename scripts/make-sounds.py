#!/usr/bin/env python3
"""Synthesises the helmet's metal sounds into public/sounds/.

Run from the repo root:  python3 scripts/make-sounds.py   (needs numpy)
Struck metal = a handful of clashing (inharmonic) tones that die away at
different speeds, plus a burst of noise for the hit itself.
"""
import wave
import numpy as np

RATE = 44100
rng = np.random.default_rng(7)
PARTIALS = [(1, 1, 1), (1.52, .8, .8), (2.31, .7, .62), (3.17, .55, .45), (4.43, .4, .32), (5.89, .28, .2), (7.61, .18, .13)]


def clank(length, pitch, ring, hit=.5):
    t = np.arange(int(length * RATE)) / RATE
    out = sum(a * np.sin(2 * np.pi * pitch * r * t + i) * np.exp(-t / (ring * d)) for i, (r, a, d) in enumerate(PARTIALS))
    out += hit * 3 * np.diff(rng.standard_normal(t.size + 1)) * np.exp(-t / .006)
    return out * np.minimum(1, t / .001)


def scrape(length):
    """Steel sliding on steel: bright noise that swells, with a rising whine."""
    t = np.arange(int(length * RATE)) / RATE
    noise = np.diff(rng.standard_normal(t.size + 1)) * (1 + .5 * np.sin(2 * np.pi * 70 * t))
    whine = np.sin(2 * np.pi * (1500 * t + 1800 * t * t / length))
    return (noise + .35 * whine) * np.sin(np.pi * t / length) ** 1.5


def mix(length, *parts):
    out = np.zeros(int(length * RATE))
    for at, gain, sound in parts:
        i = int(at * RATE)
        n = min(sound.size, out.size - i)
        out[i:i + n] += gain * sound[:n]
    out *= np.minimum(1, (out.size - np.arange(out.size)) / (.03 * RATE))  # no click at the end
    return out / abs(out).max() * .8


def save(name, sound):
    with wave.open(f'public/sounds/{name}.wav', 'wb') as f:
        f.setparams((1, 2, RATE, 0, 'NONE', ''))
        f.writeframes((sound * 32767).astype('<i2').tobytes())


save('helmet_off', mix(.7, (0, .5, scrape(.2)), (.15, .6, clank(.55, 940, .16, .2))))
save('helmet_on', mix(.6, (0, .3, scrape(.08)), (.06, 1, clank(.5, 520, .12)), (.12, .4, clank(.4, 610, .07))))
save('helmet_drop', mix(.8, (0, 1, clank(.7, 430, .15)), (.13, .45, clank(.5, 560, .1)), (.21, .2, clank(.4, 640, .07))))
