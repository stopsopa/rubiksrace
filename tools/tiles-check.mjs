/**
 * Checks a style of the tiles (src/styles/<name>/) in a real browser and takes screenshots of it.
 * The way to see a style without opening the game, made for working on styles (also by an AI): see PLUGIN_LIKE_STYLES.md
 *
 * Usage (from the root of the project, after "pnpm run transpile"):
 *
 *   pnpm run tiles:check ceramic                 one style
 *   pnpm run tiles:check ceramic glass slime     few of them
 *   pnpm run tiles:check                         all styles from src/styles/list.ts
 *
 * For each style it loads the game with that style, makes a real move, and checks:
 *   - the style was loaded and no error was reported
 *   - the tile (the element owned by the game) still has what makes the moves fast: will-change, transition, position
 *   - the face has the size of the tile and not more than 12 children
 *   - nothing is animated forever, and nothing is animated anymore 1.3s after a move
 *   - the moved tile landed exactly in its cell
 * and saves three pictures to var/tiles-check/ (LOOK at them, the checks above say nothing about the beauty):
 *   <name>.png         two players, classic 5 x 5 board on a tablet
 *   <name>-zoom.png    all six colours from close: red, orange, yellow, white, green / blue, red, orange, yellow, white
 *   <name>-small.png   9 x 9 board on a phone: the smallest tiles the game can show
 *
 * Exit code 1 when any style has a problem.
 *
 * It starts its own copy of server.js on a free port and stops it at the end, a running dev.sh is not touched.
 * Needs Google Chrome: path from env var CHROME_PATH, or the standard place of the system.
 */
import puppeteer from "puppeteer-core";

import { spawn } from "node:child_process";

import fs from "node:fs";

import net from "node:net";

import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");

const out = path.join(root, "var", "tiles-check");

const chrome = [
  process.env.CHROME_PATH,
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium-browser",
  "/usr/bin/chromium",
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
].find((file) => file && fs.existsSync(file));

if (!chrome) {
  console.log("tools/tiles-check.mjs error: Google Chrome not found, set env var CHROME_PATH to its executable");

  process.exit(1);
}

let names = process.argv.slice(2);

if (names.length === 0) {
  // src/styles/list.ts without transpiling it: names are the quoted words of the "styles" array
  const list = fs.readFileSync(path.join(root, "src", "styles", "list.ts"), "utf8");

  names = [...(list.match(/export const styles = \[([\s\S]*?)\]/)?.[1] ?? "").matchAll(/"([^"]+)"/g)].map((m) => m[1]);
}

const port = await new Promise((resolve) => {
  const probe = net.createServer();

  probe.listen(0, () => {
    const { port } = probe.address();

    probe.close(() => resolve(port));
  });
});

const server = spawn(process.execPath, ["server.js"], {
  cwd: root,
  env: { ...process.env, NODE_API_PORT: String(port), NODE_OPTIONS: "" },
  stdio: "ignore",
});

const base = `http://localhost:${port}`;

for (let i = 0; ; i += 1) {
  try {
    if ((await fetch(`${base}/ping`)).ok) {
      break;
    }
  } catch (e) {
    if (i > 50) {
      console.log("tools/tiles-check.mjs error: server.js didn't start");

      server.kill();

      process.exit(1);
    }

    await new Promise((resolve) => setTimeout(resolve, 100));
  }
}

fs.mkdirSync(out, { recursive: true });

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const browser = await puppeteer.launch({ executablePath: chrome, headless: true });

let failed = false;

try {
  for (const name of names) {
    const open = async ({ width, height, size }) => {
      const page = await browser.newPage();

      const errors = [];

      // the game asks giphy for a picture at the start: not needed here, and the key has a limit
      await page.setRequestInterception(true);

      page.on("request", (request) => (request.url().includes("giphy.com") ? request.abort() : request.continue()));

      page.on("pageerror", (e) => errors.push(`error in the page: ${e.message}`));

      page.on("console", (message) => {
        const text = message.text();

        if (message.type() === "error" && !text.includes("ERR_FAILED")) {
          errors.push(`console.error: ${text}`);
        }

        // what Rubiks.ts / Matrix.ts / the styles print when something of a style fails
        if (/of the style failed|can't be loaded|staying with/.test(text)) {
          errors.push(`console: ${text}`);
        }
      });

      page.on("response", (response) => {
        if (response.status() >= 400 && response.url().includes("/styles/")) {
          errors.push(`${response.status()} ${response.url()}`);
        }
      });

      await page.evaluateOnNewDocument(
        (name, size) => {
          const set = (key, value) => localStorage.setItem(`rubiks_race_${key}`, value);

          set("style", name);
          set("mode", "two");
          set("size", size);
          set("background", "off");
          set("duration", "normal");
          set("sound_player1", "none");
          set("sound_player2", "none");
        },
        name,
        size,
      );

      await page.setViewport({ width, height, deviceScaleFactor: 2 });

      await page.goto(`${base}/src/game.html`, { waitUntil: "networkidle0" });

      // two players: the round starts with "3, 2, 1, GO", until it is gone the boards are locked and covered
      await page.waitForFunction(() => !document.querySelector(".rubiks.counting, .rubiks.go"), { timeout: 10000 });

      await sleep(900);

      return { page, errors };
    };

    const { page, errors } = await open({ width: 768, height: 1024, size: "5" });

    const info = await page.evaluate(async () => {
      const instance = window.instance;

      const tiles = instance.mb.m.flat().filter((cell) => cell !== 0);

      const first = tiles[0];

      const tile = getComputedStyle(first.element);

      const problems = [];

      if (document.querySelector(".rubiks").dataset.style !== localStorage.getItem("rubiks_race_style")) {
        problems.push("the style was not applied (attribute data-style is not set): it could not be loaded");
      }

      if (tile.willChange !== "transform") {
        problems.push(`the tile lost "will-change: transform" (now: ${tile.willChange})`);
      }

      if (!tile.transitionProperty.includes("transform")) {
        problems.push(`the tile lost its transition of transform (now: ${tile.transitionProperty})`);
      }

      if (tile.position !== "absolute") {
        problems.push(`position of the tile was changed (now: ${tile.position})`);
      }

      for (const cell of tiles) {
        const a = cell.element.getBoundingClientRect();

        const b = cell.face.getBoundingClientRect();

        if (Math.abs(a.width - b.width) > 1.5 || Math.abs(a.height - b.height) > 1.5) {
          problems.push(
            `the face has different size than the tile: ${b.width} x ${b.height} vs ${a.width} x ${a.height}`,
          );

          break;
        }

        if (cell.face.children.length > 12) {
          problems.push(`more than 12 children in a face: ${cell.face.children.length}`);

          break;
        }
      }

      const forever = document
        .getAnimations()
        .filter((a) => a.effect?.getTiming().iterations === Infinity && a.effect.target?.closest?.(".face"));

      if (forever.length > 0) {
        problems.push(`animations of the faces which never end: ${forever.length}`);
      }

      // a real move: the tile next to the blank
      const matrix = instance.mb;

      let blank;

      matrix.m.forEach((row, r) => row.forEach((cell, c) => cell === 0 && (blank = [r, c])));

      const col = blank[1] === 0 ? 1 : blank[1] - 1;

      const moving = matrix.m[blank[0]][col];

      const board = matrix.parent.getBoundingClientRect();

      matrix.parent.dispatchEvent(
        new PointerEvent("pointerdown", {
          bubbles: true,
          clientX: board.left + col * matrix.boxSpan + matrix.boxSpan / 2,
          clientY: board.top + blank[0] * matrix.boxSpan + matrix.boxSpan / 2,
        }),
      );

      await new Promise((resolve) => setTimeout(resolve, 1300));

      const expected = board.left + blank[1] * matrix.boxSpan + matrix.boxMargin / 2;

      const landed = moving.element.getBoundingClientRect().left;

      if (Math.abs(landed - expected) > 1.5) {
        problems.push(`the moved tile is not in its cell: left ${landed}, expected ${expected}`);
      }

      const still = document
        .getAnimations()
        .filter((a) => a.playState === "running" && a.effect?.target?.closest?.(".rubiks > div:not(.background)"));

      if (still.length > 0) {
        problems.push(`animations still running 1.3s after a move: ${still.length}`);
      }

      return { problems, children: first.face.children.length };
    });

    await page.screenshot({ path: path.join(out, `${name}.png`) });

    // all six colours next to each other, from close
    await page.evaluate(() => {
      const matrix = window.instance.mb;

      const order = ["RED", "ORANGE", "YELLOW", "WHITE", "GREEN", "BLUE"];

      const numbers = { RED: 1, GREEN: 2, BLUE: 3, WHITE: 4, YELLOW: 5, ORANGE: 6 };

      matrix.m
        .flat()
        .filter((cell) => cell !== 0)
        .slice(0, 10)
        .forEach((cell, i) => {
          const color = order[i % order.length];

          cell.element.dataset.color = color;

          cell.color = numbers[color];

          matrix.decorate(cell);
        });
    });

    await sleep(300);

    const clip = await page.evaluate(() => {
      const matrix = window.instance.mb;

      const board = matrix.parent.getBoundingClientRect();

      return { x: board.left, y: board.top, width: matrix.boxSpan * 5, height: matrix.boxSpan * 2 };
    });

    await page.screenshot({ path: path.join(out, `${name}-zoom.png`), clip });

    await page.close();

    const small = await open({ width: 390, height: 844, size: "9" });

    await small.page.screenshot({ path: path.join(out, `${name}-small.png`) });

    await small.page.close();

    const all = [...info.problems, ...errors, ...small.errors];

    if (all.length > 0) {
      failed = true;
    }

    console.log(
      `${name.padEnd(14)} ${all.length > 0 ? `PROBLEMS:\n   ${all.join("\n   ")}\n  ` : "ok"} | children of a face: ${info.children} | pictures: var/tiles-check/${name}{,-zoom,-small}.png`,
    );
  }
} finally {
  await browser.close();

  server.kill();
}

process.exit(failed ? 1 : 0);
