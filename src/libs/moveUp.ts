import { BLANK, type Blank } from "./constants.ts";

/**
/bin/bash test.sh src/libs/moveUp.test.ts
 */
export default function moveUp<T>(m: (T | Blank)[][], col: number, clickedrow: number, blankrow: number) {
  const pcol: (T | Blank)[] = [];
  for (let i = 0, l = m.length; i < l; i += 1) {
    if (i >= blankrow) {
      m[i][col] = m?.[i + 1]?.[col];
    }

    pcol[i] = m[i][col];

    if (i === clickedrow) {
      pcol[i] = m[i][col] = BLANK;

      break;
    }
  }
  return pcol;
}
