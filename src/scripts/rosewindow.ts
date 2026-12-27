// The loading screen's stained-glass rose window, drawn on a 96x96 pixel
// canvas (CSS scales it up). draw(progress 0..1, ms) paints one frame: light
// sweeps round the glass pane by pane, then the codex opens in front of it.
const SIZE = 96;
const C = 47.5;
const BOOK_W = 50; // frame width of grimoire-open.webp
const PETALS = 12;
const ROUNDELS = 24;

type RGB = [number, number, number];
const hex = (h: string): RGB => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as RGB;
const LEAD = hex('#1d1510');
const STONE = [hex('#8a6a45'), hex('#b08d5f')];
const GLASS = {
  // [shade, base, highlight]
  red: ['#8e2425', '#c0392f', '#e8694a'].map(hex),
  blue: ['#1f3f78', '#2f62ab', '#5f9bdc'].map(hex),
  gold: ['#b26f1b', '#e99929', '#ffd98a'].map(hex),
};
type Pane = { colors: RGB[]; turn: number; tone: number } | RGB | null;

// What each pixel of the window is made of; worked out once.
function pane(x: number, y: number): Pane {
  const dx = x - C;
  const dy = y - C;
  const r = Math.hypot(dx, dy);
  const turn = (Math.atan2(dx, -dy) / (Math.PI * 2) + 1) % 1; // 0 = top, clockwise
  if (r > 47.6) return null;
  if (r > 46.4) return LEAD;
  if (r > 44) return STONE[dx - dy > 0 ? 1 : 0];
  if (r > 43) return LEAD;

  const inSector = (count: number) => {
    const i = Math.round(turn * count) % count;
    const a = (turn * count - Math.round(turn * count)) * ((Math.PI * 2) / count); // angle off its axis
    return { i, along: r * Math.cos(a), across: r * Math.sin(a) };
  };
  const glass = (colors: RGB[], i: number, count: number, u: number, v: number): Pane => ({
    colors,
    turn: i / count,
    tone: u > 0.35 ? 2 : v > 0.55 ? 0 : 1,
  });

  if (r > 33.5) { // ring of small round panes
    const { i, along, across } = inSector(ROUNDELS);
    const d = Math.hypot(along - 38.3, across);
    if (d < 3.7) return glass(i % 2 ? GLASS.gold : GLASS.blue, i, ROUNDELS, (dx - dy) / 90 - d / 9 + 0.2, d / 6);
    return d < 4.7 ? LEAD : STONE[0];
  }
  if (r > 32.3) return LEAD;
  if (r > 11) { // long petals with rounded heads
    const { i, along, across } = inSector(PETALS);
    const half = along > 24.5 ? Math.sqrt(Math.max(0, 6.3 ** 2 - (along - 24.5) ** 2)) : along * 0.255;
    const gap = half - Math.abs(across);
    if (gap > 0.7) return glass(i % 2 ? GLASS.red : GLASS.blue, i, PETALS, (along - 20) / 14 - Math.abs(across) / 9, along < 17 ? 1 : 0);
    return gap > -0.6 ? LEAD : STONE[0];
  }
  return r > 9.8 ? LEAD : glass(GLASS.gold, 0, 1, 0.5 - r / 12, 0);
}

const PANES = Array.from({ length: SIZE * SIZE }, (_, i) => pane(i % SIZE, Math.floor(i / SIZE)));

export function createRoseWindow(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  const book = new Image();
  book.src = '/grimoire-open.webp';
  const image = ctx.createImageData(SIZE, SIZE);

  const motes = Array.from({ length: 18 }, () => ({
    x: C + (Math.random() - 0.5) * 60,
    speed: 5 + Math.random() * 9,
    offset: Math.random() * 60,
    sway: Math.random() * 6,
  }));

  return function draw(progress: number, ms: number) {
    const lit = progress * 1.15; // the whole window is lit a little before the end
    PANES.forEach((p, i) => {
      if (!p) return; // stays transparent
      let color: RGB;
      let k = 1;
      if (Array.isArray(p)) color = p;
      else {
        const since = lit - p.turn;
        // dark glass; a flash as the light reaches it; then full colour
        color = since > 0 && since < 0.05 ? p.colors[2] : p.colors[p.tone];
        k = since > 0 ? 1 : 0.34;
      }
      image.data.set([color[0] * k, color[1] * k, color[2] * k, 255], i * 4);
    });
    ctx.putImageData(image, 0, 0);

    // dust drifting through the coloured light
    motes.slice(0, Math.round(progress * motes.length)).forEach((m) => {
      const life = (((ms / 1000) * m.speed + m.offset) % 60) / 60;
      ctx.fillStyle = life < 0.5 ? '#fff6dc' : '#ffd98a';
      ctx.fillRect(Math.round(m.x + Math.sin(ms / 500 + m.sway) * 2), Math.round(78 - life * 60), 1, 1);
    });

    if (book.complete && book.naturalWidth) {
      const open = Math.max(0, (progress - 0.66) / 0.26);
      const frame = Math.min(6, Math.floor(open * 7));
      const bob = Math.round(Math.sin(ms / 240));
      // recentre as the cover swings out to the left
      const x = 14 + Math.round((frame / 6) * 9);
      ctx.drawImage(book, frame * BOOK_W, 0, BOOK_W, 32, x, 32 + bob, BOOK_W, 32);
    }
  };
}
