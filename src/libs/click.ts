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
  if (!Number.isInteger(row) || !Number.isInteger(col) || row < 0 || col < 0 || row >= m.length || col >= m[row].length) {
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
