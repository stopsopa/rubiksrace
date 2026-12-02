/**
 * Vibration of the device (Vibration API): a short buzz on a move, a longer one after a win.
 * Turned on / off in the menu of the game (tab "Settings").
 *
 * Works on Android. iPhone and iPad have no such API, a computer has it but nothing to shake:
 * in both cases nothing happens. Browsers allow it only after the first touch of the page.
 */

// one move of a tile: just a tick under the finger
export const MOVE: number = 10;

// somebody won: buzz, pause, buzz, pause, long buzz (ms)
export const WIN: number[] = [70, 60, 70, 60, 220];

/**
 * false: there is no point in showing the switch in the menu
 */
export function canVibrate(): boolean {
  return typeof navigator !== "undefined" && typeof navigator.vibrate === "function";
}

/**
 * @param pattern - ms of vibration, or a list: vibration, pause, vibration...
 */
export default function vibrate(pattern: number | number[]) {
  try {
    if (canVibrate()) {
      navigator.vibrate(pattern);
    }
  } catch (e) {
    // no vibration is not a reason to break the game
  }
}
