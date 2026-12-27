// Click a stat to roll a d20 with its modifier against DC 10. One shared card
// (components/RollCard.astro); lines come from src/data/stats.json.
import stats from '../data/stats.json';
import { playSound } from './sound';

const DC = 10;
const TUMBLE = 900; // ms

const modifier = (score: number) => Math.floor((score - 10) / 2);
const signed = (n: number) => (n < 0 ? `− ${-n}` : `+ ${n}`);

type Outcome = 'crit' | 'pass' | 'fail' | 'fumble';

// natural 20 and 1 win over the arithmetic, as they should
const outcomeOf = (die: number, mod: number): Outcome =>
  die === 20 ? 'crit' : die === 1 ? 'fumble' : die + mod >= DC ? 'pass' : 'fail';

// The die is rigged: until all four jokes of a stat have been seen this visit,
// it only lands on a number that leads to a new one. After that it is fair.
const seen = new Map<string, Set<Outcome>>();
const FACES = Array.from({ length: 20 }, (_, i) => i + 1);

function rollDie(found: Set<Outcome>, mod: number) {
  const fresh = FACES.filter((n) => !found.has(outcomeOf(n, mod)));
  const pool = fresh.length ? fresh : FACES;
  return pool[Math.floor(Math.random() * pool.length)];
}

let current = ''; // stat on the card, for "Re-roll"
let rolling = false;
let timers: number[] = [];
const card = () => document.querySelector<HTMLElement>('[data-roll-card]');
const later = (fn: () => void, ms: number) => timers.push(window.setTimeout(fn, ms));

export function hideRoll(): boolean {
  const el = card();
  if (!el || el.classList.contains('hidden')) return false;
  timers.forEach(clearTimeout);
  rolling = false;
  if (el.contains(document.activeElement)) {
    Array.from(document.querySelectorAll<HTMLElement>(`[data-roll="${current}"]`))
      .find((b) => b.getClientRects().length)?.focus({ preventScroll: true });
  }
  el.classList.add('hidden');
  return true;
}

export const statNames = stats.map((s) => s.name.toLowerCase());

export function rollStat(name: string) {
  const stat = stats.find((s) => s.name.toLowerCase() === name.toLowerCase());
  const el = card();
  if (!stat || !el) return;
  timers.forEach(clearTimeout);
  timers = [];

  const get = (key: string) => el.querySelector<HTMLElement>(`[data-roll-${key}]`)!;
  current = stat.name;
  rolling = true;
  const found = seen.get(current) ?? new Set<Outcome>();
  seen.set(current, found);
  const mod = modifier(Number(stat.value));
  const die = rollDie(found, mod);
  const total = die + mod;
  const outcome = outcomeOf(die, mod);

  get('title').textContent = `${stat.name} check`;
  get('about').textContent = stat.description;
  get('number').textContent = '';
  get('sum').textContent = 'Rolling...';
  get('line').textContent = '';
  get('found').textContent = `Jokes found: ${found.size}/4`;
  el.removeAttribute('data-outcome');
  el.classList.remove('hidden');
  const sprite = get('die');
  sprite.classList.remove('rolling');
  void sprite.offsetWidth; // restart animation

  const reveal = () => {
    rolling = false;
    found.add(outcome);
    get('found').textContent = found.size === 4 ? 'All 4 jokes found!' : `Jokes found: ${found.size}/4`;
    sprite.classList.remove('rolling');
    el.dataset.outcome = outcome;
    get('number').textContent = String(die);
    get('sum').textContent = `${die} ${signed(mod)} = ${total}`;
    get('verdict').textContent = { crit: 'Critical success!', fumble: 'Critical failure!', pass: 'Success', fail: 'Failure' }[outcome];
    get('line').textContent = stat.rolls[outcome];
    playSound(outcome === 'crit' ? 'dice_crit' : outcome === 'fumble' ? 'puff_torch' : outcome === 'pass' ? 'dice_pass' : 'dice_fail');
  };

  get('verdict').textContent = '';
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return reveal();
  sprite.classList.add('rolling');
  playSound('dice_roll'); // lasts as long as the tumble
  later(reveal, TUMBLE);
}

export function initRolls() {
  document.querySelectorAll<HTMLElement>('[data-roll]').forEach((btn) => {
    btn.addEventListener('click', () => rollStat(btn.dataset.roll!));
  });
  card()?.addEventListener('click', (e) => {
    // clicks on the text do nothing, so it can be selected
    const target = e.target as HTMLElement;
    if (target.closest('[data-roll-close]')) {
      hideRoll();
      playSound('click2');
    } else if (target.closest('[data-roll-again]') && !rolling) rollStat(current);
  });
  // Tapping outside dismisses it too; another stat just rolls again.
  document.addEventListener('pointerdown', (e) => {
    if (!(e.target as HTMLElement).closest('[data-roll-card], [data-roll]')) hideRoll();
  });
  // Capture, so Escape dismisses the card before it closes a window.
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && hideRoll()) e.stopImmediatePropagation();
  }, true);
}
