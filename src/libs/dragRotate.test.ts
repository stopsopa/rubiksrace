import { describe, it } from "node:test";

import assert from "node:assert/strict";

import { normalize, snap } from "./dragRotate.ts";

/**
/bin/bash test.sh src/libs/dragRotate.test.ts
 */

describe("dragRotate", () => {
  it("normalize - always between -180 (excluded) and 180 (included)", () => {
    assert.equal(normalize(0), 0);
    assert.equal(normalize(90), 90);
    assert.equal(normalize(180), 180);
    assert.equal(normalize(-180), 180);
    assert.equal(normalize(190), -170);
    assert.equal(normalize(-190), 170);
    assert.equal(normalize(360), 0);
    assert.equal(normalize(725), 5);
    assert.equal(normalize(-725), -5);
  });
  it("snap - to the side it leans more", () => {
    assert.equal(snap(0), 0);
    assert.equal(snap(89), 0);
    assert.equal(snap(-89), 0);
    assert.equal(snap(91), 180);
    assert.equal(snap(-91), 180);
    assert.equal(snap(180), 180);
    assert.equal(snap(269), 180);
    assert.equal(snap(271), 0);
    assert.equal(snap(360 + 45), 0);
    assert.equal(snap(-360 - 135), 180);
  });
});
