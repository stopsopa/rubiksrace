# How to implement a new style of the tiles

Instructions for an AI assistant (or a person) adding or changing a **style of the tiles**: a theme deciding how the tiles
look (ceramic, glass, slime...). Follow it top to bottom. It is written so that you need to read nothing else first.

Related: [PERFORMANCE.md](PERFORMANCE.md) explains **why** the rules about speed exist.
[src/styles/README.md](src/styles/README.md) is the short version of this file, kept next to the code.

## 1. The model in one minute

- The game shows boards of coloured tiles. The player slides tiles; a tile is identified **only by its colour**:
  red, green, blue, white, yellow, orange.
- A style is a plugin: **one directory** `src/styles/<name>/`. The player picks it in the menu
  (Settings -> "Style of the tiles"). The name of the directory is the name on that list (`lego-bricks` -> "Lego bricks").
- Nothing is bundled. Files are loaded by the browser as they are; `*.ts` is transpiled to `*.js` next to it by `tsc`.
  A style is loaded only when picked (`src/styles/loader.ts`).
- Every tile is **two elements**:

  ```html
  <div data-color="RED" style="transform: translate(...)">
    <!-- the TILE: belongs to the game. Hands off. -->
    <div class="face"></div>
    <!-- the FACE: belongs to the style. Yours. -->
  </div>
  ```

  The game owns the tile: its place, its slide, its size, and the tricks which make moves fast.
  The style owns the face and everything inside it. That border is the whole design. Do not cross it.

## 2. Files

```
src/styles/
  list.ts          names of the directories, the first is the default. ADD YOUR NAME HERE.
  types.ts         the contract (TileStyle). Read it, do not change it.
  loader.ts        loading of a style. Do not change it.
  list.test.ts     automatic check of the rules below
  react.ts         helpers for reactions to a move: play(), overlay(). Use them in moved().
  <name>/
    style.css      REQUIRED. The look.
    index.ts       REQUIRED. "export default" of a TileStyle. Can be an empty object.
    *.ts           optional helpers of this style only
```

A new style = a new directory with the two files + one line in `list.ts`. **Change nothing else**: not `Rubiks.css`,
not `Matrix.ts`, not `Rubiks.ts`, not another style. If the style seems to need a change there, the contract is missing
something: stop and say what, do not work around it.

Complete example to copy from: `src/styles/ceramic/` (random look per tile, a picture made once in `mount()`).
Smallest possible example: `src/styles/plain/`.

## 3. style.css

**Every selector starts with `.rubiks[data-style="<name>"]`** and reaches for `.face` (or its children / `::before` / `::after`):

```css
.rubiks[data-style="candy"] .face { ... }
.rubiks[data-style="candy"] .face::after { ... }
/* one colour */
.rubiks[data-style="candy"] [data-color="WHITE"] .face { ... }
/* only the pattern (small grid in the middle) / only the boards */
.rubiks[data-style="candy"] > div.mid .face { ... }
.rubiks[data-style="candy"] > div.top .face,
.rubiks[data-style="candy"] > div.bot .face { ... }
```

Given by the game, readable on the face:

| variable       | what                                                                                                                                                     |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `--tile-color` | colour of the tile. Own shades: `.rubiks[data-style="x"] [data-color="RED"] { --tile-color: ... }`                                                       |
| `--tile-size`  | side of the tile in px                                                                                                                                   |
| `--tile-gap`   | gap between tiles in px (the default radius of the corners of the face)                                                                                  |
| `--tile-glow`  | a style can **set** it, on the tile (`[data-color] { --tile-glow: ... }`): colour of the soft light a tile gets under the mouse. Default: `--tile-color` |

Defaults of the face (from `src/libs/Rubiks.css`): `position: absolute; inset: 0; border-radius: var(--tile-gap); background-color: var(--tile-color)`.

**Sizes.** A tile is from about 30px (phone, 9 x 9 board) to about 300px (big screen, 5 x 5). Use `%`, `var(--tile-size)`
and `calc()`. No fixed px except 1px lines. Check the smallest size: details which look good at 150px become noise at 30px.

## 4. index.ts

```ts
import type { TileStyle } from "../types.ts";

const style: TileStyle = {
  // once, when the style is picked (its css is already loaded). root = the .rubiks element.
  // Optional return: a function which undoes it, called when another style is picked.
  mount(root) {},

  // for every tile. The face is always a fresh empty element: no children, no inline styles.
  // Put here what differs between tiles: random css variables, a few child elements.
  decorate(face, { color, board, rows }) {},

  // a tile just started to slide to another cell (dx, dy in cells). The slide is done by the game.
  // Optional short reaction of the face which ends by itself (jiggle, flash).
  moved(face, { dx, dy }) {},
};

export default style;
```

All three are optional; `export default {}` typed as `TileStyle` is a valid style. Notes:

- Imports use the `.ts` extension (`"../types.ts"`). The compiler rewrites them to `.js`.
- TypeScript is strict here: `noUncheckedIndexedAccess`, `noUnusedLocals`, `noUnusedParameters`, `erasableSyntaxOnly`
  (no `enum`, no parameter properties). An element of an array can be `undefined`: handle it.
- Use `Math.random()` in `decorate()` for variety. Every call gets a new face, so a tile looks different after a shuffle.
- An exception thrown by a style is caught and logged; the tile is then simply plain. Do not rely on that.

## 5. Rules

### The colours must stay obvious (the most important rule)

The game is recognising six colours at a glance. After your style, a player must still tell them apart **instantly**,
on the smallest tiles too. The dangerous pairs: **yellow / orange / white** and **red / orange**.
The colour has to cover most of the tile. A beautiful style which makes the board harder to read is a failed style.

### Speed (why: [PERFORMANCE.md](PERFORMANCE.md))

A tile is drawn once and then only slides. Keep it that way:

| Do                                                                                      | Don't                                                                      |
| --------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| style `.face` and what is inside it                                                     | set `transform`, `transition`, `will-change`, `position`, size on the tile |
| static gradients, shadows, `mask`, `clip-path`, static `filter`, svg `background-image` | `backdrop-filter` (recalculated every frame for every tile)                |
| in `moved()`: `face.animate(...)` of `transform` / `opacity`, up to about 0.5s          | animations which never end, timers, `requestAnimationFrame`                |
| `::before` / `::after` and backgrounds for details                                      | more than about 10 child elements per face                                 |
| make a heavy picture once in `mount()` (see `ceramic/texture.ts`)                       | generate something heavy for each tile                                     |
| respect "reduce motion" (below)                                                         | move things for players who asked the system not to                        |

Reduce motion: in css wrap reactions in `@media (prefers-reduced-motion: no-preference) { ... }`, in `moved()` return early
when `window.matchMedia("(prefers-reduced-motion: reduce)").matches`.

A second `moved()` can arrive while the reaction to the first still runs: cancel the previous animation, do not stack them.

**Use the helpers from `src/styles/react.ts`, they do all of the above for you:**

```ts
import { overlay, play } from "../react.ts";

// animate the face itself (transform / opacity only)
style.moved = (face) => {
  play(face, [{ transform: "scale(1)" }, { transform: "scale(0.94)" }, { transform: "scale(1)" }], 200);
};

// or something drawn above the face: overlay() gives an element covering the face (clipped to its shape),
// invisible at rest. Give it a look in style.css (`.rubiks[data-style="x"] .fx > i { ... }`) and animate it
style.moved = (face) => {
  play(overlay(face), [{ opacity: 0 }, { opacity: 1 }, { opacity: 0 }], 400);
};
```

Every style except `plain` reacts to a move. Pick something which fits the material: glass and metal get a streak of light,
stone a heavy overshoot, paper a flutter, slime a jiggle. Small and short: it is felt, not watched.

### Other

- No text, logos or brand names on tiles.
- Comments in plain simple English saying what each layer of the look is, like in `ceramic/style.css`.
- The face keeps the size of the tile (a small rotation is fine, scaling it at rest is not).

## 6. Workflow

From the root of the project:

```sh
export NODE_OPTIONS=""

# 1. write src/styles/<name>/style.css and index.ts, add "<name>" to src/styles/list.ts

pnpm run transpile                 # index.ts -> index.js (a running dev.sh does it by itself)

pnpm run tiles:check <name>        # the style in a real browser: checks + pictures. Must print "ok"

# 2. LOOK at the pictures (var/tiles-check/). The check knows nothing about beauty or about the colours:
#      <name>-zoom.png    all six colours from close:  red orange yellow white green / blue red orange yellow white
#      <name>-small.png   the smallest tiles (9 x 9 board on a phone)
#      <name>.png         two boards and the pattern, as a player sees it
#    Change, transpile, check, look again. Usually it takes a few rounds.

./node_modules/.bin/prettier --config prettier.config.mts --write src/styles/<name>
pnpm run typecheck                 # must print no errors
/bin/bash test.sh src/styles/list.test.ts   # rules checked automatically: directories, selectors, forbidden css
```

`tiles:check` starts its own server on a free port and stops it afterwards. **Never start, stop or kill a server yourself,
and never touch the port of the developer's `dev.sh`** (`NODE_API_PORT` in `.env`).

What `tiles:check` verifies: the style loads without errors; the tile still has `will-change`, its transition and position;
the face has the size of the tile and at most 12 children; nothing animates forever; nothing animates 1.3s after a move;
a moved tile lands exactly in its cell.

## 7. Before saying "done"

- [ ] `pnpm run tiles:check <name>` prints `ok`
- [ ] you looked at all three pictures; the six colours are obvious in `-zoom` **and** in `-small`
- [ ] `pnpm run typecheck`, prettier and `list.test.ts` pass
- [ ] only files inside `src/styles/<name>/` and one line in `src/styles/list.ts` changed
- [ ] say honestly what does not look right yet. You cannot judge feel on a real device; the developer will

## 8. Changing an existing style

The same rules. Touch only that style's directory. To rename a style rename the directory, its name in `list.ts`,
and every `data-style="..."` in its css (the player's saved choice of the old name falls back to the default).
To remove one: delete the directory and its line in `list.ts`.
