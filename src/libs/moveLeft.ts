import { BLANK, type Blank } from "./constants.ts";

/**
 * Blank is on the left of the clicked cell: everything between them (and the clicked one) slides one step left,
 * clicked cell becomes the blank.
 *
/bin/bash test.sh src/libs/moveLeft.test.ts
 */
export default function moveLeft<T>(m: (T | Blank)[][], row: number, clickedcol: number, blankcol: number) {
  const prow = m[row];

  if (!prow) {
    return [];
  }

  for (let i = 0, l = prow.length; i < l; i += 1) {
    const next = prow[i + 1];

    if (i >= blankcol && next !== undefined) {
      prow[i] = next;
    }

    if (i === clickedcol) {
      prow[i] = BLANK;

      break;
    }
  }
  return prow;
}
