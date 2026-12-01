# Suggested changes

Nothing from the list below is implemented, it waits for your decision.
Each point has: what is wrong, why it matters, and what exactly to do.

Points are ordered by importance inside each section. Markers:

- 🔴 real bug or security issue
- 🟠 worth doing, visible to the players or to you during development
- 🟢 cleanup, cheap, no visible effect

For the record, what was already done in this round (so it is NOT on the list):
yarn → pnpm, webpack/babel/sass/jest removed, game rewritten to TypeScript with per-file transpilation (native ESM, no bundling),
`typecheck` / `transpile` commands in `xx.ts`, github actions reconfigured, single player layout takes the full height,
false "you win" fixed (see [note at the end](#what-caused-the-false-you-win)).

---

## 1. The game

### 1.1 🔴 Keys `1` and `2` force the win, also while typing a name of the player

**Where:** `src/libs/Rubiks.ts`, block `// keybindings` in `init()`.

**Problem:** `keydown` listener on `document` calls `checkPlayer1(true)` / `checkPlayer2(true)` which skips the comparison and announces the win.
It is a debug leftover. Because it listens on the whole document it also fires when you type in the "Player 1" / "Player 2"
inputs in the options dialog: name `Tom2` shows "you win" in the middle of typing. On a computer any accidental `1` / `2` ends the game.

**Solution:** remove the block, or keep it only for development:

```ts
// keybindings - only with ?debug in the url
if (new URLSearchParams(location.search).has("debug")) {
  const event = (e: KeyboardEvent) => {
    if (e.target instanceof HTMLInputElement) {
      return;
    }
    if (e.key === "1") this.checkPlayer1(true);
    if (e.key === "2") this.checkPlayer2(true);
  };
  document.addEventListener("keydown", event);
  unmountEvents.push(() => document.removeEventListener("keydown", event));
}
```

### 1.2 🔴 After the win the game is not finished: dialog can be closed with Esc and the loser can keep playing

**Where:** `src/libs/Rubiks.ts` `checkPlayer1()` / `checkPlayer2()`, `src/libs/Modal.ts`.

**Problem:** the "win" dialog hides the `close` button, but native `<dialog>` still closes on `Esc` (keyboard, also bluetooth keyboard of iPad).
After that both boards are still active: the winner's every next move which keeps the pattern announces the win again
(confetti + sound + new giphy request each time), and the second player can "win" too.

**Solution:** keep the state of the round and block `Esc` for the win dialog.

```ts
// Rubiks.ts - new field
finished: boolean = false;

// init(): new round
this.finished = false;

// checkPlayer1() and checkPlayer2(), first line
if (this.finished) {
  return;
}
// ... and inside the "if (compareElements(...) || force) {"
this.finished = true;
```

```ts
// Rubiks.ts init(), next to other listeners: Esc can't close the dialog when it presents the winner
const dialog = q<HTMLDialogElement>(this.parent, `dialog[data-function="options"]`);
const cancel = (e: Event) => {
  if (this.finished) {
    e.preventDefault();
  }
};
dialog.addEventListener("cancel", cancel);
unmountEvents.push(() => dialog.removeEventListener("cancel", cancel));
```

Additionally `Matrix.ts` could ignore clicks when the round is finished: pass a `() => boolean` "is locked" callback to `Matrix`
and `return` at the top of the event handler in `mountEvents()`.

### 1.3 🔴 Names of the players are inserted as html

**Where:** `src/libs/Rubiks.ts`: `text.innerHTML = \`${this.player1} win\``, the same for `player2`.

**Problem:** name comes from the input and from `localStorage`, and lands in `innerHTML`. Name `<img src=x onerror=alert(1)>` executes.
It is "only" self-XSS (nobody else can set your name), but it is free to fix. Also an empty name gives the message `" win"`.

**Solution:**

```ts
text.textContent = `${this.player1 || "Player 1"} wins`;
// ...
text.textContent = `${this.player2 || "Player 2"} wins`;
// and for single mode
text.textContent = "You win";
```

### 1.4 🟠 Failing giphy leaves an empty "you win" dialog and an unhandled rejection

**Where:** `src/rubiks-mount.entry.ts` `getImage()`, `src/libs/Rubiks.ts` `optionsOpen()` (`this.opt.getImage(...)` is not awaited, no catch).

**Problem:** the beta giphy key is limited (around 100 requests per hour) and needs network. When the request fails the promise rejects,
nobody catches it, and the dialog shows an empty 200x200 box. The image also pops in late: request starts only after the win.

**Solution:** fallback to the image which is already in the repository, plus fetch the next image in advance:

```ts
// src/rubiks-mount.entry.ts
const FALLBACK = new URL("./img/youwin.jpg", import.meta.url).href;

let next: Promise<string> | undefined;

function preload() {
  next = giphyRandom(GIPHY_API_KEY!, "you win meme")
    .then((url) => {
      new Image().src = url; // warm up the browser cache
      return url;
    })
    .catch(() => FALLBACK);
}

preload();

async function getImage(imagebox: HTMLElement) {
  imagebox.innerHTML = "";

  const img = document.createElement("img");

  img.src = (await next) ?? FALLBACK;

  img.onerror = () => (img.src = FALLBACK);

  imagebox.appendChild(img);

  preload(); // for the next round
}
```

Also change the default `getImage` in `Rubiks.ts` from `https://stopsopa.github.io/sounds/img/youwin.jpg` to the same local file,
and delete one of the two identical files `src/youwin.jpg` / `src/img/youwin.jpg` (nothing references either of them today).

### 1.5 🟠 Seven "click" sounds are downloaded on every start and never played

**Where:** `src/libs/Rubiks.ts` `this.soundAction = new SoundsSet({...})`, `src/libs/SoundsSet.ts`, `src/libs/SoundsRandom.ts`.

**Problem:**

- `SoundsSet` constructor does `fetch()` of 7 files, but `soundAction.randomPlay()` is never called: pure waste of transfer on every page load.
- `SoundsRandom`: `nextPreload()` / `nextPlay()` are never used, `nextPreload()` in the constructor downloads one extra file.
- Preloading with `fetch()` does not guarantee that `new Audio(url)` will reuse it (depends on cache headers), so the win sound can still be late.
- `audio.play()` returns a promise which rejects when the browser blocks the sound, and nobody catches it.

**Solution (pick one for the click sounds):**

- a) delete `soundAction` from `Rubiks.ts` and delete `SoundsSet.ts`, or
- b) really use it: call `this.soundAction.randomPlay("pop")` from the `compare` callbacks, only when a tile moved
  (`Matrix` would have to tell if the click changed anything).

For `SoundsRandom.ts` keep one preloaded `Audio` element instead of `fetch()`:

```ts
class SoundsRandom {
  list: string[];
  next: HTMLAudioElement;

  constructor(list: string[]) {
    this.list = list;
    this.next = this.prepare();
  }

  prepare() {
    const audio = new Audio(this.list[Math.floor(Math.random() * this.list.length)]);
    audio.preload = "auto";
    return audio;
  }

  randomPlay() {
    this.next.play().catch(() => {}); // blocked by the browser: not a reason to crash
    this.next = this.prepare();
  }
}
```

### 1.6 🟠 Two events for one tap, tiles can't be reached precisely on small screens

**Where:** `src/libs/Matrix.ts` `mountEvents()`.

**Problem:** the same handler is attached to `touchstart` and `mousedown`. It works because `preventDefault()` on `touchstart` suppresses the emulated mouse event,
but it is fragile (a passive listener would double every move) and it ignores pens. A tap exactly in the gap between tiles hits the parent, not a tile, and does nothing.

**Solution:** one `pointerdown` listener, and resolve the tile from coordinates instead of from `e.target`:

```ts
const event = (e: PointerEvent) => {
  e.preventDefault();

  const boxSpan = this.boxSpan;

  if (!boxSpan) {
    return;
  }

  const rect = this.parent.getBoundingClientRect();

  // works also for a tap in the gap between tiles
  const clickedcol = Math.floor((e.clientX - rect.left) / boxSpan);
  const clickedrow = Math.floor((e.clientY - rect.top) / boxSpan);

  if (clickedrow < 0 || clickedrow >= this.rows || clickedcol < 0 || clickedcol >= this.rows) {
    return;
  }
  // ... the rest stays as it is
};

this.parent.addEventListener("pointerdown", event);
```

`touch-action: none` is already set on `.rubiks`, which `pointerdown` needs. `data-row` / `data-col` attributes are then not needed anymore.

### 1.7 🟠 State of the game lives in the DOM (win = comparison of `class` attributes)

**Where:** `src/libs/Rubiks.ts` `compareElements()`, `src/libs/Matrix.ts` (`m` is a matrix of DOM elements).

**Problem:** two tiles are "the same colour" when `a.getAttribute("class") === b.getAttribute("class")`.
The moment anybody adds a second class to a tile (animation, highlight of the correct tile, hint...) the win detection silently stops working.
It is also why the logic of the game can't be unit tested without a browser: only the `move*` functions have tests, not "click → new state → win".

**Solution:** keep colours in the model, DOM only draws it.

```ts
// Matrix.ts
type Tile = { color: Color; element: HTMLElement };

export type Cell = Tile | Blank;

// randomizeColors(): instead of only adding the class
this.m[row][col] = { color, element };
element.classList.add(String(map[color]));

// new method: what the rules of the game care about
colors(): (Color | Blank)[][] {
  return this.m.map((row) => row.map((cell) => (cell === BLANK ? BLANK : cell.color)));
}
```

```ts
// Rubiks.ts
function isSolved(pattern: Matrix, board: Matrix) {
  return compare(pattern.colors(), board.colors(), (a, b) => a === b);
}
```

Next step (optional): move "click on row/col → new matrix" to a pure function `click(m, row, col)` in its own file and test it in `node:test`
together with `compare()`: the whole game logic covered without a browser.

### 1.8 🟠 Options button is 11px and exists only for player 1

**Where:** `src/libs/Rubiks.css` (`.botstat button`, `.topstat button`), html in `Rubiks.ts`.

**Problem:** the cog is a 11px emoji on the left edge: hard to hit for an adult, harder for a child, recommended minimum for touch is 44px.
`.topstat` contains a `mode` button with `opacity: 0` which has no handler at all: invisible dead element, which still takes height.

**Solution:**

```css
.rubiks > div.botstat button {
  font-size: 22px;
  min-width: 44px;
  min-height: 44px;
}
```

and in the html of `Rubiks.ts` either remove `<button>mode</button>` from `.topstat` (then the pattern is not exactly in the middle between boards,
give `.topstat` the same `min-height: 44px`), or make it a real second cog for player 2: `<button data-function="options">⚙️</button>`
(the click handler already matches `button[data-function="options"]`, `.topstat` is already rotated 180deg).

### 1.9 🟠 Tiles are not centred: whole board is shifted by half of the gap

**Where:** `src/libs/Matrix.ts` `resize()`, `src/libs/Rubiks.css` (`transform: translate(var(--box-*-margin), ...)`).

**Problem:** each tile is `span - margin` wide and moved by a full `margin` right and down. So there is a gap of `margin` on the left/top of the board
and none on the right/bottom. Visible in single player on a narrow screen: last column touches the edge of the screen, first one does not.

**Solution:** move tiles by half of the margin. In `Matrix.ts resize()`:

```ts
this.element.style.setProperty(`--box-${this.name}-margin`, `${boxMargin}px`);
this.element.style.setProperty(`--box-${this.name}-offset`, `${boxMargin / 2}px`); // new
```

in `Rubiks.css`, for `top`, `mid` and `bot`:

```css
transform: translate(var(--box-bot-offset), var(--box-bot-offset));
```

### 1.10 🟠 Single player in landscape: pattern above the board wastes the width

**Where:** `src/libs/Rubiks.css`.

**Problem:** on a landscape screen (iPad lying, laptop) the height is the scarce dimension. Pattern stacked above the board takes 2/7 of it,
and there are wide empty areas on the sides.

**Solution:** in landscape put the pattern next to the board, board then gets 100% of the height:

```css
@media (orientation: landscape) {
  .rubiks.single {
    flex-direction: row;
  }
  .rubiks.single > div.mid {
    flex-grow: 2;
    min-width: 0;
  }
  .rubiks.single > div.bot {
    flex-grow: 5;
    min-width: 0;
  }
}
```

`Matrix.resize()` already takes `Math.min(height, width)` of its section, so no change in TypeScript is needed. Worth checking how `.botstat` (the cog) looks then.

### 1.11 🟢 `changeRows()` can't work

**Where:** `src/libs/Rubiks.ts` `changeRows()`, `src/libs/prepareRandomizedColorsSet.ts`.

**Problem:** `changeRows(7)` is accepted, but `prepareRandomizedColorsSet()` always produces 6 colours × 4 tiles + blank = 25 values, exactly a 5×5 board.
For 7×7 there are 49 cells, the 24 missing ones become "blank" and the game is broken. Method is not called from anywhere.

**Solution:** delete `changeRows()`. Or, to support other sizes, compute the number of tiles:

```ts
// board rows×rows has rows*rows - 1 tiles, pattern (rows-2)×(rows-2) has all cells filled
const cells = central ? rows * rows : rows * rows - 1;
const ofEachColor = Math.ceil(cells / list.length);
// push ofEachColor of every colour, shuffle, then tmp.length = cells; for the board push BLANK and shuffle again
```

and make sure the pattern never needs more tiles of one colour than the board has.

### 1.12 🟢 Leftovers

Small things, each is a one line deletion:

| Where | What | Do |
| --- | --- | --- |
| `src/libs/Confetti.ts` | `window.confetti = confetti` global, nothing reads it | delete the line and `confetti?` from `src/globals.d.ts` |
| `src/rubiks-mount.entry.ts` | `console.log("window.instance", ...)` on every start | delete |
| `build/preprocessed.js` (template in `libs/preprocessor.js`) | `log("const env = window.env")` on every start, `window.log` global | delete both from the template |
| `src/libs/log.ts` | `try/catch` around creating an arrow function can never catch anything | `export default (...args: unknown[]) => console.log("rubiks.js log", ...args);` |
| `src/libs/Rubiks.ts` html | 20 × `&nbsp;` used to make the dialog wider | delete, add `min-width: 260px;` to `.rubiks dialog` |
| `src/libs/resizeEvent.ts` | the callback is executed twice (`requestAnimationFrame` × 2), `window resize` and `document scroll` listeners duplicate `ResizeObserver` | leave only `ResizeObserver` and one `requestAnimationFrame` |
| `src/game.html` | `.parent { display: fixed; }` is not valid css (ignored by the browser), `<title>Document</title>` | `position: fixed; inset: 0;` and `<title>Rubik's Race</title>` |
| `src/index.html` | `<script src="/js/github.js">`: file is not in this repository, 404 locally (exists only on stopsopa.github.io) | accept or use the absolute url `https://stopsopa.github.io/js/github.js` |

---

## 2. GitHub Actions

### 2.1 🔴 Script injection through `toJson(github.event)`

**Where:** `.github/workflows/pipeline.yml`, steps `Debug github.event` and `Debug github`.

**Problem:**

```yaml
run: echo '${{ toJson(github.event) }}'
```

GitHub pastes the json into the shell script *before* bash sees it. The json contains texts controlled by other people:
title and body of a pull request, commit messages, branch names. One apostrophe in a commit message breaks the step (pipeline fails),
and `'; curl ... | sh; '` in a title of a pull request executes in your workflow. The workflow runs on `pull_request` and has `pages: write` and `id-token: write`.
`toJson(github)` additionally prints `github.token` into the script.

**Solution:** delete both steps. If you want to keep the debug, pass the data through env, never through the script text:

```yaml
- name: Debug github.event
  env:
    EVENT: ${{ toJson(github.event) }}
  run: echo "${EVENT}"
```

### 2.2 🔴 Pull requests are deployed to production

**Where:** `.github/workflows/pipeline.yml`, job `github-pages`.

**Problem:** workflow is triggered by `pull_request` and the deploy job has no condition, so opening a pull request tries to publish that branch
as the live game (unless the protection rules of the `github-pages` environment stop it, in which case every PR ends red).

**Solution:**

```yaml
      - name: Upload artifact
        if: github.ref == 'refs/heads/main'
        uses: actions/upload-pages-artifact@v3
        with:
          path: .

  github-pages:
    if: github.ref == 'refs/heads/main'
```

and move the `permissions:` block (`pages: write`, `id-token: write`) from the top of the file to the `github-pages` job, the `test` job needs only `contents: read`.

### 2.3 🟠 Whole repository is published as the website

**Where:** `.github/workflows/pipeline.yml` (`path: .`), `.github/clean_before_artifact.sh`.

**Problem:** the artifact is the working directory minus a few things removed by `clean_before_artifact.sh`. Published today: `*.ts` sources, tests,
`server.js`, `libs/`, `bash/`, all `*.sh`, `pnpm-lock.yaml`, `xx.ts`, `tsconfig*.json`. Every new file in the root becomes public unless somebody remembers to add `rm` to the script
(blacklist instead of whitelist).

**Solution:** build a directory with only what the browser needs and publish that. Replace `clean_before_artifact.sh` content with:

```sh
set -e
cd "$(dirname "${BASH_SOURCE[0]}")/.."

rm -rf _site
mkdir -p _site

cp -R build css favicon.ico _site/
# html, css, images, transpiled js (also src/vendor), without sources and tests
rsync -a --prune-empty-dirs \
  --include='*/' --include='*.html' --include='*.js' --include='*.css' --include='*.jpg' \
  --exclude='*' src/ _site/src/
```

and in the workflow `path: _site` (+ `/_site/` in `.gitignore`). Urls stay the same (`/rubiksrace/src/game.html`).

### 2.4 🟢 Dead steps and comments

**Where:** `.github/workflows/pipeline.yml`.

- step `secrets` starts with `exit 0`, everything after it never runs, and what is there would print all secrets base64 encoded into public logs if somebody removed that line. Delete the step.
- commented out `printenv`, `test cli`, `UNIT TESTS`, `INT TESTS` blocks come from another project. Delete.
- `runs-on: ubuntu-22.04` → `ubuntu-latest` (22.04 image will be retired at some point and the pipeline will just stop).
- node version is written in the workflow (`24`) and separately in `package.json` `engines`. Add file `.nvmrc` with `24` and use `node-version-file: .nvmrc` in `actions/setup-node`, your asdf/nvm can read the same file.

---

## 3. Project and tooling

### 3.1 🟠 After a deploy players can get a mix of old and new files

**Where:** consequence of no bundling: `src/game.html` → `rubiks-mount.entry.js` → ~25 separate `*.js` files, all with constant urls.

**Problem:** GitHub Pages serves everything with `Cache-Control: max-age=600`. For 10 minutes after a deploy a browser can use a cached old `Matrix.js`
together with a freshly downloaded `Rubiks.js`. Usually harmless, but when a change touches two files at once (renamed export, changed arguments) the game is broken for that player until the cache expires.
With webpack there was the same problem with one file (`rubiks.bundle.js`), now it is 25 files, so more chances.

**Solution (cheap):** publish every build under its own directory, so the urls of all modules change together:

1. in `clean_before_artifact.sh` from 2.3 copy `src/` to `_site/src/${GITHUB_SHA::8}/` instead of `_site/src/`
2. leave `_site/src/game.html` as the only stable file and replace in it (with `sed`, in the same script) `./rubiks-mount.entry.js` → `./${GITHUB_SHA::8}/rubiks-mount.entry.js` and `./libs/Rubiks.css` → `./${GITHUB_SHA::8}/libs/Rubiks.css`

Relative imports between modules need no change. If you don't deploy often, it is fine to consciously skip this point.

### 3.2 🟠 Add prettier (and check it in CI)

**Problem:** there is no formatter config in the repository. Files are formatted inconsistently (`Rubiks.scss` used 80 columns, `Rubiks.js` mixed 80 and 120),
and I had to guess the style for the new TypeScript files (120 columns, double quotes, trailing commas).

**Solution:**

```sh
pnpm add -D prettier
```

`.prettierrc.json`:

```json
{ "printWidth": 120 }
```

`.prettierignore`:

```
pnpm-lock.yaml
build
src/**/*.js
css/normalize.css
```

`package.json` scripts: `"format": "prettier --write ."`, `"format:check": "prettier --check ."`, a `format` command in `xx.ts`,
and a step `pnpm run format:check` in the workflow next to `Typecheck`.

### 3.3 🟠 Three dependencies only to serve static files and read `.env`

**Where:** `server.js` (`express`, `serve-index`, `dotenv`), `libs/preprocessor.js` (`dotenv`), `libs/env.js`, `libs/stringToRegex.js`.

**Problem:** 79 packages are installed, 73 of them because of `express` + `serve-index`, for a server which only returns files from the disk during development.
`dotenv` is not needed since node 20.6 (`process.loadEnvFile()` is built in).

**Solution:**

1. `dotenv`: in `server.js` and `libs/preprocessor.js` replace `dotenv.config({ path: env })` with `process.loadEnvFile(env)`.
   In the preprocessor `result.parsed` is used to list the keys, replace with `util.parseEnv(fs.readFileSync(envfile, "utf8"))` (`import util from "node:util"`).
2. `express` + `serve-index`: replace `server.js` with a static server on `node:http`:

```js
import http from "node:http";
import fs from "node:fs";
import path from "node:path";

process.loadEnvFile(path.resolve(".", ".env"));

const root = import.meta.dirname;

const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".jpg": "image/jpeg",
  ".ico": "image/x-icon",
};

http
  .createServer((req, res) => {
    const pathname = decodeURIComponent(new URL(req.url, "http://localhost").pathname);

    let file = path.join(root, path.normalize(pathname));

    if (!file.startsWith(root)) {
      res.writeHead(403).end();
      return;
    }

    if (fs.existsSync(file) && fs.statSync(file).isDirectory()) {
      file = path.join(file, "index.html");
    }

    console.log(`${req.method} ${req.url}`);

    fs.readFile(file, (err, data) => {
      if (err) {
        res.writeHead(404).end("not found");
        return;
      }
      res.writeHead(200, {
        "Content-Type": types[path.extname(file)] || "application/octet-stream",
        "Cache-Control": "no-store",
      });
      res.end(data);
    });
  })
  .listen(process.env.NODE_API_PORT, "0.0.0.0", () => {
    console.log(`\n 🌎  http://localhost:${process.env.NODE_API_PORT}/src/game.html\n`);
  });
```

Then `pnpm remove express serve-index dotenv`: only `typescript`, `@types/*` and `canvas-confetti` stay.
You lose the listing of directories from `serve-index` (do you use it?). The printed url changes from `http://0.0.0.0:...` to `http://localhost:...`, which opens in every browser.

### 3.4 🟠 `env()` is an untyped global from a generated script

**Where:** `libs/preprocessor.js` → `build/preprocessed.js` → `window.env()`, declared by hand in `src/globals.d.ts`.

**Problem:** the game needs exactly one value (`GIPHY_API_KEY`). To get it there is a 170 lines generator, a regex in `.env` with `<dollar>` escaping,
a classic `<script>` which has to be loaded before the modules, and TypeScript doesn't know which keys exist (`env("GIPHY_KEY")` compiles and fails in the browser).

**Solution:** generate a TypeScript module instead of a global script, so a typo is a compilation error. End of `libs/preprocessor.js`:

```js
fs.writeFileSync(
  path.resolve(__dirname, "..", "src", "env.generated.ts"),
  `// generated by libs/preprocessor.js from .env, don't edit\nexport default ${JSON.stringify(preprocessed, null, 2)} as const;\n`,
);
```

usage:

```ts
import env from "./env.generated.ts";

const src = await giphyRandom(env.GIPHY_API_KEY, "you win meme");
```

then: add `/src/env.generated.ts` to `.gitignore`, remove `<script src="../build/preprocessed.js">` from `game.html` and `giphy-test.html`,
remove `declare function env` from `src/globals.d.ts`, and `build/` directory is not needed anymore.
`pnpm run preprocessor` has to run before `typecheck` (in `build.sh` it already runs first, in the workflow move the `Typecheck` step after `Build`).

### 3.5 🟢 The giphy key in the repository

**Where:** `.env` (committed), copied to `build/preprocessed.js` and visible to every player.

**Problem:** not really a leak: a key used by the browser is public by definition, and this is a rate limited beta key. But anybody can copy it and burn your limit
(then 1.4 matters: the win dialog would be empty).

**Solution:** nothing to do in the code beyond the fallback from 1.4. Just don't reuse this key anywhere else, and if the limit gets abused, rotate it in the giphy dashboard and change `.env`.

### 3.6 🟢 Stricter TypeScript

**Where:** `tsconfig.json`.

**Problem:** `strict` is on, but access by index is still trusted blindly: `m[i][col]` has type `Cell` also when `i` is out of range.
This is exactly the class of mistake as the false win (wrong range of a loop over a matrix).

**Solution:** add to `compilerOptions`:

```json
"noUncheckedIndexedAccess": true,
"noUnusedLocals": true,
"noUnusedParameters": true
```

It will report a few dozen places in `Matrix.ts`, `compare.ts`, `move*.ts`, `shuffleArray.ts`. Most are fixed by reading a row once (`const row = m[i]; if (!row) continue;`).
In `moveUp.ts` / `moveDown.ts` it will also point at `m[i][col] = m?.[i + 1]?.[col]`, which today can write `undefined` into the matrix when called with a wrong range.

### 3.7 🟢 Shell scripts

- `testall.sh`: header says "INTEGRATION TESTS", `xx testall` used to promise playwright. In reality it is `build.sh` + `test.sh`. Either delete `testall.sh` and the `testall` command, or rename the header to what it does.
- `build.sh`, `dev.sh`, `testall.sh`, `clean_before_artifact.sh` start with 12 lines detecting bash/zsh/sh, while all of them are always run as `/bin/bash file.sh`. Replace with one line: `_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)"`.
- `build.sh` checks `.env.sh` existence but the message says `.env` (copy-paste, twice also in `testall.sh`).
- `dev.sh` `_kill()` runs `ps aux | grep "_${FLAG}" | ... | xargs kill` which can kill unrelated processes having `_rubiksrace` in the command line (an editor opened in this directory, for example). `PID1` / `PID2` are already killed explicitly below, the grep line can go.

---

## What caused the false "you win"

Fixed already, described here because you asked what it was. It was not a race condition.

`src/libs/compare.js` compared the 3×3 pattern with the centre of the board in two loops:

```js
for (let i = len - 1; i >= 0; i -= 1) {
  for (let k = len - 1; k > 0; k -= 1) {   // <-- "k > 0" stops before column 0
```

Rows went 2, 1, 0 but columns only 2, 1. **The left column of the pattern was never checked**, so the game announced the win as soon as the middle and the right column matched.
When the last tile you still had to place belonged to the left column, the win came "one move too early". When the left column was finished first, everything looked correct, which is why it seemed random.

The existing test did not catch it because it changed a cell in the middle (`s[3][3]`). Now it is `k >= 0` in `src/libs/compare.ts` and there is a test which breaks every cell of the pattern one by one.
