/**
 * from: https://stackoverflow.com/a/2450976
 */
function shuffleArray<T>(array: T[]): T[] {
  let currentIndex = array.length,
    randomIndex;

  // While there remain elements to shuffle.
  while (currentIndex > 0) {
    // Pick a remaining element.
    randomIndex = Math.floor(Math.random() * currentIndex);
    currentIndex--;

    // And swap it with the current element (both indexes are always inside of the array)
    const current = array[currentIndex] as T;

    array[currentIndex] = array[randomIndex] as T;

    array[randomIndex] = current;
  }

  return array;
}

export default shuffleArray;
