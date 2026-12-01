import { describe, it } from "node:test";

import assert from "node:assert/strict";

import { held } from "./gamepads.ts";

/**
/bin/bash test.sh src/libs/gamepads.test.ts
 */

// buttons of a pad in the standard layout, given ones are pressed
const buttons = (...pressed: number[]) => Array.from({ length: 17 }, (_, i) => pressed.includes(i));

describe("gamepads held", () => {
  it("nothing", () => {
    assert.deepEqual(held(buttons(), [0, 0, 0, 0]), []);

    assert.deepEqual(held([], []), []);
  });
  it("d-pad", () => {
    assert.deepEqual(held(buttons(12), [0, 0]), ["Up"]);
    assert.deepEqual(held(buttons(13), [0, 0]), ["Down"]);
    assert.deepEqual(held(buttons(14), [0, 0]), ["Left"]);
    assert.deepEqual(held(buttons(15), [0, 0]), ["Right"]);
  });
  it("other buttons are not directions", () => {
    assert.deepEqual(held(buttons(0, 1, 9), [0, 0]), []);
  });
  it("stick", () => {
    assert.deepEqual(held(buttons(), [0, -1]), ["Up"]);
    assert.deepEqual(held(buttons(), [0, 1]), ["Down"]);
    assert.deepEqual(held(buttons(), [-1, 0]), ["Left"]);
    assert.deepEqual(held(buttons(), [1, 0]), ["Right"]);
  });
  it("stick tilted only a little - nothing", () => {
    assert.deepEqual(held(buttons(), [0.3, -0.4]), []);
  });
  it("stick in a diagonal - the direction it leans to more", () => {
    assert.deepEqual(held(buttons(), [0.7, -0.9]), ["Up"]);
    assert.deepEqual(held(buttons(), [-0.9, 0.7]), ["Left"]);
  });
  it("d-pad and stick in the same direction - once", () => {
    assert.deepEqual(held(buttons(12), [0, -1]), ["Up"]);
  });
});
