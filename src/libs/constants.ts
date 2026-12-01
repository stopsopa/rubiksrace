// import { BLANK, RED, GREEN, BLUE, WHITE, YELLOW, ORANGE, map, list } from "./constants.ts";

export const BLANK = 0;
export const RED = 1;
export const GREEN = 2;
export const BLUE = 3;
export const WHITE = 4;
export const YELLOW = 5;
export const ORANGE = 6;

export type Blank = typeof BLANK;

export type Color = typeof RED | typeof GREEN | typeof BLUE | typeof WHITE | typeof YELLOW | typeof ORANGE;

export const list: Color[] = [RED, GREEN, BLUE, WHITE, YELLOW, ORANGE];

/**
 * Works in both directions: map.RED === 1 and map[1] === "RED"
 */
export const map: Record<string | number, string | number> = {
  [`BLANK`]: BLANK,
  [`RED`]: RED,
  [`GREEN`]: GREEN,
  [`BLUE`]: BLUE,
  [`WHITE`]: WHITE,
  [`YELLOW`]: YELLOW,
  [`ORANGE`]: ORANGE,
};

Object.entries(map).forEach(([key, value]) => {
  map[value] = key;
});
