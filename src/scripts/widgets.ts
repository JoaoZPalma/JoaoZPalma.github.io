// Small page widgets: theme toggle, sound toggle, mobile controls drawer,
// chest hover sounds/animation, eye-follows-cursor, loading screen.
import { playSound, toggleSound, isSoundEnabled } from './sound';
import { createRoseWindow } from './rosewindow';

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

    const render = (enabled: boolean) => {
      icon.src = enabled ? '/Speaker-0.svg' : '/Speaker-Crossed.svg';
      icon.alt = enabled ? 'Sound enabled' : 'Sound disabled';
      btn.setAttribute('aria-pressed', String(enabled));
      btn.setAttribute('aria-label', enabled ? 'Disable sound effects' : 'Enable sound effects');
      btn.title = enabled ? 'Disable sound' : 'Enable sound';
    };
    render(isSoundEnabled());

    btn.addEventListener('click', () => render(toggleSound()));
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

// Chest artifact: open animation is pure CSS (:hover). JS adds the delayed
// open sound and the close animation when leaving after a long hover.
export function initChests() {
  document.querySelectorAll<HTMLElement>('[data-chest]').forEach((btn) => {
    const chest = btn.querySelector<HTMLElement>('.chest-icon');
    if (!chest) return;

    let soundTimer: number | null = null;
    let hoverStart: number | null = null;

    // mouse only: a tap plays the sound through data-sound instead
    btn.addEventListener('pointerenter', (e) => {
      if (e.pointerType !== 'mouse') return;
      hoverStart = Date.now();
      soundTimer = window.setTimeout(() => playSound('chest_open'), 400);
    });

    btn.addEventListener('pointerleave', () => {
      if (soundTimer !== null) {
        clearTimeout(soundTimer);
        soundTimer = null;
      }
      const hovered = hoverStart ? Date.now() - hoverStart : 0;
      if (hovered >= 700) {
        closeChest(chest);
      }
      hoverStart = null;
    });

    btn.addEventListener('click', () => {
      if (soundTimer !== null && btn.dataset.sound === 'chest_open') clearTimeout(soundTimer);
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

// Decorative loading screen, shown on every page load. The page is already
// fully loaded behind it; any click or key skips it.
export function initLoadingScreen() {
  const screen = document.getElementById('loading-screen');
  if (!screen) return;
  // Purely decorative, so skip it entirely (global.css also hides it pre-JS).
  if (prefersReducedMotion()) {
    screen.remove();
    return;
  }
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
  const draw = createRoseWindow(canvas);

  const DURATION = 2200;
  const FADE = 350;
  const start = performance.now();
  let finished = false;

  const finish = () => {
    if (finished) return;
    finished = true;
    window.removeEventListener('keydown', finish);
    screen.style.pointerEvents = 'none';
    screen.classList.add('loader-done'); // window swells with light while it fades
    setTimeout(() => screen.remove(), FADE);
  };

  if (!debugLoop) {
    screen.style.cursor = 'pointer';
    screen.addEventListener('click', finish);
    window.addEventListener('keydown', finish);
  }

  const tick = (now: number) => {
    if (finished) return;
    const elapsed = Math.max(0, now - start) / DURATION;
    const t = debugLoop ? elapsed % 1 : Math.min(1, elapsed);
    const progress = Math.round(t * 100);
    bar.style.width = `${progress}%`;
    fillText.style.clipPath = `inset(0 ${100 - progress}% 0 0)`;
    pcts.forEach((el) => { el.textContent = `${progress}%`; });
    draw(t, now - start);
    if (t < 1) requestAnimationFrame(tick);
    else finish();
  };
  requestAnimationFrame(tick);
}
