import isElement from "./isElement.ts";

import produceDomElementsForMatrix from "./produceDomElementsForMatrix.ts";

import prepareRandomizedColorsSet from "./prepareRandomizedColorsSet.ts";

import thFactory from "./thFactory.ts";

import click from "./click.ts";

import { BLANK, map, type Blank, type Color } from "./constants.ts";

// colour is what the rules of the game care about, element only draws it
// transform: where the element was put the last time (see updateTopLeft())
export type Tile = { color: Color; element: HTMLElement; transform?: string };

export type Cell = Tile | Blank;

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
  th: (msg: string) => Error;
  m: Cell[][] = [];
  boxSpan?: number;
  boxMargin?: number;
  boxWidth?: number;
  event?: (e: PointerEvent) => void;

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

        element.classList.add(String(map[color]));

        // ceramic look (see Rubiks.css): every tile shows different part of the texture and is fired a bit differently
        element.style.setProperty("--tile-x", `${Math.floor(Math.random() * 100)}%`);
        element.style.setProperty("--tile-y", `${Math.floor(Math.random() * 100)}%`);
        element.style.setProperty("--tile-shade", (Math.random() * 0.07).toFixed(3));

        // dents: 2 - 5 tiny shallow chips in the edges, each in a random place of a random edge
        // (5 is the number of layers of the mask in Rubiks.css)
        const dents = 2 + Math.floor(Math.random() * 4);

        for (let i = 1; i <= dents; i += 1) {
          // not too close to the corners, they are rounded
          const along = `${(16 + Math.random() * 68).toFixed(1)}%`;

          const edge = Math.random() < 0.5 ? "0%" : "100%";

          const horizontal = Math.random() < 0.5;

          // percent of the tile: longer along the edge (2.5 - 6), shallow into the tile (1 - 2.2)
          const long = `${(2.5 + Math.random() * 3.5).toFixed(2)}%`;

          const deep = `${(1 + Math.random() * 1.2).toFixed(2)}%`;

          element.style.setProperty(`--dent-${i}-x`, horizontal ? along : edge);
          element.style.setProperty(`--dent-${i}-y`, horizontal ? edge : along);
          element.style.setProperty(`--dent-${i}-rx`, horizontal ? long : deep);
          element.style.setProperty(`--dent-${i}-ry`, horizontal ? deep : long);
        }

        return { color, element };
      }),
    );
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
        }
      }
      return true;
    });
  }

  mountEvents() {
    const event = (e: PointerEvent) => {
      e.preventDefault();

      const boxSpan = this.boxSpan;

      if (!boxSpan) {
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
