think about other types of effect we could use to render tails and provide options to choose from in the
settings

- glass (like apple new ui design)
- current one (default, present as first on the list) - give it a name... is it ceramic?
- marble
- metalic
- candy
- lego bricks (each tail like 4x4 seen from the top )
- slime (jiggling on every move)
- paper notes
- cyberpunk
- lava
- steampunk

in first go create code to be able to define different layouts like plugins

like folder defines the name on the list in settings and selecting one pulls files from folder and files in it follow particular structure
you will have to isolate the border where current implementation can be swapped with other implementations, make sure for performance to not suffer use the previous tricks you've implemented to still power under the hood all of our styles

and then feel free to give subagents to implemnt each layout in parallel

---

## Implementation

The request above is implemented. Where things are:

- **The plugin system**: one directory per style in `src/styles/<name>/` (`style.css` + `index.ts`), listed in
  `src/styles/list.ts` (the first one, `ceramic`, is the default), loaded only when picked (`src/styles/loader.ts`),
  contract in `src/styles/types.ts`. The player picks a style in the menu: Settings -> "Style of the tiles".
- **The border** between the game and a style: every tile is two elements. The tile itself (place, slide, size) belongs
  to the game, its only child `.face` (the look) belongs to the style. See `decorate()` in `src/libs/Matrix.ts`.
- **Performance**: all styles run on the same engine, so the tricks which make moves smooth work for every style
  without the style doing anything. They are documented in [PERFORMANCE.md](PERFORMANCE.md); the rules a style has to
  follow to not break them are in [PLUGIN_LIKE_STYLES.md](PLUGIN_LIKE_STYLES.md).
- **How to write a new style** (for an AI assistant or a person): [PLUGIN_LIKE_STYLES.md](PLUGIN_LIKE_STYLES.md).
  Checking a style in a real browser, with pictures: `pnpm run tiles:check <name>`.

Styles: `ceramic` (the previous look, default), `glass`, `marble`, `metallic`, `candy`, `lego-bricks`, `slime` (jiggles on
every move), `paper-notes`, `cyberpunk`, `lava`, `steampunk`, and `plain` (flat colour, the fastest, added for slow devices).

All documents of the project: [PLAN.md](PLAN.md).
