import { describe, it } from "node:test";

import assert from "node:assert/strict";

import moveRight from "./moveRight.ts";

import { BLANK } from "./constants.ts";

/**
/bin/bash test.sh src/libs/moveRight.test.ts
 */

const getMatrix = () => [
  /*
   0  1  2  3  4  5  6
  */
  [15, 16, 17, 18, 19, 20, 21], // row: 0
  [22, 23, 24, 25, 26, 27, 28], // row: 1
  [29, 30, 31, 32, 33, 34, 35], // row: 2
  [36, 37, 38, 39, 40, 41, 42], // row: 3
  [43, 44, 45, 46, 47, 48, 49], // row: 4
  [50, 51, 52, 53, 54, 55, 56], // row: 5
  [57, 58, 59, 60, 61, 62, 63], // row: 6
];

describe("moveRight", () => {
  it("process line", () => {
    const m = getMatrix();

    // we already have blankcol in Matrix.mountEvents
    // because it was found with findBLANK()
    // that's why we will feed it to moveRight in last arg too
    // to avoid looking for it again
    const blankcol = 5;

    const row = 2;

    m[row]![blankcol] = BLANK;

    const prow = moveRight(m, row, 1, blankcol);

    assert.deepEqual(prow, [29, 0, 30, 31, 32, 33, 35]);

    assert.deepEqual(m, [
      [15, 16, 17, 18, 19, 20, 21],
      [22, 23, 24, 25, 26, 27, 28],
      [29, 0, 30, 31, 32, 33, 35],
      [36, 37, 38, 39, 40, 41, 42],
      [43, 44, 45, 46, 47, 48, 49],
      [50, 51, 52, 53, 54, 55, 56],
      [57, 58, 59, 60, 61, 62, 63],
    ]);
  });
});
