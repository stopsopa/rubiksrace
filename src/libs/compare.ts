/**
 * Checks if "small" matrix (pattern) is equal to the central part of the "big" matrix (board),
 * (big matrix is expected to have one extra row/column on each side)
 */
export default function compare<S, B>(small: S[][], big: B[][], compare: (a: S, b: B) => boolean): boolean {
  const len = small.length;

  for (let i = len - 1; i >= 0; i -= 1) {
    for (let k = len - 1; k >= 0; k -= 1) {
      if (!compare(small[i][k], big[i + 1][k + 1])) {
        return false;
      }
    }
  }

  return true;
}
