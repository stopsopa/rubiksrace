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
Later: padding at the bottom edge, menu button (burger) instead of the cog, options dialog styled with gcp-css (`css/gcp-css.css`).

---

## 1. The game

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

Sizes of the squares are calculated in `Rubiks.ts` `layout()`, it needs a third branch for this case:
`board = Math.min(height, Math.floor(((width - gap) * 5) / 7))` and `pattern = Math.min(Math.floor((board * 3) / 5), width - gap - board)`,
and `.mid` needs `margin: 0 var(--section-gap)` instead of the vertical one. Worth checking where the menu button lands then.

### 1.12 🟢 Implemented points

Numbers 1.1 - 1.9, 1.11 and all the "leftovers" which were listed here are implemented, only 1.10 is left in this section.

---

## 2. GitHub Actions

### 2.4 🟢 Version of the runner and of node

**Where:** `.github/workflows/pipeline.yml`.

(2.1 script injection, 2.2 deploy of pull requests and the dead steps are fixed. 2.3 whole repository published: decided to keep `clean_before_artifact.sh` as it is.)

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

1. at the end of `.github/clean_before_artifact.sh` copy `src/libs`, `src/vendor`, `src/img` and `src/*.js` to `src/${GITHUB_SHA::8}/`
2. leave `src/game.html` as the only stable file and replace in it (with `sed`, in the same script) `./rubiks-mount.entry.js` → `./${GITHUB_SHA::8}/rubiks-mount.entry.js` and `./libs/Rubiks.css` → `./${GITHUB_SHA::8}/libs/Rubiks.css`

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
(the game then shows the fallback image `src/img/youwin.jpg`).

**Solution:** nothing to do in the code, the fallback image is already there. Just don't reuse this key anywhere else, and if the limit gets abused, rotate it in the giphy dashboard and change `.env`.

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
