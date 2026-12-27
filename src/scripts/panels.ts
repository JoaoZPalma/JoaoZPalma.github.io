// Popup window manager: open/close panels, z-ordering, dragging, Escape,
// mobile body-scroll lock. Replaces react-draggable + the React state in the
// old page.tsx.
import { playSound, type SoundName } from './sound';

let zCounter = 50;
const openStack: HTMLElement[] = [];

// Default popup spawn points, as fractions of the viewport (matches the old
// defaultPosition/leftPosition/middlePosition/rightPosition).
const SPAWN: Record<string, { x: number; y: number }> = {
  default: { x: 0.05, y: 0.05 },
  left: { x: 0.1, y: 0.1 },
  middle: { x: 0.3, y: 0.1 },
  right: { x: 0.5, y: 0.1 },
};

const EDGE_GAP = 8; // min px between a freshly opened window and the viewport edge

const openers = new WeakMap<HTMLElement, HTMLElement>();

const isMobile = () => window.matchMedia('(max-width: 767px)').matches;

function lockBodyScroll(lock: boolean) {
  document.body.style.overflow = lock ? 'hidden' : '';
  document.body.style.touchAction = lock ? 'none' : '';
}

// On mobile a panel is a true modal: lock scrolling and make the page behind
// it unreachable by keyboard / screen reader. Desktop windows are non-modal.
function syncModalState() {
  const modal = isMobile() && openStack.length > 0;
  lockBodyScroll(modal);
  const main = document.querySelector<HTMLElement>('main');
  if (main) main.inert = modal;
}

function syncToggles(panel: HTMLElement) {
  document
    .querySelectorAll<HTMLElement>(`[data-panel-toggle="${panel.dataset.panel}"]`)
    .forEach((btn) => btn.setAttribute('aria-expanded', String(isOpen(panel))));
}

// Each panel holds a mobile and a desktop dialog; only one is rendered.
function visibleDialog(panel: HTMLElement) {
  return Array.from(panel.querySelectorAll<HTMLElement>('[role="dialog"]'))
    .find((el) => el.getClientRects().length > 0);
}

function bringToFront(popup: HTMLElement) {
  popup.style.zIndex = String(++zCounter);
}

function placePopup(panel: HTMLElement) {
  const popup = panel.querySelector<HTMLElement>('[data-popup]');
  if (!popup || popup.dataset.placed || popup.offsetWidth === 0) return;
  const pos = SPAWN[panel.dataset.pos ?? 'default'] ?? SPAWN.default;
  // Keep the whole window on screen (the panel must be visible to measure it).
  const clamp = (start: number, size: number, viewport: number) =>
    Math.max(0, Math.min(start, viewport - size - EDGE_GAP));
  popup.style.left = `${clamp(window.innerWidth * pos.x, popup.offsetWidth, window.innerWidth)}px`;
  popup.style.top = `${clamp(window.innerHeight * pos.y, popup.offsetHeight, window.innerHeight)}px`;
  popup.dataset.placed = 'true';
}

function setAnim(panel: HTMLElement, cls: 'popUp' | 'popDown') {
  panel.querySelectorAll<HTMLElement>('[data-anim]').forEach((el) => {
    el.classList.remove('popUp', 'popDown');
    void el.offsetWidth; // restart animation
    el.classList.add(cls);
  });
}

export function isOpen(panel: HTMLElement): boolean {
  return openStack.includes(panel);
}

/** Open windows, the front one last. */
export const panels = (): readonly HTMLElement[] => openStack;

const changed = () => document.dispatchEvent(new Event('panelschange')); // links.ts follows

export const topPanel = (): HTMLElement | undefined => openStack[openStack.length - 1];

export function openPanel(panel: HTMLElement) {
  if (isOpen(panel)) return;
  if (document.activeElement instanceof HTMLElement) openers.set(panel, document.activeElement);
  panel.classList.remove('hidden');
  placePopup(panel);
  setAnim(panel, 'popUp');
  const popup = panel.querySelector<HTMLElement>('[data-popup]');
  if (popup) bringToFront(popup);
  openStack.push(panel);
  changed();
  syncModalState();
  syncToggles(panel);
  visibleDialog(panel)?.focus({ preventScroll: true });
}

export function closePanel(panel: HTMLElement) {
  const i = openStack.indexOf(panel);
  if (i === -1) return;
  const hadFocus = panel.contains(document.activeElement);
  openStack.splice(i, 1);
  changed();
  syncModalState();
  syncToggles(panel);
  // Hand focus back to whatever opened the panel, unless the user moved on.
  if (hadFocus) openers.get(panel)?.focus({ preventScroll: true });
  setAnim(panel, 'popDown');
  setTimeout(() => {
    if (!isOpen(panel)) panel.classList.add('hidden'); // may have been reopened
  }, 150);
}

export function initPanels() {
  // Toggle buttons (artifacts, inventory button). data-sound names the click sound.
  document.querySelectorAll<HTMLElement>('[data-panel-toggle]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.panelToggle!;
      const panel = document.querySelector<HTMLElement>(`[data-panel="${id}"]`);
      if (!panel) return;
      const sound = btn.dataset.sound as SoundName | undefined;
      if (sound) playSound(sound);
      if (isOpen(panel)) closePanel(panel);
      else openPanel(panel);
    });
  });

  // Close buttons inside window chrome.
  document.querySelectorAll<HTMLElement>('[data-panel-close]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const panel = btn.closest<HTMLElement>('[data-panel]');
      if (!panel) return;
      playSound('click2');
      closePanel(panel);
    });
  });

  // Escape closes the front window, unless it has a step to go back first
  // (notes.ts cancels "back" when it leaves an open note).
  document.addEventListener('keydown', (e) => {
    const panel = topPanel();
    if (e.key !== 'Escape' || !panel || document.getElementById('loading-screen')) return;
    if (panel.dispatchEvent(new Event('back', { cancelable: true }))) closePanel(panel);
  });

  // Crossing the mobile breakpoint swaps modal <-> windowed behavior.
  window.matchMedia('(max-width: 767px)').addEventListener('change', () => {
    openStack.forEach(placePopup);
    openStack.forEach((panel) => panel.dispatchEvent(new Event('view'))); // same view in the other layout
    syncModalState();
  });

  // Desktop popups: drag by handle, raise on click.
  document.querySelectorAll<HTMLElement>('[data-popup]').forEach((popup) => {
    popup.addEventListener('pointerdown', () => {
      bringToFront(popup);
      const i = openStack.indexOf(popup.closest<HTMLElement>('[data-panel]')!);
      if (i === -1 || i === openStack.length - 1) return;
      openStack.push(...openStack.splice(i, 1));
      changed();
    });
    makeDraggable(popup);
  });
}

function makeDraggable(popup: HTMLElement) {
  const handle = popup.querySelector<HTMLElement>('.drag-handle');
  if (!handle) return;

  let startX = 0, startY = 0, originLeft = 0, originTop = 0;

  const onMove = (e: PointerEvent) => {
    popup.style.left = `${originLeft + e.clientX - startX}px`;
    // bounds: { top: 0 } — never drag the title bar above the viewport
    popup.style.top = `${Math.max(0, originTop + e.clientY - startY)}px`;
  };

  const onUp = () => {
    document.documentElement.classList.remove('is-dragging');
    document.removeEventListener('pointermove', onMove);
    document.removeEventListener('pointerup', onUp);
  };

  handle.addEventListener('pointerdown', (e) => {
    if ((e.target as HTMLElement).closest('[data-panel-close]')) return;
    e.preventDefault();
    // preventDefault suppresses :active, so the closed-gauntlet cursor is
    // applied via this class instead (see global.css)
    document.documentElement.classList.add('is-dragging');
    startX = e.clientX;
    startY = e.clientY;
    const rect = popup.getBoundingClientRect();
    originLeft = rect.left;
    originTop = rect.top;
    document.addEventListener('pointermove', onMove);
    document.addEventListener('pointerup', onUp);
  });
}
