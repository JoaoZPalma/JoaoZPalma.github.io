// The end of the loading screen: a star of light opens out of the codex and the
// page is there behind it. Hard-edged pixels, no transparency. The light is only
// ever a ring in warm golds, never a bright full screen: nobody likes a flashbang.
const RAYS = 12; // like the window's petals
const SHARP = 0.22; // how far the rays run ahead
const LIGHT = ['#7d4c17', '#b26f1b', '#e99929', '#ffd98a']; // from its edges inwards
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((n) => (n + 0.5) / 16);

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

/** A canvas of big pixels over everything. */
function pixelSheet(cell: number) {
  const w = Math.ceil(innerWidth / cell);
  const h = Math.ceil(innerHeight / cell);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.cssText = `position: fixed; left: 0; top: 0; width: ${w * cell}px; height: ${h * cell}px; z-index: 110; pointer-events: none; image-rendering: pixelated;`;
  document.body.append(canvas);
  const ctx = canvas.getContext('2d')!;
  return { canvas, ctx, image: ctx.createImageData(w, h), w, h };
}

/**
 * The ending under "reduce motion": `screen` crumbles into its own dark colour,
 * then that winks out, each pixel turning gold on its way. Pixels change in
 * place and in no order, so nothing travels, and only a few are gold at a time.
 */
export function crumble(screen: HTMLElement, ms: number, done: () => void) {
  const { canvas, ctx, image, w, h } = pixelSheet(Math.max(8, Math.round(innerWidth / 110)));
  const dark = getComputedStyle(screen).backgroundColor.match(/[\d.]+/g)!.slice(0, 3).map(Number);
  const light = LIGHT.map(rgb);
  const MIDDLE = 0.45; // all dark: the screen can go
  const GOLD = 0.16; // how long a pixel stays gold, and so the share that are
  const turn = Float32Array.from({ length: w * h }, () => Math.random() * (1 - GOLD));

  const start = performance.now();
  const frame = (now: number) => {
    const t = Math.min(1, Math.max(0, now - start) / ms);
    const leaving = t >= MIDDLE;
    const half = leaving ? (t - MIDDLE) / (1 - MIDDLE) : t / MIDDLE;
    if (leaving) screen.style.visibility = 'hidden';
    turn.forEach((from, i) => {
      const age = (half - from) / GOLD; // 0..1 while gold
      if (age >= 0 && age < 1) {
        const shade = Math.floor((leaving ? 1 - age : age) * 3.99); // brightens, then dies down
        image.data.set([...light[shade], 255], i * 4);
      } else {
        image.data.set([...dark, age < 0 === leaving ? 255 : 0], i * 4);
      }
    });
    ctx.putImageData(image, 0, 0);
    if (t < 1) return void requestAnimationFrame(frame);
    canvas.remove();
    done();
  };
  requestAnimationFrame(frame);
}

/** Opens `screen` from the middle of `origin`, then calls `done`. */
export function burstOpen(origin: Element, screen: HTMLElement, ms: number, done: () => void) {
  const cell = Math.max(5, Math.round(innerWidth / 170)); // screen px per drawn pixel
  const { canvas, ctx, image, w, h } = pixelSheet(cell);
  const light = LIGHT.map(rgb);

  const from = origin.getBoundingClientRect();
  const cx = (from.left + from.width / 2) / cell;
  const cy = (from.top + from.height / 2) / cell;
  const corner = Math.hypot(Math.max(cx, w - cx), Math.max(cy, h - cy));
  const band = Math.max(2.5, corner / 32); // width of one shade
  const ring = band * 7; // the shades there and back

  // Distance from the codex, shortened along the rays so the light is there first.
  const ray = (turn: number) => Math.abs(((turn * RAYS) % 1) * 2 - 1); // 1 on a ray, 0 between two
  const far = Float32Array.from({ length: w * h }, (_, i) => {
    const dx = (i % w) + 0.5 - cx;
    const dy = Math.floor(i / w) + 0.5 - cy;
    return Math.hypot(dx, dy) * (1 - SHARP * ray(Math.atan2(dy, dx) / (Math.PI * 2) + 1));
  });

  // The same star as an outline, to cut it out of the loading screen. The cut
  // runs under the middle of the ring, which hides its smooth edge.
  const POINTS = RAYS * 8;
  const cut = (r: number) => {
    const star = Array.from({ length: POINTS }, (_, i) => {
      const turn = i / POINTS;
      const reach = (r / (1 - SHARP * ray(turn + 1))) * cell;
      return `${(cx * cell + Math.cos(turn * Math.PI * 2) * reach).toFixed(1)} ${(cy * cell + Math.sin(turn * Math.PI * 2) * reach).toFixed(1)}`;
    });
    screen.style.clipPath = `path(evenodd, "M0 0H${innerWidth}V${innerHeight}H0Z M${star.join('L')}Z")`;
  };

  const start = performance.now();
  const frame = (now: number) => {
    const t = Math.min(1, Math.max(0, now - start) / ms);
    const front = t ** 1.7 * (corner + ring); // slow out of the codex, then away
    const hole = front - ring;
    if (front > ring / 2) cut(front - ring / 2);
    for (let i = 0; i < far.length; i++) {
      const d = far[i];
      if (d > front || d < hole) {
        image.data[i * 4 + 3] = 0;
        continue;
      }
      const grain = BAYER[(Math.floor(i / w) % 4) * 4 + ((i % w) % 4)];
      const depth = Math.min(front - d, d - hole) / band;
      const [r, g, b] = light[Math.min(light.length - 1, Math.floor(depth + grain))];
      image.data.set([r, g, b, 255], i * 4);
    }
    ctx.putImageData(image, 0, 0);
    if (t < 1) return void requestAnimationFrame(frame);
    canvas.remove();
    done();
  };
  requestAnimationFrame(frame);
}
