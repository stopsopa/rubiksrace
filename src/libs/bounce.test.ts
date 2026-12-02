import { describe, it } from "node:test";

import assert from "node:assert/strict";

import { at, bounce, inertia, limit, tiles, type Body } from "./bounce.ts";

/**
/bin/bash test.sh src/libs/bounce.test.ts
 */

// a brick of one tile (10px) in given place
const one = (x: number, y: number, vx: number, vy: number, omega: number = 0): Body => ({
  x,
  y,
  angle: 0,
  vx,
  vy,
  omega,
  cells: [[0, 0]],
  inertia: inertia([[0, 0]], 10),
});

// two tiles next to each other: centres 5px left and right of the centre of the brick
const two = (x: number, y: number, vx: number, vy: number): Body => {
  const cells: [number, number][] = [
    [-5, 0],
    [5, 0],
  ];

  return { x, y, angle: 0, vx, vy, omega: 0, cells, inertia: inertia(cells, 10) };
};

const close = (actual: number, expected: number) =>
  assert.ok(Math.abs(actual - expected) < 1e-9, `${actual} is not ${expected}`);

const energy = (b: Body) => (b.vx * b.vx + b.vy * b.vy + b.inertia * b.omega * b.omega) / 2;

describe("bounce at", () => {
  it("moves and turns, the original stays", () => {
    const body = one(1, 2, 3, -4, 0.5);

    const later = at(body, 2);

    assert.deepEqual([later.x, later.y, later.angle], [7, -6, 1]);

    assert.deepEqual([body.x, body.y, body.angle], [1, 2, 0]);
  });
});

describe("bounce tiles", () => {
  it("not rotated", () => {
    assert.deepEqual(tiles(two(100, 50, 0, 0)), [
      [95, 50],
      [105, 50],
    ]);
  });
  it("quarter of a turn", () => {
    const [first, second] = tiles({ ...two(100, 50, 0, 0), angle: Math.PI / 2 });

    close(first?.[0] ?? NaN, 100);
    close(first?.[1] ?? NaN, 45);
    close(second?.[0] ?? NaN, 100);
    close(second?.[1] ?? NaN, 55);
  });
});

describe("bounce bounce", () => {
  it("too far: nothing", () => {
    const a = one(0, 0, 5, 0);

    const b = one(30, 0, -5, 0);

    assert.equal(bounce(a, b, 12), false);

    assert.deepEqual([a.vx, b.vx], [5, -5]);
  });
  it("head-on: equal bodies swap their speeds", () => {
    const a = one(0, 0, 5, 0);

    const b = one(11, 0, -3, 0);

    assert.equal(bounce(a, b, 12), true);

    close(a.vx, -3);
    close(b.vx, 5);
    close(a.vy, 0);
    close(b.vy, 0);
    close(a.omega, 0);
    close(b.omega, 0);
  });
  it("one standing: it takes the whole speed", () => {
    const a = one(0, 0, 0, 4);

    const b = one(0, 11, 0, 0);

    assert.equal(bounce(a, b, 12), true);

    close(a.vy, 0);
    close(b.vy, 4);
  });
  it("touching but moving apart: nothing (they never stick)", () => {
    const a = one(0, 0, -5, 0);

    const b = one(11, 0, 3, 0);

    assert.equal(bounce(a, b, 12), false);

    assert.deepEqual([a.vx, b.vx], [-5, 3]);
  });
  it("right after a bounce they are moving apart", () => {
    const a = one(0, 0, 5, 1);

    const b = one(8, 8, -2, -4);

    assert.equal(bounce(a, b, 12), true);

    assert.equal(bounce(a, b, 12), false);
  });
  it("a hit away from the centre spins the brick, momentum and energy stay", () => {
    // a comes from below and hits the right tile of b
    const a = one(5, 11, 0, -6);

    const b = two(0, 0, 0, 0);

    const before = { px: a.vx + b.vx, py: a.vy + b.vy, energy: energy(a) + energy(b) };

    assert.equal(bounce(a, b, 12), true);

    assert.ok(b.omega < 0, `b should turn counterclockwise on the screen, omega: ${b.omega}`);

    assert.ok(b.vy < 0, "b should be pushed up");

    close(a.vx + b.vx, before.px);
    close(a.vy + b.vy, before.py);
    close(energy(a) + energy(b), before.energy);
  });
  it("exactly in the same place: still pushed apart", () => {
    const a = one(0, 0, 1, 0);

    const b = one(0, 0, -1, 0);

    assert.equal(bounce(a, b, 12), true);

    assert.ok(a.vx < 0 && b.vx > 0);
  });
});

describe("bounce limit", () => {
  it("too fast", () => {
    const body = one(0, 0, 30, 40, 9);

    limit(body, 1, 10, 2);

    close(body.vx, 6);
    close(body.vy, 8);
    close(body.omega, 2);
  });
  it("too slow", () => {
    const body = one(0, 0, 0.3, -0.4, -9);

    limit(body, 5, 10, 2);

    close(body.vx, 3);
    close(body.vy, -4);
    close(body.omega, -2);
  });
  it("standing", () => {
    const body = one(0, 0, 0, 0);

    limit(body, 5, 10, 2);

    close(Math.hypot(body.vx, body.vy), 5);
  });
  it("in the limits: not changed", () => {
    const body = one(0, 0, 3, 4, 1);

    limit(body, 1, 10, 2);

    assert.deepEqual([body.vx, body.vy, body.omega], [3, 4, 1]);
  });
});
