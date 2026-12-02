import { describe, it, mock } from "node:test";

import assert from "node:assert/strict";

import countdown from "./countdown.ts";

/**
/bin/bash test.sh src/libs/countdown.test.ts
 */

function setup(from: number, step: number) {
  const calls: (number | string)[] = [];

  const stop = countdown({
    from,
    step,
    onTick: (n) => calls.push(n),
    onDone: () => calls.push("done"),
  });

  return { calls, stop };
}

describe("countdown", () => {
  it("the first number at once, the next ones every step, then done", () => {
    mock.timers.enable({ apis: ["setTimeout"] });

    try {
      const { calls } = setup(3, 800);

      assert.deepEqual(calls, [3]);

      mock.timers.tick(799);

      assert.deepEqual(calls, [3]);

      mock.timers.tick(1);

      assert.deepEqual(calls, [3, 2]);

      mock.timers.tick(800);

      assert.deepEqual(calls, [3, 2, 1]);

      mock.timers.tick(800);

      assert.deepEqual(calls, [3, 2, 1, "done"]);

      // nothing more, ever
      mock.timers.tick(10000);

      assert.deepEqual(calls, [3, 2, 1, "done"]);
    } finally {
      mock.timers.reset();
    }
  });
  it("from 1", () => {
    mock.timers.enable({ apis: ["setTimeout"] });

    try {
      const { calls } = setup(1, 100);

      assert.deepEqual(calls, [1]);

      mock.timers.tick(100);

      assert.deepEqual(calls, [1, "done"]);
    } finally {
      mock.timers.reset();
    }
  });
  it("stopped: nothing is called anymore", () => {
    mock.timers.enable({ apis: ["setTimeout"] });

    try {
      const { calls, stop } = setup(3, 100);

      mock.timers.tick(100);

      stop();

      mock.timers.tick(10000);

      assert.deepEqual(calls, [3, 2]);

      // safe to call again
      stop();
    } finally {
      mock.timers.reset();
    }
  });
  it("stopped from onTick", () => {
    mock.timers.enable({ apis: ["setTimeout"] });

    try {
      const calls: number[] = [];

      let stop: (() => void) | undefined;

      stop = countdown({
        from: 3,
        step: 100,
        onTick: (n) => {
          calls.push(n);

          if (n === 2) {
            stop?.();
          }
        },
        onDone: () => calls.push(0),
      });

      mock.timers.tick(10000);

      assert.deepEqual(calls, [3, 2]);
    } finally {
      mock.timers.reset();
    }
  });
  it("wrong from", () => {
    assert.throws(() => setup(0, 100), /from should be an integer above 0/);

    assert.throws(() => setup(1.5, 100), /from should be an integer above 0/);
  });
});
