import { BLANK, type Blank } from "./constants.ts";

/**
 * Blank is above the clicked cell: everything between them (and the clicked one) slides one step up,
 * clicked cell becomes the blank.
 *
 * Returns the processed part of the column (from the top down to the clicked row).
 *
/bin/bash test.sh src/libs/moveUp.test.ts
 */
export default function moveUp<T>(m: (T | Blank)[][], col: number, clickedrow: number, blankrow: number) {
  const pcol: (T | Blank)[] = [];

  for (let i = 0, l = m.length; i < l; i += 1) {
    const row = m[i];

    if (!row) {
      break;
    }

    const below = m[i + 1]?.[col];

    if (i >= blankrow && below !== undefined) {
      row[col] = below;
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
