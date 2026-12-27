// The loading screen's summoning circle, drawn on a 96x96 pixel canvas (CSS
// scales it up). draw(progress 0..1, ms) paints one frame: runes light up
// around the ring, the star is traced, then the grimoire opens.
const SIZE = 96;
const C = 48;
const BOOK_W = 50; // frame width of grimoire-open.webp
const GOLD = '#e99929';
const HOT = '#ffd98a';
const DIM = '#6b4d30';

// 5x5 runes, one string per row
const RUNES = [
  '#...# ##.## #.#.# #...# #...#', '..#.. .###. #.#.# ..#.. ..#..', '#.... ##... #.#.. #..#. #...#',
  '..#.. .#.#. #...# .#.#. ..#..', '###.. #..#. ###.. #.#.. #..#.', '#...# .#.#. ..#.. .#.#. #...#',
  '..##. .#... ..#.. ...#. .##..', '#.#.# .###. ..#.. ..#.. ..#..',
].map((r) => r.split(' '));

export function createRitual(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  const book = new Image();
  book.src = '/grimoire-open.webp';

  const px = (x: number, y: number, color: string) => {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
  };
  const at = (turn: number, r: number) => {
    const a = (turn - 0.25) * Math.PI * 2; // 0 = top, clockwise
    return [C + Math.cos(a) * r - 0.5, C + Math.sin(a) * r - 0.5] as const;
  };
  const ring = (r: number, progress: number, gap = 0) => {
    const steps = Math.ceil(r * 7);
    for (let i = 0; i < steps; i++) {
      if (gap && Math.floor(i / gap) % 2) continue;
      const [x, y] = at(i / steps, r);
      px(x, y, i / steps < progress ? GOLD : DIM);
    }
  };
  const line = (from: readonly [number, number], to: readonly [number, number], part: number) => {
    const steps = Math.ceil(Math.hypot(to[0] - from[0], to[1] - from[1]));
    for (let i = 0; i <= steps * part; i++) {
      const t = i / steps;
      px(from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t, i / steps > part - 0.06 && part < 1 ? HOT : GOLD);
    }
  };

  const embers = Array.from({ length: 22 }, () => ({
    x: C + (Math.random() - 0.5) * 44,
    speed: 14 + Math.random() * 22,
    offset: Math.random() * 60,
    sway: Math.random() * 6,
  }));

  return function draw(progress: number, ms: number) {
    ctx.clearRect(0, 0, SIZE, SIZE);
    ring(47, progress);
    ring(35, progress, 4);

    // {8/3} star: eight strokes, traced one after another
    const strokes = progress * 1.25 * 8;
    for (let i = 0; i < 8 && i < strokes; i++) {
      line(at((i * 3) / 8, 34), at(((i + 1) * 3) / 8, 34), Math.min(1, strokes - i));
    }

    RUNES.forEach((rune, i) => {
      const since = progress - (i + 0.5) / 8;
      const color = since < 0 ? DIM : since < 0.07 ? '#fff6dc' : HOT;
      const [cx, cy] = at((i + 0.5) / 8, 41);
      rune.forEach((row, y) => [...row].forEach((c, x) => {
        if (c === '#') px(Math.round(cx) - 2 + x, Math.round(cy) - 2 + y, color);
      }));
    });

    // embers rise faster and thicker as the ritual builds
    embers.slice(0, Math.round(4 + progress * 18)).forEach((e) => {
      const rise = (ms / 1000) * e.speed * (1 + progress) + e.offset;
      const life = (rise % 60) / 60;
      const color = life < 0.35 ? HOT : life < 0.7 ? GOLD : '#b26f1b';
      px(e.x + Math.sin(ms / 260 + e.sway) * 2, 74 - life * 60, color);
    });

    if (book.complete && book.naturalWidth) {
      const open = Math.max(0, (progress - 0.72) / 0.24);
      const frame = Math.min(6, Math.floor(open * 7));
      // shudders harder until it bursts open, then holds still
      const shake = frame === 0 && progress > 0.3 ? Math.round(Math.sin(ms / 28) * Math.min(1, progress)) : 0;
      const bob = Math.round(Math.sin(ms / 240));
      // recentre as the cover swings out to the left
      const x = 14 + Math.round((frame / 6) * 9) + shake;
      ctx.drawImage(book, frame * BOOK_W, 0, BOOK_W, 32, x, 32 + bob, BOOK_W, 32);
    }
  };
}
