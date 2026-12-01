import { BLANK, type Blank } from "./constants.ts";

/**
/bin/bash test.sh src/libs/moveLeft.test.ts
 */
export default function moveLeft<T>(m: (T | Blank)[][], row: number, clickedcol: number, blankcol: number) {
  const prow = m[row];
  for (let i = 0, l = prow.length; i < l; i += 1) {
    if (i >= blankcol) {
      prow[i] = prow[i + 1];
    }

    if (i === clickedcol) {
      prow[i] = BLANK;

      break;
    }
  }
  return prow;
}
