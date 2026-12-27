#!/usr/bin/env python3
"""Brings every sound in public/sounds to the loudness of its group. The files
themselves carry the level, because iPhones ignore a volume set in code.

Run from the repo root after adding or redrawing a sound:
python3 scripts/level-sounds.py   (needs ffmpeg). Running it again changes nothing.
"""
import os
import re
import subprocess

# Loudest moment of each sound, in LUFS. Heard most often = quietest.
GROUPS = {
    -31: ['click1.mp3', 'click2.mp3', 'peck.wav'],
    -26: ['bird.wav', 'chest_open.wav', 'page_turn.wav', 'zipper.wav', 'light_torch.wav', 'puff_torch.wav', 'helmet_on.wav', 'dice_roll.wav'],
    -24: ['helmet_drop.wav', 'dice_crit.wav', 'dice_pass.wav', 'dice_fail.wav', 'loading.mp3'],
    -22: ['hallelujah.mp3'],
}


def run(*args):
    return subprocess.run(['ffmpeg', '-hide_banner', '-nostdin', *args], capture_output=True, text=True, check=True).stderr


def loudest(path):
    log = run('-i', path, '-af', 'adelay=1000:all=1,apad=pad_dur=1,ebur128=framelog=info', '-f', 'null', '-')
    return max(float(m) for m in re.findall(r'M:\s*(-?[\d.]+)', log))


for target, names in GROUPS.items():
    for name in names:
        path = f'public/sounds/{name}'
        was = loudest(path)
        if abs(target - was) >= .5:
            tmp = f'public/sounds/_{name}'
            codec = ['-b:a', '160k'] if name.endswith('.mp3') else ['-c:a', 'pcm_s16le']
            run('-y', '-i', path, '-af', f'volume={target - was:.2f}dB', *codec, '-map_metadata', '-1', tmp)
            os.replace(tmp, path)
        peak = re.search(r'max_volume: (-?[\d.]+)', run('-i', path, '-af', 'volumedetect', '-f', 'null', '-'))[1]
        print(f'{name:18} {was:6.1f} -> {loudest(path):6.1f} LUFS   peak {peak} dB')
