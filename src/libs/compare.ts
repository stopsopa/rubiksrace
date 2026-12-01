/**
 * Checks if "small" matrix (pattern) is equal to the central part of the "big" matrix (board),
 * (big matrix is expected to have one extra row/column on each side)
 */
export default function compare<S, B>(small: S[][], big: B[][], compare: (a: S, b: B) => boolean): boolean {
  for (const [i, smallRow] of small.entries()) {
    const bigRow = big[i + 1];

    // board smaller than expected: nothing to compare with
    if (!bigRow || bigRow.length < smallRow.length + 2) {
      return false;
    }

    for (const [k, a] of smallRow.entries()) {
      if (!compare(a, bigRow[k + 1] as B)) {
        return false;
      }
    }
  }

  return true;
}
