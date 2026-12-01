/**
 * Leaderboard: list of finished games and functions to summarize it.
 * Pure data, no DOM and no storage here - it is kept as json by whoever uses it
 * (Rubiks.ts through stateGet/stateSet, which in the game means localStorage, key "rubiks_race_leaderboard")
 */
export type Result = {
  // single - one player against the clock, double - two players, the faster one wins
  mode: "single" | "double";
  // name of the winner, empty string in single mode
  winner: string;
  // time from the first move of the round to the win
  seconds: number;
  // moves of the winner
  moves: number;
  // when: ISO 8601
  date: string;
  // size of the board: 5 = 5 x 5. Missing in results stored before sizes were introduced: 5
  size?: number;
};

export const DEFAULT_SIZE = 5;

// older results are forgotten
export const MAX_RESULTS = 500;

function isResult(r: unknown): r is Result {
  if (typeof r !== "object" || r === null) {
    return false;
  }

  const x = r as Record<string, unknown>;

  return (
    (x.mode === "single" || x.mode === "double") &&
    typeof x.winner === "string" &&
    typeof x.seconds === "number" &&
    Number.isFinite(x.seconds) &&
    typeof x.moves === "number" &&
    Number.isFinite(x.moves) &&
    typeof x.date === "string" &&
    (x.size === undefined || (typeof x.size === "number" && Number.isFinite(x.size)))
  );
}

/**
 * Reads what was stored. Never throws: anything broken or unknown is skipped
 */
export function parse(json: string | null | undefined): Result[] {
  if (!json) {
    return [];
  }

  try {
    const data: unknown = JSON.parse(json);

    if (!Array.isArray(data)) {
      return [];
    }

    return data.filter(isResult);
  } catch (e) {
    return [];
  }
}

export function serialize(results: Result[]): string {
  return JSON.stringify(results);
}

/**
 * Returns new list with the result at the end, not longer than MAX_RESULTS
 */
export function add(results: Result[], result: Result): Result[] {
  return [...results, result].slice(-MAX_RESULTS);
}

export type Wins = {
  name: string;
  wins: number;
  // the fastest win
  best: number;
};

/**
 * Two players games: number of wins of each player, the best one first
 * (the same number of wins: faster best time first)
 */
export function wins(results: Result[]): Wins[] {
  const map = new Map<string, Wins>();

  for (const r of results) {
    if (r.mode !== "double") {
      continue;
    }

    const found = map.get(r.winner);

    if (found) {
      found.wins += 1;

      found.best = Math.min(found.best, r.seconds);
    } else {
      map.set(r.winner, { name: r.winner, wins: 1, best: r.seconds });
    }
  }

  return [...map.values()].sort((a, b) => b.wins - a.wins || a.best - b.best || a.name.localeCompare(b.name));
}

/**
 * Single player games on the board of given size: the fastest ones first (the same time: less moves first).
 * Times from boards of different sizes are not comparable, that's why only one size at a time.
 */
export function bestSingle(results: Result[], limit: number = 10, size: number = DEFAULT_SIZE): Result[] {
  return results
    .filter((r) => r.mode === "single" && (r.size ?? DEFAULT_SIZE) === size)
    .sort((a, b) => a.seconds - b.seconds || a.moves - b.moves)
    .slice(0, limit);
}

/**
 * 75.34 -> "1:15.3"
 */
export function formatTime(seconds: number): string {
  const tenths = Math.round(seconds * 10);

  const minutes = Math.floor(tenths / 600);

  const rest = tenths - minutes * 600;

  return `${minutes}:${String(Math.floor(rest / 10)).padStart(2, "0")}.${rest % 10}`;
}
