// Vim keys, for those who sold their soul too. h/j/k/l move focus to the
// nearest control in that direction (or scroll when there is none), gg/G jump
// to the ends, and ":" opens a command line. ":set novim" turns the
// single-key shortcuts off and is remembered; ":" itself always works.
import { openPanel, closePanel, topPanel, isOpen } from './panels';
import { rollStat, statNames } from './roll';
import { isSoundEnabled } from './sound';

const KEY = 'vim-keys';
const PANELS: Record<string, string> = {
  quests: 'projects', projects: 'projects', notes: 'notes', faq: 'faq', contacts: 'contacts', crow: 'contacts', inventory: 'inventory',
};
const HELP = [
  'h j k l - move, or scroll when there is nowhere to go',
  'gg, G - top, bottom',
  'Enter - use it,  Esc - close',
  ':e notes - open quests, notes, faq, contacts or inventory',
  ':q - close window,  :qa - close them all',
  ':roll wis - roll a stat',
  ':set bg=dark, bg=light, sound, nosound, vim, novim',
];

type Dir = 'h' | 'j' | 'k' | 'l';
let enabled = localStorage.getItem(KEY) !== 'off';
let pendingG = 0;

const visible = (el: HTMLElement) =>
  el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden' && !el.closest('[inert]');

const scope = () => topPanel() ?? document.querySelector<HTMLElement>('main')!;
const controls = () =>
  Array.from(scope().querySelectorAll<HTMLElement>('a[href], button, [tabindex="0"]')).filter(visible);
const scroller = () => {
  const inside = Array.from(scope().querySelectorAll<HTMLElement>('.overflow-y-auto'))
    .find((el) => visible(el) && el.scrollHeight > el.clientHeight + 1);
  return inside ?? (topPanel() ? null : document.scrollingElement as HTMLElement);
};

function nearest(dir: Dir): HTMLElement | null {
  const all = controls();
  const from = document.activeElement as HTMLElement;
  if (!all.includes(from)) return all.find((el) => !el.closest('.drag-handle')) ?? all[0] ?? null;
  const a = from.getBoundingClientRect();
  const horizontal = dir === 'h' || dir === 'l';
  const sign = dir === 'l' || dir === 'j' ? 1 : -1;
  let best: HTMLElement | null = null;
  let bestScore = Infinity;
  for (const el of all) {
    if (el === from) continue;
    const b = el.getBoundingClientRect();
    const dx = (b.left + b.right - a.left - a.right) / 2;
    const dy = (b.top + b.bottom - a.top - a.bottom) / 2;
    const ahead = (horizontal ? dx : dy) * sign;
    const aside = Math.abs(horizontal ? dy : dx);
    // h/l stay on the row; j/k may drift sideways, at a price
    if (ahead < 4 || (horizontal && aside > Math.max(a.height, b.height))) continue;
    const score = ahead + aside * (horizontal ? 3 : 1.5);
    if (score < bestScore) [best, bestScore] = [el, score];
  }
  return best;
}

function move(dir: Dir) {
  const target = nearest(dir);
  const area = scroller();
  if (area && (dir === 'j' || dir === 'k')) {
    const room = dir === 'j' ? area.scrollTop + area.clientHeight < area.scrollHeight - 1 : area.scrollTop > 0;
    // Read through the content first; only then leave it.
    const rect = target?.getBoundingClientRect();
    const farAway = !rect || rect.bottom < 0 || rect.top > window.innerHeight;
    if (room && (!target || !area.contains(target) || farAway)) {
      area.scrollBy({ top: dir === 'j' ? 90 : -90 });
      return;
    }
  }
  if (!target) return;
  target.focus();
  target.scrollIntoView({ block: 'nearest' });
}

function jump(end: boolean) {
  const area = scroller();
  area?.scrollTo({ top: end ? area.scrollHeight : 0 });
  if (!area || !topPanel()) controls().at(end ? -1 : 0)?.focus({ preventScroll: true });
}


/** Runs an ex command; returns lines to show, or nothing to just close. */
function run(input: string): string[] | void {
  const [cmd, ...rest] = input.trim().replace(/^:+/, '').split(/\s+/);
  const arg = rest.join(' ').toLowerCase();
  const isDark = document.documentElement.classList.contains('alternate-colors');
  switch (cmd) {
    case '': return;
    case 'q': case 'q!': case 'quit': case 'x': case 'wq': case 'close': {
      const panel = topPanel();
      if (!panel) return ['E37: No window to close. Nobody has ever quit Vim either.'];
      return closePanel(panel);
    }
    case 'qa': case 'qa!': case 'only': {
      let panel;
      while ((panel = topPanel())) closePanel(panel);
      return;
    }
    case 'w': case 'write': return ["E45: 'readonly' option is set. The codex is sealed."];
    case 'e': case 'edit': case 'open': case 'sp': case 'vs': {
      const panel = document.querySelector<HTMLElement>(`[data-panel="${Object.hasOwn(PANELS, arg) ? PANELS[arg] : ''}"]`);
      if (!panel) return [`E447: Can't find a tome called "${arg}". Try quests, notes, faq, contacts, inventory.`];
      if (isOpen(panel)) closePanel(panel);
      return openPanel(panel);
    }
    case 'roll':
      if (!statNames.includes(arg)) return [`E474: Roll what? Try ${statNames.join(', ')}.`];
      return rollStat(arg);
    case 'set': case 'se': {
      const bg = arg.match(/^(?:bg|background)=(dark|light)$/)?.[1];
      if (bg) {
        if ((bg === 'dark') !== isDark) document.querySelector<HTMLElement>('[data-theme-toggle]')?.click();
        return;
      }
      if (arg === 'sound' || arg === 'nosound') {
        if (isSoundEnabled() !== (arg === 'sound')) document.querySelector<HTMLElement>('[data-sound-toggle]')?.click();
        return;
      }
      if (arg === 'vim' || arg === 'novim') {
        enabled = arg === 'vim';
        localStorage.setItem(KEY, enabled ? 'on' : 'off');
        return [enabled ? 'Vim keys on. Welcome back.' : 'Vim keys off. Bring them back with :set vim'];
      }
      return [`E518: Unknown option: ${arg}`];
    }
    case 'h': case 'help': return HELP;
    case 'emacs': return ['E666: Heresy. (There is a copy in the Inventory, for study only.)'];
    default: return [`E492: Not an editor command: ${cmd}`];
  }
}

export function initVim() {
  const bar = document.querySelector<HTMLElement>('[data-vim-bar]');
  const input = bar?.querySelector<HTMLInputElement>('input');
  const output = bar?.querySelector<HTMLElement>('[data-vim-output]');
  const prompt = bar?.querySelector<HTMLElement>('[data-vim-prompt]');
  if (!bar || !input || !output || !prompt) return;
  let back: HTMLElement | null = null;
  let hideTimer = 0;

  const hide = () => bar.classList.add('hidden');
  const show = (lines: string[], typing: boolean) => {
    clearTimeout(hideTimer);
    output.textContent = lines.join('\n');
    output.classList.toggle('hidden', lines.length === 0);
    prompt.classList.toggle('hidden', !typing);
    bar.classList.remove('hidden');
    if (!typing) hideTimer = window.setTimeout(hide, lines.length > 1 ? 15000 : 4000);
  };
  const startTyping = () => {
    back = document.activeElement as HTMLElement;
    input.value = '';
    show([], true);
    input.focus();
  };

  input.addEventListener('keydown', (e) => {
    e.stopPropagation(); // Escape here must not also close a window
    if (e.key === 'Escape' || (e.key === 'Backspace' && !input.value)) {
      e.preventDefault();
      hide();
      back?.focus({ preventScroll: true });
    } else if (e.key === 'Enter') {
      e.preventDefault();
      hide();
      back?.focus({ preventScroll: true }); // first, so windows know their opener
      const lines = run(input.value);
      if (lines) show(lines, false);
    }
  });
  input.addEventListener('blur', () => { if (!prompt.classList.contains('hidden')) hide(); });

  document.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented) return;
    if (document.getElementById('loading-screen')) return; // any key skips that first
    if ((e.target as HTMLElement).closest?.('input, textarea, select, [contenteditable]')) return;
    if (e.key === ':') {
      e.preventDefault();
      return startTyping();
    }
    if (e.key === 'Escape') return hide();
    if (!enabled) return;
    if ('hjkl'.includes(e.key) && e.key.length === 1) {
      e.preventDefault();
      move(e.key as Dir);
    } else if (e.key === 'G') {
      jump(true);
    } else if (e.key === 'g') {
      if (e.timeStamp - pendingG < 600) jump(false);
      pendingG = e.timeStamp;
    } else if (e.key === '?') {
      show(HELP, false);
    }
  });
}
