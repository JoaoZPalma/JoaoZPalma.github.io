// Inventory grid behavior.
// Cells contain real links, so keyboard and desktop clicks work natively.
// Desktop cells: click adds a sound; CSS shows the tooltip on hover/focus,
// and it is clamped to the screen here.
// Mobile cells: tap toggles tooltip (clamped to screen), double-tap opens link.
import { playSound } from './sound';

// The class centers the tooltip via the CSS `translate` property (Tailwind v4
// -translate-x-1/2), so the override must use `translate` too — writing
// `transform` would stack on top of it and double the -50% shift.
function clampToScreen(tooltip: HTMLElement) {
  tooltip.style.translate = '';
  const rect = tooltip.getBoundingClientRect();
  const padding = 4;
  const maxRight = document.documentElement.clientWidth - padding;
  let shift = 0;
  if (rect.left < padding) shift = padding - rect.left;
  else if (rect.right > maxRight) shift = maxRight - rect.right;
  if (shift !== 0) tooltip.style.translate = `calc(-50% + ${shift}px) 0`;
}

export function initInventory() {
  document.querySelectorAll<HTMLElement>('.inventory-root').forEach((root) => {
    root.querySelectorAll<HTMLElement>('[data-cell="desktop"]').forEach((cell) => {
      cell.querySelector('a')?.addEventListener('click', () => playSound('click1_low'));
      const tooltip = cell.querySelector<HTMLElement>('[data-tooltip]');
      if (!tooltip) return;
      cell.addEventListener('mouseenter', () => clampToScreen(tooltip));
      cell.addEventListener('focusin', () => clampToScreen(tooltip));
    });

    root.querySelectorAll<HTMLElement>('[data-cell="mobile"]').forEach((cell) => {
      const tooltip = cell.querySelector<HTMLElement>('[data-tooltip]');

      cell.addEventListener('click', (e) => {
        // Keyboard activation (detail 0) follows the link; a tap only shows info.
        if (e.detail === 0) return;
        e.preventDefault();
        if (!tooltip) return;
        const wasOpen = tooltip.style.opacity === '1';
        // only one tooltip open at a time
        root.querySelectorAll<HTMLElement>('[data-cell="mobile"] [data-tooltip]').forEach((t) => {
          t.style.opacity = '';
          t.style.translate = '';
        });
        if (wasOpen) return;
        tooltip.style.opacity = '1';
        clampToScreen(tooltip);
      });

      cell.addEventListener('dblclick', () => {
        const link = cell.querySelector('a')?.href;
        if (!link) return;
        playSound('click1_low');
        window.open(link, '_blank', 'noopener,noreferrer');
      });
    });
  });
}
