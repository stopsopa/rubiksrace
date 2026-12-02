/**
 * Counts down: from, from - 1, ... 1, done. Only the timing, what is shown and played belongs to the caller
 * (in the game: "3, 2, 1, GO" before a round of two players, see countdownBegin() in Rubiks.ts).
 *
 *   onTick(from) is called at once, the next numbers every `step` ms, onDone() `step` ms after onTick(1)
 *
 * @returns function which stops it: nothing is called anymore. Safe to call many times, also after onDone()
 */
export type CountdownOptions = {
  // the first number, an integer above 0
  from: number;
  // ms between the numbers
  step: number;
  onTick: (n: number) => void;
  onDone: () => void;
};

export default function countdown({ from, step, onTick, onDone }: CountdownOptions): () => void {
  if (!Number.isInteger(from) || from < 1) {
    throw new Error(`countdown.ts error: from should be an integer above 0, it is >${from}<`);
  }

  let timer: ReturnType<typeof setTimeout> | undefined;

  let stopped = false;

  const tick = (n: number) => {
    if (stopped) {
      return;
    }

    if (n === 0) {
      onDone();

      return;
    }

    onTick(n);

    // onTick() could have stopped it
    if (!stopped) {
      timer = setTimeout(() => tick(n - 1), step);
    }
  };

  tick(from);

  return () => {
    stopped = true;

    clearTimeout(timer);
  };
}
