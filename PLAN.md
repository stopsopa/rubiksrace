# Documents of this project

What each `*.md` file is for. Start here.

| File                                                                   | What it documents                                                                                                                                                                                              |
| ---------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [README.md](README.md)                                                 | The project itself: how to play, modes, how to run it locally (`dev.sh`, `build.sh`, tests, `xx` commands), the menu of the game, debug mode, env vars in the browser, the account of the leaderboard, deploy. |
| [PLAN.md](PLAN.md)                                                     | This file: the list of documents.                                                                                                                                                                              |
| [STYLES.md](STYLES.md)                                                 | The original request for styles of the tiles (glass, marble, slime...) and how it was implemented: the list of styles and where each part lives.                                                               |
| [PLUGIN_LIKE_STYLES.md](PLUGIN_LIKE_STYLES.md)                         | Instructions for an AI assistant (or a person) writing a new style of the tiles: the model, the files, the contract, the rules, the workflow with `pnpm run tiles:check`, the checklist.                       |
| [src/styles/README.md](src/styles/README.md)                           | The short version of the above, kept next to the code of the styles: what belongs to the game and what to a style, css variables, `index.ts`, performance rules.                                               |
| [PERFORMANCE.md](PERFORMANCE.md)                                       | Why the game is smooth: every trick (transform, own layers, tile / face split, self-running background, bitmaps, lazy loading, sound), where it is in the code, what was measured, what did not help.          |
| [SUGGESTED_CHANGES.md](SUGGESTED_CHANGES.md)                           | Record of the review of the project: every suggested change and how it ended, plus the explanation of the old false "you win" bug.                                                                             |
| [pages/databases/firebase/USAGE.md](pages/databases/firebase/USAGE.md) | How to use `useCustomState` (storage per user, backed by firebase). Copied unchanged from another project together with the code in `pages/`.                                                                  |

## Which one do I need?

- Running or deploying the game: [README.md](README.md)
- Adding or changing a style of the tiles: [PLUGIN_LIKE_STYLES.md](PLUGIN_LIKE_STYLES.md), then [PERFORMANCE.md](PERFORMANCE.md) for the reasons
- Changing how tiles move or are drawn, the background, anything animated: [PERFORMANCE.md](PERFORMANCE.md) first
- Working on the sign in / leaderboard in the account: [README.md](README.md) ("Account of the leaderboard") and [USAGE.md](pages/databases/firebase/USAGE.md)
