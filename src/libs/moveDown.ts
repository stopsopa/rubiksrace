import { BLANK, type Blank } from "./constants.ts";

/**
/bin/bash test.sh src/libs/moveDown.test.ts
 */
export default function moveDown<T>(m: (T | Blank)[][], col: number, clickedrow: number, blankrow: number) {
  const pcol: (T | Blank)[] = [];
  for (let i = m.length - 1; i >= 0; i -= 1) {
    if (i <= blankrow) {
      m[i][col] = m?.[i - 1]?.[col];
    }

    pcol[i] = m[i][col];

    if (i === clickedrow) {
      pcol[i] = m[i][col] = BLANK;

      break;
    }
  }
  return pcol;
}
