import { BLANK } from "./constants.ts";

export default function findBLANK<T>(m: T[][]): { row: number; col: number } | undefined {
  for (const [r, row] of m.entries()) {
    const c = row.findIndex((cell) => cell === BLANK);

    if (c !== -1) {
      return {
        row: r,
        col: c,
      };
    }
  }
}
