import { describe, it } from "node:test";

import assert from "node:assert/strict";

import { add, bestSingle, formatTime, MAX_RESULTS, parse, serialize, wins, type Result } from "./leaderboard.ts";

/**
/bin/bash test.sh src/libs/leaderboard.test.ts
 */

const r = (mode: Result["mode"], winner: string, seconds: number, moves: number = 10): Result => ({
  mode,
  winner,
  seconds,
  moves,
  date: "2026-12-01T10:00:00.000Z",
});

describe("leaderboard", () => {
  it("parse - nothing stored", () => {
    assert.deepEqual(parse(null), []);
    assert.deepEqual(parse(undefined), []);
    assert.deepEqual(parse(""), []);
  });
  it("parse - broken data never throws", () => {
    assert.deepEqual(parse("{not json"), []);
    assert.deepEqual(parse('{"a":1}'), []);
    assert.deepEqual(parse("null"), []);
  });
  it("parse - invalid entries are skipped", () => {
    const good = r("double", "Tom", 12.5);

    const json = JSON.stringify([good, null, 5, { mode: "triple" }, { ...good, seconds: "fast" }]);

    assert.deepEqual(parse(json), [good]);
  });
  it("serialize + parse", () => {
    const list = [r("double", "Tom", 12.5), r("single", "", 40)];

    assert.deepEqual(parse(serialize(list)), list);
  });
  it("add - doesn't change the original, keeps the newest MAX_RESULTS", () => {
    const list: Result[] = [];

    const one = add(list, r("single", "", 1));

    assert.equal(list.length, 0);
    assert.equal(one.length, 1);

    let many: Result[] = [];

    for (let i = 0; i < MAX_RESULTS + 5; i += 1) {
      many = add(many, r("single", "", i));
    }

    assert.equal(many.length, MAX_RESULTS);
    assert.equal(many[0]?.seconds, 5);
    assert.equal(many[many.length - 1]?.seconds, MAX_RESULTS + 4);
  });
  it("wins - counted per name, only two players games, the best first", () => {
    const list = [
      r("double", "Tom", 30),
      r("double", "Ann", 20),
      r("double", "Tom", 12),
      r("single", "", 5),
      r("double", "Ann", 25),
      r("double", "Tom", 50),
      r("double", "Bob", 9),
    ];

    assert.deepEqual(wins(list), [
      { name: "Tom", wins: 3, best: 12 },
      { name: "Ann", wins: 2, best: 20 },
      { name: "Bob", wins: 1, best: 9 },
    ]);
  });
  it("wins - the same number of wins: faster best time first", () => {
    assert.deepEqual(
      wins([r("double", "Slow", 40), r("double", "Fast", 10)]).map((w) => w.name),
      ["Fast", "Slow"],
    );
  });
  it("bestSingle - fastest first, then less moves, limited", () => {
    const list = [r("single", "", 30, 50), r("double", "Tom", 1), r("single", "", 10, 80), r("single", "", 10, 60)];

    assert.deepEqual(
      bestSingle(list).map((x) => [x.seconds, x.moves]),
      [
        [10, 60],
        [10, 80],
        [30, 50],
      ],
    );

    assert.equal(bestSingle(list, 2).length, 2);
  });
  it("bestSingle - only the given size of the board, missing size means 5", () => {
    const list = [r("single", "", 30), { ...r("single", "", 99), size: 7 }, { ...r("single", "", 20), size: 5 }];

    assert.deepEqual(
      bestSingle(list).map((x) => x.seconds),
      [20, 30],
    );

    assert.deepEqual(
      bestSingle(list, 10, 7).map((x) => x.seconds),
      [99],
    );

    assert.deepEqual(parse(serialize(list)), list);
  });
  it("formatTime", () => {
    assert.equal(formatTime(0), "0:00.0");
    assert.equal(formatTime(7.04), "0:07.0");
    assert.equal(formatTime(59.96), "1:00.0");
    assert.equal(formatTime(75.34), "1:15.3");
    assert.equal(formatTime(600), "10:00.0");
  });
});
