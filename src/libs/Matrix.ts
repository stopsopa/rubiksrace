import isElement from "./isElement.ts";

import produceDomElementsForMatrix from "./produceDomElementsForMatrix.ts";

import prepareRandomizedColorsSet from "./prepareRandomizedColorsSet.ts";

import thFactory from "./thFactory.ts";

import click, { push, type Direction } from "./click.ts";

import { BLANK, map, type Blank, type Color } from "./constants.ts";

import type { TileContext, TileStyle } from "../styles/types.ts";

/**
 * One tile.
 *   color     what the rules of the game care about
 *   element   belongs to the game: its place (transform), movement (transition) and size
 *   face      the only child of the element, belongs to the style picked by the player (how the tile looks)
 *   transform, row, col   where the element was put the last time (see updateTopLeft())
 */
export type Tile = {
  color: Color;
  element: HTMLElement;
  face: HTMLElement;
  transform?: string;
  row?: number;
  col?: number;
};

export type Cell = Tile | Blank;

// duration of pulse() in ms
const PULSE = 450;

// fall(): the shortest fall of a tile in ms, and how much longer / later (at random) a tile can fall
const FALL = 550;

const FALL_SPREAD = 300;

class Matrix {
  name: string;
  // .top, .mid or .bot element
  element: HTMLElement;
  // direct parent of the tiles
  parent: HTMLElement;
  rows: number;
  central: boolean;
  // called after every click which moved at least one tile
  onMove?: () => void;
  // style of the tiles picked by the player (src/styles), undefined: plain tiles
  style?: TileStyle;
  th: (msg: string) => Error;
  m: Cell[][] = [];
  boxSpan?: number;
  boxMargin?: number;
  boxWidth?: number;
  event?: (e: PointerEvent) => void;
  // true: tiles can't be moved anymore (the round is finished, see win() in Rubiks.ts)
  locked: boolean = false;

  constructor(name: string, element: HTMLElement, rows: number, central: boolean = false, onMove?: () => void) {
    this.th = thFactory(`Matrix.ts ${name}`);

    if (!isElement(element)) {
      throw this.th("provided element is not a DOM element");
    }

    this.name = name;

    this.element = element;

    const parent = element.querySelector<HTMLElement>(":scope > div > div");

    if (!parent) {
      throw this.th("provided element doesn't contain the structure: div > div");
    }

    this.parent = parent;

    this.rows = rows;

    this.central = central;

    this.onMove = onMove;

    this.init();
  }

  init() {
    this.m = this.randomizeColors(produceDomElementsForMatrix(this.parent, this.rows));

    this.updateTopLeft();

    if (!this.central) {
      this.mountEvents();
    }
  }

  /**
   * @param size - length of the side of the square (in px) this matrix can take, decided by Rubiks.ts layout()
   */
  resize(size: number) {
    const boxSpan = Math.max(0, Math.floor(size / this.rows));
    this.boxSpan = boxSpan;
    this.element.style.setProperty(`--box-${this.name}-size`, `${boxSpan * this.rows}px`);

    const boxMargin = Math.floor(boxSpan * 0.1);
    this.boxMargin = boxMargin;
    this.element.style.setProperty(`--box-${this.name}-margin`, `${boxMargin}px`);

    const boxWidth = boxSpan - boxMargin;
    this.boxWidth = boxWidth;
    this.element.style.setProperty(`--box-${this.name}-width`, `${boxWidth}px`);

    this.updateTopLeft();
  }

  iterate(action: (cell: Cell, row: number, col: number) => boolean) {
    for (const [r, row] of this.m.entries()) {
      for (const [c, cell] of row.entries()) {
        const result = action(cell, r, c);
        if (!result) {
          // break iterate if false returned
          return;
        }
      }
    }
  }

  /**
   * Gives random colour to each of the elements, one of them (not in the pattern) becomes the BLANK
   */
  randomizeColors(elements: HTMLElement[][]): Cell[][] {
    const well = prepareRandomizedColorsSet(this.rows, this.central);

    return elements.map((row) =>
      row.map((element): Cell => {
        const color = well.shift();

        if (color === BLANK || color === undefined) {
          this.parent.removeChild(element);

          return BLANK;
        }

        // for the styles: [data-color="RED"] and the css variable --tile-color (see Rubiks.css)
        element.dataset.color = String(map[color]);

        const tile: Tile = { color, element, face: document.createElement("div") };

        this.decorate(tile);

        return tile;
      }),
    );
  }

  context(tile: Tile): TileContext {
    return {
      color: String(map[tile.color]) as TileContext["color"],
      board: this.name as TileContext["board"],
      rows: this.rows,
    };
  }

  /**
   * Gives the tile a fresh face and lets the current style decorate it.
   * A new element every time: whatever the previous style left on the old one is gone with it
   */
  decorate(tile: Tile) {
    const face = document.createElement("div");

    face.className = "face";

    tile.element.replaceChildren(face);

    tile.face = face;

    try {
      this.style?.decorate?.(face, this.context(tile));
    } catch (e) {
      // a broken style should not break the game
      console.log("Matrix.ts: decorate() of the style failed", e);
    }
  }

  /**
   * The player picked another style of the tiles
   */
  setStyle(style?: TileStyle) {
    this.style = style;

    this.iterate((cell) => {
      if (cell !== BLANK) {
        this.decorate(cell);
      }

      return true;
    });
  }

  /**
   * State of the board as the rules of the game see it: only colours, no DOM
   */
  colors(): (Color | Blank)[][] {
    return this.m.map((row) => row.map((cell) => (cell === BLANK ? BLANK : cell.color)));
  }

  /**
   * Puts every tile in its cell.
   *
   * Only with "transform", never with left / top: moving a tile this way costs the browser almost nothing
   * (nothing is laid out or drawn again, the finished picture of the tile just slides), see "performance" in Rubiks.css
   */
  updateTopLeft() {
    const boxSpan = this.boxSpan;

    if (typeof boxSpan !== "number" || !Number.isInteger(boxSpan)) {
      return;
    }

    // tile is smaller than its cell by boxMargin, moving it by half of that centers it in the cell
    const offset = (this.boxMargin ?? 0) / 2;

    this.iterate((cell, row, col) => {
      if (cell !== BLANK) {
        const transform = `translate(${col * boxSpan + offset}px, ${row * boxSpan + offset}px)`;

        // only tiles which really changed the place are touched: a move changes a few of them, not the whole board
        if (cell.transform !== transform) {
          cell.transform = transform;

          cell.element.style.transform = transform;

          // the tile went to another cell (not: the board was resized): the style can react (jiggle...)
          if (cell.row !== undefined && cell.col !== undefined && (cell.row !== row || cell.col !== col)) {
            try {
              this.style?.moved?.(cell.face, { dx: col - cell.col, dy: row - cell.row }, this.context(cell));
            } catch (e) {
              console.log("Matrix.ts: moved() of the style failed", e);
            }
          }

          cell.row = row;

          cell.col = col;
        }
      }
      return true;
    });
  }

  /**
   * Celebration of the win: tiles grow a little and come back, once.
   * On a board only the tiles of the middle (the part compared with the pattern), on the pattern all of them.
   *
   * The face is animated, not the tile (the tile keeps its "transform", see PERFORMANCE.md), and with the css property
   * "scale", not "transform": a reaction of the style to the last move can still be running on "transform" of the face,
   * the two don't disturb each other.
   *
   * @returns promise resolved when the animation ends (immediately when the player asked the system to reduce motion)
   */
  async pulse(): Promise<void> {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }

    const last = this.rows - 1;

    const animations: Animation[] = [];

    this.iterate((cell, row, col) => {
      if (cell !== BLANK && (this.central || (row > 0 && row < last && col > 0 && col < last))) {
        animations.push(
          cell.face.animate([{ scale: "1" }, { scale: "1.14" }, { scale: "1" }], {
            duration: PULSE,
            easing: "ease-in-out",
          }),
        );
      }

      return true;
    });

    // a cancelled animation (new game started in the meantime) rejects: it is the end of it too
    await Promise.all(animations.map((animation) => animation.finished.catch(() => {})));
  }

  /**
   * The board of the player who lost: all tiles fall out of the screen, each one a bit differently
   * (later or sooner, turning, drifting to a side), and stay there until the next round (which makes new tiles).
   *
   * As in pulse(): the face is animated, with the css properties "translate" and "rotate", the tile is not touched.
   * Nothing for a player who asked the system to reduce motion.
   *
   * @param direction - 1: down (the player at the bottom of the screen), -1: up (the player at the top)
   */
  fall(direction: 1 | -1) {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }

    // far enough to leave the screen from any place on it
    const distance = (window.innerHeight + (this.boxSpan ?? 0) * 2) * direction;

    const span = this.boxSpan ?? 0;

    this.iterate((cell) => {
      if (cell !== BLANK) {
        const drift = (Math.random() - 0.5) * span * 3;

        const turn = (Math.random() - 0.5) * 540;

        cell.face.animate(
          [
            { translate: "0px 0px", rotate: "0deg" },
            { translate: `${drift}px ${distance}px`, rotate: `${turn}deg` },
          ],
          {
            duration: FALL + Math.random() * FALL_SPREAD,
            delay: Math.random() * FALL_SPREAD,
            // slow start, faster and faster: as things fall
            easing: "cubic-bezier(0.5, 0, 1, 0.6)",
            // stays out of the screen
            fill: "forwards",
          },
        );
      }

      return true;
    });
  }

  /**
   * Arrow key: the tile next to the blank slides into it in given direction (rules in click.ts push())
   */
  push(direction: Direction) {
    if (this.central || this.locked || !push(this.m, direction)) {
      return;
    }

    // the same order as after a tap: first the callback (sound), then the DOM
    this.onMove?.();

    this.updateTopLeft();
  }

  mountEvents() {
    const event = (e: PointerEvent) => {
      e.preventDefault();

      const boxSpan = this.boxSpan;

      if (!boxSpan || this.locked) {
        return;
      }

      // cell is found from the coordinates, not from e.target:
      // it works also for a tap in the gap between tiles (every point of the board belongs to some cell)
      const rect = this.parent.getBoundingClientRect();

      const clickedcol = Math.floor((e.clientX - rect.left) / boxSpan);
      const clickedrow = Math.floor((e.clientY - rect.top) / boxSpan);

      // rules of the game are in click.ts (pure function, covered by unit tests)
      if (!click(this.m, clickedrow, clickedcol)) {
        return;
      }

      // first the callback (sound of the move starts there), then the work with DOM: sound should not wait for anything
      this.onMove?.();

      this.updateTopLeft();
    };

    // one event for mouse, finger and pen (needs "touch-action: none" in css, see .rubiks in Rubiks.css)
    this.parent.addEventListener("pointerdown", event);

    this.event = event;
  }

  unmount() {
    if (this.event) {
      this.parent.removeEventListener("pointerdown", this.event);
    }
  }
}

export default Matrix;
