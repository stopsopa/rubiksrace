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

Requirements: node >= 22.18, [pnpm](https://pnpm.io/), optionally [xx](https://github.com/stopsopa/xx)

```sh
pnpm install

/bin/bash dev.sh            # xx start      - tsc in watch mode + server: http://localhost:4292/src/game.html
/bin/bash build.sh          # xx build      - one time build (the same is executed in github actions)
pnpm run typecheck          # xx typecheck  - typechecking only, emits nothing
pnpm run transpile          # xx transpile  - transpilation only, no typechecking
/bin/bash test.sh           # unit tests (node:test, straight from *.test.ts files)
```

## Debug mode

Add `?debug` to the url: http://localhost:4292/src/game.html?debug (works the same on the deployed version).

It turns on keyboard shortcuts which are off during the normal game:

| key | what it does                                                      |
| --- | ----------------------------------------------------------------- |
| `1` | announces win of player 1 (bottom board) without solving anything |
| `2` | announces win of player 2 (top board) without solving anything    |

Useful to see the "you win" dialog, confetti and sounds without playing. Keys are ignored while typing in the fields of the options dialog.

## No bundler

There is no bundler: game is written in TypeScript, each `src/**/*.ts` file is transpiled by `tsc` to `*.js` file
right next to the original (those `*.js` files are not committed) and the browser loads them one by one as native ES modules,
following the imports, starting from `<script type="module" src="./rubiks-mount.entry.js">` in [src/game.html](src/game.html).

Imports are written with `.ts` extension (`import x from "./x.ts"`), `tsc` rewrites them to `.js` in emitted files.

also using: https://github.com/stopsopa/sounds

tools:
html dialog: https://blog.webdevsimplified.com/2023-04/html-dialog/
