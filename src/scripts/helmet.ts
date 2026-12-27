// The portrait's helmet. Pull it up and it sticks, then pops loose and follows
// the pointer. Let go near the head and it goes back on; anywhere else it drops
// to rest under the arm. A click, tap or Enter does the same without dragging.
import { playSound, preloadSound } from './sound';
import { prefersReducedMotion } from './widgets';

const BOX = 272; // portrait width in CSS px; the desktop card is zoomed
const TUG = 34; // px of pull before it pops loose
const NEAR = 75; // px from the head that still counts as "put it back"
const EYES = 24; // px off the head at which the eyes no longer show in the slits
const REST = { x: -122, y: 128 }; // under the arm
const REACH = 66; // px from the resting helmet's middle to its outer edge


// Coming off, it bounces around the frame. Seconds into helmet_drop.wav at
// which it clangs: keep in step with BEATS in scripts/make-sounds.py.
const BEATS = [0.22, 0.49, 0.68, 0.81, 0.9, 0.965, 1.01];
// Where it is on the first three: right side, bottom, left side of the frame.
const WALLS = [{ x: 88, y: -8, turn: 70 }, { x: 6, y: 102, turn: 200 }, { x: -88, y: 34, turn: 290 }];
const HOPS = [0, 16, 8, 4]; // then it lands and hops on the spot, lower each time

type Point = { x: number; y: number };

function bounceFrames(from: Point, rest: Point): { frames: Keyframe[]; ms: number } {
  const end = BEATS[BEATS.length - 1];
  const at = (x: number, y: number, turn: number, scale = 0.62) => `translate(${x}px, ${y}px) rotate(${turn}deg) scale(${scale})`;
  const frames: Keyframe[] = [{ offset: 0, transform: at(from.x, from.y, 0, 1), easing: 'ease-in' }];
  WALLS.forEach((wall, i) => frames.push({ offset: BEATS[i] / end, transform: at(wall.x, wall.y, wall.turn), easing: 'linear' }));
  // -14deg is the resting tilt in global.css, one full turn later
  HOPS.forEach((_, i) => {
    const beat = BEATS[WALLS.length + i];
    const land = at(rest.x, rest.y, 346);
    if (i > 0) {
      const before = BEATS[WALLS.length + i - 1];
      frames.push({ offset: (before + beat) / 2 / end, transform: at(rest.x, rest.y - HOPS[i], 346 + HOPS[i] / 2), easing: 'ease-in' });
    }
    frames.push({ offset: beat / end, transform: land, easing: 'ease-out' });
  });
  return { frames, ms: end * 1000 };
}

export function initHelmets() {
  document.querySelectorAll<HTMLElement>('[data-helmet]').forEach((helmet) => {
    const box = helmet.closest<HTMLElement>('[data-portrait]')!;
    let worn = true;
    let drag: { id: number; x: number; y: number; from: { x: number; y: number }; loose: boolean; moved: boolean } | null = null;
    let at = { x: 0, y: 0 };
    let skipClick = false;
    let bounce: Animation[] = [];
    let waiting = 0;
    let cue = 0; // changes whenever a pending bounce no longer counts

    const move = (x: number, y: number) => {
      at = { x, y };
      helmet.style.setProperty('--x', `${x}px`);
      helmet.style.setProperty('--y', `${y}px`);
    };

    // Grabbed or clicked mid-bounce: carry on from wherever it is.
    const stopBounce = () => {
      cue++;
      clearTimeout(waiting);
      if (!bounce.some((a) => a.playState === 'running')) return;
      const now = new DOMMatrix(getComputedStyle(helmet).transform);
      bounce.forEach((a) => a.cancel());
      bounce = [];
      helmet.style.transition = 'none';
      move(now.e, now.f);
      void helmet.offsetWidth;
      helmet.style.transition = '';
    };

    const startBounce = (from: Point, rest: Point) => {
      const { frames, ms } = bounceFrames(from, rest);
      bounce = [helmet.animate(frames, ms)];
      // the frame takes the first three hits
      WALLS.forEach((wall, i) => {
        const push = i === 1 ? '0 4px' : `${Math.sign(wall.x) * 4}px 0`;
        bounce.push(box.animate([{ translate: push }, { translate: '0 0' }], { duration: 110, delay: BEATS[i] * 1000, easing: 'steps(2)' }));
      });
    };

    const settle = (on: boolean) => {
      stopBounce();
      const changed = on !== worn || drag?.loose;
      const from = { ...at };
      const sound = changed ? playSound(on ? 'helmet_on' : 'helmet_drop') : undefined;
      worn = on;
      helmet.setAttribute('aria-label', on ? 'Take off the helmet' : 'Put the helmet back on');
      // on narrow phones it tucks in further, so it stays on screen
      const x = Math.max(REST.x, REACH - box.getBoundingClientRect().left - BOX * 0.49);
      const rest = on ? { x: 0, y: 0 } : { x, y: REST.y };
      const land = () => {
        helmet.classList.remove('dragging', 'empty');
        helmet.classList.toggle('off', !on);
        move(rest.x, rest.y);
      };
      if (on || !changed || prefersReducedMotion()) return land();

      // Hang in the air until the sound really starts, so the hits land on its
      // beats. If it is blocked or slow, go without it.
      const turn = ++cue;
      const begin = () => {
        if (turn !== cue) return;
        cue++;
        clearTimeout(waiting);
        startBounce(from, rest);
        land();
      };
      if (!sound) return begin();
      helmet.classList.add('dragging', 'empty');
      sound.addEventListener('playing', begin, { once: true });
      waiting = window.setTimeout(begin, 300);
    };

    helmet.addEventListener('pointerenter', () => preloadSound('helmet_drop'), { once: true });

    helmet.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || drag) return;
      stopBounce();
      helmet.setPointerCapture(e.pointerId);
      helmet.classList.add('touched'); // stops the hint wiggle
      skipClick = false;
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, from: { ...at }, loose: !worn, moved: false };
    });

    helmet.addEventListener('pointermove', (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const zoom = box.getBoundingClientRect().width / BOX;
      const dx = (e.clientX - drag.x) / zoom;
      const dy = (e.clientY - drag.y) / zoom;
      if (!drag.moved && Math.hypot(dx, dy) < 5) return;
      drag.moved = true;
      if (!drag.loose) {
        // still on the head: only gives a little, and only upwards
        if (-dy < TUG && Math.abs(dx) < TUG * 2) {
          helmet.classList.add('dragging');
          return move(dx * 0.08, Math.min(0, dy * 0.4));
        }
        drag.loose = true;
        playSound('click1_low');
      }
      helmet.classList.add('dragging');
      const x = drag.from.x + dx;
      const y = drag.from.y + dy;
      helmet.classList.toggle('empty', Math.hypot(x, y) > EYES);
      move(x, y);
    });

    const release = (e: PointerEvent) => {
      if (!drag || e.pointerId !== drag.id) return;
      if (drag.moved) {
        skipClick = true;
        settle(!drag.loose || Math.hypot(at.x, at.y) <= NEAR);
      }
      drag = null;
    };
    helmet.addEventListener('pointerup', release);
    helmet.addEventListener('pointercancel', release);

    helmet.addEventListener('click', (e) => {
      if (skipClick && e.detail !== 0) return void (skipClick = false);
      helmet.classList.add('touched');
      settle(!worn);
    });
  });
}
