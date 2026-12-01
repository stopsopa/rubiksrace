import { describe, it } from "node:test";

import assert from "node:assert/strict";

import click, { push } from "./click.ts";

import compare from "./compare.ts";

/**
/bin/bash test.sh src/libs/click.test.ts
 */

// 0 is the blank
const getMatrix = () => [
  /*
   0   1   2   3   4
  */
  [11, 12, 13, 14, 15], // row: 0
  [21, 22, 23, 24, 25], // row: 1
  [31, 32, 0, 34, 35], // row: 2
  [41, 42, 43, 44, 45], // row: 3
  [51, 52, 53, 54, 55], // row: 4
];

describe("click", () => {
  it("on the blank itself - nothing", () => {
    const m = getMatrix();

    assert.equal(click(m, 2, 2), false);

    assert.deepEqual(m, getMatrix());
  });
  it("not in the row nor the column of the blank - nothing", () => {
    const m = getMatrix();

    assert.equal(click(m, 0, 0), false);
    assert.equal(click(m, 3, 4), false);

    assert.deepEqual(m, getMatrix());
  });
  it("outside of the board, not a number - nothing", () => {
    const m = getMatrix();

    assert.equal(click(m, -1, 2), false);
    assert.equal(click(m, 2, 5), false);
    assert.equal(click(m, 5, 2), false);
    assert.equal(click(m, NaN, 2), false);
    assert.equal(click(m, 2, 1.5), false);

    assert.deepEqual(m, getMatrix());
  });
  it("no blank on the board - nothing", () => {
    const m = getMatrix();

    m[2]![2] = 33;

    assert.equal(click(m, 2, 0), false);
  });
  it("neighbour on the right - one tile moves left", () => {
    const m = getMatrix();

    assert.equal(click(m, 2, 3), true);

    assert.deepEqual(m[2], [31, 32, 34, 0, 35]);
  });
  it("far end of the row on the right - whole part of the row moves left", () => {
    const m = getMatrix();

    assert.equal(click(m, 2, 4), true);

    assert.deepEqual(m[2], [31, 32, 34, 35, 0]);
  });
  it("far end of the row on the left - whole part of the row moves right", () => {
    const m = getMatrix();

    assert.equal(click(m, 2, 0), true);

    assert.deepEqual(m[2], [0, 31, 32, 34, 35]);
  });
  it("bottom of the column - whole part of the column moves up", () => {
    const m = getMatrix();

    assert.equal(click(m, 4, 2), true);

    assert.deepEqual(
      m.map((row) => row[2]),
      [13, 23, 43, 53, 0],
    );
  });
  it("top of the column - whole part of the column moves down", () => {
    const m = getMatrix();

    assert.equal(click(m, 0, 2), true);

    assert.deepEqual(
      m.map((row) => row[2]),
      [0, 13, 23, 43, 53],
    );
  });
  it("only the clicked row / column changes, nothing is lost", () => {
    const m = getMatrix();

    click(m, 2, 4);
    click(m, 0, 4);
    click(m, 0, 1);

    const sorted = (x: number[][]) => x.flat().sort((a, b) => a - b);

    assert.deepEqual(sorted(m), sorted(getMatrix()));

    assert.equal(m.flat().filter((v) => v === 0).length, 1);
  });
  it("whole game: clicks lead to the pattern, compare() sees the win only at the end", () => {
    const m = getMatrix();

    // centre of the board after moving the middle row to the left by one
    const pattern = [
      [22, 23, 24],
      [32, 34, 35],
      [42, 43, 44],
    ];

    const eq = (a: number, b: number) => a === b;

    assert.equal(compare(pattern, m, eq), false);

    assert.equal(click(m, 2, 3), true);

    assert.equal(compare(pattern, m, eq), false);

    assert.equal(click(m, 2, 4), true);

    assert.equal(compare(pattern, m, eq), true);
  });
});

describe("push", () => {
  it("up - the tile below the blank goes up", () => {
    const m = getMatrix();

    assert.equal(push(m, "Up"), true);

    assert.deepEqual(m[2], [31, 32, 43, 34, 35]);
    assert.deepEqual(m[3], [41, 42, 0, 44, 45]);
  });
  it("down - the tile above the blank goes down", () => {
    const m = getMatrix();

    assert.equal(push(m, "Down"), true);

    assert.deepEqual(m[1], [21, 22, 0, 24, 25]);
    assert.deepEqual(m[2], [31, 32, 23, 34, 35]);
  });
  it("left - the tile on the right of the blank goes left", () => {
    const m = getMatrix();

    assert.equal(push(m, "Left"), true);

    assert.deepEqual(m[2], [31, 32, 34, 0, 35]);
  });
  it("right - the tile on the left of the blank goes right", () => {
    const m = getMatrix();

    assert.equal(push(m, "Right"), true);

    assert.deepEqual(m[2], [31, 0, 32, 34, 35]);
  });
  it("the blank at the edge - nothing", () => {
    const m = getMatrix();

    // the blank travels to the bottom right corner
    assert.equal(push(m, "Up"), true);
    assert.equal(push(m, "Up"), true);
    assert.equal(push(m, "Left"), true);
    assert.equal(push(m, "Left"), true);

    const before = structuredClone(m);

    assert.equal(push(m, "Up"), false);
    assert.equal(push(m, "Left"), false);

    assert.deepEqual(m, before);
  });
});
