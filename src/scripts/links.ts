// Keeps the address bar in step with the open window, and opens the right one
// for a shared link or the Back button. The addresses are in src/data/pages.ts.
//
// Each [data-panel] holds its address in data-path. A window with views inside
// (notes, quest log) calls setPath when the visitor moves around in it, and
// listens for "view" to be told where to go.
import { closePanel, isOpen, openPanel, panels, topPanel } from './panels';

interface Entry { title: string; panel?: string }

let pages: Record<string, Entry> = {};
let depth = 0; // how deep the visitor is: windows open, plus one inside a note
let leaving = false; // a history.back() of ours is on its way
let queued = false;

const here = () => location.pathname.replace(/\/?$/, '/');
const measure = () => panels().length * 2 + Number(topPanel()?.hasAttribute('data-inside') ?? false);

// Going deeper adds a step to the history, so Back returns from it. Coming out
// takes that step back; anything else (tabs, pins, next note) replaces it. This
// way Back never has to walk through everything that was looked at.
function sync() {
  queued = false;
  if (leaving) return;
  const path = topPanel()?.dataset.path ?? '/';
  const was = depth;
  depth = measure();
  if (path !== here()) {
    if (depth > was) history.pushState({ from: here() }, '', path);
    else if (depth < was && history.state?.from === path) {
      leaving = true;
      return history.back(); // popstate brings us back here
    } else history.replaceState(history.state, '', path);
  }
  // Last: the browser files the title under whichever step is current.
  document.title = pages[path]?.title ?? document.title;
}

function queueSync() {
  if (queued) return;
  queued = true;
  queueMicrotask(sync); // several windows can close at once
}

/** The visitor moved inside a window. `inside`: one step in, as with an open note. */
export function setPath(el: Element, path: string, inside = false) {
  const panel = el.closest<HTMLElement>('[data-panel]')!;
  panel.dataset.path = path;
  panel.toggleAttribute('data-inside', inside);
  queueSync();
}

function goTo(path: string) {
  const id = pages[path]?.panel;
  const panel = id && document.querySelector<HTMLElement>(`[data-panel="${id}"]`);
  if (!panel) {
    while (topPanel()) closePanel(topPanel()!);
    return;
  }
  while (isOpen(panel) && topPanel() !== panel) closePanel(topPanel()!);
  panel.dataset.path = path;
  openPanel(panel);
  panel.dispatchEvent(new Event('view'));
}

export function initLinks() {
  pages = JSON.parse(document.getElementById('pages')!.textContent!);
  document.addEventListener('panelschange', queueSync);
  window.addEventListener('popstate', () => {
    if (leaving) leaving = false; // already looks right
    else goTo(here());
    queueSync();
  });
  goTo(here());
  depth = measure();
}
