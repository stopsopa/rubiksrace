import { describe, it } from "node:test";

import assert from "node:assert/strict";

import easings, { toCss } from "./easings.ts";

/**
/bin/bash test.sh src/libs/easings.test.ts
 */

const get = (name: string) => {
  const easing = easings[name];

  assert.ok(easing, `easing ${name} doesn't exist`);

  return easing;
};

const close = (actual: number, expected: number, msg: string) =>
  assert.ok(Math.abs(actual - expected) < 1e-9, `${msg}: expected ${expected}, got ${actual}`);

// the same formulas as published on https://easings.net, written here independently to compare the results
const { pow, sqrt, sin, cos, PI } = Math;
const c1 = 1.70158;
const c2 = c1 * 1.525;
const c3 = c1 + 1;
const c4 = (2 * PI) / 3;
const c5 = (2 * PI) / 4.5;

const reference: Record<string, (x: number) => number> = {
  easeOutQuad: (x) => 1 - (1 - x) * (1 - x),
  easeInOutCubic: (x) => (x < 0.5 ? 4 * x * x * x : 1 - pow(-2 * x + 2, 3) / 2),
  easeOutQuint: (x) => 1 - pow(1 - x, 5),
  easeOutSine: (x) => sin((x * PI) / 2),
  easeInOutSine: (x) => -(cos(PI * x) - 1) / 2,
  easeOutExpo: (x) => (x === 1 ? 1 : 1 - pow(2, -10 * x)),
  easeInOutExpo: (x) =>
    x === 0 ? 0 : x === 1 ? 1 : x < 0.5 ? pow(2, 20 * x - 10) / 2 : (2 - pow(2, -20 * x + 10)) / 2,
  easeOutCirc: (x) => sqrt(1 - pow(x - 1, 2)),
  easeInOutCirc: (x) => (x < 0.5 ? (1 - sqrt(1 - pow(2 * x, 2))) / 2 : (sqrt(1 - pow(-2 * x + 2, 2)) + 1) / 2),
  easeInBack: (x) => c3 * x * x * x - c1 * x * x,
  easeOutBack: (x) => 1 + c3 * pow(x - 1, 3) + c1 * pow(x - 1, 2),
  easeInOutBack: (x) =>
    x < 0.5
      ? (pow(2 * x, 2) * ((c2 + 1) * 2 * x - c2)) / 2
      : (pow(2 * x - 2, 2) * ((c2 + 1) * (x * 2 - 2) + c2) + 2) / 2,
  easeInElastic: (x) => (x === 0 ? 0 : x === 1 ? 1 : -pow(2, 10 * x - 10) * sin((x * 10 - 10.75) * c4)),
  easeOutElastic: (x) => (x === 0 ? 0 : x === 1 ? 1 : pow(2, -10 * x) * sin((x * 10 - 0.75) * c4) + 1),
  easeInOutElastic: (x) =>
    x === 0
      ? 0
      : x === 1
        ? 1
        : x < 0.5
          ? -(pow(2, 20 * x - 10) * sin((20 * x - 11.125) * c5)) / 2
          : (pow(2, -20 * x + 10) * sin((20 * x - 11.125) * c5)) / 2 + 1,
};

describe("easings", () => {
  it("all 31 of them, in the order of easings.net", () => {
    const names = Object.keys(easings);

    assert.equal(names.length, 31);

    assert.deepEqual(names.slice(0, 7), [
      "linear",
      "easeInSine",
      "easeOutSine",
      "easeInOutSine",
      "easeInQuad",
      "easeOutQuad",
      "easeInOutQuad",
    ]);

    for (const family of ["Sine", "Quad", "Cubic", "Quart", "Quint", "Expo", "Circ", "Back", "Elastic", "Bounce"]) {
      for (const variant of ["easeIn", "easeOut", "easeInOut"]) {
        assert.equal(typeof easings[`${variant}${family}`], "function", `${variant}${family}`);
      }
    }
  });
  it("every one starts at 0 and ends at 1", () => {
    for (const [name, easing] of Object.entries(easings)) {
      close(easing(0), 0, `${name}(0)`);
      close(easing(1), 1, `${name}(1)`);
    }
  });
  it("InOut variants are in the middle of the way in the middle of the time", () => {
    for (const [name, easing] of Object.entries(easings)) {
      if (name.startsWith("easeInOut")) {
        close(easing(0.5), 0.5, `${name}(0.5)`);
      }
    }
  });
  it("the same results as the formulas from easings.net", () => {
    for (const [name, expected] of Object.entries(reference)) {
      for (let i = 0; i <= 200; i += 1) {
        const x = i / 200;

        close(get(name)(x), expected(x), `${name}(${x})`);
      }
    }
  });
  it("bounce - known values", () => {
    close(get("easeOutBounce")(0.5), 0.765625, "easeOutBounce(0.5)");
    close(get("easeInBounce")(0.5), 1 - 0.765625, "easeInBounce(0.5)");
    close(get("easeOutBounce")(1 / 2.75), 1, "easeOutBounce at the first hit of the ground");
  });
  it("Back and Elastic leave the 0 - 1 range, the others never do", () => {
    for (const [name, easing] of Object.entries(easings)) {
      let min = 0;
      let max = 1;

      for (let i = 0; i <= 500; i += 1) {
        const v = easing(i / 500);

        min = Math.min(min, v);
        max = Math.max(max, v);
      }

      const leaves = min < -1e-9 || max > 1 + 1e-9;

      assert.equal(leaves, /Back|Elastic/.test(name), `${name}: min ${min}, max ${max}`);
    }
  });
  it("toCss", () => {
    assert.equal(toCss(get("linear"), 4), "linear(0, 0.25, 0.5, 0.75, 1)");
    assert.equal(toCss(get("easeInQuad"), 2), "linear(0, 0.25, 1)");

    const css = toCss(get("easeOutElastic"));

    assert.match(css, /^linear\(0, .*, 1\)$/);
    assert.equal(css.split(",").length, 61);
  });
});
