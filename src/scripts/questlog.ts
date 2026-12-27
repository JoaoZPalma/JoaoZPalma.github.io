// QUEST LOG tabs: one section visible at a time (Experience / Scrolls /
// Projects / Map), and the map's pins, which mark their stop in the list. The Panel slot renders twice (mobile + desktop), so we scope per
// .questlog-root like the FAQ does. Uses event delegation so it works no
// matter how the markup is re-rendered.
import { playSound } from './sound';
import { prefersReducedMotion } from './widgets';

export function initQuestLog() {
  document.querySelectorAll<HTMLElement>('.questlog-root').forEach((root) => {
    const tabs = Array.from(root.querySelectorAll<HTMLElement>('[data-tab]'));
    const panels = Array.from(root.querySelectorAll<HTMLElement>('[data-tab-panel]'));
    const scroller = root.querySelector<HTMLElement>('[data-tab-scroll]');

    root.addEventListener('click', (e) => {
      const pin = (e.target as HTMLElement).closest<HTMLElement>('[data-pin]');
      if (pin) {
        const on = pin.getAttribute('aria-pressed') !== 'true';
        root.querySelectorAll<HTMLElement>('[data-pin]').forEach((p) => p.setAttribute('aria-pressed', String(on && p === pin)));
        root.querySelectorAll<HTMLElement>('[data-stop]').forEach((stop) => {
          const picked = on && stop.dataset.stop === pin.dataset.pin;
          stop.classList.toggle('picked', picked);
          if (picked) stop.scrollIntoView({ block: 'nearest', behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
        });
        playSound(on ? 'click1_low' : 'click2_low');
        return;
      }
      const btn = (e.target as HTMLElement).closest<HTMLElement>('[data-tab]');
      if (!btn || !root.contains(btn)) return;

      const name = btn.dataset.tab!;
      tabs.forEach((t) => {
        const on = t.dataset.tab === name;
        t.setAttribute('aria-selected', String(on));
      });
      panels.forEach((p) => p.classList.toggle('hidden', p.dataset.tabPanel !== name));
      if (scroller) scroller.scrollTop = 0;

      try { playSound('click1_low'); } catch { /* sound is optional */ }
    });
  });
}
