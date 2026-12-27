// Easter eggs on the quest map (src/data/secrets.json). Clicking one plays its
// little scene and shows its line under the map; finding them all reveals the X.
// Finds last for the visit. The Panel slot renders twice, so scope per map.
import { playSound, type SoundName } from './sound';

export function initSecrets() {
  document.querySelectorAll<HTMLElement>('[data-secrets]').forEach((root) => {
    const spots = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-secret]'));
    const text = root.querySelector<HTMLElement>('[data-secret-text]')!;
    const count = root.querySelector<HTMLElement>('[data-secret-count]')!;
    const treasure = spots.find((s) => s.dataset.secret === 'treasure')!;
    const total = spots.length - 1; // the treasure is the prize, not one of the finds
    const found = new Set<string>();

    spots.forEach((spot) => {
      const art = spot.querySelector<HTMLElement>('.secret-art')!;
      art.addEventListener('animationend', () => spot.classList.remove('go'));

      spot.addEventListener('click', () => {
        playSound(spot.dataset.sound as SoundName);
        spot.classList.add('go');
        text.textContent = spot.dataset.text!;
        if (spot === treasure) {
          spot.classList.add('found');
          count.textContent = 'Treasure found!';
          return;
        }
        spot.classList.toggle('found');
        found.add(spot.dataset.secret!);
        if (treasure.classList.contains('found')) return;
        const all = found.size === total;
        treasure.hidden = !all;
        count.textContent = `Secrets found: ${found.size}/${total}${all ? '. X marks the spot!' : ''}`;
      });
    });
  });
}
