import isElement from "./isElement.ts";

import produceDomElementsForMatrix from "./produceDomElementsForMatrix.ts";

import prepareRandomizedColorsSet from "./prepareRandomizedColorsSet.ts";

import thFactory from "./thFactory.ts";

import { BLANK, map, type Blank } from "./constants.ts";

import moveLeft from "./moveLeft.ts";

import moveRight from "./moveRight.ts";

import moveUp from "./moveUp.ts";

import moveDown from "./moveDown.ts";

import findBLANK from "./findBLANK.ts";

export type Cell = HTMLElement | Blank;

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

    this.parent = element.children[0].children[0] as HTMLElement;

    this.rows = rows;

    this.central = central;

    this.onMove = onMove;

    this.init();
  }

  init() {
    this.m = produceDomElementsForMatrix(this.parent, this.rows);

    this.randomizeColors();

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
    // tile is smaller than its cell by boxMargin, moving it by half of that centers it in the cell
    this.element.style.setProperty(`--box-${this.name}-offset`, `${boxMargin / 2}px`);

    const boxWidth = boxSpan - boxMargin;
    this.boxWidth = boxWidth;
    this.element.style.setProperty(`--box-${this.name}-width`, `${boxWidth}px`);

    this.updateTopLeft();
  }

  iterate(action: (cell: Cell, row: number, col: number) => boolean) {
    for (let r = 0, rl = this.m.length; r < rl; r += 1) {
      const row = this.m[r];
      for (let c = 0, cl = row.length; c < cl; c += 1) {
        const result = action(row[c], r, c);
        if (!result) {
          // break iterate if false returned
          return;
        }
      }
    }
  }

  randomizeColors() {
    const well = prepareRandomizedColorsSet(this.rows, this.central);

    this.iterate((element, row, col) => {
      if (element === BLANK) {
        return true;
      }

      const color = well.shift();

      if (color === BLANK || color === undefined) {
        this.parent.removeChild(element);
        this.m[row][col] = BLANK;
      } else {
        element.classList.add(String(map[color]));
      }
      return true;
    });
  }

  updateTopLeft() {
    const boxSpan = this.boxSpan;

    if (typeof boxSpan !== "number" || !Number.isInteger(boxSpan)) {
      return;
    }
    this.iterate((element, row, col) => {
      if (element) {
        element.style.top = `${row * boxSpan}px`;

        element.style.left = `${col * boxSpan}px`;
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

      if (clickedrow < 0 || clickedrow >= this.rows || clickedcol < 0 || clickedcol >= this.rows) {
        return;
      }

      const blank = findBLANK(this.m);

      if (!blank) {
        return;
      }

      const { row: blankrow, col: blankcol } = blank;

      // nothing to move: click on the blank itself or not in the row / column of the blank
      if (clickedrow === blankrow && clickedcol === blankcol) {
        return;
      }

      if (clickedrow !== blankrow && clickedcol !== blankcol) {
        return;
      }

      if (clickedrow === blankrow) {
        if (clickedcol > blankcol) {
          moveLeft(this.m, clickedrow, clickedcol, blankcol);
        } else {
          moveRight(this.m, clickedrow, clickedcol, blankcol);
        }
      }
      if (clickedcol === blankcol) {
        if (clickedrow > blankrow) {
          moveUp(this.m, clickedcol, clickedrow, blankrow);
        } else {
          moveDown(this.m, clickedcol, clickedrow, blankrow);
        }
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
