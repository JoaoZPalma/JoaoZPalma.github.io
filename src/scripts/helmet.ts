// The portrait's helmet. Pull it up and it sticks, then pops loose and follows
// the pointer. Let go near the head and it goes back on; anywhere else it drops
// to rest under the arm. A click, tap or Enter does the same without dragging.
import { playSound } from './sound';

const BOX = 272; // portrait width in CSS px; the desktop card is zoomed
const TUG = 34; // px of pull before it pops loose
const NEAR = 75; // px from the head that still counts as "put it back"
const EYES = 24; // px off the head at which the eyes no longer show in the slits
const REST = { x: -122, y: 128 }; // under the arm
const REACH = 66; // px from the resting helmet's middle to its outer edge

export function initHelmets() {
  document.querySelectorAll<HTMLElement>('[data-helmet]').forEach((helmet) => {
    const box = helmet.closest<HTMLElement>('[data-portrait]')!;
    let worn = true;
    let drag: { id: number; x: number; y: number; from: { x: number; y: number }; loose: boolean; moved: boolean } | null = null;
    let at = { x: 0, y: 0 };
    let skipClick = false;

    const move = (x: number, y: number) => {
      at = { x, y };
      helmet.style.setProperty('--x', `${x}px`);
      helmet.style.setProperty('--y', `${y}px`);
    };

    const settle = (on: boolean) => {
      if (on !== worn || drag?.loose) playSound(on ? 'helmet_on' : drag?.loose ? 'helmet_drop' : 'helmet_off');
      worn = on;
      helmet.classList.toggle('off', !on);
      helmet.classList.remove('dragging', 'empty');
      helmet.setAttribute('aria-label', on ? 'Take off the helmet' : 'Put the helmet back on');
      // on narrow phones it tucks in further, so it stays on screen
      const x = Math.max(REST.x, REACH - box.getBoundingClientRect().left - BOX * 0.49);
      move(on ? 0 : x, on ? 0 : REST.y);
    };

    helmet.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || drag) return;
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
        playSound('helmet_off');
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
