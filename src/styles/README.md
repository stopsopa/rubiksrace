# Styles of the tiles

Short reference kept next to the code. The full guide, with the workflow and the checklist: [PLUGIN_LIKE_STYLES.md](../../PLUGIN_LIKE_STYLES.md).
Why the performance rules exist: [PERFORMANCE.md](../../PERFORMANCE.md).

A style decides how a tile **looks**. The player picks one in the menu (tab "Settings", "Style of the tiles").
Each style is one directory here. Its name is the name on the list in the menu (`lego-bricks` is shown as "Lego bricks").

```
src/styles/
  list.ts            names of the directories (the browser can't list them), the first one is the default
  types.ts           the contract: what a style can export
  loader.ts          loads a style when the player picks it (nothing is loaded for styles nobody picked)
  list.test.ts       checks the rules from this file
  react.ts           helpers for reactions to a move (moved()): play(), overlay()

  ceramic/           one style = one directory
    style.css          required: the look
    index.ts           required: export default of TileStyle (can be "{}" when css is enough)
    ...                anything else the style needs (ceramic has texture.ts)
```

To add a style: make the directory with the two files and add its name to `list.ts`. Nothing else in the game changes.

## What belongs to whom

Every tile is two elements:

```html
<div data-color="RED" style="transform: translate(...)">
  <!-- the TILE: belongs to the game -->
  <div class="face"></div>
  <!-- the FACE: belongs to the style -->
</div>
```

**The game owns the tile**: where it is, how it slides (duration and easing picked by the player), its size, and the trick
which keeps the moves smooth (each tile is drawn once on its own layer, then only the finished picture slides).

**The style owns the face**, and everything inside it. The face fills the whole tile.
Without any style it is a plain rounded square in the colour of the tile.

A style never touches the tile itself: no `transform`, `transition`, `will-change`, `position`, `left`, `top`,
`width`, `height`, `margin` on it. Otherwise the tile lands in a wrong place or the game gets slow again.

## style.css

Every selector has to start with `.rubiks[data-style="<name of the directory>"]`, so the css works only when the style is picked:

```css
.rubiks[data-style="candy"] .face {
  background-color: var(--tile-color);
  border-radius: 30%;
}
/* one colour */
.rubiks[data-style="candy"] [data-color="WHITE"] .face { ... }
/* tiles of the pattern (the small grid) or of the boards only */
.rubiks[data-style="candy"] > div.mid .face { ... }
```

What the game gives (css variables, readable on the face):

| variable       | what                                                                                                                                                     |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `--tile-color` | colour of the tile. A style can set its own shades: `[data-color="RED"] { --tile-color: ... }`                                                           |
| `--tile-size`  | side of the tile in px (tiles of the pattern are smaller than tiles of the boards)                                                                       |
| `--tile-gap`   | gap between tiles in px, the default radius of the corners                                                                                               |
| `--tile-glow`  | a style can **set** it, on the tile (`[data-color] { --tile-glow: ... }`): colour of the soft light a tile gets under the mouse. Default: `--tile-color` |

Tiles have very different sizes (from about 30px on a phone with the 9 × 9 board to 300px on a big screen):
use `%`, `var(--tile-size)` and `calc()` for everything, not fixed px (1px lines are fine).

### The colours have to stay obvious

The game is about recognising six colours at a glance: red, green, blue, white, yellow, orange.
Whatever the style does, a player has to tell them apart immediately, also the pairs which are close:
**yellow / orange / white** and **red / orange**. A style which makes the board pretty but harder to read is a bad style.

## index.ts

```ts
import type { TileStyle } from "../types.ts";

const style: TileStyle = {
  // once, when the style is picked. Optional return: function undoing it when another style is picked
  mount(root) {},
  // for every tile: the face is fresh and empty. Random css variables, child elements...
  decorate(face, { color, board, rows }) {},
  // a tile just started sliding to another cell: short reaction of the face which ends by itself
  moved(face, { dx, dy }) {},
};

export default style;
```

All three are optional, details in `types.ts`. For `moved()` use the helpers from `react.ts` (`play()`, `overlay()`):
they respect "reduce motion", never stack animations and leave the face as it was. Import with the `.ts` extension, like everywhere in `src/`.
`ceramic/index.ts` is a full example (random look of each tile, a bitmap made once in `mount()`).

## Performance rules

The moves are smooth because a tile is drawn **once** and then only slides. A style keeps it that way when:

- **Nothing on the face changes while the tile rests.** No animation running forever (`infinite`), no timers,
  no `requestAnimationFrame`. A board has up to 80 tiles, two boards are on the screen.
- **Reactions to a move are short and use only `transform` and `opacity`** of the face or its children
  (`face.animate([...], { duration: 300 })`). Those are the two things the browser animates without drawing anything again.
- **No `backdrop-filter`** (it is recalculated on every frame for every tile), no `filter` which changes in time.
  A static `filter`, `mask`, gradients, shadows, svg as `background-image` are fine: they are drawn once.
- **Few elements.** Up to about 10 children per face. Prefer gradients, shadows and `::before` / `::after` over elements.
- **Heavy pictures are made once** in `mount()` (see `ceramic/texture.ts`), not for each tile.
- **Respect "reduce motion"**: wrap reactions in `@media (prefers-reduced-motion: no-preference)` in css,
  or check `window.matchMedia("(prefers-reduced-motion: reduce)").matches` in `moved()`.

`list.test.ts` checks what can be checked automatically (selectors, forbidden properties): `/bin/bash test.sh src/styles/list.test.ts`

To see a style in a real browser, with checks and pictures: `pnpm run tiles:check <name>` (pictures land in `var/tiles-check/`).
