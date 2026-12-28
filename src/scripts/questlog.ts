// QUEST LOG: tabs (Experience / Scrolls / Projects / Map) and the links between
// the map and the quests. On big screens the map is always beside the tabs, so
// a pin jumps to its quests and a quest marks its pin; on smaller ones the map
// is a tab with a list of places. A project can open its own page in the
// Projects tab. The Panel slot renders twice (mobile +
// desktop), so everything is scoped per .questlog-root.
import { playSound } from './sound';
import { setPath } from './links';
import { prefersReducedMotion } from './widgets';

const PATHS: Record<string, string> = { experience: '/quests/', scrolls: '/scrolls/', projects: '/projects/', map: '/map/' };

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

    // Project pages: one of them takes the place of the project list.
    const projectList = root.querySelector<HTMLElement>('[data-project-list]')!;
    const projects = all('[data-project-detail]');
    const openProject = () => projects.find((p) => !p.classList.contains('hidden'))?.dataset.projectDetail;
    let listScroll = 0; // where the list was left
    const showProject = (id: string | null) => {
      if (id === (openProject() ?? null)) return;
      if (id) listScroll = scroller.scrollTop;
      projectList.classList.toggle('hidden', id !== null);
      projects.forEach((p) => p.classList.toggle('hidden', p.dataset.projectDetail !== id));
      scroller.scrollTop = id ? 0 : listScroll;
    };

    const select = (name: string) => {
      showProject(null);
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

    // The quest that a place's pin leads to
    const questAt = (place: string) => {
      const there = entries.filter((entry) => entry.dataset.place === place);
      return there.find((entry) => tabOf(entry) === current()) ?? there[0];
    };

    const panel = root.closest<HTMLElement>('[data-panel]')!;
    const leaveProject = () => {
      const id = openProject();
      showProject(null);
      setPath(root, PATHS.projects);
      playSound('click2');
      root.querySelector<HTMLElement>(`[data-project-open="${id}"]`)?.focus({ preventScroll: true });
    };

    // Escape: out of the project first; the next one closes the window.
    panel.addEventListener('back', (e) => {
      if (!openProject() || current() !== 'projects' || root.getClientRects().length === 0) return;
      e.preventDefault();
      leaveProject();
    });

    // A shared link or the Back button (links.ts)
    panel.addEventListener('view', () => {
      const path = panel.dataset.path!;
      const [, section, place] = path.split('/');
      const tab = Object.keys(PATHS).find((t) => PATHS[t] === `/${section}/`)!;
      const project = section === 'projects' && place ? place : null;
      setPath(root, path, project !== null);
      if (tab !== 'map') {
        select(tab);
        return showProject(project);
      }
      pick(place || null);
      if (!wide.matches) select('map');
      else if (place && questAt(place)) goTo(questAt(place));
    });

    root.addEventListener('click', (e) => {
      const target = e.target as HTMLElement;

      const project = target.closest<HTMLElement>('[data-project-open]')?.dataset.projectOpen;
      if (project) {
        showProject(project);
        setPath(root, `/projects/${project}/`, true);
        playSound('click1');
        root.closest<HTMLElement>('[role="dialog"]')!.focus({ preventScroll: true }); // the button is gone
        return;
      }
      if (target.closest('[data-project-back]')) return leaveProject();

      const pin = target.closest<HTMLElement>('[data-pin]');
      if (pin) {
        const place = pin.dataset.pin!;
        const on = pin.getAttribute('aria-pressed') !== 'true';
        pick(on ? place : null);
        setPath(root, on ? `/map/${place}/` : '/map/');
        playSound(on ? 'click1' : 'click2');
        if (!on) return;
        if (wide.matches) {
          if (questAt(place)) goTo(questAt(place));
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
        playSound('click1');
        goTo(entry);
        setPath(root, PATHS[current()]);
        return;
      }

      const place = target.closest<HTMLElement>('[data-show-place]')?.dataset.showPlace;
      if (place) {
        pick(place);
        setPath(root, `/map/${place}/`);
        playSound('click1');
        if (!wide.matches) select('map');
        show(map);
        return;
      }

      const tab = target.closest<HTMLElement>('[data-tab]');
      if (tab) {
        select(tab.dataset.tab!);
        setPath(root, PATHS[tab.dataset.tab!]);
        playSound('click1');
        return;
      }

      // With the map in sight, anywhere on a quest will do, unless it's a link
      // or the end of a text selection.
      const entry = target.closest<HTMLElement>('[data-entry][data-place]');
      if (entry && wide.matches && !target.closest('a') && getSelection()?.isCollapsed) {
        const on = !entry.classList.contains('picked');
        pick(on ? entry.dataset.place! : null);
        setPath(root, on ? `/map/${entry.dataset.place}/` : PATHS[current()]);
        playSound(on ? 'click1' : 'click2');
      }
    });

    // The window grew and the map moved out of its tab: don't leave that tab open.
    wide.addEventListener('change', () => wide.matches && current() === 'map' && select('experience'));
  });
}
