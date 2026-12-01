/**
 * Account of the leaderboard: sign in (google account, through pages/useCustomState.ts) and keeping the results
 * of the games in that account, so they are the same on every device where the player signs in.
 *
 * This is the only part of the game written in React and the only one which is bundled (esbuild -> build/leaderboard.entry.bundle.js,
 * see "pnpm run bundle"), because useCustomState is a React hook and it needs firebase, which can't be loaded file by file.
 * The bundle is big (firebase + react), so the game doesn't load it at the start: src/rubiks-mount.entry.ts imports it
 * the moment the player taps "Sign in" (or straight away when the player was signed in the last time).
 *
 * The game (src/libs/Rubiks.ts) knows nothing about React, firebase or useCustomState. They talk through events on window:
 *
 *   this file -> game    "rubiks:account"   detail: AccountState    who is signed in and the results kept in the account
 *   game -> this file    "rubiks:signin"                            "Sign in" tapped again (mount() below sends it)
 *                        "rubiks:result"    detail: Result          a game was just won: store it in the account
 *                        "rubiks:clear"                             the player cleared the leaderboard
 *                        "rubiks:signout"                           the player tapped "Sign out"
 *
 * Results are stored under  users/<user>/rubiksrace/results/<generated id>  (see pages/databases/firebase/USAGE.md).
 * Each user sees only own results: it is a personal leaderboard shared between devices, not a ranking of all players.
 */
import "../firebase.core.entry.jsx";

import React, { useCallback, useEffect, useRef, useState } from "react";

import { createRoot } from "react-dom/client";

import useCustomState from "../useCustomState.ts";

import CustomStateGate from "../CustomStateGate.tsx";

// the same shape as Result in src/libs/leaderboard.ts (not imported: this file is bundled separately from the game)
type Result = {
  mode: "single" | "double";
  winner: string;
  seconds: number;
  moves: number;
  date: string;
  size?: number;
};

// type of the whole tree stored in the section
interface LeaderboardState {
  results?: Record<string, Result>;
}

export type AccountState = {
  // true when signed in and the results are loaded
  ready: boolean;
  // true between the tap on "Sign in" and the moment it is known how it ended
  loading: boolean;
  // email of the signed in player
  username?: string;
  // results kept in the account, undefined when not ready
  results?: Result[];
};

const SECTION = "rubiksrace";

const emit = (detail: AccountState) =>
  window.dispatchEvent(new CustomEvent<AccountState>("rubiks:account", { detail }));

/**
 * Rendered only while the player wants to be signed in: mounting useCustomState starts the authentication
 * (also the window of google with the choice of the account), so it can't be mounted for everybody at the start of the game.
 */
function Account({ local, onSignedOut }: { local: () => Result[]; onSignedOut: () => void }) {
  const { ready, error, username, get, push, del, signIn, signOut } = useCustomState<LeaderboardState>({
    section: SECTION,
  });

  // what is in the account, in the order of adding
  const results = useRef<Result[]>([]);

  const publish = useCallback(
    (loading = false) =>
      emit({ ready: !loading, loading, username, results: loading ? undefined : [...results.current] }),
    [username],
  );

  // after signing in: load what the account has and add what was played on this device before (only once: by date)
  useEffect(() => {
    if (!ready) {
      emit({ ready: false, loading: !error });

      return;
    }

    let cancelled = false;

    (async () => {
      publish(true);

      const remote = Object.values((await get("results")) ?? {});

      const known = new Set(remote.map((r) => r.date));

      const missing = local().filter((r) => !known.has(r.date));

      for (const result of missing) {
        await push({ key: "results", data: result });
      }

      if (!cancelled) {
        results.current = [...remote, ...missing].sort((a, b) => a.date.localeCompare(b.date));

        publish();
      }
    })().catch((e) => {
      console.log("leaderboard.entry.tsx: loading of the results failed", e);

      emit({ ready: false, loading: false });
    });

    return () => {
      cancelled = true;
    };
  }, [ready, error]);

  // "Sign in" of the game tapped while this component is already mounted: the previous attempt failed
  // (window of google closed, no network...), try again
  useEffect(() => {
    if (ready) {
      return;
    }

    const onSignIn = () => {
      emit({ ready: false, loading: true });

      signIn();
    };

    window.addEventListener("rubiks:signin", onSignIn);

    return () => window.removeEventListener("rubiks:signin", onSignIn);
  }, [ready, signIn]);

  // requests of the game
  useEffect(() => {
    if (!ready) {
      return;
    }

    const onResult = async (e: Event) => {
      const result = (e as CustomEvent<Result>).detail;

      results.current = [...results.current, result];

      publish();

      await push({ key: "results", data: result });
    };

    const onClear = async () => {
      results.current = [];

      publish();

      await del("results");
    };

    const onSignOut = async () => {
      await signOut();

      emit({ ready: false, loading: false });

      onSignedOut();
    };

    window.addEventListener("rubiks:result", onResult);
    window.addEventListener("rubiks:clear", onClear);
    window.addEventListener("rubiks:signout", onSignOut);

    return () => {
      window.removeEventListener("rubiks:result", onResult);
      window.removeEventListener("rubiks:clear", onClear);
      window.removeEventListener("rubiks:signout", onSignOut);
    };
  }, [ready, publish]);

  // only problems are drawn by React (shared screen of useCustomState), the rest of the ui belongs to the game
  if (error) {
    return <CustomStateGate ready={ready} error={error} signIn={signIn} />;
  }

  return null;
}

function App({ local }: { local: () => Result[] }) {
  const [wanted, setWanted] = useState(true);

  // "Sign in" tapped again after signing out
  useEffect(() => {
    const onSignIn = () => setWanted(true);

    window.addEventListener("rubiks:signin", onSignIn);

    return () => window.removeEventListener("rubiks:signin", onSignIn);
  }, []);

  if (!wanted) {
    return null;
  }

  return <Account local={local} onSignedOut={() => setWanted(false)} />;
}

let mounted = false;

/**
 * Called by the game (src/rubiks-mount.entry.ts) right after this bundle is loaded.
 *
 * @param element - where problems with signing in are shown (inside of the tab "Leaderboard")
 * @param local - returns results stored on this device, they are added to the account after signing in
 */
export default function mount(element: HTMLElement, local: () => Result[]) {
  if (mounted) {
    // the bundle is already working: the player wants to sign in again
    window.dispatchEvent(new CustomEvent("rubiks:signin"));

    return;
  }

  mounted = true;

  createRoot(element).render(<App local={local} />);
}
