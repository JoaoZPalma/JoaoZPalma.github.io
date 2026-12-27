// Small page widgets: theme toggle, sound toggle, mobile controls drawer,
// icon hovers, eye-follows-cursor, loading screen.
import { playSound, preloadSound, unlockSound, fadeOut, setSound, toggleSound, isSoundEnabled, type SoundName } from './sound';
import { createRoseWindow } from './rosewindow';
import { burstOpen } from './reveal';

const THEME_KEY = 'theme';
export const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function initThemeToggles() {
  document.querySelectorAll<HTMLButtonElement>('[data-theme-toggle]').forEach((btn) => {
    const icon = btn.querySelector<HTMLImageElement>('img')!;

    const setIcon = () => {
      const dark = document.documentElement.classList.contains('alternate-colors');
      icon.src = dark ? '/dark_mode.webp' : '/light_mode.webp';
    };
    setIcon();

    btn.addEventListener('click', () => {
      if (btn.disabled) return;
      btn.disabled = true;
      const dark = document.documentElement.classList.contains('alternate-colors');
      playSound(dark ? 'light_torch' : 'puff_torch');
      icon.src = '/transition_mode.webp';
      icon.classList.add('animate-pulse');
      setTimeout(() => {
        const nowDark = document.documentElement.classList.toggle('alternate-colors');
        localStorage.setItem(THEME_KEY, nowDark ? 'dark' : 'light');
        icon.classList.remove('animate-pulse');
        setIcon();
        btn.disabled = false;
      }, 150);
    });
  });
}

export function initSoundToggles() {
  document.querySelectorAll<HTMLButtonElement>('[data-sound-toggle]').forEach((btn) => {
    const icon = btn.querySelector<HTMLImageElement>('img')!;

    const render = () => {
      const enabled = isSoundEnabled();
      icon.src = enabled ? '/Speaker-0.svg' : '/Speaker-Crossed.svg';
      icon.alt = enabled ? 'Sound enabled' : 'Sound disabled';
      btn.setAttribute('aria-pressed', String(enabled));
      btn.setAttribute('aria-label', enabled ? 'Disable sound effects' : 'Enable sound effects');
      btn.title = enabled ? 'Disable sound' : 'Enable sound';
    };
    render();

    document.addEventListener('soundchange', render);
    btn.addEventListener('click', toggleSound);
  });
}

export function initCodexScale() {
  // The main card and the desktop popup windows share the same fixed
  // 832px design size. Zoom goes on the popup's inner card, not the fixed
  // outer div, so the drag math in panels.ts keeps working in real pixels.
  const scaled = [
    document.querySelector<HTMLElement>('[data-codex-card]'),
    ...document.querySelectorAll<HTMLElement>('[data-popup] > [data-anim]'),
  ].filter((el): el is HTMLElement => el !== null);
  if (scaled.length === 0) return;

  const DESIGN = 832; // 800px card + 2 × 16px border
  const MARGIN = 24; // breathing room around the card

  const update = () => {
    // Mobile layout (< md) is already fluid; only the fixed desktop card scales.
    if (window.innerWidth < 768) {
      scaled.forEach((el) => el.style.removeProperty('zoom'));
      return;
    }
    const scale = Math.min(
      1,
      (window.innerWidth - MARGIN) / DESIGN,
      (window.innerHeight - MARGIN) / DESIGN,
    ).toString();
    scaled.forEach((el) => {
      el.style.zoom = scale;
    });
  };

  update();
  window.addEventListener('resize', update);
}

export function initMobileControlsDrawer() {
  const drawer = document.querySelector<HTMLElement>('[data-controls-drawer]');
  const toggle = document.querySelector<HTMLElement>('[data-controls-toggle]');
  const tray = document.querySelector<HTMLElement>('[data-controls-tray]');
  const label = toggle?.querySelector('span');
  if (!drawer || !toggle || !tray || !label) return;

  toggle.addEventListener('click', () => {
    const open = drawer.classList.toggle('translate-x-0');
    drawer.classList.toggle('-translate-x-full', !open);
    tray.classList.toggle('w-auto', open);
    tray.classList.toggle('px-4', open);
    tray.classList.toggle('w-0', !open);
    tray.classList.toggle('px-0', !open);
    tray.classList.toggle('overflow-hidden', !open);
    label.textContent = open ? 'x' : '☰';
    toggle.setAttribute('aria-label', open ? 'Close controls' : 'Open controls');
  });
}

function closeChest(chest: HTMLElement) {
  chest.classList.remove('close');
  void chest.offsetWidth; // restart animation
  chest.classList.add('close');
  setTimeout(() => chest.classList.remove('close'), 1000);
}

// Nothing hovers on a phone, so the icons on screen take turns playing their
// hover animation (.play in global.css), one at a time and without sound.
export function initIdleIcons() {
  if (prefersReducedMotion()) return;
  const PLAY = 2000;
  const REST = 900;
  const touch = window.matchMedia('(hover: none), (max-width: 767px)');
  const icons = Array.from(
    document.querySelectorAll<HTMLElement>('.chest-icon, .notes-icon, .eye-icon, .crow-icon, .icon-fx'),
  );
  const visible = new Set<Element>();
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((e) => (e.isIntersecting ? visible.add(e.target) : visible.delete(e.target)));
  }, { threshold: 0.6 });
  icons.forEach((icon) => observer.observe(icon));

  let last = -1;
  const next = () => {
    // <main> is inert while a window covers it
    const paused = !touch.matches || document.hidden || document.querySelector('main')?.inert;
    const order = icons.map((_, i) => (last + 1 + i) % icons.length);
    const i = paused ? undefined : order.find((n) => visible.has(icons[n]));
    if (i === undefined) return void setTimeout(next, REST);
    last = i;
    const icon = icons[i];
    icon.classList.add('play');
    setTimeout(() => {
      icon.classList.remove('play');
      if (icon.matches('.chest-icon')) closeChest(icon);
      setTimeout(next, REST);
    }, PLAY);
  };
  next();
}

// Hovering an icon with a mouse. Leaving and coming back must not restart or
// reverse it halfway: each move plays out, then looks at where the mouse is.
const HOVERS: { icon: string; play: number; back?: number; sound?: SoundName; at?: number; every?: number }[] = [
  // ms to play, ms to go back; the sound, how many ms in it comes and repeats
  { icon: '.chest-icon', play: 1000, back: 1000, sound: 'chest_open', at: 300 },
  { icon: '.notes-icon', play: 500, back: 500, sound: 'page_turn', at: 0 },
  { icon: '.crow-icon', play: 1800, sound: 'peck', at: 400, every: 5000 }, // strikes in @keyframes peck
  { icon: '.lantern-fx', play: 900 },
  { icon: '.speaker-fx', play: 1200 },
];
const SETTLE = 90; // ms the mouse has to stay, or stay away, before it counts

export function initHoverIcons() {
  HOVERS.forEach(({ icon: selector, play, back = 0, sound, at, every }) => {
    document.querySelectorAll<HTMLElement>(selector).forEach((icon) => {
      const area = icon.closest<HTMLElement>('button');
      if (!area) return;
      let over = false;
      let state: 'rest' | 'moving' | 'open' = 'rest';
      let settle = 0;
      let cue = 0;

      const then = (next: typeof state, ms: number) => {
        state = 'moving';
        setTimeout(() => { state = next; check(); }, ms);
      };
      const cueSound = () => {
        clearTimeout(cue);
        if (!sound) return;
        const sing = () => {
          if (!icon.classList.contains('play')) return;
          if (over) playSound(sound);
          if (every) cue = window.setTimeout(sing, every);
        };
        cue = window.setTimeout(sing, at);
      };
      const check = () => {
        if (state === 'rest' && over) {
          icon.classList.add('play');
          cueSound();
          then('open', play);
        } else if (state === 'open' && !over) {
          icon.classList.remove('play');
          if (icon.matches('.chest-icon')) closeChest(icon);
          then('rest', back + SETTLE);
        }
      };
      const hover = (on: boolean) => {
        over = on;
        clearTimeout(settle);
        settle = window.setTimeout(check, SETTLE);
      };

      area.addEventListener('pointerenter', (e) => {
        if (e.pointerType !== 'mouse') return;
        if (sound) preloadSound(sound);
        hover(true);
      });
      area.addEventListener('pointerleave', (e) => e.pointerType === 'mouse' && hover(false));
      // a click has its own sound: don't play this one on top
      area.addEventListener('click', () => clearTimeout(cue));
    });
  });
}

export function initEyes() {
  const eyes = Array.from(document.querySelectorAll<HTMLElement>('.eye-icon'));
  if (eyes.length === 0 || prefersReducedMotion()) return;
  const angles = new WeakMap<HTMLElement, number>();

  window.addEventListener('mousemove', (e) => {
    for (const eye of eyes) {
      const rect = eye.getBoundingClientRect();
      if (rect.width === 0) continue; // hidden layout variant
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;
      let angle = Math.atan2(e.clientY - centerY, e.clientX - centerX) * 180 / Math.PI + 90;
      const prev = angles.get(eye) ?? 0;
      // pick the closest equivalent angle so the eye never spins the long way
      const diff = angle - prev;
      if (diff > 180) angle -= 360;
      if (diff < -180) angle += 360;
      angles.set(eye, angle);
      eye.style.transform = `rotate(${angle}deg) scale(2.5)`;
    }
  });
}

// Keep these short: they are on screen for about two seconds.
const LOADING_FACTS = [
  "The first debugged bug was an actual moth, in 1947.",
  "Paladins prefer TypeScript: fewer cursed scrolls.",
  "Coffee is the true source of all spellcasting.",
  "Debug tip: consult your rubber duck familiar.",
  "Ada Lovelace cast the first program in 1843.",
  "Why dark mode? Light attracts bugs!",
  "The Octocat is part octopus, part cat",
  "Changing a lantern rune? That's a hardware quest!",
  "The first computer virus was slain in 1972.",
  "Java sorcerers wear glasses. They can't C#!",
  "Tux once defeated a BSD daemon in combat.",
  "The '@' rune has carried messages since 1971.",
  "10 kinds of paladins: those who know binary, and not.",
  "The first website still stands at info.cern.ch.",
  "The sorcerer went broke. Used all his cache.",
  "Don't press F5, the glass is delicate.",
];

// The windows' <img>s load with the page; this fetches the pictures that only
// CSS mentions (map, pins, potions), which wait until they are on screen.
const kept: HTMLImageElement[] = [];
export function initPreload() {
  const load = () => {
    const css = Array.from(document.styleSheets, (sheet) => Array.from(sheet.cssRules, (rule) => rule.cssText).join('')).join('')
      + Array.from(document.querySelectorAll('[style*="url("]'), (el) => el.getAttribute('style')).join('');
    new Set(Array.from(css.matchAll(/url\(["']?([^"')]+\.(?:webp|png))["']?\)/g), (m) => m[1])).forEach((src) => {
      const img = new Image();
      img.src = src;
      kept.push(img);
    });
  };
  if (document.readyState === 'complete') load();
  else window.addEventListener('load', load);
}

// Decorative loading screen, shown on every page load. The page is already
// fully loaded behind it; any click or key skips it.
export function initLoadingScreen() {
  const screen = document.getElementById('loading-screen');
  if (!screen) return;
  // Reduce motion: the glass still lights up in place, but nothing drifts, bobs
  // or bursts open. Many iPhones have this on, so don't skip the screen.
  const calm = prefersReducedMotion();
  // Debug: open the site with ?loader to keep the bar looping forever
  // while fine-tuning its look.
  const debugLoop = new URLSearchParams(location.search).has('loader');

  const fact = screen.querySelector<HTMLElement>('[data-loader-fact]');
  if (fact) fact.textContent = LOADING_FACTS[Math.floor(Math.random() * LOADING_FACTS.length)];

  // Real load time for the gag caption: navigation start -> DOM ready.
  const time = screen.querySelector<HTMLElement>('[data-loader-time]');
  if (time) {
    const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
    const ms = nav?.domContentLoadedEventEnd || performance.now();
    time.textContent = (ms / 1000).toFixed(3);
  }

  const bar = screen.querySelector<HTMLElement>('[data-loader-bar]')!;
  const pcts = screen.querySelectorAll<HTMLElement>('[data-loader-pct]');
  const fillText = screen.querySelector<HTMLElement>('[data-loader-fill-text]')!;
  const canvas = screen.querySelector<HTMLCanvasElement>('[data-loader-window]')!;
  const enter = screen.querySelector<HTMLButtonElement>('[data-loader-enter]')!;
  const draw = createRoseWindow(canvas);

  const DURATION = 2200;
  const REVEAL = 1300;
  let start = 0;
  let finished = false;
  let waiting = false;
  let humming: HTMLAudioElement | undefined;
  let choir: HTMLAudioElement | undefined; // unlocked by the invitation's click

  const finish = () => {
    if (finished) return;
    finished = true;
    window.removeEventListener('keydown', finish);
    fadeOut(humming, 600);
    if (choir) void choir.play().catch(() => { /* not allowed: stay quiet */ });
    else playSound('hallelujah');
    screen.style.pointerEvents = 'none';
    if (calm) screen.animate({ opacity: [1, 0] }, { duration: 300, fill: 'forwards' }).onfinish = () => screen.remove();
    else burstOpen(canvas, screen, REVEAL, () => screen.remove());
  };

  const tick = (now: number) => {
    if (finished) return;
    const elapsed = Math.max(0, now - start) / DURATION;
    const t = debugLoop ? elapsed % 1 : Math.min(1, elapsed);
    const progress = Math.round(t * 100);
    bar.style.width = `${progress}%`;
    fillText.style.clipPath = `inset(0 ${100 - progress}% 0 0)`;
    pcts.forEach((el) => { el.textContent = `${progress}%`; });
    draw(t, calm ? 0 : now - start);
    // Stay on 100% until the fonts are in (4s at most), so nobody sees them swap.
    if (t === 1 && !waiting && (document.fonts.status === 'loaded' || elapsed > 4000 / DURATION)) {
      // Never started: the browser wants a click before any sound, so ask for one.
      if (!humming?.paused || humming.currentTime > 0) return finish();
      waiting = true;
      screen.querySelector('[data-loader-body]')!.removeAttribute('aria-hidden');
      enter.hidden = false;
      enter.focus({ preventScroll: true });
    }
    requestAnimationFrame(tick);
  };

  const begin = () => {
    if (!debugLoop) {
      screen.style.cursor = 'pointer';
      screen.addEventListener('click', finish);
      window.addEventListener('keydown', finish);
      humming = playSound('loading');
    }
    start = performance.now();
    requestAnimationFrame(tick);
  };

  const root = document.documentElement;
  if (debugLoop || !root.classList.contains('first-visit')) {
    root.classList.remove('first-visit');
    begin();
    return;
  }

  // First visit: the raven asks about sound, and the answer starts the loading.
  const behind = Array.from(document.body.children).filter((el): el is HTMLElement => el instanceof HTMLElement && el !== screen && !el.inert);
  behind.forEach((el) => { el.inert = true; });
  const answers = screen.querySelectorAll<HTMLButtonElement>('[data-invite]');
  answers[0].focus({ preventScroll: true });
  answers.forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation(); // begin() makes any click on the screen skip it
      const on = btn.dataset.invite === 'on';
      localStorage.setItem('welcomed', 'true');
      setSound(on);
      if (on) choir = unlockSound('hallelujah');
      root.classList.remove('first-visit');
      behind.forEach((el) => { el.inert = false; });
      begin();
    });
  });
}
