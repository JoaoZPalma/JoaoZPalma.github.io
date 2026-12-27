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
const WALL_HITS = 3; // the first beats strike the frame, somewhere new each time
const HOPS = [0, 16, 8, 4]; // then it lands and hops on the spot, lower each time

type Point = { x: number; y: number };
type Hit = Point & { turn: number; push: Point };

// The frame and the helmet at its resting size, measured from the middle of the
// worn helmet: that is where every offset starts.
const SHRUNK = 0.62; // scale of .helmet.off
const HALF = { w: (BOX * 28 / 48 / 2) * SHRUNK, h: (BOX * 36 / 48 / 2) * SHRUNK };
const FRAME = { left: -BOX / 2, right: BOX / 2, top: -BOX * 19 / 48, bottom: BOX * 29 / 48 };
const ROOM = (HALF.w + HALF.h) / 2; // about how far its middle stays from a wall
const between = (a: number, b: number) => a + Math.random() * (b - a);
const clamp = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));

// Throws it in a random direction and follows the ray from wall to wall,
// mirroring its direction at each, like a ball on a billiard table.
function throwIt(from: Point): Hit[] {
  const table = { left: FRAME.left + ROOM, right: FRAME.right - ROOM, top: FRAME.top + ROOM, bottom: FRAME.bottom - ROOM };
  const at = { x: clamp(from.x, table.left, table.right), y: clamp(from.y, table.top, table.bottom) };
  // 20 to 70 degrees off the axes, in any quarter: straight up and down is dull
  const angle = ((between(20, 70) + 90 * Math.floor(Math.random() * 4)) * Math.PI) / 180;
  const go = { x: Math.cos(angle), y: Math.sin(angle) };
  const spin = Math.random() < 0.5 ? -1 : 1;
  let turn = 0;

  return Array.from({ length: WALL_HITS }, () => {
    // distance along the ray to the next upright and the next level wall
    const toSide = ((go.x > 0 ? table.right : table.left) - at.x) / go.x;
    const toLevel = ((go.y > 0 ? table.bottom : table.top) - at.y) / go.y;
    const side = toSide < toLevel;
    const far = Math.min(toSide, toLevel);
    at.x += go.x * far;
    at.y += go.y * far;
    turn += spin * between(70, 150);

    // Tilted, it reaches further or less far: slide it until its edge just
    // touches the wall it hits, and keep it inside the other two.
    const c = Math.abs(Math.cos((turn * Math.PI) / 180));
    const s = Math.abs(Math.sin((turn * Math.PI) / 180));
    const reach = { x: HALF.w * c + HALF.h * s, y: HALF.w * s + HALF.h * c };
    const x = [FRAME.left + reach.x, FRAME.right - reach.x];
    const y = [FRAME.top + reach.y, FRAME.bottom - reach.y];
    const hit: Hit = {
      x: side ? x[go.x > 0 ? 1 : 0] : clamp(at.x, x[0], x[1]),
      y: side ? clamp(at.y, y[0], y[1]) : y[go.y > 0 ? 1 : 0],
      turn,
      push: { x: side ? Math.sign(go.x) : 0, y: side ? 0 : Math.sign(go.y) },
    };
    if (side) go.x = -go.x;
    else go.y = -go.y;
    return hit;
  });
}

// Into a corner, two hits land almost on top of each other: throw again.
function randomHits(from: Point): Hit[] {
  let hits = throwIt(from);
  const cramped = () => hits.some((hit, i) => i > 0 && Math.hypot(hit.x - hits[i - 1].x, hit.y - hits[i - 1].y) < 45);
  for (let tries = 0; tries < 80 && cramped(); tries++) hits = throwIt(from);
  return hits;
}

function bounceFrames(from: Point, rest: Point, hits: Hit[]): { frames: Keyframe[]; ms: number } {
  const end = BEATS[BEATS.length - 1];
  const at = (x: number, y: number, turn: number, scale = SHRUNK) => `translate(${x}px, ${y}px) rotate(${turn}deg) scale(${scale})`;
  const frames: Keyframe[] = [{ offset: 0, transform: at(from.x, from.y, 0, 1), easing: 'ease-in' }];
  hits.forEach((hit, i) => frames.push({ offset: BEATS[i] / end, transform: at(hit.x, hit.y, hit.turn), easing: 'linear' }));
  // the resting tilt in global.css is -14deg: take the whole turn nearest to the last one
  const tilt = Math.round((hits[hits.length - 1].turn + 14) / 360) * 360 - 14;
  HOPS.forEach((hop, i) => {
    const beat = BEATS[hits.length + i];
    if (i > 0) {
      const before = BEATS[hits.length + i - 1];
      frames.push({ offset: (before + beat) / 2 / end, transform: at(rest.x, rest.y - hop, tilt + hop / 2), easing: 'ease-in' });
    }
    frames.push({ offset: beat / end, transform: at(rest.x, rest.y, tilt), easing: 'ease-out' });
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
      const hits = randomHits(from);
      const { frames, ms } = bounceFrames(from, rest, hits);
      bounce = [helmet.animate(frames, ms)];
      // the frame gives a little where it is struck
      hits.forEach(({ push }, i) => {
        bounce.push(box.animate([{ translate: `${push.x * 4}px ${push.y * 4}px` }, { translate: '0 0' }], { duration: 110, delay: BEATS[i] * 1000, easing: 'steps(2)' }));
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
