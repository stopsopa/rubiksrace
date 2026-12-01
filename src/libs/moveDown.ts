import { BLANK, type Blank } from "./constants.ts";

/**
 * Blank is below the clicked cell: everything between them (and the clicked one) slides one step down,
 * clicked cell becomes the blank.
 *
 * Returns the processed part of the column (from the bottom up to the clicked row, rows above it stay empty in the result).
 *
/bin/bash test.sh src/libs/moveDown.test.ts
 */
export default function moveDown<T>(m: (T | Blank)[][], col: number, clickedrow: number, blankrow: number) {
  const pcol: (T | Blank)[] = [];

  for (let i = m.length - 1; i >= 0; i -= 1) {
    const row = m[i];

    if (!row) {
      break;
    }

    const above = m[i - 1]?.[col];

    if (i <= blankrow && above !== undefined) {
      row[col] = above;
    }

    if (i === clickedrow) {
      row[col] = BLANK;
    }

    const value = row[col];

    if (value !== undefined) {
      pcol[i] = value;
    }

    if (i === clickedrow) {
      break;
    }
  }
  return pcol;
}
