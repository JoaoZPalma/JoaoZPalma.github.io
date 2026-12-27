// Tiny vanilla replacement for howler — each play spawns a fresh Audio so
// rapid clicks can overlap.
export type SoundName =
  | 'click1' | 'click2'
  | 'bird' | 'chest_open' | 'light_torch' | 'puff_torch'
  | 'helmet_on' | 'helmet_drop' | 'dice_roll' | 'dice_crit' | 'dice_pass' | 'dice_fail' | 'page_turn' | 'peck' | 'zipper' | 'loading' | 'hallelujah';

// No volumes here: iPhones ignore them, so scripts/level-sounds.py levels the files.
const SOUNDS: Record<SoundName, string> = {
  click1: '/sounds/click1.mp3',
  click2: '/sounds/click2.mp3',
  bird: '/sounds/bird.wav',
  chest_open: '/sounds/chest_open.wav',
  light_torch: '/sounds/light_torch.wav',
  puff_torch: '/sounds/puff_torch.wav',
  // drawn by scripts/make-sounds.py
  helmet_on: '/sounds/helmet_on.wav',
  helmet_drop: '/sounds/helmet_drop.wav',
  dice_roll: '/sounds/dice_roll.wav',
  dice_crit: '/sounds/dice_crit.wav',
  dice_pass: '/sounds/dice_pass.wav',
  dice_fail: '/sounds/dice_fail.wav',
  peck: '/sounds/peck.wav',
  // real recordings, CC0 (sources in ARCHITECTURE.md)
  page_turn: '/sounds/page_turn.wav',
  zipper: '/sounds/zipper.wav',
  loading: '/sounds/loading.mp3',
  hallelujah: '/sounds/hallelujah.mp3',
};

const STORAGE_KEY = 'sound-enabled';

let soundEnabled = localStorage.getItem(STORAGE_KEY) !== 'false';

export const playSound = (name: SoundName): HTMLAudioElement | undefined => {
  if (!soundEnabled) return;
  const src = SOUNDS[name];
  if (!src) {
    console.warn(`Sound "${name}" not found.`);
    return;
  }
  const audio = new Audio(src);
  void audio.play().catch(() => { /* autoplay restrictions: ignore */ });
  return audio;
};

/** Fetch a sound ahead of time, for ones that must start on cue. */
export const preloadSound = (name: SoundName): void => {
  if (!soundEnabled) return;
  const audio = new Audio();
  audio.preload = 'auto';
  audio.src = SOUNDS[name];
};

/**
 * Safari only lets a sound start later, on a timer, if that very element was
 * started during a click. Call this in the click; play() the result when due.
 */
export const unlockSound = (name: SoundName): HTMLAudioElement => {
  const audio = new Audio(SOUNDS[name]);
  audio.muted = true;
  const reset = () => {
    audio.pause();
    audio.currentTime = 0;
    audio.muted = false;
  };
  void audio.play().then(reset, reset);
  return audio;
};

export const fadeOut = (audio: HTMLAudioElement | undefined, ms: number): void => {
  if (!audio) return;
  const from = audio.volume;
  const start = performance.now();
  const timer = setInterval(() => {
    const left = Math.max(0, 1 - (performance.now() - start) / ms);
    audio.volume = from * left;
    if (left > 0) return;
    clearInterval(timer);
    audio.pause();
  }, 30);
};

export const setSound = (on: boolean): void => {
  soundEnabled = on;
  localStorage.setItem(STORAGE_KEY, String(on));
  document.dispatchEvent(new Event('soundchange')); // the speaker buttons follow
};

export const toggleSound = (): void => setSound(!soundEnabled);

export const isSoundEnabled = (): boolean => soundEnabled;
