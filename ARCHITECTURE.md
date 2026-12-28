# Architecture — Palma's Illuminated Codex

Single-page portfolio. **Astro + Tailwind CSS v4 + vanilla TypeScript.**
No React, no runtime framework — the build ships static HTML, one CSS file,
and ~22 kB of plain JS (8.5 kB gzipped).

Rewritten from Next.js/React in June 2026 (branch `astro-rewrite`). Goals:
fast page, easy edits after months away, content separated from markup.

## Quick recipes (the stuff future-me actually needs)

| I want to... | Edit |
|---|---|
| Add/edit a project | `src/data/projects.json` (description = HTML string) |
| Give a project its own page | New `.md` file in `src/projects/` (fields in `src/content.config.ts`), and `"page": "<file name>"` on its card in `projects.json`. Address: `/projects/<file name>/` |
| Add/edit a note | New `.md` file in `src/notes/scribbles/` — frontmatter: `title`, `date` (YYYY-MM-DD), body = markdown |
| Add a book review | New `.md` file in `src/notes/tomes/` — same plus `author`, `rating` (potions, halves ok), `tags`, `cover` (image in public/). Potion sprites: `/potion-{full,half,empty}.png` |
| Add/edit a FAQ entry | `src/data/faq.json` (answer = HTML string) |
| Change inventory items | `src/data/inventory.json` (max 48 items: desktop grid 8×6, mobile 6×8) |
| Change the D&D stats or roll jokes | `src/data/stats.json` (`rolls`: crit / pass / fail / fumble) |
| Change the link preview card | `scripts/make-og.py`, then run it (writes `public/og.png`). Title and description: `Layout.astro` |
| Change bio / headings / layout | `src/pages/[...path].astro` |
| Change colors / theme palettes | `@theme` + `.alternate-colors` blocks in `src/styles/global.css` |
| Change loading-screen jokes | `LOADING_FACTS` in `src/scripts/widgets.ts` |
| Style the loading bar | Open site with `?loader` — it loops forever |
| Add a sound | Drop file in `public/sounds/`, register it in `SOUNDS` in `src/scripts/sound.ts` |
| Add a new popup window | Add `<Panel id="x" title="X" path="/x/">` in `[...path].astro`, its address in `src/data/pages.ts`, + a button with `data-panel-toggle="x"` |

Deploy = push to `main`. GitHub Actions builds and publishes to GitHub Pages
(`.github/workflows/deploy.yml`). No manual deploy step.

Local dev: `npm run dev` · build: `npm run build` · preview build: `npm run preview`.

## Layout of the code

```
src/
  pages/[...path].astro      The whole page: header, bio, stats, artifacts,
                         panel declarations, and the single <script> that
                         wires up all behavior modules.
  pages/404.astro        "Here be dragons", for addresses that don't exist.
  layouts/Layout.astro   <head>: fonts preload, favicon, inline pre-paint
                         script (theme restore + loading-screen skip).
  components/
    Panel.astro          Generic openable window. Renders BOTH variants:
                         mobile fullscreen modal + desktop draggable popup.
                         Its <slot> is rendered twice (once per variant).
    Inventory.astro      Skill grid (data-driven, two tables: mobile/desktop)
    Projects.astro       Project list (data-driven)
    Notes.astro          Tabbed notes (SCRIBBLES / TOME REVIEWS) + detail
                         views, rendered from the src/notes/ collection
    Faq.astro            Accordion (data-driven)
    Contacts.astro       Static contact panel
    Profile.astro        Framed portrait; frame swaps with theme via CSS only
    Button.astro         Chunky pixel button
    ThemeToggle.astro    Torch button markup (behavior in widgets.ts)
    SoundToggle.astro    Speaker button markup (behavior in widgets.ts)
    LoadingScreen.astro  Decorative fake loading bar (see below)
  data/                  Editable content (JSON) for projects/faq/inventory/
                         stats. "HTML string" fields are injected with
                         set:html — keep them trusted.
  notes/                 One markdown file per entry (Astro content
                         collection; schema in src/content.config.ts).
                         The folder decides the tab: scribbles/ = notes,
                         tomes/ = book reviews.
  content.config.ts      Frontmatter schema — build fails on invalid fields.
  scripts/
    sound.ts             playSound/toggleSound. Plain Audio(), no howler.
                         Enabled state persists: localStorage 'sound-enabled'.
    panels.ts            Open/close/toggle panels, z-order (global counter),
                         drag (pointer events, handle = .drag-handle,
                         clamped to top >= 0), Escape closes topmost,
                         spawn position kept on screen, focus moves in on open
                         and back on close, aria-expanded sync. Mobile modal:
                         body scroll lock + <main> inert.
    inventory.ts         Cells hold real links (keyboard works natively).
                         Desktop: click -> open link. Mobile: tap ->
                         tooltip (clamped to screen), double-tap -> link.
    faq.ts               Accordion, one open at a time.
    notes.ts             List <-> detail visibility swaps (views are all
                         pre-rendered static HTML).
    widgets.ts           Theme toggle, sound toggle, mobile controls drawer,
                         icon hovers and their sounds, eye follows
                         cursor, loading-screen animation.
  styles/global.css      Tailwind v4 import, @font-face (AtlantisText,
                         4 weights), color tokens (@theme), dark palette
                         (.alternate-colors), sprite animations (crow, chest,
                         eye), popUp/popDown keyframes, custom scrollbars.
scripts/make-sprites.py  Draws the sprite sheets (grimoire, lantern, speaker,
                         d20) into public/. Rerun after editing it.
scripts/make-paladin.py  Draws the armoured portrait and the helmet.
scripts/make-map.py      Draws the quest map and its pins.
scripts/make-sounds.py   Synthesises the helmet, dice and beak sounds.
scripts/make-icons.py    Draws the button and tab icons.
scripts/make-app-icon.py  Draws the home-screen icon and the browser tab icon.
scripts/make-projects.py  Draws the pictures in the project pages.
scripts/make-social.py   Draws the LinkedIn and GitHub icons.
scripts/level-sounds.py  Sets the loudness of every sound file. Run it after
                         make-sounds.py or after adding a sound.
scripts/fonts/           The original .ttf fonts (the site serves .woff2).
public/                  Static assets served at / (images, sounds/, fonts/)
.github/workflows/deploy.yml  Push to main -> build -> GitHub Pages
```

## Conventions & mechanics

- **Data attributes drive behavior.** Markup declares intent
  (`data-panel-toggle="faq"`, `data-sound="click1"`, `data-chest`,
  `data-note-open="2"`); scripts query and wire them on load. No IDs are
  used for behavior except `#loading-screen`.
- **Panels**: `Panel.astro` wraps content in a hidden `[data-panel]` div.
  Opening removes `hidden`, plays the `popUp` CSS animation, places the
  desktop popup at its `pos` spawn point (default/left/middle/right as
  viewport fractions) and raises it (z-index counter starts at 50).
  Closing plays `popDown` then re-hides after 150 ms.
- **Theme**: dark mode = `alternate-colors` class on `<html>`, which
  redefines the Tailwind color tokens. Persisted as localStorage
  `theme: 'dark' | 'light'`; restored by an inline script in `<head>`
  before first paint (no flash).
- **Loading screen is a joke.** The site is fully loaded behind it. Shown on
  every page load: over 2.2 s a stained-glass rose window lights up on a 96px
  canvas (`rosewindow.ts`) and the codex opens, then a ring of
  light opens from it onto the page, in pixels (`reveal.ts`; keep it a ring, a
  full bright screen is a flashbang). Any click or key
  skips it. Knobs: `DURATION`/`REVEAL` in `initLoadingScreen`
  (`src/scripts/widgets.ts`). Under
  `prefers-reduced-motion` (many iPhones) it stays, but calm: no dust, no
  bobbing codex, and it crumbles into golden pixels in place (`crumble`)
  instead of the ring. That setting also stills
  the other animations (`global.css`).
  Browsers mute a page until its first click, so a first visit starts with an
  invitation to turn sound on (`welcomed` in localStorage; `?welcome` shows it
  again). Its click unlocks `loading` and `hallelujah`. On later visits with
  sound on, a browser that blocked `loading` gets a "Press to enter" at 100%, and
  that press plays `hallelujah`. With sound off the page opens by itself.
- **Stat rolls**: `data-roll="WIS"` buttons roll a d20 + D&D modifier against
  DC 10 (`roll.ts`); natural 20 and 1 always win. One shared `RollCard`. The
  die is rigged to land on unseen jokes until all 4 of a stat are found
  (`rollDie`, resets on reload), then it is fair.
- **Icons on touch screens**: nothing hovers, so `initIdleIcons` (`widgets.ts`)
  gives visible icons `.play` in turns. A new animated icon needs a `.play`
  selector of its own, and an entry in that function's list.
- **Theme of the copy**: a paladin. Monsters, curses and demons are things to
  fight or find, never to serve: no pacts, patrons, rituals or summoning.
- **Portrait** (`Profile.astro`, `helmet.ts`): `scripts/make-paladin.py` draws
  the armour over `joao.webp` and the helmet sheet (worn / empty). The helmet is
  a button: drag it off or click it; `REST` is where it lands under the arm.
  It bounces off the frame on the clangs of `helmet_drop.wav`: `BEATS` must match
  in `helmet.ts` and `scripts/make-sounds.py`.
  The script holds five designs; `CHOSEN` picks one (then re-run `make-og.py`).
  The plumed ones need about 80px of room above the portrait on phones.
- **Quest map** (Projects.astro, MAP tab): `places.json` holds the stops, oldest
  first. Experience, education and projects join them with a `place` id.
  Pins, places and quests link to each other (`questlog.ts`). From 1200px wide
  the map sits beside the tabs (`.quest-side`); below that it is a tab. For a
  new stop, add a 16x16 pin to `PINS` in `scripts/make-map.py` and re-run it.
  Easter eggs are in `secrets.json` (box = x, y, w, h on the map grid), their
  scenes in global.css (`.secret`), their logic in `secrets.ts`.
- **Windows** (`Panel.astro`): a column, so content fills what the header leaves.
  Use `h-full` inside; no extra bottom padding to dodge clipping.
- **Button icons** (`Icon.astro`): 16x16 drawings in `scripts/make-icons.py`; the
  name list in the component must keep the same order.
- **Recorded sounds**, trimmed. CC0: `page_turn.wav` is `book_flip.8` from
  StarNinjas' "10 Book Page Flips" (OpenGameArt); `zipper.wav` is Kenney's
  `handleSmallLeather` (RPG Audio) followed by BigSoundBank's zip no. 1864.
  `loading.mp3` is cut from isaiah658's "Heavenly Loop" (OpenGameArt, CC0).
  `hallelujah.mp3` is the orchestra's opening of Handel's Hallelujah by the MIT
  Concert Choir (Wikimedia Commons), CC BY-SA 2.0: the credit in `Faq.astro` is
  required, and the clip keeps that licence.
- **Icon hovers** (`initHoverIcons`): a mouse adds `.play`, never `:hover`, so
  each move finishes before the next one starts. Its `HOVERS` list also holds
  the sound each icon makes and when.
- **Vim keys** (`vim.ts`): h/j/k/l move focus to the nearest control in the top
  window or page, else scroll; `:` opens `VimBar`. `:set novim` is remembered
  in localStorage `vim-keys`. New ex commands go in `run()`.
- **Mobile vs desktop are separate markup trees** (Tailwind `md:` show/hide),
  same as the original React version. When changing main-page content,
  remember to update both the mobile and the desktop block in `[...path].astro`.
- **Tooltips** (inventory desktop) are pure CSS `group-hover` /
  `group-focus` / `group-has-[:focus-visible]` — no JS.
- **Border scale is 3 tiers**: `border-16` outer frames (main card, desktop
  popups), `border-6` interactive chunks (buttons, list items, inventory
  grid, header dividers), `border-4` details (tooltips, thumbnails, small
  controls). Don't introduce other widths.
- **Border color**: `darker_secondary` for window frames and header dividers
  only; everything inside a window uses `secondary`.
- **Shared styles** in `global.css`: `.tab`/`.tab-bar` (scripts only flip
  `aria-selected`), `.link` (wavy on hover), and one global focus ring.
  Buttons and clickable cards: `bg-darker_primary`, `hover:bg-lighter_button`.
  No blurred shadows, no rounded corners.
- **Near-black logos** need an entry in the dark-theme `invert` list in
  `global.css`, or they vanish on dark cells.
- **Title shadows**: hard pixel offsets only (`text-shadow: NpxNpx 0 var(--color-…)`,
  no blur), 4px main title / 3px subtitles / 2px small headings. Only on
  backgrounds lighter than the text (skip the darker_primary header bars).
- **Search engines and AI tools**: `src/data/person.ts` holds the plain facts,
  used by the title, description and JSON-LD in `Layout.astro` and by
  `/llms.txt`. `/sitemap.xml` is built too; `public/robots.txt` points to it.
  Only the page title is an `<h1>`.
- **Every view has an address** (`src/data/pages.ts`): windows, quest tabs, map
  places and notes. Each is built as the same page with its own title and
  description; `links.ts` opens the right window and follows the visitor. A new
  note or place gets its page by itself; a new window needs an entry there and a
  `path` on its `Panel`. Back undoes opening, never tab changes. Escape fires a
  cancelable `back` on the window first, which `notes.ts` uses to leave a note.
- **Windows open ready**: their images load with the page (no `loading="lazy"`)
  and `initPreload` fetches the ones only CSS uses.
- **No layout shift**: inline styles name `AtlantisText, AtlantisFallback`. The
  second is a system font sized like the first (`global.css`), so late fonts
  move nothing. Keep both names, and give images a size.
- Fonts self-hosted in `public/fonts/`, preloaded in `Layout.astro`,
  `font-display: swap`.

## History / gotchas

- The old Next.js version lives in git history before the `astro-rewrite`
  merge (last Next commit: `a95dd23`). Old `page.tsx` was the orchestrator
  if you ever need to compare behavior.
- The old `next.config.ts` set `basePath: '/portfolio'` in prod, which was
  wrong for a `*.github.io` user-site repo. Astro config uses site root.
- GitHub Pages must be set to deploy from **GitHub Actions** (repo Settings
  → Pages → Source), not from a branch — the old `gh-pages` npm flow is gone.
- `react`/`next` era content references were updated to past tense
  (inventory tooltips for React/Next.js, FAQ tech list, Web Portfolio
  project description).
