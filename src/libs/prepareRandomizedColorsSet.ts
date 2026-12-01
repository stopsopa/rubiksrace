import { BLANK, list, type Blank, type Color } from "./constants.ts";

import shuffleArray from "./shuffleArray.ts";

/**
 * How many tiles of each colour the board of given size has.
 * Board rows x rows has rows * rows - 1 tiles (one cell is the blank), split equally between the colours.
 * When it doesn't divide equally (9 x 9: 80 tiles, 6 colours), the rest goes to the first colours of the list.
 *
 *   5 x 5: 24 tiles = 4 of each colour (the classic game)
 *   7 x 7: 48 tiles = 8 of each colour
 *   9 x 9: 80 tiles = 13 of each colour + 1 more of the first two
 */
export function tilesPerColor(boardRows: number): { base: number; extra: number } {
  const tiles = boardRows * boardRows - 1;

  return {
    base: Math.floor(tiles / list.length),
    extra: tiles % list.length,
  };
}

/**
 * Returns shuffled colours for all cells of a matrix.
 *
 * @param rows - size of THIS matrix: board 5 -> 25 values (24 colours + BLANK), its pattern 3 -> 9 colours
 * @param central - true for the pattern (which is 2 rows smaller than the board it belongs to), false for the board
 *
 * The pattern never has more than (tiles of that colour on the board - 1) of one colour,
 * like in the classic game (4 of each on the board, at most 3 in the pattern), so it can be always assembled.
 */
export default function prepareRandomizedColorsSet(rows: number, central: boolean): (Color | Blank)[] {
  const boardRows = central ? rows + 2 : rows;

  const { base, extra } = tilesPerColor(boardRows);

  const tmp: (Color | Blank)[] = [];

  if (central) {
    const cells = rows * rows;

    for (let i = 0, l = list.length; i < l; i += 1) {
      for (let k = 0; k < base - 1; k += 1) {
        tmp.push(list[i]);
      }
    }

    if (tmp.length < cells) {
      throw new Error(
        `prepareRandomizedColorsSet error: not enough tiles (${tmp.length}) to fill the pattern ${rows} x ${rows}`,
      );
    }

    shuffleArray(tmp);

    // only as many as the pattern has cells
    tmp.length = cells;

    return tmp;
  }

  for (let i = 0, l = list.length; i < l; i += 1) {
    const ofThisColor = base + (i < extra ? 1 : 0);

    for (let k = 0; k < ofThisColor; k += 1) {
      tmp.push(list[i]);
    }
  }

  tmp.push(BLANK);

  shuffleArray(tmp);

  return tmp;
}
