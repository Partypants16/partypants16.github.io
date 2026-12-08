---
name: Parth's website
updated: 2026-12-04
tokens: tokens.css
format: DESIGN.md (Google Stitch layout, 9 sections)
---

# DESIGN.md: how the site looks

This file is for anyone changing the site, people and coding agents alike
(Claude Code, Codex). Read it before adding a page or styling anything.
`AGENTS.md` says how to build the site. This file says how it should **look**.

Every value named here lives in **`tokens.css`**, which every page loads
first. If a value you need isn't there, add it to `tokens.css` (and to this
file). Don't type it into a page's stylesheet.

## 1. Visual theme and atmosphere

Calm, plain and personal: a neutral grey page, white (or very dark grey)
cards with a hairline border and a soft shadow, and **one accent colour** that
the visitor picks in Settings (Blue by default). A dark top bar and footer
frame every page in both themes. Colour is for meaning, not decoration. Charts,
statuses and project tints carry it, while the chrome around them stays quiet.

Light and dark are equal citizens. Every colour has both, and the page
follows the visitor's choice in Settings → Theme (Light, Dark and eleven themed looks,
in a drop-down since 2026-12-08: there were too many for the old grid of buttons),
set on `<html data-theme="dark">` (light has no attribute). There's no Auto option
since 2026-12-05 (Parth): until a visitor picks, the site follows the device's
light or dark setting, and the row shows whichever is on screen.

**Themed looks ("skins", since 2026-12-05).** A themed look sits on top of light
or dark: `settings.js` sets `<html data-skin="…">` and, for a dark one,
`data-theme="dark"` too (the `SKINS` map says which). So the pages' light or
dark rules apply and a skin only changes the tokens (the bottom of
`tokens.css`). A page whose own palette would clash adds a
`:root[data-skin="…"] .its-class` override with its own tokens (the home map, the
Music charts and the Profile banner do). A picked accent colour still wins over a
skin's own accent. JavaScript that checks the theme should only ask "is it
dark?" (`data-theme === "dark"`). Adding a skin: its tokens in `tokens.css`, a
line in `SKINS`, an option in the Theme drop-down, its Hinglish line.

- **LOVELESS** (since 2026-12-04, on light): the whole site as an old hand-bound
  book, after the hand-bound LOVELESS book I made. Parchment pages, sepia ink,
  EB Garamond everywhere (a touch bigger), a wine-red accent with gilt lines,
  near-square corners and soft ink shadows. Since 2026-12-05 it also has the
  book's own art, faint, on every page: the black feather plate in the
  bottom-right corner and the scattered feathers drifting down near the top-left
  (engravings drawn in code for the book, shrunk into `wallpaper-files/loveless/`;
  they load only with this look).
- **Slytherin** (since 2026-12-05, on dark): a green and silver room under the
  lake. Dark stone, bottle-green cards, silver text and rules, an emerald accent,
  green light from above and a faint serpent in the corner, drawn in code. The
  name is only a label: no crest, logo, film art or quotes (this is a public
  site). Headings in Cinzel, the rest in EB Garamond. Project tints with no hue
  of their own turn green, and the LAN group emerald.
- **Cherry Blossom** (`blossom`, since 2026-12-05, on light): baby pink and white.
  White cards on a blush page, plum-brown ink, a blossom-pink accent, a
  cherry-wood top bar (it stays dark, because the top-bar buttons are drawn in
  white), soft round corners, rose-tinted shadows and a flowering branch drawn
  in code in the top corner. Headings in EB Garamond, the rest in the system
  font. Untinted project labels and the LAN group turn pink.
- **Hufflepuff** (since 2026-12-05, on light): yellow and black, warm and earthy.
  Honey parchment, cream cards, near-black ink, a black top bar with a bright
  yellow line, a deep honey accent, rounder corners and a leafy vine drawn in
  code. Cinzel headings and EB Garamond, like the other houses.
- **Ravenclaw** (since 2026-12-05, on dark): blue and bronze, a tower room at
  night. Night-blue stone, deep blue cards, bronze links and rules, a blue
  accent, a starry ceiling, and a crescent moon with a quill drawn in code.
- **Gryffindor** (since 2026-12-05, on dark): scarlet and gold by the fire. Deep
  red-brown stone, crimson cards, cream text, gold links and rules, a scarlet
  accent, a fireplace glow with embers drawn in code. Cinzel headings and EB
  Garamond, like Slytherin. A label only, like Slytherin.
- **Sketchbook** (`sketch`, since 2026-12-05, on light): a doodled school
  notebook. Ruled paper with a red margin, black-ink card outlines with offset
  ink shadows, wobbly corners (`--radius-md/lg/xl` are 8-value radii here, so
  never use them inside another `border-radius` list), a blue ballpoint accent,
  a highlighter selection, **Patrick Hand** (OFL) for everything, and a stick
  figure, star and arrow doodle drawn in code. A general doodle-diary look: no
  book's own font or characters.
- **Empire** (since 2026-12-05, on dark): black, red and blue. Black steel with
  cold-blue edges, a red accent, a red glowing line under the top bar, a
  starfield with a red and a blue glow, headings in spaced capitals. No logos,
  crests or helmets.
- **Liquid Glass** (`glass`, since 2026-12-06, on dark): frosted glass over soft
  colour. A deep navy page with four big colour glows (violet, cyan, pink, teal)
  drawn as fixed gradients; cards, the top bar and the settings panel are
  see-through dark glass (`--card-bg` and `--chrome-bg` are rgba here) blurred
  with `backdrop-filter` (`--glass-blur`), a thin bright rim on top, bigger
  rounding and soft depth shadows. An indigo accent with periwinkle links. The
  cards stay dark enough for AA text over the brightest glow; a device that asks
  for less see-through (`prefers-reduced-transparency`) gets solid cards. Only the
  common card classes are frosted (the list is in `tokens.css`); other surfaces
  are just see-through, which reads the same over the soft glows. The name is a
  label for the style only.
- **Claymorphism** (`clay`, since 2026-12-06, on light): soft, puffy, moulded
  clay. A pale lavender page with faint pink, mint and peach glows, near-white
  cards with big round corners, and double shadows (a soft drop shadow outside,
  a light rim and a gentle dent inside, all in the `--shadow-*` tokens, so they
  include `inset` parts here). A plum top bar rounded underneath, a violet
  accent, buttons that sink in when pressed, and a rounded system font where the
  device has one (`ui-rounded`; nothing is downloaded).
- **Materia** (`materia`, since 2026-12-08, on dark): the menus of a 1990s
  PlayStation RPG. A black page; every common card (the same list as Liquid
  Glass), the settings panel, the top bar and the footer are deep-blue windows
  shaded from four corners (`--mt-window`) with a silver bevelled frame (the
  bevel is in the `--shadow-*` tokens, so they include `inset` parts here, like
  Claymorphism). White text with a hard 2px black drop shadow, unsmoothed;
  **Pixelify Sans** (OFL, `wallpaper-files/fonts/`) for everything, which Parth
  asked for ("the full feel"). Cyan links, a silver line under the top bar, a
  pixel pointing hand (drawn in code) as the mouse pointer over anything
  clickable and beside the current page in the top bar (wider than 700px), and
  five faint glowing orbs in the bottom-right corner. The window colours and
  bevel follow materia-ui's MIT CSS (github.com/bruceblay/materia-ui); its exact
  game font (Reactor7, CC BY-NC-SA), sprites and names are deliberately not used.
  **Menu sounds** (since 2026-12-08, Parth's ask): `SiteSounds` in `settings.js`
  plays little blips made with Web Audio oscillators (no sound files, none of
  the game's own sounds, which materia-ui bundles as recordings): a tick on
  hover or keyboard focus of anything clickable, a two-note chirp on a click,
  a falling one on Escape or closing the settings panel, up/down chirps for
  switches, a sweep when the panel opens. Only in Materia; Settings → Menu
  sounds turns them off (`sounds` = `off` in localStorage). Silent until the
  visitor first clicks or presses a key (browser rule).
  **Window colour** (since 2026-12-08, Parth's ask): six presets in Settings,
  like an old RPG's Config menu: Classic blue (the default, no attribute), Mako
  green, Crimson, Amethyst, Midnight, Gold. `<html data-window="…">` (`window`
  in localStorage, `WINDOW_COLOURS` in `settings.js`); each preset in
  `tokens.css` swaps the four corners `--mt-win-*` and the surfaces under
  them (top bar, panel, chips, controls). Corners follow materia-ui's presets;
  Mako green and Gold are darker at the bright corner and have their own
  lighter secondary text and links, so text passes AA on all six (checked by
  hand: `contrast_check.py` only knows skins, not presets). Project eyebrows
  default to a light cyan in Materia (`projects.css`).
  **More of the suite** (since 2026-12-08, Parth: "as much of the suite as
  possible"): five **orb icons** (green, yellow, purple, blue, red), 16 × 16
  pixel art drawn by a script into `--mt-orb-*` (materia-ui's own orbs are
  sprites copied from the game, so not used). Orbs are the bullets of plain
  lists in `main` (`ul:not([class])`, colours in turn), start every
  `.pj-eyebrow`, sit in checkbox and radio sockets when picked (green tick,
  blue option), and hop in turn as the gateway spinner. Also: progress and
  chart bars as blue-to-silver health gauges (`.mt-progress-bar`,
  `.mu-bar-track`/`-fill`), `hr` as the silver window seam, cyan `th`/`dt`,
  `.fancy-button` as a small window, a grey-on-navy scrollbar, cyan sliders.
  **Background music** (since 2026-12-08, Parth's ask): `SiteMusic` in
  `settings.js` plays an original 16-bar menu tune written note by note (not
  materia-ui's track, which is the game's music). It's one of six theme tunes;
  see **Theme music** below.

**Theme music** (since 2026-12-08, Parth's ask). Six looks have their own
original loop, written note by note in `TRACKS` in `settings.js` (`SiteMusic`)
and played with instruments made from Web Audio oscillators (`INSTRUMENTS`; no
sound files, nothing copied from a game, film or book): **Materia** (chiptune
menu music), **LOVELESS** (a slow harp in D dorian, 6/8), **Cherry Blossom**
(koto-like plucks on the in scale, low open strings, wind chimes), **Ravenclaw**
(a music-box waltz in E minor over a low hum), **Liquid Glass** (slow pads, soft
electric piano, sub bass) and **Sketchbook** (a whistled tune, then a toy piano
playing it back over an oom-pah). Each is 16 bars; the second half changes the
texture. Volumes were evened out by measuring loudness in a browser. One setting
for all (`music` = `on`), **off by default**. The note button next to the gear
(`.music-toggle`) is on every page: on a theme without a tune (Light, Dark, the
other looks) it's faded, `aria-disabled`, titled "No music for this theme" and
does nothing, and Settings → Background music's options are disabled; the saved
"on" is kept, so the next theme with a tune plays. Switching themes switches the
tune; the next page picks up at the same bar of the same tune
(`music-step` = `theme:step` in sessionStorage); a hidden tab pauses it. A new
tune: a track in `TRACKS` and its name in the setting's hint (and Hinglish).
Empire was left without one on purpose: a slow minor brass march there would
read as copying a famous film theme.

The home map and the Music charts follow any skin's tokens with one rule each
(`:root[data-skin] .hd`, `:root[data-skin] .mu`); a skin only adds its dots and
wires.

## 2. Colour palette and roles

| Token | Light | Dark | Used for |
|---|---|---|---|
| `--bg` | `#f5f5f5` | `#121212` | The page behind everything |
| `--card-bg` | `#ffffff` | `#1e1e1e` | Cards, panels, list rows |
| `--card-border` | `#e5e5e5` | `#333333` | The 1px line round a card |
| `--divider` | `#dddddd` | `#333333` | Rules between sections |
| `--chip-bg` | `#f7f7f5` | `#262626` | Chips, tags, quiet fills inside a card |
| `--control-bg` / `--control-border` | `#fff` / `#cfcfcf` | `#1a1a1a` / `#444` | Inputs, selects, plain buttons |
| `--text` | `#222222` | `#e8e8e8` | Body text and headings |
| `--muted-text` | `#555555` | `#b0b0b0` | Notes, dates, captions |
| `--link` | `--accent` | `--accent-bright` | Links |
| `--tip-bg` / `--tip-text` | `#111` / `#fff` | `#2e2e2e` / `#f0efec` | Tooltips |
| `--chrome-bg` / `--chrome-text` | `#111` / `#fff` | same | Top bar and footer |
| `--status-up` / `--status-down` / `--status-unknown` / `--status-warn` | green / red / grey / amber | brighter in dark | Service dots, up/down numbers |

**Accent.** `--accent` (light pages), `--accent-bright` (dark pages),
`--accent-line` (the 3px line under the top bar), `--accent-soft` /
`--accent-soft-dark` (picked-option fills). Blue is the default in
`tokens.css`, and `settings.js` swaps in the visitor's choice (Teal, Purple,
Pink, Red, Orange, Green). Anything "interactive and on" uses the accent:
links, the primary button, a picked tab, a live wire on the home map. Never
hard-code a blue.

**Data colours** are the one thing a page may add itself, always with its
own prefix and always with light and dark values:
- `--mu-s1…s8`: the Music page's 8 chart series (a checked palette, same order in both themes)
- `--st-*`: the watch statuses on the franchise trackers
- `--ev-*`: the event types on a project's timeline
- `--pj-tint`: a project's own hue
- `--series-*`: the Usage page's people

Colour is never the only clue. A status also has a word or an icon.

## 3. Typography

One family for the whole site: **`--font-sans`**, the system UI font
(Segoe UI on Windows, San Francisco on Apple, Roboto on Android). Nothing to
download, and it looks native on every device. **`--font-mono`** for code,
IDs and file names. **`--font-serif`** (EB Garamond) is for the Wallpaper
page's LOVELESS plates. The LOVELESS and Slytherin themes make it the font for
everything by setting `--font-sans` to it. **`--font-display`** is for headings
(`h1`–`h3`): the same as `--font-sans` except in Cherry Blossom (EB Garamond) and
the four houses, where it's **Cinzel** 600 (carved Roman capitals; OFL, cut down to Latin in
`wallpaper-files/fonts/`). Sketchbook sets `--font-sans` to **Patrick Hand**
(handwriting, OFL, the same folder), and Materia to **Pixelify Sans** (pixel
letters, OFL, the same folder; headings in its bold).

Sizes come from one scale (rem, so they follow the browser's text size):

| Token | Size | For |
|---|---|---|
| `--fs-2xs` | .72rem | Tiny labels, badges |
| `--fs-xs` | .78rem | Meta lines, chart labels |
| `--fs-sm` | .86rem | Secondary text, chips, buttons |
| `--fs-ui` | .92rem | Dense UI text, panel rows |
| `--fs-base` | 1rem | Body text |
| `--fs-lg` | 1.15rem | Card titles, intros |
| `--fs-xl` | 1.35rem | Sub-headings |
| `--fs-2xl` | 1.6rem | Section headings |
| `--fs-3xl` | 2rem | Page titles on phones, big numbers |
| `--fs-4xl` | 2.5rem | Page titles |
| `--fs-5xl` | 2.8rem | Hero titles (store pages, the home map's centre) |

Body line height 1.6 and headings 1.2. Weights: 400 body, 600 buttons and
links that act like buttons, 700 headings and labels. Small all-caps labels
(badges, group heads) use `letter-spacing: .03–.08em`.

## 4. Component styles

- **Top bar** (`<header><nav>`, the same HTML on every page): `--chrome-bg`,
  white text, PS logo (opens Profile), links Home · News · Games · Media ·
  Projects · Home Lab (News since 2026-12-06, home Wi-Fi only), then the language, search and settings buttons that
  `topbar.js` / `settings.js` add. 3px `--accent-line` underneath. The page
  you're on has `aria-current="page"` (underlined). Change it on every page
  at once, plus the 8 box templates in `tools/claude-timeline/page/`.
  It stays at the top while the page scrolls (sticky, in `tokens.css`; the
  Wallpaper page's fading bar is the exception). Anything else that sticks
  to the top uses `top: calc(var(--topbar-h, 0px) + …)`: `topbar.js` keeps
  `--topbar-h` at the bar's height.
- **Link previews** (since 2026-12-06): every page's `<head>` has a block of
  share tags (title, description, `images/share.png`) between two markers,
  written by `python tools/build_share_tags.py` from the page's own `<title>`
  and description. Run it after adding a page or changing either; `--check`
  lists pages that are out of date. Never edit the block by hand.
- **What's new** (since 2026-12-06): a card beside (or under) the home map
  listing the latest 8 changes, merged newest first by `whats-new.js`:
  this site's visitor-facing commits, read from GitHub at runtime (cached
  30 min in localStorage `whats-new`), and since 2026-12-08 every other
  project's lines from `data/whats-new.json`. That file is built by
  `python tools/build_whats_new.py` (and the pre-commit hook) from the session
  logs' opt-in `visitors:` frontmatter lines; never edit it by hand. A session
  line hides that day's commits with the same label, and only the newest
  commit per label per day shows. Allow/deny lists and label → page links are
  at the top of `whats-new.js`. To give a commit a friendlier line, add a line
  `Visitors: <text>` to its message body; `Visitors: skip` hides it.
- **Footer** (since 2026-12-06): `--chrome-bg`, 3px `--accent-line` on top.
  `topbar.js` fills every page's `<footer>`: link groups (`FOOTER_GROUPS`:
  add a new page there as well as in the launcher's `ENTRIES`), Parth
  elsewhere, "Page updated" (the file's own date) and Back to top. A page
  only needs an empty `<footer></footer>`.
- **Skip link** (since 2026-12-06): `topbar.js` adds "Skip to content" as the
  first thing Tab reaches; it jumps to `<main>` (or what follows the top bar).
- **Install as an app** (since 2026-12-06): `manifest.webmanifest`, icons in
  `images/icons/` (drawn by `tools/build_share_tags.py`, which also puts the
  manifest and icon tags in every page) and `sw.js`, a network-first service
  worker that keeps visited pages for offline use only. Change its `CACHE`
  name to drop every saved copy.
- **Contrast** (since 2026-12-06): `python tools/contrast_check.py` checks
  text against its background in every theme and skin (and every accent from
  Settings) for WCAG AA 4.5:1. Run it after adding or changing a skin.
- **Card**: `--card-bg`, `1px solid var(--card-border)`, `--radius-md`,
  `--shadow-md`. A card that is a link lifts on hover: `translateY(-3px…-5px)`
  and `--shadow-lg`. Big feature cards (store pages, the music hero) may use
  `--radius-lg`.
- **List row** (a movie, a session): a card with `--shadow-sm` and less padding.
- **Button, primary**: `--accent` background, white text, `--radius-sm`,
  weight 600. **Plain**: `--control-bg`, `1px solid var(--control-border)`,
  `--radius-sm`. **Round/icon**: `--radius-pill`.
- **Pill / chip / badge**: `--radius-pill`. Chips are `--chip-bg` and
  `--text`. Status badges are a solid colour with white text, all caps, `--fs-2xs`.
- **Tabs** (the Projects tabs, the Memory switch): a row of pills in a `<nav>`
  and the picked one in the accent. They scroll sideways on a phone.
- **Inputs**: `--control-bg`, `--control-border`, `--radius-sm`, focus ring in
  the accent.
- **Back link**: `--link`, weight 600, no underline until hover.
- **Tooltip**: `--tip-bg` / `--tip-text`, `--radius-sm`, `--fs-xs`.
- **Settings panel**: slides in from the right, `--card-bg`, built by `settings.js`.

## 5. Layout principles

- Reading pages: content max `--text-width` (900px), centred, `3rem 1.5rem` padding.
- Card grids: max `--page-width` (1200px), `repeat(auto-fit, minmax(…, 1fr))`, gap 20px.
- Page intro: a centred `h1` (`--fs-4xl`) with a muted lead line under it (max ~560px).
- Space with the `--space-*` steps (4, 8, 12, 16, 24, 32, 48, 64px) in new work.
- The footer sits at the bottom on short pages (`body` is a column flexbox, and `main` gets `flex: 1`).

## 6. Depth and elevation

Three shadows only. `--shadow-sm` (rows, small tiles), `--shadow-md`
(cards) and `--shadow-lg` (hover lift, open panels, a dragged node). Dark
mode has its own, deeper versions in `tokens.css`, so never write
`rgba(0,0,0,…)` shadows in a page. The dark theme also leans on the border,
because shadows show less on dark.

Rounding: `--radius-xs` 4px (tags, bars, code), `--radius-sm` 8px (buttons,
inputs), `--radius-md` 12px (cards), `--radius-lg` 18px (feature cards,
panels), `--radius-xl` 24px (hero blocks), `--radius-pill`. Chart marks
(2–3px bar ends) are data, not chrome, and may keep their own.

## 7. Do's and don'ts

**Do**
- Load `tokens.css` first on every page (and in `SHARED` in the box build).
- Use the tokens for every colour, size, rounding and shadow.
- Give every colour a dark-mode value, and test both themes and a phone width.
- Use the accent for "interactive / on", and keep everything else neutral.
- Put new visible text's Hinglish line in `hinglish.js` (see `AGENTS.md`).

**Don't**
- Don't redefine `--bg`, `--text`, `--card-bg` and the like in a page stylesheet.
- Don't add a new font, a one-off rounding or a hand-written shadow.
- Don't hard-code `#1464c0` or any other accent. Use `var(--accent)`.
- Don't copy another brand's look (this is a public site).
- Don't use Astryx or another component kit here. The React pages use the site's own classes.

**Pages with their own personality, on purpose.** These keep their look
but still use the tokens for text, surfaces and shadows:
- **Home** (`index.html`, `home-diagram.css`): an n8n-style canvas with a dot grid (`--hd-*` canvas colours).
- **Pixel effects** (`pixelfx.css` on 404, Games and the project page): retro flourishes.
- **Wallpaper** (`wallpaper.css`): full-screen scenes and the Garamond plates.
- **The games in `play/`**: their own builds, not part of this system.
- **Vibe Testing Zone projects** (`vibe-testing-zone/ProjectTutuBee/`): experiments.

## 8. Responsive behaviour

- Breakpoints: **900px** (tablet: smaller hero, fewer columns) and **600px**
  (phone: the top bar is two rows, logo and buttons then links, page titles drop to `--fs-3xl`, card grids go
  to one column).
- Tap targets are at least 44px.
- The top bar's small-screen rule is at the end of `settings.css` (it fits 6
  links; a 7th needs it re-tuned). A `<nav>` other than the top bar must undo
  `movies.css`'s phone rules for `nav`.
- Rows of tabs or chips scroll sideways on a phone. They don't wrap into a wall.
- Motion follows Settings → Transitions and the system's reduce-motion setting (`motion.css`).

## 9. Agent prompt guide

When asked to build or restyle something on this site:

1. Read this file and `tokens.css`. Copy the card, button and intro patterns
   from an existing page (`movies.css` for the base and `projects.css` for
   cards) instead of inventing new ones.
2. Use `var(--…)` for every colour, font, size, rounding and shadow. If you
   type a hex colour, `px` rounding or `box-shadow` values, stop and use a token.
3. New page: copy the `<head>` of `movies.html` (tokens, movies, settings and
   motion stylesheets; `hinglish.js`, `i18n.js`, `settings.js` and `motion.js`
   scripts; `topbar.js` deferred) and its top bar. Add the page to
   `ENTRIES` in `topbar.js`.
4. Check light, dark and a 390px-wide phone before committing.
5. `python tools/design_check.py` lists anything outside the tokens. The
   pre-commit hook runs it as a warning.

Example request: "Add a card grid for my 3D prints: cards like the Projects
showcase, accent-coloured 'View' button, follow DESIGN.md."
