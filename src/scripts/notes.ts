// Notes tabs + list <-> detail navigation. All views are pre-rendered in
// Notes.astro; this only swaps visibility.
import { playSound } from './sound';
import { setPath } from './links';

const LISTS: Record<string, string> = { scribbles: '/notes/', tomes: '/notes/tomes/' };

export function initNotes() {
  document.querySelectorAll<HTMLElement>('.notes-root').forEach((root) => {
    const panel = root.closest<HTMLElement>('[data-panel]')!;
    const list = root.querySelector<HTMLElement>('[data-notes-list]')!;
    const details = Array.from(root.querySelectorAll<HTMLElement>('[data-note-detail]'));

    // Tabs (SCRIBBLES / TOME REVIEWS)
    const tabs = Array.from(root.querySelectorAll<HTMLElement>('[data-notes-tab]'));
    const panels = Array.from(root.querySelectorAll<HTMLElement>('[data-notes-tab-panel]'));
    tabs.forEach((tab) => {
      tab.addEventListener('click', () => {
        if (tab.getAttribute('aria-selected') === 'true') return;
        playSound('click1');
        select(tab.dataset.notesTab!);
        setPath(root, LISTS[currentTab()]);
      });
    });
    const currentTab = () => tabs.find((t) => t.getAttribute('aria-selected') === 'true')!.dataset.notesTab!;
    const select = (key: string) => {
      tabs.forEach((t) => t.setAttribute('aria-selected', String(t.dataset.notesTab === key)));
      panels.forEach((p) => p.classList.toggle('hidden', p.dataset.notesTabPanel !== key));
    };

    const show = (id: string | null) => {
      list.classList.toggle('hidden', id !== null);
      details.forEach((d) => d.classList.toggle('hidden', d.dataset.noteDetail !== id));
    };
    const open = () => details.find((d) => !d.classList.contains('hidden'));

    // Opened by the visitor, so the address follows and focus isn't left behind
    // on something that just disappeared.
    const visit = (id: string) => {
      show(id);
      setPath(root, open()!.dataset.path!, true);
      root.closest<HTMLElement>('[role="dialog"]')!.focus({ preventScroll: true });
    };
    const back = () => {
      const id = open()?.dataset.noteDetail;
      show(null);
      setPath(root, LISTS[currentTab()]);
      root.querySelector<HTMLElement>(`[data-note-open="${id}"]`)?.focus({ preventScroll: true });
    };

    // Escape: out of the note first; the next one closes the window.
    panel.addEventListener('back', (e) => {
      if (!open() || root.getClientRects().length === 0) return;
      e.preventDefault();
      playSound('click2');
      back();
    });

    // A shared link or the Back button (links.ts)
    panel.addEventListener('view', () => {
      const path = panel.dataset.path!;
      const note = details.find((d) => d.dataset.path === path);
      select(note ? note.dataset.noteDetail!.split('/')[0] : path === LISTS.tomes ? 'tomes' : 'scribbles');
      show(note?.dataset.noteDetail ?? null);
      setPath(root, path, note !== undefined);
    });

    root.querySelectorAll<HTMLElement>('[data-note-open]').forEach((btn) => {
      btn.addEventListener('click', () => {
        playSound('click1');
        visit(btn.dataset.noteOpen!);
      });
    });

    root.querySelectorAll<HTMLElement>('[data-note-back]').forEach((btn) => {
      btn.addEventListener('click', () => {
        playSound('click2');
        back();
      });
    });

    root.querySelectorAll<HTMLElement>('[data-note-prev]').forEach((btn) => {
      btn.addEventListener('click', () => {
        playSound('click2');
        visit(btn.dataset.notePrev!);
      });
    });

    root.querySelectorAll<HTMLElement>('[data-note-next]').forEach((btn) => {
      btn.addEventListener('click', () => {
        playSound('click1');
        visit(btn.dataset.noteNext!);
      });
    });
  });
}
