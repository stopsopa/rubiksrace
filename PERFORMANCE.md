# Performance: how the game stays smooth

Why moves are fast, what each trick is, where it lives in the code, and what breaks it.
Read this before changing anything about how tiles are drawn or moved.

All numbers below were measured in Chrome on a Mac with the CPU slowed down 4 times, two players, whole-row moves.
They were **not** measured on an iPad. Treat them as proportions ("10 times less"), not as absolute values.

## The one idea behind everything

> Draw a thing once. After that only **slide the finished picture**.

A browser does up to four jobs to show a frame: recalculate **styles**, **lay out** elements, **paint** them, and
**composite** the painted pictures (layers) on the screen. Only the last one is cheap: it is done by the graphics card
and does not need the page's main thread. Everything below is a way to make a move cost only compositing.

## The tricks

### 1. Tiles move with `transform`, never with `left` / `top`

- **Where:** `Matrix.ts` `updateTopLeft()` sets `transform: translate(x, y)` inline on each tile. `Rubiks.css`, section "tiles".
- **Why:** changing `left` / `top` makes the browser lay out and repaint the moving tile on **every frame** of the move.
  A change of `transform` is animated by the compositor alone: no layout, no paint.
- **Measured:** layout during a move went from 5 - 9ms per move to 0.
- **Breaks it:** positioning a tile with `left`, `top`, `margin`, or animating its `width` / `height`.

### 2. Every tile is on its own layer

- **Where:** `will-change: transform` on the tile in `Rubiks.css`, section "tiles".
- **Why:** with its own layer a tile is painted once into a picture kept by the graphics card. Its look (texture, mask,
  shadows of the picked style) then costs nothing during a move, however expensive it was to paint.
- **Measured:** raster work per move on the 9 x 9 board went from 74.6ms to 7.9ms, dropped frames from 14 to 0.
  Trick 1 **without** this one was worse than the original (31 slow frames): the two only work together.
- **Also for tiles of the pattern**, which never move. Measured: without own layers the graphics card draws them again
  on every frame of every move on the boards (3 times more of its work per move).
- **Price:** one picture per tile in the memory of the graphics card (about 16MB for two boards on a tablet, estimated, not measured).
- **Breaks it:** removing `will-change`, or a style changing anything on the tile element itself.

### 3. The tile and its look are two elements

- **Where:** `Matrix.ts` `decorate()`: `<div data-color="RED">` (the tile, owned by the game) `> <div class="face">` (the look, owned by the style).
- **Why:** styles can do anything to the face without being able to break tricks 1 and 2, which live on the tile.
  The tile itself paints nothing, which also made the start and the end of a move cheaper
  (main-thread work per move on 9 x 9: about 45ms -> 31ms).
- **Breaks it:** a style selecting the tile instead of `.face`. `src/styles/list.test.ts` and `pnpm run tiles:check` look for it.

### 4. Only tiles which moved are touched

- **Where:** `Matrix.ts` `updateTopLeft()` remembers the last `transform` of each tile and writes only when it changed.
- **Why:** a move changes 1 - 8 tiles; rewriting the style of all 24 - 80 made the browser re-check all of them.

### 5. The background animates itself

- **Where:** `Background.ts`. Each brick is an element with `will-change: transform` and **one** animation
  (Web Animations API) for as long as it moves straight: from one bounce to the next one.
- **Why:** the first version redrew a full-screen `<canvas>` 30 times per second. After the tiles were fixed it was the
  most expensive thing in the game. Now the browser runs the animations on the compositor.
- **The bricks bounce off each other** (they never overlap), and that needs JavaScript, but not on every frame:
  `look()` reads where the bricks are from their animations, does plain arithmetic (`bounce.ts`, no DOM), and
  calculates when two bricks can touch at the earliest. It sleeps until then: seconds while they are far apart,
  down to 60ms only while two of them are about to meet. The DOM is touched only at a bounce (two new animations)
  and when a brick leaves the screen. Nothing runs while the page is hidden.
- **Measured:** main-thread work per move with the background on: 70.7ms -> 34.5ms (5 x 5), 105.1ms -> 47.0ms (9 x 9)
  (before the bricks could bounce; a look at the bricks is a few dozen of multiplications, a few times per second at most).
- **Breaks it:** `requestAnimationFrame` loops, writing styles of the bricks on a timer, or animating anything other
  than `transform` / `opacity`.

### 6. Heavy pictures are made once, as bitmaps

- **Where:** `src/styles/ceramic/texture.ts`, called from `mount()` of the style.
- **Why:** noise made by an svg filter (`feTurbulence`) is recalculated every time a tile with it is painted.
  Drawn once into a bitmap, later paints are plain copies. The svg stays in the css as the fallback.
- **Measured:** about a quarter less work of the graphics card per move (4.2ms vs 5.8ms). Small, but free.

### 7. The big bundle is loaded only when needed

- **Where:** `src/rubiks-mount.entry.ts` imports `build/leaderboard.entry.bundle.js` (firebase + react, about 410kB)
  only after a tap on "Sign in". Styles of the tiles are loaded the same way: only the picked one (`src/styles/loader.ts`).

### 8. Sound without waiting

- **Where:** `tapSynth.ts`. The audio engine is created when the page loads and switched on by the first touch;
  each sound is calculated once and kept. The sound is started **before** the tiles are repositioned (`Matrix.ts`).
- **Measured:** first move 236ms -> about 1ms from tap to sound, later moves 0.1ms.

## What did not help (so nobody tries again)

| Idea                                           | Result                                                                       |
| ---------------------------------------------- | ---------------------------------------------------------------------------- |
| No layers for the tiles of the pattern         | worse: 3 times more work of the graphics card per move (see trick 2)         |
| `contain: layout style paint` on tiles, boards | no measurable difference                                                     |
| `transform` without own layers                 | worse than the original                                                      |
| Shipping png files of the tiles                | not needed: tricks 2 and 6 do the same without files, each tile stays unique |

## Rules for anything new

1. During a move only `transform` and `opacity` may change. Nothing else, on anything.
2. Nothing animates forever on the boards, and no JavaScript runs per frame.
3. Whatever is expensive to draw is drawn once (own layer, or a bitmap).
4. A style of the tiles styles only `.face` (see [PLUGIN_LIKE_STYLES.md](PLUGIN_LIKE_STYLES.md)).
5. Measure before and after. Guessing was wrong three times in the table above.

## How to measure

- In the game: Settings -> "Style of the tiles" -> "Plain" and "Animated background" off is the cheapest the game can be.
  If that is not smooth on a device, no style is the problem.
- `pnpm run tiles:check <style>` fails when a style animates forever, leaves animations running, or touches the tile.
- Chrome DevTools -> Performance: record a few moves. A good move shows no "Layout", and "Paint" only at its start and end.
  DevTools -> Layers (or Rendering -> "Layer borders") shows the layers: one per tile and one per brick.
