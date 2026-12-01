import { describe, it } from "node:test";

import assert from "node:assert/strict";

import prepareRandomizedColorsSet, { tilesPerColor } from "./prepareRandomizedColorsSet.ts";

import { BLANK, list } from "./constants.ts";

/**
/bin/bash test.sh src/libs/prepareRandomizedColorsSet.test.ts
 */

const count = (set: number[]) => {
  const map = new Map<number, number>();

  set.forEach((v) => map.set(v, (map.get(v) ?? 0) + 1));

  return map;
};

describe("prepareRandomizedColorsSet", () => {
  it("classic 5 x 5 board: 4 of each colour + one blank", () => {
    const set = prepareRandomizedColorsSet(5, false);

    assert.equal(set.length, 25);

    const c = count(set);

    assert.equal(c.get(BLANK), 1);

    list.forEach((color) => assert.equal(c.get(color), 4));
  });
  it("classic 3 x 3 pattern: 9 colours, no blank, at most 3 of one colour", () => {
    for (let i = 0; i < 200; i += 1) {
      const set = prepareRandomizedColorsSet(3, true);

      assert.equal(set.length, 9);

      const c = count(set);

      assert.equal(c.has(BLANK), false);

      c.forEach((n) => assert.ok(n <= 3));
    }
  });
  for (const rows of [5, 7, 9]) {
    it(`${rows} x ${rows}: every cell filled, exactly one blank, colours split equally`, () => {
      const set = prepareRandomizedColorsSet(rows, false);

      assert.equal(set.length, rows * rows);

      const c = count(set);

      assert.equal(c.get(BLANK), 1);

      const { base, extra } = tilesPerColor(rows);

      assert.equal(base * list.length + extra, rows * rows - 1);

      list.forEach((color, i) => assert.equal(c.get(color), base + (i < extra ? 1 : 0)));
    });
    it(`${rows} x ${rows}: its pattern can be always assembled from the board`, () => {
      const board = count(prepareRandomizedColorsSet(rows, false));

      for (let i = 0; i < 200; i += 1) {
        const pattern = prepareRandomizedColorsSet(rows - 2, true);

        assert.equal(pattern.length, (rows - 2) * (rows - 2));

        const c = count(pattern);

        assert.equal(c.has(BLANK), false);

        // at least one tile of each colour stays outside of the pattern
        c.forEach((n, color) => assert.ok(n < (board.get(color) ?? 0), `colour ${color}: ${n} in the pattern`));
      }
    });
  }
  it("is shuffled", () => {
    const a = prepareRandomizedColorsSet(7, false).join(",");

    const different = Array.from({ length: 5 }, () => prepareRandomizedColorsSet(7, false).join(",")).some(
      (b) => b !== a,
    );

    assert.equal(different, true);
  });
});
