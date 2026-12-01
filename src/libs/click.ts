import type { Blank } from "./constants.ts";

import findBLANK from "./findBLANK.ts";

import moveLeft from "./moveLeft.ts";

import moveRight from "./moveRight.ts";

import moveUp from "./moveUp.ts";

import moveDown from "./moveDown.ts";

/**
 * Rules of one click on the board: everything between clicked cell and the blank (in the same row or column)
 * slides one step towards the blank, clicked cell becomes the new blank.
 *
 * Changes given matrix in place, no DOM here.
 *
 * @returns true when anything moved, false when the click changes nothing
 *          (click on the blank itself, not in its row / column, outside of the board, no blank on the board)
 */
export default function click<T>(m: (T | Blank)[][], row: number, col: number): boolean {
  const clickedRow = m[row];

  if (!clickedRow || !Number.isInteger(col) || col < 0 || col >= clickedRow.length) {
    return false;
  }

  const blank = findBLANK(m);

  if (!blank) {
    return false;
  }

  if (row === blank.row && col === blank.col) {
    return false;
  }

  if (row === blank.row) {
    if (col > blank.col) {
      moveLeft(m, row, col, blank.col);
    } else {
      moveRight(m, row, col, blank.col);
    }

    return true;
  }

  if (col === blank.col) {
    if (row > blank.row) {
      moveUp(m, col, row, blank.row);
    } else {
      moveDown(m, col, row, blank.row);
    }

    return true;
  }

  return false;
}

// which way the tile slides: names are the same as of the arrow keys without "Arrow"
export type Direction = "Up" | "Down" | "Left" | "Right";

/**
 * Rules of one press of an arrow key: the tile standing next to the blank slides into it in given direction
 * (up: the tile below the blank goes up). The same as a click on that tile.
 *
 * @returns true when a tile moved, false when there is no tile on that side of the blank (the blank is at the edge)
 */
export function push<T>(m: (T | Blank)[][], direction: Direction): boolean {
  const blank = findBLANK(m);

  if (!blank) {
    return false;
  }

  switch (direction) {
    case "Up":
      return click(m, blank.row + 1, blank.col);
    case "Down":
      return click(m, blank.row - 1, blank.col);
    case "Left":
      return click(m, blank.row, blank.col + 1);
    case "Right":
      return click(m, blank.row, blank.col - 1);
  }
}
