import { BLANK, type Blank } from "./constants.ts";

/**
/bin/bash test.sh src/libs/moveRight.test.ts
 */
export default function moveRight<T>(m: (T | Blank)[][], row: number, clickedcol: number, blankcol: number) {
  const prow = m[row];
  for (let i = prow.length - 1; i >= 0; i -= 1) {
    if (i <= blankcol) {
      prow[i] = prow[i - 1];
    }

    if (i === clickedcol) {
      prow[i] = BLANK;

      break;
    }
  }
  return prow;
}
