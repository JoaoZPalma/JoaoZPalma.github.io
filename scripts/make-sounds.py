#!/usr/bin/env python3
"""Synthesises the helmet and dice sounds into public/sounds/.

Run from the repo root:  python3 scripts/make-sounds.py   (needs numpy)
Everything struck is a set of tones ("modes") that die away at different
speeds, plus a burst of noise for the hit itself.
"""
import wave
import numpy as np

RATE = 44100
rng = np.random.default_rng(11)
seconds = lambda length: np.arange(int(length * RATE)) / RATE


def mix(length, *parts, peak=.85):
    out = np.zeros(int(length * RATE))
    for at, gain, sound in parts:
        i = int(at * RATE)
        n = min(sound.size, out.size - i)
        out[i:i + n] += gain * sound[:n]
    out *= np.minimum(1, (out.size - np.arange(out.size)) / (.08 * RATE))  # no click at the end
    return out / abs(out).max() * peak


def save(name, sound):
    with wave.open(f'public/sounds/{name}.wav', 'wb') as f:
        f.setparams((1, 2, RATE, 0, 'NONE', ''))
        f.writeframes((sound * 32767).astype('<i2').tobytes())


# --- A steel pipe hitting concrete. A free pipe rings at 1 : 2.76 : 5.40 : 8.93
# and so on; it is never quite round, so every mode is a pair that beats. ---
PIPE = [(1, .55, 1.0), (2.757, 1, .85), (5.404, .8, .6), (8.933, .5, .38), (13.34, .3, .22), (18.64, .15, .12)]


def pipe(length, pitch, ring, bright=1.0):
    t = seconds(length)
    out = np.zeros(t.size)
    for i, (ratio, gain, decay) in enumerate(PIPE):
        gain *= bright ** i * rng.uniform(.7, 1.2)  # each bounce strikes another spot
        for split in (1, 1.006):
            out += gain / 2 * np.sin(2 * np.pi * pitch * ratio * split * t + rng.uniform(0, 6)) * np.exp(-t / (ring * decay))
    out += .9 * bright * rng.standard_normal(t.size) * np.exp(-t / .004)  # the smack
    out += .8 * np.sin(2 * np.pi * 95 * t) * np.exp(-t / .03)  # the floor
    return out * np.minimum(1, t / .0005)


def hall(sound, length, wet):
    """An empty warehouse: smeared copies of the sound fading into the distance."""
    t = seconds(length)
    echo = rng.standard_normal(t.size) * np.exp(-t / (length / 5)) * np.minimum(1, t / .01)
    n = sound.size
    size = n + t.size
    tail = np.fft.irfft(np.fft.rfft(sound, size) * np.fft.rfft(echo, size), size)[:n]
    return sound + wet * tail / abs(tail).max() * abs(sound).max()


# When each bounce lands, in seconds. The helmet hits the frame on these beats:
# keep in step with BEATS in src/scripts/helmet.ts. The first is not at 0 so
# there is time to fly there.
BEATS = [.22, .49, .68, .81, .9, .965, 1.01]
HITS = [(1, 2.3, 330, .5, 1), (.6, 2, 333, .42, .95), (.42, 1.8, 329, .36, .9), (.28, 1.6, 332, .3, .9), (.18, 1.5, 331, .26, .85),
        (.12, 1.4, 330, .24, .85), (.08, 1.3, 332, .2, .8)]  # gain, then pipe()
drop = mix(2.6, *((at, gain, pipe(*hit)) for at, (gain, *hit) in zip(BEATS, HITS)))
save('helmet_drop', mix(2.6, (0, 1, hall(drop, 1.2, .3))))
# muffled by a head: same steel, hardly any ring
save('helmet_on', mix(.45, (0, 1, pipe(.4, 300, .06, .6)), (.07, .45, pipe(.35, 340, .045, .55))))


# --- A die on a wooden table: hard little clacks, each on another corner. ---
def clack(pitch, force):
    t = seconds(.12)
    out = sum(g * np.sin(2 * np.pi * pitch * r * t) * np.exp(-t / d) for r, g, d in ((1, 1, .006), (1.61, .6, .004), (2.43, .35, .003)))
    out += .35 * rng.standard_normal(t.size) * np.exp(-t / .0015)
    out += .9 * force * np.sin(2 * np.pi * rng.uniform(190, 240) * t) * np.exp(-t / .018)  # the table
    return out * np.minimum(1, t / .0003)


bounces, at, gap, force = [], 0, .17, 1
while at < .82:
    bounces.append((at, force, clack(rng.uniform(1500, 2300), force)))
    if force > .5:  # it tumbles, so a second corner lands right after
        bounces.append((at + rng.uniform(.025, .045), force * .5, clack(rng.uniform(1900, 2700), force * .5)))
    at, gap, force = at + gap, gap * .8, force * .8
save('dice_roll', mix(.95, *bounces))


# --- Natural 20: an old console's "item found" jingle, ending on a held chord. ---
def note(pitch, length, soft=1.0):
    t = seconds(length)
    wobble = 2 * np.pi * pitch * t + .12 * np.sin(2 * np.pi * 5.5 * t) * np.minimum(1, t / .3)
    tone = sum(np.sin(k * wobble) / k ** (1.4 * soft) for k in (1, 3, 5, 7))  # a rounded square wave
    return tone * np.minimum(1, t / .004) * np.exp(-t / (length * .45))


C5, E5, G5, C6, E6, G6, C7 = 523.25, 659.26, 783.99, 1046.5, 1318.5, 1568, 2093
tune = [(i * .075, .6, note(p, .16)) for i, p in enumerate((G5 / 2 * 1.0, C5, E5, G5))]
chord = [(.32, g, note(p, 1.2, 1.4)) for p, g in ((C5, .4), (E5, .35), (G5, .4), (C6, .7))]
sparkle = [(.42 + i * .07, .16, note(p, .35, 2)) for i, p in enumerate((E6, G6, C7, G6, C7))]
save('dice_crit', mix(1.5, *tune, *chord, *sparkle, peak=.7))

# Plain success and failure: the same console, two soft notes up or down.
save('dice_pass', mix(.5, (0, .7, note(G5, .14, 1.6)), (.09, 1, note(C6, .4, 1.6)), peak=.7))
save('dice_fail', mix(.55, (0, .8, note(E5 / 2, .2, 1.5)), (.13, 1, note(C5 / 2 * .944, .42, 1.5)), peak=.7))


# --- The raven's beak on the floor: two dry, woody taps. .4s apart, like the
# strikes in @keyframes peck (global.css). ---
rng.bit_generator.state = {'bit_generator': 'PCG64', 'state': {'state': 116890502186311372116791127415360885135, 'inc': 7937318808080196428804369945471644491}, 'has_uint32': 0, 'uinteger': 0}  # the take that was picked


def tap(pitch):
    t = seconds(.09)
    wood = sum(g * np.sin(2 * np.pi * pitch * r * t) * np.exp(-t / d) for r, g, d in ((1, 1, .014), (2.6, .6, .007), (.36, .7, .02)))
    return (wood + .8 * rng.standard_normal(t.size) * np.exp(-t / .0015)) * np.minimum(1, t / .0004)


save('peck', mix(.6, (0, 1, tap(1250)), (.4, .85, tap(1120)), peak=.7))
