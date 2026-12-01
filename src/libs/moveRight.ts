import { BLANK, type Blank } from "./constants.ts";

/**
 * Blank is on the right of the clicked cell: everything between them (and the clicked one) slides one step right,
 * clicked cell becomes the blank.
 *
/bin/bash test.sh src/libs/moveRight.test.ts
 */
export default function moveRight<T>(m: (T | Blank)[][], row: number, clickedcol: number, blankcol: number) {
  const prow = m[row];

  if (!prow) {
    return [];
  }

  for (let i = prow.length - 1; i >= 0; i -= 1) {
    const previous = prow[i - 1];

    if (i <= blankcol && previous !== undefined) {
      prow[i] = previous;
    }

    if (i === clickedcol) {
      prow[i] = BLANK;

      break;
    }
  }
  return prow;
}
