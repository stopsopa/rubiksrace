# Suggested changes

Everything from this list is addressed. It stays as a record of what was decided, with one line for each point.
Details of every change are in the code (comments next to it) and in [README.md](README.md).

## 1. The game

| #    | What                                                     | Result                                                                                                       |
| ---- | -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| 1.1  | Keys `1` and `2` force the win                           | work only with `?debug` in the url, never while typing in a field                                            |
| 1.2  | Game not finished after the win                          | round is finished until the next shuffle, Esc doesn't close the win dialog                                   |
| 1.3  | Names of the players inserted as html                    | inserted as text, "Player 1" / "Player 2" when empty                                                         |
| 1.4  | Failing giphy leaves an empty dialog                     | fallback to `src/img/youwin.jpg`, the gif is requested in advance                                            |
| 1.5  | Click sounds downloaded and never played, win sound late | sound of the move generated in the browser (picked per player in the menu), win sound preloaded in `<audio>` |
| 1.6  | Two events for one tap                                   | one `pointerdown`, cell found from the coordinates (tap in a gap counts)                                     |
| 1.7  | State of the game in the DOM                             | colours in the model (`Matrix.colors()`), rules of a click in tested `src/libs/click.ts`                     |
| 1.8  | Random gif not filtered for children                     | `rating=g`                                                                                                   |
| 1.9  | Tiles not centred                                        | fixed together with the new layout                                                                           |
| 1.10 | Single player in landscape wastes the width              | pattern next to the board whenever it gives a bigger board (`layout()` in `Rubiks.ts`, class `side-by-side`) |
| 1.11 | `changeRows()` can't work                                | sizes 5 × 5, 7 × 7, 9 × 9 in the menu, number of tiles computed and tested                                   |
| 1.12 | Leftovers (globals, console.log, invalid css, title...)  | all removed / fixed                                                                                          |

## 2. GitHub Actions

| #   | What                                         | Result                                                                                                     |
| --- | -------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| 2.1 | Script injection through `toJson(github...)` | both debug steps deleted                                                                                   |
| 2.2 | Pull requests deployed to production         | upload and deploy only from `main`, write permissions only in the deploy job                               |
| 2.3 | Whole repository published as the website    | **not changed, by decision**: `clean_before_artifact.sh` stays as it is                                    |
| 2.4 | Dead steps, version of the runner and node   | dead steps deleted, `ubuntu-latest`, node version from `.tool-versions` (the same file asdf reads locally) |

## 3. Project and tooling

| #   | What                                                 | Result                                                                                                                                                                       |
| --- | ---------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 3.1 | After a deploy players can mix old and new files     | `.github/version_assets.sh`: files of the game are published under `src/<commit>/`, html points there                                                                        |
| 3.2 | No formatter                                         | prettier (`prettier.config.mts`, `.prettierignore`), `xx style:check` / `style:fix` / `style:list`, checked in the pipeline                                                  |
| 3.3 | Three dependencies to serve files and read `.env`    | `server.js` on `node:http` (with listing of directories), `process.loadEnvFile()`; express, serve-index and dotenv removed                                                   |
| 3.4 | `env()` is an untyped global from a custom generator | replaced by the [envprocessor](https://github.com/stopsopa/envprocessor) library: the same `build/preprocessed.js`, typed `getTrimmedThrow()`; the custom `libs/` is deleted |
| 3.5 | The giphy key in the repository                      | nothing to change: a key used by the browser is public anyway. Don't reuse it elsewhere, rotate it if the limit gets abused                                                  |
| 3.6 | Stricter TypeScript                                  | `noUncheckedIndexedAccess`, `noUnusedLocals`, `noUnusedParameters` are on, all reported places fixed (`move*.ts` can't write `undefined` into the board anymore)             |
| 3.7 | Shell scripts                                        | `dev.sh`: no more "kill everything matching `_rubiksrace`", port check, watchdog; `testall.sh` does what it says; error messages name the right file; standard script header |

One thing from 3.7 was **not** done on purpose: replacing the bash/zsh/sh detection at the top of the scripts with a one-liner.
It turned out to be your standard header, so the scripts I touched got its current version instead.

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
