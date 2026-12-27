// QUEST LOG: tabs (Experience / Scrolls / Projects / Map) and the links between
// the map and the quests. On big screens the map is always beside the tabs, so
// a pin jumps to its quests and a quest marks its pin; on smaller ones the map
// is a tab with a list of places. The Panel slot renders twice (mobile +
// desktop), so everything is scoped per .questlog-root.
import { playSound } from './sound';
import { prefersReducedMotion } from './widgets';

const wide = window.matchMedia('(min-width: 1200px)'); // same as .quest-side in global.css

export function initQuestLog() {
  document.querySelectorAll<HTMLElement>('.questlog-root').forEach((root) => {
    const all = (selector: string) => Array.from(root.querySelectorAll<HTMLElement>(selector));
    const tabs = all('[data-tab]');
    const panels = all('[data-tab-panel]');
    const entries = all('[data-entry]');
    const scroller = root.querySelector<HTMLElement>('[data-tab-scroll]')!;
    const map = root.querySelector<HTMLElement>('.quest-map')!;

    const current = () => tabs.find((t) => t.getAttribute('aria-selected') === 'true')!.dataset.tab!;
    const tabOf = (entry: HTMLElement) => entry.closest<HTMLElement>('[data-tab-panel]')!.dataset.tabPanel!;

    const select = (name: string) => {
      if (name === current()) return;
      tabs.forEach((t) => t.setAttribute('aria-selected', String(t.dataset.tab === name)));
      panels.forEach((p) => p.classList.toggle('hidden', p.dataset.tabPanel !== name));
      scroller.hidden = name === 'map';
      scroller.scrollTop = 0;
    };

    const show = (el: HTMLElement | undefined, block: ScrollLogicalPosition = 'nearest') =>
      el?.scrollIntoView({ block, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });

    const pick = (place: string | null) => {
      all('[data-pin]').forEach((p) => p.setAttribute('aria-pressed', String(p.dataset.pin === place)));
      all('[data-stop]').forEach((s) => s.classList.toggle('picked', s.dataset.stop === place));
      entries.forEach((e) => e.classList.toggle('picked', place !== null && e.dataset.place === place));
    };

    // Open the tab an entry is in, and bring it into view.
    const goTo = (entry: HTMLElement) => {
      select(tabOf(entry));
      show(entry, 'start');
    };

    root.addEventListener('click', (e) => {
      const target = e.target as HTMLElement;

      const pin = target.closest<HTMLElement>('[data-pin]');
      if (pin) {
        const place = pin.dataset.pin!;
        const on = pin.getAttribute('aria-pressed') !== 'true';
        pick(on ? place : null);
        playSound(on ? 'click1_low' : 'click2_low');
        if (!on) return;
        if (wide.matches) {
          const here = entries.filter((entry) => entry.dataset.place === place);
          const best = here.find((entry) => tabOf(entry) === current()) ?? here[0];
          if (best) goTo(best);
        } else {
          // from the map to the list, or from the list back up to the map
          show(pin.matches('.quest-pin') ? all('[data-stop]').find((s) => s.dataset.stop === place) : map);
        }
        return;
      }

      const link = target.closest<HTMLElement>('[data-goto]');
      if (link) {
        const entry = entries.find((el) => el.dataset.entry === link.dataset.goto)!;
        pick(entry.dataset.place!);
        playSound('click1_low');
        goTo(entry);
        return;
      }

      const place = target.closest<HTMLElement>('[data-show-place]')?.dataset.showPlace;
      if (place) {
        pick(place);
        playSound('click1_low');
        if (!wide.matches) select('map');
        show(map);
        return;
      }

      const tab = target.closest<HTMLElement>('[data-tab]');
      if (tab) {
        select(tab.dataset.tab!);
        playSound('click1_low');
        return;
      }

      // With the map in sight, anywhere on a quest will do, unless it's a link
      // or the end of a text selection.
      const entry = target.closest<HTMLElement>('[data-entry][data-place]');
      if (entry && wide.matches && !target.closest('a') && getSelection()?.isCollapsed) {
        const on = !entry.classList.contains('picked');
        pick(on ? entry.dataset.place! : null);
        playSound(on ? 'click1_low' : 'click2_low');
      }
    });

    // The window grew and the map moved out of its tab: don't leave that tab open.
    wide.addEventListener('change', () => wide.matches && current() === 'map' && select('experience'));
  });
}
