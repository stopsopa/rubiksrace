/**
 * Contract of a style of the tiles (a "plugin"). Everything a style can do is described here.
 * How to write one, with the rules which keep the game fast: src/styles/README.md
 */

/**
 * What the game tells a style about a tile
 */
export type TileContext = {
  // colour of the tile, the same word is in the attribute data-color of the tile
  color: "RED" | "GREEN" | "BLUE" | "WHITE" | "YELLOW" | "ORANGE";
  // which matrix the tile belongs to: board of player 2 (top), pattern to assemble (mid), board of player 1 (bot)
  board: "top" | "mid" | "bot";
  // number of rows of that matrix: 5 for the classic board, 3 for its pattern
  rows: number;
};

/**
 * A move of one tile, in cells: { dx: 1, dy: 0 } = one cell to the right, { dx: 0, dy: -1 } = one cell up
 */
export type TileMove = {
  dx: number;
  dy: number;
};

/**
 * What index.ts of a style exports as default. Every method is optional: a style can be only style.css
 * (then index.ts is just "export default {}").
 */
export type TileStyle = {
  /**
   * Called once when the style is picked, after its style.css is loaded and before the tiles are decorated.
   * For things made once for the whole game (a bitmap of a texture, css variables on the root...).
   *
   * @param root - main element of the game (.rubiks)
   * @returns optional function called when the player picks another style: undo here what was done to the root
   */
  mount?: (root: HTMLElement) => void | (() => void) | Promise<void | (() => void)>;

  /**
   * Called for every tile when it is created (start of the game, shuffle, change of the size of the board)
   * and when the style is picked. The face is always fresh and empty: no children, no inline styles.
   * For things different for each tile: random css variables, child elements (studs of a lego brick...).
   *
   * @param face - the element the style owns, see README.md
   */
  decorate?: (face: HTMLElement, context: TileContext) => void;

  /**
   * Called for every tile which just started moving to another cell (the slide itself is done by the game).
   * For reactions to the move: a short animation of the face (jiggle of a slime...).
   * It has to be something short which ends by itself.
   */
  moved?: (face: HTMLElement, move: TileMove, context: TileContext) => void;
};
