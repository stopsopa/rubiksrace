import { describe, it } from "node:test";

import assert from "node:assert/strict";

import fs from "node:fs";

import path from "node:path";

import { DEFAULT_STYLE, isStyleName, label, styles } from "./list.ts";

/**
/bin/bash test.sh src/styles/list.test.ts
 */

const dir = import.meta.dirname;

const directories = fs
  .readdirSync(dir, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)
  .sort();

describe("styles", () => {
  it("list.ts says the same as the directories", () => {
    assert.deepEqual([...styles].sort(), directories);
  });
  it("every style has style.css and index.ts", () => {
    for (const name of styles) {
      for (const file of ["style.css", "index.ts"]) {
        assert.ok(fs.existsSync(path.join(dir, name, file)), `src/styles/${name}/${file} doesn't exist`);
      }
    }
  });
  it("css of a style works only for that style", () => {
    for (const name of styles) {
      const css = fs.readFileSync(path.join(dir, name, "style.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

      // every block of rules ("selector {") which is not an at-rule or a step of keyframes
      const selectors = [...css.matchAll(/(?:^|[{}])\s*([^{}@]+?)\s*\{/g)]
        .map((match) => (match[1] ?? "").trim())
        .filter((selector) => !/^(from|to|[\d.,\s%]+)$/.test(selector));

      assert.ok(selectors.length > 0, `src/styles/${name}/style.css has no rules`);

      for (const selector of selectors) {
        for (const part of selector.split(",")) {
          assert.ok(
            part.trim().startsWith(`.rubiks[data-style="${name}"]`),
            `src/styles/${name}/style.css: selector >${part.trim()}< doesn't start with .rubiks[data-style="${name}"]`,
          );
        }
      }
    }
  });
  it("css of a style doesn't touch what belongs to the game (see README.md)", () => {
    for (const name of styles) {
      const css = fs.readFileSync(path.join(dir, name, "style.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

      for (const forbidden of ["backdrop-filter", "position: fixed"]) {
        assert.ok(!css.includes(forbidden), `src/styles/${name}/style.css uses "${forbidden}"`);
      }
    }
  });
  it("the default is the first on the list", () => {
    assert.equal(DEFAULT_STYLE, styles[0]);
    assert.equal(DEFAULT_STYLE, "ceramic");
  });
  it("isStyleName", () => {
    assert.equal(isStyleName("ceramic"), true);
    assert.equal(isStyleName("nope"), false);
    assert.equal(isStyleName(undefined), false);
  });
  it("label", () => {
    assert.equal(label("ceramic"), "Ceramic");
    assert.equal(label("lego-bricks"), "Lego bricks");
    assert.equal(label("paper_notes"), "Paper notes");
  });
});
