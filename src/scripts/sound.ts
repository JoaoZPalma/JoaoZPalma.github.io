// Tiny vanilla replacement for howler — each play spawns a fresh Audio so
// rapid clicks can overlap.
export type SoundName =
  | 'click1' | 'click1_low' | 'click2_low' | 'click2'
  | 'bird' | 'chest_open' | 'light_torch' | 'puff_torch'
  | 'helmet_on' | 'helmet_drop' | 'dice_roll' | 'dice_crit' | 'dice_pass' | 'dice_fail' | 'page_turn' | 'peck' | 'zipper' | 'loading' | 'hallelujah';

const SOUNDS: Record<SoundName, { src: string; volume: number }> = {
  click1: { src: '/sounds/click1.mp3', volume: 0.6 },
  click1_low: { src: '/sounds/click1.mp3', volume: 0.25 },
  click2: { src: '/sounds/click2.mp3', volume: 0.6 },
  click2_low: { src: '/sounds/click2.mp3', volume: 0.4 },
  bird: { src: '/sounds/bird.wav', volume: 0.8 },
  chest_open: { src: '/sounds/chest_open.wav', volume: 0.8 },
  light_torch: { src: '/sounds/light_torch.wav', volume: 0.8 },
  puff_torch: { src: '/sounds/puff_torch.wav', volume: 0.8 },
  // drawn by scripts/make-sounds.py
  helmet_on: { src: '/sounds/helmet_on.wav', volume: 0.4 },
  helmet_drop: { src: '/sounds/helmet_drop.wav', volume: 0.45 },
  dice_roll: { src: '/sounds/dice_roll.wav', volume: 0.5 },
  dice_crit: { src: '/sounds/dice_crit.wav', volume: 0.4 },
  dice_pass: { src: '/sounds/dice_pass.wav', volume: 0.35 },
  dice_fail: { src: '/sounds/dice_fail.wav', volume: 0.35 },
  peck: { src: '/sounds/peck.wav', volume: 0.45 },
  // real recordings, CC0 (sources in ARCHITECTURE.md)
  page_turn: { src: '/sounds/page_turn.wav', volume: 0.5 },
  zipper: { src: '/sounds/zipper.wav', volume: 0.5 },
  loading: { src: '/sounds/loading.mp3', volume: 0.4 },
  hallelujah: { src: '/sounds/hallelujah.mp3', volume: 0.5 },
};

const STORAGE_KEY = 'sound-enabled';

let soundEnabled = localStorage.getItem(STORAGE_KEY) !== 'false';

export const playSound = (name: SoundName): HTMLAudioElement | undefined => {
  if (!soundEnabled) return;
  const def = SOUNDS[name];
  if (!def) {
    console.warn(`Sound "${name}" not found.`);
    return;
  }
  const audio = new Audio(def.src);
  audio.volume = def.volume;
  void audio.play().catch(() => { /* autoplay restrictions: ignore */ });
  return audio;
};

/** Fetch a sound ahead of time, for ones that must start on cue. */
export const preloadSound = (name: SoundName): void => {
  if (!soundEnabled) return;
  const audio = new Audio();
  audio.preload = 'auto';
  audio.src = SOUNDS[name].src;
};

/**
 * Safari only lets a sound start later, on a timer, if that very element was
 * started during a click. Call this in the click; play() the result when due.
 */
export const unlockSound = (name: SoundName): HTMLAudioElement => {
  const audio = new Audio(SOUNDS[name].src);
  audio.volume = SOUNDS[name].volume;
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
