# How to play

<img  alt="Image" src="https://github.com/user-attachments/assets/77b527d8-abed-47a3-b50a-d0245b3fc2f5" />

# Modes

Game is designed for one player or for two players playing on the ipad on the opposite sides of the screen.

Modes can be changed by clicking "cog" emoji on the left side of the screen in the game (see gif below):
![Image](https://github.com/user-attachments/assets/eb5119ac-3fc9-411f-9b7a-be4046d7e0cc)

# The Game

https://stopsopa.github.io/rubiksrace/src/game.html

# Idea

Game was written in around two days on holiday, just because it annoyed me that I can only move one piece at a time not entire row in this version: https://race.instantapp.fr/

... basically in race.instantapp you can't do this:

[rubix.webm](https://github.com/user-attachments/assets/95a2bd32-539d-4aa7-a986-fbd35280dd85)

And I wanted multiplayer for my children.

I thought I can build it in reasonable amount of time and it worked as planned.

# dev notes

All documents of the project and what each is for: [PLAN.md](PLAN.md).

Requirements: node (version in [.tool-versions](.tool-versions), at least 22.18), [pnpm](https://pnpm.io/), optionally [xx](https://github.com/stopsopa/xx)

```sh
pnpm install

/bin/bash dev.sh            # xx start        - tsc + esbuild in watch mode + server: http://localhost:4292/src/game.html
/bin/bash build.sh          # xx build        - one time build (the same is executed in github actions)
pnpm run typecheck          # xx typecheck    - typechecking only, emits nothing
pnpm run transpile          # xx transpile    - transpilation only, no typechecking
pnpm run bundle             # xx bundle       - esbuild: the only bundled part, see "Account of the leaderboard" below
/bin/bash test.sh           # unit tests (node:test, straight from *.test.ts files)
/bin/bash testall.sh        # xx testall      - build + typecheck + unit tests, everything which has to pass before a push
                            # xx style:check  - formatting ([prettier](https://prettier.io/)), xx style:fix formats everything
```

`dev.sh` refuses to start when the port is already taken (and says by what), and when the server or tsc dies
it says so and exits, instead of showing the log of something which is not running anymore.

The server ([server.js](server.js)) is a plain static server without dependencies, it serves the directory of the project
the same way GitHub Pages do.

## Env vars in the browser

Done with [envprocessor](https://github.com/stopsopa/envprocessor): variables from `.env` matching the mask
`EXPOSE_EXTRA_ENV_VARIABLES` are written to `build/preprocessed.js` (`pnpm run preprocessor`, part of `build.sh` and `dev.sh`),
html loads that file before the game, and the code reads them like this:

```ts
import { getTrimmedThrow } from "./vendor/envprocessor.js";

const GIPHY_API_KEY = getTrimmedThrow("GIPHY_API_KEY");
```

(`src/vendor/envprocessor.js` is a copy of the browser part of the library, made by `pnpm run vendor`:
without a bundler the browser can't resolve `import ... from "envprocessor"`.)

## Account of the leaderboard (the only bundled part)

In the tab "Leaderboard" the player can sign in with a google account. Results are then kept in that account
(and still on the device), so the leaderboard is the same on every device where the player signs in.
Each player sees only own results: it is a personal leaderboard, not a ranking of all players.

It is built on `useCustomState` (a React hook, at the moment backed by firebase). The files were copied from another project
and are kept exactly as they are there, so they can be updated by copying again:

| file                                      | what                                                                     |
| ----------------------------------------- | ------------------------------------------------------------------------ |
| `pages/useCustomState.ts`                 | the interface: `ready`, `get`, `set`, `push`, `del`, `signIn`, `signOut` |
| `pages/databases/firebase/useFirebase.ts` | firebase implementation of it (+ `USAGE.md` next to it)                  |
| `pages/firebase.core.entry.jsx`           | loads firebase with the config from env vars `FIREBASE_*` (in `.env`)    |
| `pages/CustomStateGate.tsx`               | screen shown when signing in fails                                       |

`pages/rubiksrace/leaderboard.entry.tsx` is the glue written for this game. It is bundled by esbuild together with
react and firebase (`pnpm run bundle` / `xx bundle`, part of `build.sh`; `dev.sh` / `xx start` keeps it up to date in watch mode, the same way as the transpilation)
to `build/leaderboard.entry.bundle.js`. The bundle is about 400kB, so the game loads it only when the player taps "Sign in"
(or at the start, when the player was signed in the last time). The game itself stays unbundled and knows nothing about
react or firebase: the two sides talk through events on `window`, described at the top of that file.

Results are stored under `users/<user>/rubiksrace/results`. Firebase console: https://console.firebase.google.com/

## Deploy

GitHub Actions ([.github/workflows/pipeline.yml](.github/workflows/pipeline.yml)): formatting, typecheck, unit tests, build
and deploy to GitHub Pages for every push to every branch. There is one website, so the last push wins,
whatever branch it was on (a newer run cancels an older one which is still running).

Before the deploy [.github/version_assets.sh](.github/version_assets.sh) copies all files of the game to a directory
named after the commit (`src/<commit>/...`) and points the html files there. Thanks to that a browser never mixes
cached files of the previous deploy with the new ones.

## Menu

Burger button opens the menu with four tabs:

- **Rules** - the goal of the game and how to move the tiles (the menu opens on it the first time)
- **Player** - two players / single player, name of the player. For a single player also the view: vertical (the pattern above the board) or horizontal (the pattern next to the board). Until one is picked the game takes the one which gives the bigger board, so horizontal on a wide screen
- **Settings** - style of the tiles (ceramic, glass, slime... each is a plugin in `src/styles/`, see [PLUGIN_LIKE_STYLES.md](PLUGIN_LIKE_STYLES.md); "Plain" is the fastest), animated background on / off, movement of the tiles: duration and easing (all 31 functions known from [easings.net](https://easings.net), each shown as a curve, [src/libs/easings.ts](src/libs/easings.ts)), animated background on / off (tilted bricks slowly drifting up and down behind the boards, [src/libs/Background.ts](src/libs/Background.ts)), size of the board (5 × 5 classic, 7 × 7, 9 × 9; the pattern is always 2 smaller), sound of the move, each player picks own one (or "No sound"). List of sounds: [src/libs/moveSounds.ts](src/libs/moveSounds.ts)
- **Leaderboard** - optional sign in (see "Account of the leaderboard" below), wins of each player in two players games and the best times of single player games (separately for each size of the board)

Just under the burger button there is the full screen button: it turns the full screen on and off
(the icon shows which one it will be). It is hidden in browsers which can't do it (Safari on iPhone).

In two players mode the menu can be turned to the other player with a finger: drag the strip at its top
(written upside down, for the player on the other side of the screen) or any empty area of the menu
(on the tabs "Player" and "Leaderboard", not on "Settings"). The menu follows the finger
and when released snaps to the side it leans more to. Tapping does not turn it.
The menu shows the name and the sound of the player it is turned to, so each player sets own things.

In single player mode the board can be played with the keyboard: the arrow keys slide the tile standing next to
the empty place in that direction (`↑` moves the tile below it up).

Game controllers (pads) work in both modes ([src/libs/gamepads.ts](src/libs/gamepads.ts), Gamepad API of the browser):
the d-pad or the left stick slide the tile the same way as the arrows. A browser sees a controller after any of its
buttons was pressed. With two players the first connected controller plays the bottom board (player 1), the second the
top one (player 2), both at the same time; a single player can use any of them. Directions are as seen on the screen
for both players. Keys and controllers don't move anything while the menu is open (the menu itself needs mouse / touch).

The keys `[` and `]` switch to the previous / next style of the tiles at any moment (a small message in the bottom left
corner says which one it is). Nothing in the menu starts a new game except "Shuffle" and changing the size of the board.

Everything is kept only in the browser (`localStorage`, keys starting with `rubiks_race_`), nothing is sent anywhere,
so the leaderboard is separate for each device and browser. Logic of the leaderboard: [src/libs/leaderboard.ts](src/libs/leaderboard.ts)

Tabs are [vanilla-tabs](https://github.com/stopsopa/tabs) (`css/vanilla-tabs.css`, `src/vendor/vanilla-tabs.ts`),
forms are [gcp-css](https://github.com/stopsopa/gcp-css) (`css/gcp-css.css`).

## Debug mode

Add `?debug` to the url: http://localhost:4292/src/game.html?debug (works the same on the deployed version).

It turns on keyboard shortcuts which are off during the normal game:

| key | what it does                                                      |
| --- | ----------------------------------------------------------------- |
| `1` | announces win of player 1 (bottom board) without solving anything |
| `2` | announces win of player 2 (top board) without solving anything    |

Useful to see the "you win" dialog, confetti and sounds without playing. Wins forced this way are not stored in the leaderboard. Keys are ignored while typing in the fields of the options dialog.

## No bundler

There is no bundler: game is written in TypeScript, each `src/**/*.ts` file is transpiled by `tsc` to `*.js` file
right next to the original (those `*.js` files are not committed) and the browser loads them one by one as native ES modules,
following the imports, starting from `<script type="module" src="./rubiks-mount.entry.js">` in [src/game.html](src/game.html).

Imports are written with `.ts` extension (`import x from "./x.ts"`), `tsc` rewrites them to `.js` in emitted files.

also using: https://github.com/stopsopa/sounds

tools:
html dialog: https://blog.webdevsimplified.com/2023-04/html-dialog/
